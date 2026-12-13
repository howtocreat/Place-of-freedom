"""Recursive-descent parser for statements and precedence-ordered expressions."""

from contextlib import contextmanager

from . import ast_nodes as ast
from .lexer import LanguageError, tokenize


PRECEDENCE = {
    "or": 1,
    "and": 2,
    "==": 3, "!=": 3,
    "<": 4, "<=": 4, ">": 4, ">=": 4,
    "+": 5, "-": 5,
    "*": 6, "/": 6, "%": 6,
}
CONSTANTS = {"true": True, "false": False, "null": None}
TERMINATORS = frozenset(("newline", ";", "}", "eof"))
SEPARATORS = frozenset(("newline", ";"))


class Parser:
    def __init__(self, source: str):
        self.tokens = tokenize(source)
        self.position = 0
        self.group_depth = 0
        self.in_function = False

    @property
    def current(self):
        if self.group_depth:
            self._newlines()
        return self.tokens[self.position]

    def _newlines(self):
        while self.tokens[self.position].kind == "newline":
            self.position += 1

    def _take(self):
        token = self.current
        if token.kind != "eof":
            self.position += 1
        return token

    def _accept(self, kind):
        if self.current.kind == kind:
            return self._take()
        return None

    def _expect(self, kind, description=None):
        token = self._accept(kind)
        if token is None:
            found = self.current
            actual = {"eof": "end of input", "newline": "end of line"}.get(found.kind)
            if actual is None:
                actual = repr(found.value)
            raise LanguageError(found.location, f"expected {description or repr(kind)}, found {actual}")
        return token

    @contextmanager
    def _group(self):
        self.group_depth += 1
        try:
            yield
        finally:
            self.group_depth -= 1

    def _sequence(self, closing, item):
        items = []
        with self._group():
            if self._accept(closing):
                return ()
            while True:
                items.append(item())
                if not self._accept(","):
                    self._expect(closing)
                    return tuple(items)
                if self._accept(closing):
                    return tuple(items)

    def program(self):
        return self._statements("eof", top_level=True)

    def expression_only(self):
        self._newlines()
        value = self._expression()
        self._newlines()
        self._expect("eof", "end of expression")
        return value

    def _statements(self, closing, *, top_level=False):
        statements = []
        while self.current.kind != closing:
            if self.current.kind == "eof":
                self._expect(closing)
            if self.current.kind in SEPARATORS:
                self._take()
            else:
                statements.append(self._statement(top_level))
        self._expect(closing)
        return tuple(statements)

    def _block(self):
        self._newlines()
        self._expect("{")
        return self._statements("}")

    def _statement(self, top_level):
        token = self.current
        location = token.location
        if self._accept("if"):
            arms = [ast.Arm(location, self._expression(), self._block())]
            self._newlines()
            while elif_token := self._accept("elif"):
                arms.append(ast.Arm(elif_token.location, self._expression(), self._block()))
                self._newlines()
            else_token = self._accept("else")
            otherwise = self._block() if else_token else ()
            return ast.If(location, tuple(arms), otherwise, else_token.location if else_token else None)
        if self._accept("while"):
            return ast.While(location, self._expression(), self._block())
        if self._accept("fn"):
            if not top_level:
                raise LanguageError(location, "functions must be defined at top level")
            name = self._expect("name", "function name").value
            self._expect("(")
            parameters = self._sequence(")", self._parameter)
            names = tuple(parameter.value for parameter in parameters)
            seen = set()
            for parameter in parameters:
                if parameter.value in seen:
                    raise LanguageError(parameter.location, f"duplicate parameter {parameter.value!r}")
                seen.add(parameter.value)
            self.in_function = True
            try:
                body = self._block()
            finally:
                self.in_function = False
            return ast.Function(location, name, names, body)

        if self._accept("let"):
            name = self._expect("name", "variable name").value
            self._expect("=")
            statement = ast.Let(location, name, self._expression())
        elif self._accept("return"):
            if not self.in_function:
                raise LanguageError(location, "return is only valid inside a function")
            value = ast.Literal(location, None) if self.current.kind in TERMINATORS else self._expression()
            statement = ast.Return(location, value)
        elif self._accept("emit"):
            name = self._expect("string", "quoted event name").value
            statement = ast.Emit(location, name, self._expression())
        elif self._accept("assert"):
            condition = self._expression()
            self._expect(",")
            statement = ast.Assert(location, condition, self._expression())
        else:
            expression = self._expression()
            if self._accept("="):
                keys = []
                while isinstance(expression, ast.Index):
                    keys.append(expression.key)
                    expression = expression.collection
                if not isinstance(expression, ast.Name):
                    raise LanguageError(location, "assignment requires a variable or indexed variable")
                statement = ast.Assign(location, expression.name, tuple(reversed(keys)), self._expression())
            else:
                statement = ast.ExpressionStatement(location, expression)

        if self.current.kind not in TERMINATORS:
            raise LanguageError(self.current.location, "expected a newline, ';', or end of block")
        return statement

    def _parameter(self):
        return self._expect("name", "parameter name")

    def _expression(self, minimum=1):
        left = self._prefix()
        while (precedence := PRECEDENCE.get(self.current.kind, 0)) >= minimum:
            operator = self._take()
            right = self._expression(precedence + 1)
            left = ast.Binary(operator.location, operator.kind, left, right)
        return left

    def _prefix(self):
        if self.current.kind in ("+", "-", "not"):
            token = self._take()
            operand = self._expression(3) if token.kind == "not" else self._prefix()
            return ast.Unary(token.location, token.kind, operand)

        expression = self._primary()
        while True:
            if token := self._accept("["):
                with self._group():
                    key = self._expression()
                    self._expect("]")
                expression = ast.Index(token.location, expression, key)
            elif token := self._accept("("):
                if not isinstance(expression, ast.Name):
                    raise LanguageError(token.location, "only named functions can be called")
                arguments = self._sequence(")", self._expression)
                expression = ast.Call(expression.location, expression.name, arguments)
            else:
                return expression

    def _primary(self):
        token = self._take()
        match token.kind:
            case "number" | "string":
                return ast.Literal(token.location, token.value)
            case "true" | "false" | "null":
                return ast.Literal(token.location, CONSTANTS[token.kind])
            case "name":
                return ast.Name(token.location, token.value)
            case "(":
                with self._group():
                    expression = self._expression()
                    self._expect(")")
                return expression
            case "[":
                return ast.ListLiteral(token.location, self._sequence("]", self._expression))
            case "{":
                return ast.MapLiteral(token.location, self._sequence("}", self._map_entry))
            case _:
                raise LanguageError(token.location, "expected an expression")

    def _map_entry(self):
        token = self.current
        if token.kind == "name":
            # A bare key is a string. Parentheses allow a computed name as a key.
            self._take()
            key = ast.Literal(token.location, token.value)
        else:
            key = self._expression()
        self._expect(":")
        return key, self._expression()


def parse(source: str) -> tuple[ast.Statement, ...]:
    parser = Parser(source)
    try:
        return parser.program()
    except RecursionError:
        raise LanguageError(parser.current.location, "source is nested too deeply") from None


def parse_expression(source: str) -> ast.Expr:
    parser = Parser(source)
    try:
        return parser.expression_only()
    except RecursionError:
        raise LanguageError(parser.current.location, "expression is nested too deeply") from None
