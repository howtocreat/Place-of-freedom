"""Compile and execute ChronoDSL with immutable, resumable checkpoints."""

from dataclasses import dataclass, replace
from enum import Enum
import json
import math
import operator
from types import MappingProxyType

from . import ast_nodes as ast
from .lexer import KEYWORDS, NAME, LanguageError, Location
from .parser import parse, parse_expression


DEFAULT_MAX_TICKS = 10_000
BUILTINS = frozenset("len push keys min max abs str range print".split())
EMPTY_BINDINGS = MappingProxyType({})


class _Missing(Enum):
    VALUE = 0


MISSING = _Missing.VALUE


def _is_number(value):
    return type(value) in (int, float)


def _number(value):
    if not _is_number(value):
        raise ValueError("expected a number")
    return value


def _key(value):
    if value is None or type(value) in (bool, str, int, float):
        return value
    raise ValueError("map keys must be strings, numbers, booleans, or null")


def _same_key(left, right):
    return (type(left) is type(right) or _is_number(left) and _is_number(right)) and left == right


@dataclass(frozen=True, slots=True)
class MapValue:
    entries: tuple = ()

    def __getitem__(self, key):
        key = _key(key)
        for candidate, value in self.entries:
            if _same_key(candidate, key):
                return value
        raise ValueError(f"map has no key {format_value(key)}")

    def with_item(self, key, value):
        key = _key(key)
        for index, (candidate, _) in enumerate(self.entries):
            if _same_key(candidate, key):
                return MapValue(self.entries[:index] + ((candidate, value),) + self.entries[index + 1:])
        return MapValue(self.entries + ((key, value),))

    def __len__(self):
        return len(self.entries)


def _make_map(entries):
    result = MapValue()
    for key, value in entries:
        result = result.with_item(key, value)
    return result


def _equal(left, right, *, exact=False):
    pending = [(left, right)]
    while pending:
        a, b = pending.pop()
        if a is b:
            continue
        if type(a) is not type(b):
            if exact or not (_is_number(a) and _is_number(b) and a == b):
                return False
        elif isinstance(a, tuple):
            if len(a) != len(b):
                return False
            pending.extend(zip(a, b))
        elif isinstance(a, MapValue):
            if len(a) != len(b):
                return False
            if exact:
                for (a_key, a_value), (b_key, b_value) in zip(a.entries, b.entries):
                    pending.extend(((a_key, b_key), (a_value, b_value)))
            else:
                for key, value in a.entries:
                    try:
                        pending.append((value, b[key]))
                    except ValueError:
                        return False
        elif exact and isinstance(a, float) and a == b == 0:
            if math.copysign(1, a) != math.copysign(1, b):
                return False
        elif a != b:
            return False
    return True


def _format_int(value):
    try:
        return str(value)
    except ValueError:
        magnitude = abs(value)
        parts = []
        while magnitude:
            magnitude, part = divmod(magnitude, 10**9)
            parts.append(part)
        sign = "-" if value < 0 else ""
        return sign + str(parts.pop()) + "".join(f"{part:09d}" for part in reversed(parts))


def format_value(value) -> str:
    """Format an immutable value as readable ChronoDSL text."""
    fragments = []
    pending = [(False, value)]
    while pending:
        punctuation, value = pending.pop()
        if punctuation:
            fragments.append(value)
        elif value is MISSING:
            fragments.append("<unset>")
        elif isinstance(value, tuple):
            fragments.append("[")
            pending.append((True, "]"))
            for index in reversed(range(len(value))):
                pending.append((False, value[index]))
                if index:
                    pending.append((True, ", "))
        elif isinstance(value, MapValue):
            fragments.append("{")
            pending.append((True, "}"))
            for index in reversed(range(len(value))):
                key, item = value.entries[index]
                pending.extend(((False, item), (True, ": "), (False, key)))
                if index:
                    pending.append((True, ", "))
        elif type(value) is int:
            fragments.append(_format_int(value))
        else:
            fragments.append(json.dumps(value, ensure_ascii=False, allow_nan=False))
    return "".join(fragments)


def _text(value):
    return value if isinstance(value, str) else format_value(value)


def _index(collection, key):
    if isinstance(collection, MapValue):
        return collection[key]
    if not isinstance(collection, (str, tuple)):
        raise ValueError("only lists, maps, and strings can be indexed")
    if type(key) is not int:
        raise ValueError("list and string indices must be integers")
    if not -len(collection) <= key < len(collection):
        raise ValueError(f"index {_format_int(key)} is out of range")
    return collection[key]


def _with_index(collection, keys, value):
    parents = []
    for key in keys[:-1]:
        parents.append((collection, key))
        collection = _index(collection, key)
    parents.append((collection, keys[-1]))

    for collection, key in reversed(parents):
        if isinstance(collection, MapValue):
            value = collection.with_item(key, value)
        elif isinstance(collection, tuple):
            _index(collection, key)
            index = key % len(collection)
            value = collection[:index] + (value,) + collection[index + 1:]
        else:
            raise ValueError("only lists and maps support index assignment")
    return value


def _finite(value):
    if isinstance(value, float) and not math.isfinite(value):
        raise ValueError("numeric result must be finite")
    return value


ARITHMETIC = {
    "+": operator.add, "-": operator.sub, "*": operator.mul,
    "/": operator.truediv, "%": operator.mod,
}
ORDER = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}


def _binary(symbol, left, right):
    if symbol in ("==", "!="):
        return _equal(left, right) == (symbol == "==")
    if symbol in ORDER:
        if isinstance(left, str) and isinstance(right, str):
            return ORDER[symbol](left, right)
        return ORDER[symbol](_number(left), _number(right))
    if symbol == "+" and type(left) is type(right) and isinstance(left, (str, tuple)):
        return left + right
    return _finite(ARITHMETIC[symbol](_number(left), _number(right)))


def _unary(symbol, value):
    if symbol == "not":
        return not value
    return _number(value) if symbol == "+" else -_number(value)


def _arity(name, arguments, low, high):
    if not low <= len(arguments) <= high:
        expected = str(low) if low == high else f"{low} to {high}"
        raise ValueError(f"{name} expects {expected} argument(s), got {len(arguments)}")


def _builtin(name, args):
    if name in ("min", "max"):
        values = args[0] if len(args) == 1 and isinstance(args[0], tuple) else args
        if not values:
            raise ValueError(f"{name} expects at least one number")
        return (min if name == "min" else max)(map(_number, values))
    if name == "range":
        _arity(name, args, 1, 3)
        if any(type(value) is not int for value in args):
            raise ValueError("range expects integer arguments")
        return tuple(range(*args))
    if name == "push":
        _arity(name, args, 2, 2)
        if not isinstance(args[0], tuple):
            raise ValueError("push expects a list as its first argument")
        return args[0] + (args[1],)

    _arity(name, args, 1, 1)
    value = args[0]
    if name == "len":
        if not isinstance(value, (tuple, MapValue, str)):
            raise ValueError("len expects a list, map, or string")
        return len(value)
    if name == "keys":
        if not isinstance(value, MapValue):
            raise ValueError("keys expects a map")
        return tuple(key for key, _ in value.entries)
    if name == "abs":
        return abs(_number(value))
    return _text(value)


@dataclass(frozen=True, slots=True)
class Operand:
    value: object
    previous: "Operand | None"


@dataclass(frozen=True, slots=True)
class Frame:
    id: int
    function: str
    depth: int
    locals: MappingProxyType
    resume: int
    caller: "Frame | None"


@dataclass(frozen=True, slots=True)
class Snapshot:
    ip: int
    globals: MappingProxyType
    functions: frozenset[str]
    frame: Frame | None = None
    operands: Operand | None = None
    next_frame_id: int = 1

    @property
    def variables(self):
        """Bindings visible to the next instruction."""
        if self.frame is None:
            return self.globals
        return MappingProxyType({**self.globals, **self.frame.locals})

    @property
    def call_depth(self):
        return self.frame.depth if self.frame else 0


@dataclass(frozen=True, slots=True)
class Change:
    name: str
    before: object
    after: object
    scope: str = "global"


@dataclass(frozen=True, slots=True)
class Event:
    name: str
    value: object


@dataclass(frozen=True, slots=True)
class Tick:
    number: int
    location: Location | None
    summary: str
    snapshot: Snapshot
    changes: tuple[Change, ...] = ()
    events: tuple[Event, ...] = ()
    output: tuple[str, ...] = ()
    error: str | None = None

    @property
    def line(self):
        return self.location.line if self.location else None

    @property
    def call_depth(self):
        return self.snapshot.call_depth


@dataclass(frozen=True, slots=True)
class Timeline:
    name: str
    ticks: tuple[Tick, ...]
    parent: str | None = None
    fork_tick: int | None = None

    @property
    def error(self):
        return self.ticks[-1].error


def diff_bindings(before, after):
    return tuple(
        Change(name, old, new)
        for name in sorted(before.keys() | after.keys())
        if not _equal(old := before.get(name, MISSING), new := after.get(name, MISSING), exact=True)
    )


@dataclass(frozen=True, slots=True)
class Instruction:
    operation: str
    argument: object
    location: Location


@dataclass(frozen=True, slots=True)
class FunctionSpec:
    address: int
    parameters: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Program:
    source: str
    name: str
    code: tuple[Instruction, ...]
    functions: MappingProxyType

    @property
    def source_lines(self):
        return self.source.split("\n") if self.source else []


class _Compiler:
    def __init__(self):
        self.code = []
        self.functions = {}

    def _emit(self, operation, location, argument=None):
        self.code.append(Instruction(operation, argument, location))
        return len(self.code) - 1

    def _patch(self, index, argument):
        self.code[index] = replace(self.code[index], argument=argument)

    def _block(self, statements):
        for statement in statements:
            self.statement(statement)

    def statement(self, node):
        loc = node.location
        match node:
            case ast.Let(name=name, value=value):
                self.expression(value)
                self._emit("WRITE", loc, (name, True, 0))
                summary = f"let {name}"
            case ast.Assign(name=name, keys=keys, value=value):
                for key in keys:
                    self.expression(key)
                self.expression(value)
                self._emit("WRITE", loc, (name, False, len(keys)))
                summary = f"set {name}" + "[]" * len(keys)
            case ast.Emit(name=name, value=value):
                self.expression(value)
                self._emit("EMIT", loc, name)
                return
            case ast.Assert(condition=condition, message=message):
                self.expression(condition)
                success = self._emit("JUMP_IF_TRUE", loc)
                self.expression(message)
                self._emit("ASSERT_FAIL", loc)
                self._patch(success, len(self.code))
                summary = "assert passed"
            case ast.ExpressionStatement(expression=expression):
                self.expression(expression)
                self._emit("POP", loc)
                summary = f"{expression.name}()" if isinstance(expression, ast.Call) else "expression"
            case ast.Return(value=value):
                self.expression(value)
                self._emit("RETURN", loc, "return")
                return
            case ast.Function(name=name, parameters=parameters, body=body):
                if name in BUILTINS or name in self.functions:
                    raise LanguageError(loc, f"function {name!r} is already defined")
                definition = self._emit("DEFINE", loc)
                self.functions[name] = FunctionSpec(len(self.code), parameters)
                self._block(body)
                self._emit("PUSH", loc, None)
                self._emit("RETURN", loc, "implicit return")
                self._patch(definition, (name, len(self.code)))
                return
            case ast.If(arms=arms, otherwise=otherwise, else_location=else_location):
                endings = []
                for index, arm in enumerate(arms):
                    self.expression(arm.condition)
                    condition = self._emit("CONDITION", arm.location)
                    self._block(arm.body)
                    endings.append(self._emit("JUMP", arm.location))
                    self._patch(condition, ("if" if index == 0 else "elif", len(self.code)))
                if else_location:
                    self._emit("TICK", else_location, "else")
                    self._block(otherwise)
                for ending in endings:
                    self._patch(ending, len(self.code))
                return
            case ast.While(condition=condition, body=body):
                start = len(self.code)
                self.expression(condition)
                check = self._emit("CONDITION", loc)
                self._block(body)
                self._emit("JUMP", loc, start)
                self._patch(check, ("while", len(self.code)))
                return
            case _:
                raise TypeError(f"unsupported statement {node!r}")

        self._emit("TICK", loc, summary)

    def expression(self, node):
        loc = node.location
        match node:
            case ast.Literal(value=value):
                self._emit("PUSH", loc, value)
            case ast.Name(name=name):
                self._emit("READ", loc, name)
            case ast.ListLiteral(items=items):
                for item in items:
                    self.expression(item)
                self._emit("LIST", loc, len(items))
            case ast.MapLiteral(entries=entries):
                for key, value in entries:
                    self.expression(key)
                    self.expression(value)
                self._emit("MAP", loc, len(entries))
            case ast.Index(collection=collection, key=key):
                self.expression(collection)
                self.expression(key)
                self._emit("INDEX", loc)
            case ast.Unary(operator=symbol, operand=operand):
                self.expression(operand)
                self._emit("UNARY", loc, symbol)
            case ast.Binary(operator=symbol, left=left, right=right):
                self.expression(left)
                if symbol in ("and", "or"):
                    short_circuit = self._emit("SHORT_CIRCUIT", loc)
                    self.expression(right)
                    self._emit("BOOL", loc)
                    self._patch(short_circuit, (symbol == "or", len(self.code)))
                else:
                    self.expression(right)
                    self._emit("BINARY", loc, symbol)
            case ast.Call(name=name, arguments=arguments):
                for argument in arguments:
                    self.expression(argument)
                self._emit("CALL", loc, (name, len(arguments)))
            case _:
                raise TypeError(f"unsupported expression {node!r}")


def compile_source(source: str, name="<script>") -> Program:
    source = source.replace("\r\n", "\n").replace("\r", "\n")
    compiler = _Compiler()
    for statement in parse(source):
        try:
            compiler.statement(statement)
        except RecursionError:
            raise LanguageError(statement.location, "source is nested too deeply") from None
    return Program(source, name, tuple(compiler.code), MappingProxyType(compiler.functions))


class _Execution:
    def __init__(self, program, snapshot):
        self.program = program
        self.state = snapshot
        self.changes = []

    def _push(self, value):
        self.state = replace(self.state, operands=Operand(value, self.state.operands))

    def _pop(self):
        top = self.state.operands
        self.state = replace(self.state, operands=top.previous)
        return top.value

    def _take(self, count):
        values = [self._pop() for _ in range(count)]
        values.reverse()
        return values

    def _read(self, name):
        frame = self.state.frame
        if frame and name in frame.locals:
            return frame.locals[name]
        if name not in self.state.globals:
            raise ValueError(f"undefined variable {name!r}")
        return self.state.globals[name]

    @staticmethod
    def _scope(frame):
        return f"{frame.function}#{frame.id}"

    def _write(self, name, value, declare=False, allow_new=False):
        frame = self.state.frame
        local = frame is not None and (declare or name in frame.locals)
        bindings = frame.locals if local else self.state.globals
        old = bindings.get(name, MISSING)
        if old is MISSING and not declare and not allow_new:
            raise ValueError(f"undefined variable {name!r}; declare it with let")
        if _equal(old, value, exact=True):
            return
        updated = MappingProxyType({**bindings, name: value})
        if local:
            self.state = replace(self.state, frame=replace(frame, locals=updated))
            scope = self._scope(frame)
        else:
            self.state = replace(self.state, globals=updated)
            scope = "global"
        self.changes.append(Change(name, old, value, scope))

    def _tick(self, number, location, summary, *, events=(), output=(), error=None):
        tick = Tick(number, location, summary, self.state, tuple(self.changes), events, output, error)
        self.changes.clear()
        return tick

    def _call(self, number, location, name, args):
        if name == "print":
            self._push(None)
            line = " ".join(map(_text, args))
            return self._tick(number, location, "print", output=(line,))
        if name in BUILTINS:
            self._push(_builtin(name, args))
            return None
        if name not in self.state.functions:
            raise ValueError(f"undefined function {name!r}")
        spec = self.program.functions[name]
        _arity(name, args, len(spec.parameters), len(spec.parameters))
        bindings = MappingProxyType(dict(zip(spec.parameters, args)))
        frame = Frame(
            self.state.next_frame_id, name, self.state.call_depth + 1,
            bindings, self.state.ip, self.state.frame,
        )
        self.state = replace(self.state, ip=spec.address, frame=frame, next_frame_id=frame.id + 1)
        self.changes.extend(
            Change(key, MISSING, value, self._scope(frame)) for key, value in bindings.items()
        )
        return self._tick(number, location, f"call {name}")

    def _return(self, number, location, summary):
        value = self._pop()
        frame = self.state.frame
        self.changes.extend(
            Change(name, before, MISSING, self._scope(frame))
            for name, before in frame.locals.items()
        )
        self.state = replace(self.state, ip=frame.resume, frame=frame.caller)
        self._push(value)
        return self._tick(number, location, f"{summary} from {frame.function}")

    def _skip_jumps(self):
        code = self.program.code
        ip = self.state.ip
        while ip < len(code) and code[ip].operation == "JUMP":
            ip = code[ip].argument
        if ip != self.state.ip:
            self.state = replace(self.state, ip=ip)
        return ip

    def next_tick(self, number, *, allow_execution):
        code = self.program.code
        checkpoint = self.state
        ip = self._skip_jumps()
        if ip == len(code):
            return None
        if not allow_execution:
            location = code[ip].location
            self.state = checkpoint
            return self._tick(
                number, location, "tick limit reached",
                error=f"{location}: maximum tick count reached",
            )
        while True:
            instruction = code[self.state.ip]
            self.state = replace(self.state, ip=self.state.ip + 1)
            try:
                tick = self._execute(instruction, number)
            except (ValueError, ArithmeticError, RecursionError, MemoryError) as error:
                self.state = checkpoint
                self.changes.clear()
                message = str(error) or type(error).__name__
                return self._tick(
                    number, instruction.location, "runtime error",
                    error=f"{instruction.location}: {message}",
                )
            if tick is not None:
                return tick

    def _execute(self, instruction, number):
        op, arg, loc = instruction.operation, instruction.argument, instruction.location
        match op:
            case "PUSH":
                self._push(arg)
            case "POP":
                self._pop()
            case "READ":
                self._push(self._read(arg))
            case "WRITE":
                name, declare, count = arg
                value = self._pop()
                if count:
                    keys = self._take(count)
                    value = _with_index(self._read(name), keys, value)
                self._write(name, value, declare=declare)
            case "LIST":
                self._push(tuple(self._take(arg)))
            case "MAP":
                items = self._take(arg * 2)
                self._push(_make_map(zip(items[::2], items[1::2])))
            case "INDEX":
                key = self._pop()
                self._push(_index(self._pop(), key))
            case "UNARY":
                self._push(_unary(arg, self._pop()))
            case "BINARY":
                right = self._pop()
                self._push(_binary(arg, self._pop(), right))
            case "BOOL":
                self._push(bool(self._pop()))
            case "SHORT_CIRCUIT":
                stop_on, target = arg
                value = bool(self._pop())
                if value == stop_on:
                    self._push(value)
                    self.state = replace(self.state, ip=target)
            case "JUMP":
                self.state = replace(self.state, ip=arg)
            case "JUMP_IF_TRUE":
                if self._pop():
                    self.state = replace(self.state, ip=arg)
            case "CONDITION":
                label, target = arg
                passed = bool(self._pop())
                if not passed:
                    self.state = replace(self.state, ip=target)
                return self._tick(number, loc, f"{label} [{format_value(passed)}]")
            case "DEFINE":
                name, target = arg
                self.state = replace(
                    self.state, ip=target, functions=self.state.functions | {name}
                )
                return self._tick(number, loc, f"fn {name}")
            case "CALL":
                name, count = arg
                return self._call(number, loc, name, self._take(count))
            case "RETURN":
                return self._return(number, loc, arg)
            case "EMIT":
                event = Event(arg, self._pop())
                return self._tick(number, loc, f"emit {format_value(arg)}", events=(event,))
            case "ASSERT_FAIL":
                raise ValueError(f"assertion failed: {_text(self._pop())}")
            case "TICK":
                return self._tick(number, loc, arg)
            case _:
                raise RuntimeError(f"unknown opcode {op!r}")
        return None


def _literal(node):
    match node:
        case ast.Literal(value=value):
            return value
        case ast.ListLiteral(items=items):
            return tuple(map(_literal, items))
        case ast.MapLiteral(entries=entries):
            return _make_map((_literal(key), _literal(value)) for key, value in entries)
        case ast.Unary(operator=("+" | "-") as symbol, operand=operand):
            return _unary(symbol, _literal(operand))
        case _:
            raise LanguageError(node.location, "branch values must be literals")


def _read_branch_value(text):
    expression = parse_expression(text)
    try:
        return _literal(expression)
    except (ValueError, RecursionError) as error:
        raise LanguageError(expression.location, str(error)) from None


class VM:
    """Run a compiled program and fork any of its historical checkpoints."""

    def __init__(self, program: Program, max_ticks=DEFAULT_MAX_TICKS):
        if type(max_ticks) is not int or max_ticks < 1:
            raise ValueError("max ticks must be a positive integer")
        self.program = program
        self.max_ticks = max_ticks

    def _finish(self, execution, ticks):
        for steps in range(self.max_ticks + 1):
            tick = execution.next_tick(len(ticks), allow_execution=steps < self.max_ticks)
            if tick is None:
                break
            ticks.append(tick)
            if tick.error:
                break
        return tuple(ticks)

    def run(self) -> Timeline:
        state = Snapshot(0, EMPTY_BINDINGS, frozenset())
        execution = _Execution(self.program, state)
        ticks = self._finish(execution, [Tick(0, None, "Initial state", state)])
        return Timeline("main", ticks)

    def fork(self, parent: Timeline, name: str, tick: int, variable: str, literal: str) -> Timeline:
        if not 0 <= tick < len(parent.ticks):
            raise ValueError(f"tick must be between 0 and {len(parent.ticks) - 1}")
        if not NAME.fullmatch(variable) or variable in KEYWORDS:
            raise ValueError(f"invalid variable name {variable!r}")
        value = _read_branch_value(literal)
        execution = _Execution(self.program, parent.ticks[tick].snapshot)
        execution._write(variable, value, allow_new=True)
        ticks = list(parent.ticks[:tick + 1])
        ticks.append(execution._tick(tick + 1, None, f"Fork {parent.name}@{tick}: set {variable}"))
        return Timeline(name, self._finish(execution, ticks), parent.name, tick)
