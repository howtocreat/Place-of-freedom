from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chronodsl import ast_nodes as ast
from chronodsl.lexer import LanguageError, Location, tokenize
from chronodsl.parser import parse, parse_expression
from chronodsl.vm import compile_source


class LexerTests(unittest.TestCase):
    def test_literals_comments_and_windows_line_endings(self):
        tokens = tokenize('let _speed2 = .5e+2 # ignore @\r\n\tlet name = "Ice\\n\\u2603"; null\r')
        self.assertEqual(
            [token.kind for token in tokens],
            ["let", "name", "=", "number", "newline", "let", "name", "=", "string", ";", "null", "newline", "eof"],
        )
        self.assertEqual(tokens[3].value, 50.0)
        self.assertEqual(tokens[8].value, "Ice\n\u2603")
        self.assertEqual(tokens[5].location, Location(2, 2))
        self.assertEqual(tokens[-1].location, Location(3, 1))

    def test_operators_and_keywords(self):
        tokens = tokenize("true and false or not x >= 3 != y <= z == -1")
        self.assertEqual(
            [token.kind for token in tokens],
            ["true", "and", "false", "or", "not", "name", ">=", "number", "!=", "name",
             "<=", "name", "==", "-", "number", "eof"],
        )

    def test_lexical_errors_point_to_source(self):
        examples = (
            ("let x = 1\n  @", "line 2, column 3: unexpected character '@'"),
            ('let x = "open\n', "line 1, column 9: unterminated string"),
            ('let x = "\\q"', "line 1, column 10: invalid string escape"),
            ("let x = 1e999", "line 1, column 9: number must be finite"),
        )
        for source, message in examples:
            with self.subTest(source=source), self.assertRaises(LanguageError) as captured:
                tokenize(source)
            self.assertIn(message, str(captured.exception))


class ParserTests(unittest.TestCase):
    def test_precedence_and_left_associativity(self):
        expression = parse_expression("not x == 2 or a - b - c * -d")
        self.assertIsInstance(expression, ast.Binary)
        self.assertEqual(expression.operator, "or")
        self.assertEqual(expression.left.operand.operator, "==")
        self.assertEqual(expression.right.operator, "-")
        self.assertEqual(expression.right.left.operator, "-")
        self.assertEqual(expression.right.right.operator, "*")
        self.assertEqual(expression.right.right.right.operator, "-")

    def test_statement_nodes_and_nested_assignment(self):
        program = parse('''
fn pick(i, limit,) {
    while i < limit {
        if i == 0 { return null }
        elif i == 2 { emit "found" [i, limit] }
        else { assert i > 0, "positive" }
        i = i + 1
    }
    return
}
let result = {slots: [null], (1 + 1): "mine",}
result["slots"][0] = pick(
    1, 3,
)
''')
        function, declaration, assignment = program
        self.assertEqual(function.parameters, ("i", "limit"))
        self.assertIsInstance(function.body[0], ast.While)
        conditions = function.body[0].body[0]
        self.assertEqual(len(conditions.arms), 2)
        self.assertIsInstance(conditions.arms[1].body[0], ast.Emit)
        self.assertIsInstance(conditions.otherwise[0], ast.Assert)
        self.assertIsNone(function.body[1].value.value)
        self.assertEqual(declaration.value.entries[0][0].value, "slots")
        self.assertIsInstance(declaration.value.entries[1][0], ast.Binary)
        self.assertEqual(assignment.name, "result")
        self.assertEqual([key.value for key in assignment.keys], ["slots", 0])
        self.assertEqual(assignment.value.name, "pick")

    def test_multiline_groups_and_statement_separators(self):
        program = parse("let a = [\n (1\n + 2), # comment\n 3,\n]; let b = a[\n 0\n]")
        self.assertEqual(len(program), 2)
        self.assertEqual(program[1].value.key.value, 0)
        self.assertEqual(parse("\n# empty\n;"), ())

    def test_syntax_error_locations(self):
        examples = (
            ("let x = [1, 2\n", "line 2, column 1: expected ']'"),
            ("let x = 1 let y = 2", "line 1, column 11: expected a newline"),
            ("return 1", "line 1, column 1: return is only valid"),
            ("fn example(a, a) {}", "line 1, column 15: duplicate parameter"),
            ("while true {\n fn nested() {} \n}", "line 2, column 2: functions must be defined"),
            ("let x = 0\n(1 + 2) = 3", "line 2, column 1: assignment requires"),
            ('emit label 4', "line 1, column 6: expected quoted event name"),
            ('assert true "missing comma"', "line 1, column 13: expected ','"),
        )
        for source, message in examples:
            with self.subTest(source=source), self.assertRaises(LanguageError) as captured:
                parse(source)
            self.assertIn(message, str(captured.exception))

    def test_duplicate_or_reserved_functions(self):
        for source, name in (("fn len() {}", "len"), ("fn a() {}\nfn a() {}", "a")):
            with self.subTest(source=source):
                with self.assertRaisesRegex(LanguageError, f"function '{name}' is already defined"):
                    compile_source(source)


if __name__ == "__main__":
    unittest.main()
