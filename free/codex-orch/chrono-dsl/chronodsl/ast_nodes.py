"""Immutable syntax nodes produced by the parser."""

from dataclasses import dataclass

from .lexer import Location


@dataclass(frozen=True, slots=True)
class Node:
    location: Location


class Expr(Node):
    __slots__ = ()


class Statement(Node):
    __slots__ = ()


@dataclass(frozen=True, slots=True)
class Literal(Expr):
    value: object


@dataclass(frozen=True, slots=True)
class Name(Expr):
    name: str


@dataclass(frozen=True, slots=True)
class ListLiteral(Expr):
    items: tuple[Expr, ...]


@dataclass(frozen=True, slots=True)
class MapLiteral(Expr):
    entries: tuple[tuple[Expr, Expr], ...]


@dataclass(frozen=True, slots=True)
class Unary(Expr):
    operator: str
    operand: Expr


@dataclass(frozen=True, slots=True)
class Binary(Expr):
    operator: str
    left: Expr
    right: Expr


@dataclass(frozen=True, slots=True)
class Index(Expr):
    collection: Expr
    key: Expr


@dataclass(frozen=True, slots=True)
class Call(Expr):
    name: str
    arguments: tuple[Expr, ...]


@dataclass(frozen=True, slots=True)
class Let(Statement):
    name: str
    value: Expr


@dataclass(frozen=True, slots=True)
class Assign(Statement):
    name: str
    keys: tuple[Expr, ...]
    value: Expr


@dataclass(frozen=True, slots=True)
class Arm(Node):
    condition: Expr
    body: tuple[Statement, ...]


@dataclass(frozen=True, slots=True)
class If(Statement):
    arms: tuple[Arm, ...]
    otherwise: tuple[Statement, ...]
    else_location: Location | None


@dataclass(frozen=True, slots=True)
class While(Statement):
    condition: Expr
    body: tuple[Statement, ...]


@dataclass(frozen=True, slots=True)
class Function(Statement):
    name: str
    parameters: tuple[str, ...]
    body: tuple[Statement, ...]


@dataclass(frozen=True, slots=True)
class Return(Statement):
    value: Expr


@dataclass(frozen=True, slots=True)
class Emit(Statement):
    name: str
    value: Expr


@dataclass(frozen=True, slots=True)
class Assert(Statement):
    condition: Expr
    message: Expr


@dataclass(frozen=True, slots=True)
class ExpressionStatement(Statement):
    expression: Expr
