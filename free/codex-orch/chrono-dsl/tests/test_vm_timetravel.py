from dataclasses import FrozenInstanceError
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chronodsl.lexer import LanguageError
from chronodsl.vm import MISSING, VM, compile_source, diff_bindings, format_value


class VMTests(unittest.TestCase):
    def make_vm(self, source, max_ticks=10_000):
        return VM(compile_source(source), max_ticks=max_ticks)

    def test_determinism_and_immutable_snapshots(self):
        vm = self.make_vm("""
let board = [{hp: 5}]
let alias = board
emit "before" board
board[0]["hp"] = 2
board[0]["status"] = "stunned"
emit "after" board
""")
        original = vm.run()
        self.assertEqual(original, vm.run())
        self.assertEqual([tick.number for tick in original.ticks], list(range(7)))
        self.assertEqual(original.ticks[0].snapshot.variables, {})
        before = original.ticks[3].events[0].value
        end = original.ticks[-1].snapshot.variables
        self.assertEqual(before[0]["hp"], 5)
        self.assertEqual(end["alias"][0]["hp"], 5)
        self.assertEqual(end["board"][0]["hp"], 2)
        self.assertEqual(end["board"][0]["status"], "stunned")
        self.assertEqual(original.ticks[4].changes[0].before, before)
        with self.assertRaises(TypeError):
            end["board"] = ()
        with self.assertRaises(FrozenInstanceError):
            before[0].entries = ()
        with self.assertRaises(FrozenInstanceError):
            original.ticks[0].snapshot.ip = 99

    def test_builtin_functions_and_scalar_keys(self):
        timeline = self.make_vm("""
let shared = [10, 20]
let expanded = push(shared, 30)
let map = {false: "bool", 0: "int", null: "empty", key: "text"}
map[0.0] = "updated"
let computed = "dynamic"
let dynamic_map = {(computed): 2}
let values = [len(shared), len(map), keys(map), min(expanded), max(1, 9, 3),
    abs(-4.5), range(5, -1, -2), str(true), "abc"[-1], map[false], map[0],
    dynamic_map["dynamic"], [1] + [2], "left" + "right"]
print("result", values[0], null)
""").run()
        self.assertIsNone(timeline.error)
        self.assertEqual(timeline.ticks[-1].snapshot.variables["values"], (
            2, 4, (False, 0, None, "key"), 10, 9, 4.5, (5, 3, 1),
            "true", "c", "bool", "updated", 2, (1, 2), "leftright",
        ))
        self.assertEqual([line for tick in timeline.ticks for line in tick.output], ["result 2 null"])

    def test_logic_and_assertion_message_are_lazy(self):
        timeline = self.make_vm("""
let x = false and missing()
let y = true or missing()
let z = not 1 == 2 and 2 + 3 * 4 == 14
assert x == false and y and z, missing()
if false { missing() } elif z { emit "matched" z } else { missing() }
""").run()
        self.assertIsNone(timeline.error)
        self.assertEqual(timeline.ticks[-1].events[0].name, "matched")
        self.assertEqual(timeline.ticks[-1].events[0].value, True)
        self.assertIn("elif [true]", [tick.summary for tick in timeline.ticks])

    def test_recursion_scoping_and_implicit_return(self):
        timeline = self.make_vm("""
let calls = 0
let n = "global"
fn product(n) {
    calls = calls + 1
    if n <= 1 { return 1 }
    return n * product(n - 1)
}
fn side_effect() { emit "seen" calls }
let result = product(5)
let empty = side_effect()
""").run()
        self.assertIsNone(timeline.error)
        self.assertEqual(timeline.ticks[-1].snapshot.variables, {
            "calls": 5, "n": "global", "result": 120, "empty": None,
        })
        self.assertEqual(max(tick.call_depth for tick in timeline.ticks), 5)
        self.assertTrue(any(tick.summary == "implicit return from side_effect" for tick in timeline.ticks))
        self.assertTrue(any(
            change.scope.startswith("product#") and change.name == "n" and change.after is MISSING
            for tick in timeline.ticks for change in tick.changes
        ))

    def test_branch_resumes_partially_evaluated_nested_call(self):
        vm = self.make_vm("""
let seed = 2
fn inner(n) {
    let bonus = n
    return bonus
}
fn outer(x) {
    return x + inner(x)
}
let total = 10 + outer(seed) * 2
emit "total" total
""")
        main = vm.run()
        selected = next(tick for tick in main.ticks if tick.summary == "let bonus")
        self.assertEqual(selected.call_depth, 2)
        self.assertEqual(selected.snapshot.frame.caller.locals["x"], 2)
        self.assertIsNotNone(selected.snapshot.operands)
        fork = vm.fork(main, "larger", selected.number, "bonus", "9")
        self.assertIsNone(fork.error)
        self.assertIs(fork.ticks[selected.number], selected)
        self.assertEqual(main.ticks[-1].snapshot.variables["total"], 18)
        self.assertEqual(fork.ticks[-1].snapshot.variables["total"], 32)
        edit = fork.ticks[selected.number + 1]
        self.assertEqual(edit.changes[0].scope, f"inner#{selected.snapshot.frame.id}")
        self.assertEqual(edit.changes[0].before, 2)
        self.assertEqual(edit.changes[0].after, 9)
        self.assertEqual(fork.ticks[-1].events[0].value, 32)
        nested = vm.fork(fork, "again", edit.number, "bonus", "0")
        self.assertEqual(nested.parent, "larger")
        self.assertEqual(nested.ticks[-1].snapshot.variables["total"], 14)

    def test_every_checkpoint_can_replay_to_the_same_outcome(self):
        vm = self.make_vm("""
let seed = 3
fn calc(x) {
    if x > 1 { return x + calc(x - 1) }
    return x
}
let total = calc(seed)
print(total)
emit "finished" total
""")
        main = vm.run()
        for checkpoint in main.ticks:
            with self.subTest(checkpoint=checkpoint.number):
                fork = vm.fork(main, "replay", checkpoint.number, "seed", "3")
                self.assertIsNone(fork.error)
                self.assertEqual(fork.ticks[-1].snapshot.variables, main.ticks[-1].snapshot.variables)
                self.assertEqual(
                    [event for tick in fork.ticks for event in tick.events],
                    [event for tick in main.ticks for event in tick.events],
                )
                self.assertEqual([line for tick in fork.ticks for line in tick.output], ["6"])

    def test_branch_keeps_decisions_made_before_checkpoint(self):
        vm = self.make_vm('let open = true\nif open { emit "already-entered" open }')
        main = vm.run()
        point = next(tick.number for tick in main.ticks if tick.summary == "if [true]")
        fork = vm.fork(main, "closed", point, "open", "false")
        self.assertEqual(fork.ticks[-1].events[0].name, "already-entered")
        self.assertIs(fork.ticks[-1].events[0].value, False)

    def test_branch_validation_and_initial_and_final_edits(self):
        vm = self.make_vm("let x = injected")
        main = vm.run()
        initial = vm.fork(main, "seed", 0, "injected", '[{"x": -2}, false, null]')
        self.assertEqual(format_value(initial.ticks[-1].snapshot.variables["x"]), '[{"x": -2}, false, null]')
        end = len(initial.ticks) - 1
        final = vm.fork(initial, "final", end, "x", "9")
        self.assertEqual(len(final.ticks), len(initial.ticks) + 1)
        self.assertEqual(final.ticks[-1].snapshot.variables["x"], 9)
        with self.assertRaisesRegex(ValueError, "tick must be between"):
            vm.fork(main, "bad", -1, "x", "2")
        with self.assertRaisesRegex(ValueError, "invalid variable name"):
            vm.fork(main, "bad", 0, "true", "2")
        with self.assertRaisesRegex(LanguageError, "must be literals"):
            vm.fork(main, "bad", 0, "x", "print(1)")

    def test_fault_tick_and_recovery_retry_the_failed_instruction(self):
        vm = self.make_vm('let divisor = 0\nlet x = 9 / divisor\nemit "ratio" x')
        main = vm.run()
        fault = main.ticks[-1]
        self.assertIn("line 2, column 11: division by zero", fault.error)
        self.assertIs(fault.snapshot, main.ticks[-2].snapshot)
        self.assertEqual(fault.changes, ())
        fork = vm.fork(main, "fixed", fault.number, "divisor", "3")
        self.assertIsNone(fork.error)
        self.assertEqual(fork.ticks[-1].events[0].value, 3.0)
        self.assertIsNotNone(main.error)

    def test_tick_budget_covers_empty_loops_recursion_and_exact_completion(self):
        timeline = self.make_vm("while true {}", max_ticks=4).run()
        self.assertEqual(len(timeline.ticks), 6)
        self.assertIn("maximum tick count", timeline.error)
        self.assertTrue(all(tick.summary == "while [true]" for tick in timeline.ticks[1:-1]))
        recurse = self.make_vm("fn dive() { return dive() }\ndive()", max_ticks=1_500).run()
        self.assertIn("maximum tick count", recurse.error)
        self.assertGreater(recurse.ticks[-1].call_depth, 1_000)
        exact = self.make_vm("if true { let x = 1 }", max_ticks=2).run()
        self.assertIsNone(exact.error)
        vm = self.make_vm("let run = true\nwhile run {}", max_ticks=4)
        main = vm.run()
        fork = vm.fork(main, "stop", len(main.ticks) - 1, "run", "false")
        self.assertIsNone(fork.error)

    def test_runtime_error_diagnostics(self):
        examples = (
            ('assert false, "wrong"', "assertion failed: wrong"),
            ("let x = [1]\nx[2] = 9", "index 2 is out of range"),
            ('let x = {}\nx["a"]["b"] = 9', 'map has no key "a"'),
            ("unknown = 1", "declare it with let"),
            ("missing()", "undefined function"),
            ("fn f(x) {}\nf()", "f expects 1 argument(s), got 0"),
            ("let x = range(0, 5, 0)", "arg 3 must not be zero"),
            ("let x = 1e308 * 10", "numeric result must be finite"),
            ("let x = true + 1", "expected a number"),
        )
        for source, message in examples:
            with self.subTest(source=source):
                error = self.make_vm(source).run().error
                self.assertIn(message, error)
                self.assertRegex(error, r"^line [0-9]+, column [0-9]+:")

    def test_runtime_created_deep_values_can_be_formatted_and_compared(self):
        vm = self.make_vm("""
let i = 0
let a = 0
let b = 0
while i < 1050 {
    a = [a]
    b = [b]
    i = i + 1
}
assert a == b, "equivalent lists"
""")
        timeline = vm.run()
        self.assertIsNone(timeline.error)
        value = timeline.ticks[-1].snapshot.variables["a"]
        self.assertEqual(format_value(value), "[" * 1050 + "0" + "]" * 1050)

    def test_provenance_distinguishes_missing_null_int_float_and_bool(self):
        timeline = self.make_vm("let x = null\nx = 1\nx = 1.0\nx = true\nx = true").run()
        changes = [change for tick in timeline.ticks for change in tick.changes]
        self.assertEqual([(format_value(c.before), format_value(c.after)) for c in changes], [
            ("<unset>", "null"), ("null", "1"), ("1", "1.0"), ("1.0", "true"),
        ])
        diff = diff_bindings(timeline.ticks[2].snapshot.variables, timeline.ticks[3].snapshot.variables)
        self.assertEqual(len(diff), 1)


if __name__ == "__main__":
    unittest.main()
