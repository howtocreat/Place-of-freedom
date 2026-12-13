"""Turn ChronoDSL source text into positioned tokens."""

from dataclasses import dataclass
import json
import math
import re


@dataclass(frozen=True, slots=True)
class Location:
    line: int
    column: int

    def __str__(self):
        return f"line {self.line}, column {self.column}"


class LanguageError(Exception):
    def __init__(self, location: Location, message: str):
        self.location = location
        self.message = message
        super().__init__(f"{location}: {message}")


@dataclass(frozen=True, slots=True)
class Token:
    kind: str
    value: object
    location: Location


KEYWORDS = frozenset(
    "let if elif else while fn return emit assert true false null and or not".split()
)
NAME = re.compile(r"[A-Za-z_][A-Za-z_0-9]*")
NUMBER = re.compile(r"(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
STRING = re.compile(r'"(?:[^"\\\n]|\\[^\n])*"')
TWO_CHAR = frozenset(("==", "!=", "<=", ">="))
ONE_CHAR = frozenset("+-*/%=<>()[]{},:;")


def tokenize(source: str) -> list[Token]:
    source = source.replace("\r\n", "\n").replace("\r", "\n")
    tokens = []
    index = 0
    line = column = 1
    while index < len(source):
        char = source[index]
        location = Location(line, column)
        if char == "\n":
            tokens.append(Token("newline", char, location))
            line += 1
            column = 1
            index += 1
            continue
        if char in " \t":
            index += 1
            column += 1
            continue
        if char == "#":
            end = source.find("\n", index)
            index = len(source) if end < 0 else end
            continue

        if char == '"':
            match = STRING.match(source, index)
            if not match:
                raise LanguageError(location, "unterminated string")
            lexeme = match[0]
            try:
                value = json.loads(lexeme)
                value.encode("utf-8")
            except json.JSONDecodeError as error:
                raise LanguageError(
                    Location(line, column + error.pos), "invalid string escape or character"
                ) from None
            except UnicodeError:
                raise LanguageError(location, "invalid Unicode in string") from None
            kind = "string"
        elif match := NUMBER.match(source, index):
            lexeme = match[0]
            try:
                value = float(lexeme) if any(c in lexeme for c in ".eE") else int(lexeme)
            except ValueError:
                raise LanguageError(location, "integer literal is too long") from None
            if isinstance(value, float) and not math.isfinite(value):
                raise LanguageError(location, "number must be finite")
            kind = "number"
        elif match := NAME.match(source, index):
            lexeme = value = match[0]
            kind = lexeme if lexeme in KEYWORDS else "name"
        elif source[index:index + 2] in TWO_CHAR:
            kind = value = lexeme = source[index:index + 2]
        elif char in ONE_CHAR:
            kind = value = lexeme = char
        else:
            raise LanguageError(location, f"unexpected character {char!r}")

        tokens.append(Token(kind, value, location))
        index += len(lexeme)
        column += len(lexeme)

    tokens.append(Token("eof", None, Location(line, column)))
    return tokens
