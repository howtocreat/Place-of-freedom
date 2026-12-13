from contextlib import contextmanager
from html.parser import HTMLParser
from io import StringIO
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT))

from chronodsl.cli import main
from chronodsl.debugger import Debugger
from chronodsl.html_export import render_html
from chronodsl.vm import VM, compile_source


SOURCE = """\
let price = 20
let buyer = null
if price < 30 {
    buyer = "Mira Moon"
} else {
    buyer = "Rook"
}
emit "sale" {buyer: buyer, price: price}
print(buyer)
"""


@contextmanager
def workspace_temp():
    with TemporaryDirectory(prefix="chrono-test-", dir=PROJECT / "tests") as name:
        yield Path(name)


class _ReportParser(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.tags = []
        self.reading_payload = False
        self.payload = ""
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        self.reading_payload = tag == "script" and attrs.get("id") == "report-data"

    def handle_endtag(self, tag):
        if tag == "script":
            self.reading_payload = False

    def handle_data(self, data):
        if self.reading_payload:
            self.payload += data

    @property
    def report(self):
        return json.loads(self.payload)


class DebuggerTests(unittest.TestCase):
    def setUp(self):
        self.session = Debugger(VM(compile_source(SOURCE, "auction.cdsl")))
        self.command = self.session.command

    def test_navigation_breakpoints_and_event_cursor(self):
        self.assertIn("tick 0", self.command("goto 0"))
        self.assertIn("No visible variables", self.command("vars"))
        self.assertIn("tick 2", self.command("step 2"))
        self.assertIn("buyer = null", self.command("vars"))
        self.assertIn("tick 1", self.command("back"))
        self.assertIn("No events", self.command("events"))
        self.assertIn("Breakpoint at line 4", self.command("break 4"))
        self.assertIn("line 4", self.command("continue"))
        self.assertIn("Mira Moon", self.command("vars"))
        self.assertIn("No events", self.command("events"))
        self.command("continue")
        self.assertIn('"sale" {"buyer": "Mira Moon", "price": 20}', self.command("events"))
        self.assertIn("tick 0", self.command("back 100"))
        self.assertIn("price: <unset> -> 20", self.command("diff 0 1"))
        self.assertEqual(self.command("diff 1 1"), "No variable differences")

    def test_why_branch_comparison_and_switching(self):
        self.assertIn("branch <name> <tick> <var>=<value>", self.command("help"))
        self.command("step")
        self.assertIn("tick 1 | line 1 | price [global]: <unset> -> 20", self.command("why price"))
        result = self.command("branch high 1 price = 35")
        self.assertIn("main@1", result)
        self.assertEqual(self.session.active, "main")
        comparison = self.command("compare main high")
        self.assertIn('buyer: "Mira Moon" -> "Rook"', comparison)
        self.assertIn('"sale" {"buyer": "Rook", "price": 35}', comparison)
        self.assertIn("Printed output", comparison)
        self.assertIn("tick 2", self.command("use high"))
        self.assertIn("Fork main@1: set price | price [global]: 20 -> 35", self.command("why price"))
        self.command('branch renamed 2 label="Rare = Moon"')
        self.assertIn("forked from high@2", self.command("branches"))
        self.command("use renamed")
        self.assertIn('label = "Rare = Moon"', self.command("vars"))
        self.assertIn("tick 1", self.command("use main"))
        self.assertIn("No changes to 'label'", self.command("why label"))

    def test_bad_commands_leave_the_cursor_and_branches_intact(self):
        for command in (
            "goto -1", "step 0", "back -1", "continue extra",
            "diff 0 300", "break 0", "use lost", "compare main missing",
            "branch main 0 x=1", "branch !bad 0 x=1", "branch bad 0 x",
            "branch past 999 x=1", "export-html", "sprint",
        ):
            with self.subTest(command=command):
                with self.assertRaises(ValueError):
                    self.command(command)
        self.assertEqual(self.session.cursor, 0)
        self.assertEqual(list(self.session.timelines), ["main"])

    def test_source_line_numbers_match_the_lexer(self):
        session = Debugger(VM(compile_source('# \u2028 stays in this comment\r\nlet x = 1\r\n')))
        session.command("break 2")
        self.assertIn("line 2", session.command("continue"))
        data = _ReportParser(render_html(session.vm.program, session.timelines)).report
        self.assertEqual(data["source"][1], "let x = 1")


class HtmlTests(unittest.TestCase):
    def test_report_round_trip_includes_branches_checkpoints_events_and_output(self):
        session = Debugger(VM(compile_source(SOURCE, "auction.cdsl")))
        session.command("branch high 1 price=35")
        with workspace_temp() as directory:
            output = directory / "nested report" / "timeline.html"
            self.assertIn("Report written to", session.command(f'export-html "{output}"'))
            markup = output.read_text(encoding="utf-8")
        parsed = _ReportParser(markup)
        data = parsed.report
        self.assertEqual(data["name"], "auction.cdsl")
        main_branch, high_branch = data["branches"]
        self.assertEqual(high_branch["parent"], "main")
        self.assertEqual(high_branch["forkTick"], 1)
        self.assertEqual(main_branch["ticks"][:2], high_branch["ticks"][:2])
        main_end = data["ticks"][main_branch["ticks"][-1]]
        high_end = data["ticks"][high_branch["ticks"][-1]]
        self.assertEqual(main_end["variables"]["buyer"], '"Mira Moon"')
        self.assertEqual(high_end["variables"]["buyer"], '"Rook"')
        all_high = [data["ticks"][record] for record in high_branch["ticks"]]
        self.assertIn(["price", "global", "20", "35"], all_high[2]["changes"])
        self.assertIn(["sale", '{"buyer": "Rook", "price": 35}'], [
            event for tick in all_high for event in tick["events"]
        ])
        self.assertTrue(any(tick["output"] == ["Rook"] for tick in all_high))
        self.assertTrue({"source", "scrubber", "changes", "events", "left", "right", "comparison"}.issubset(
            attrs.get("id") for _, attrs in parsed.tags
        ))
        self.assertFalse(any(tag == "script" and "src" in attrs for tag, attrs in parsed.tags))
        self.assertFalse(any(tag == "link" for tag, _ in parsed.tags))

    def test_markup_in_source_and_values_is_embedded_as_inert_data(self):
        bait = "</script><img src=x onerror=alert(1)>"
        script = f'let __proto__ = "{bait}"\nemit "{bait}" __proto__'
        session = Debugger(VM(compile_source(script, bait)))
        markup = render_html(session.vm.program, session.timelines)
        parsed = _ReportParser(markup)
        self.assertNotIn(bait, markup)
        self.assertNotIn("img", [tag for tag, _ in parsed.tags])
        data = parsed.report
        self.assertEqual(data["name"], bait)
        self.assertEqual(data["ticks"][-1]["events"], [[bait, json.dumps(bait)]])
        self.assertEqual(data["ticks"][-1]["variables"]["__proto__"], json.dumps(bait))


class CLITests(unittest.TestCase):
    def invoke(self, *args, stdin=None):
        stdout, stderr = StringIO(), StringIO()
        status = main(list(map(str, args)), stdin=stdin or StringIO(), stdout=stdout, stderr=stderr)
        return status, stdout.getvalue(), stderr.getvalue()

    def test_direct_entry_point_and_examples(self):
        result = subprocess.run(
            [sys.executable, "-B", str(PROJECT / "run.py"), "run", str(PROJECT / "examples" / "auction_house.cdsl")],
            cwd=PROJECT, text=True, capture_output=True, check=True,
        )
        self.assertIn("Clockwork Moon SOLD Rook at 70 credits", result.stdout)
        self.assertFalse(result.stderr)
        expected = {
            "dungeon_turn": "vault unlocked after 4 turns",
            "bubble_trace": "Manifest: [1, 2, 2, 5, 7, 9] | swaps: 11",
            "traffic_controller": 'Signal history: ["CARS", "CARS", "AMBER", "WALK", "ALL_RED"',
        }
        for name, text in expected.items():
            with self.subTest(example=name):
                status, output, errors = self.invoke("run", PROJECT / "examples" / f"{name}.cdsl")
                self.assertEqual(status, 0, errors)
                self.assertIn(text, output)

    def test_batch_commands_from_flags_files_and_stdin(self):
        script = PROJECT / "examples" / "auction_house.cdsl"
        status, output, errors = self.invoke("debug", script, "-c", "step 2", "-c", "why nova_budget")
        self.assertEqual(status, 0, errors)
        self.assertIn("nova_budget [global]: <unset> -> 67", output)
        with workspace_temp() as directory:
            commands = directory / "commands.txt"
            commands.write_text("# session\nstep 2\nbranch funded 2 nova_budget=95\ncompare main funded\n", encoding="utf-8")
            status, output, errors = self.invoke("debug", script, "--command-file", commands)
            self.assertEqual(status, 0, errors)
            self.assertIn("winner\": \"Nova\"", output)
        status, output, errors = self.invoke(
            "debug", script, stdin=StringIO("step\nbogus\nvars\nquit\nunknown\n"),
        )
        self.assertEqual(status, 1)
        self.assertIn("reserve = 20", output)
        self.assertIn("unknown command 'bogus'", errors)
        self.assertNotIn("unknown command 'unknown'", errors)

    def test_interactive_loop(self):
        class Terminal(StringIO):
            def isatty(self):
                return True

        script = PROJECT / "examples" / "auction_house.cdsl"
        status, output, errors = self.invoke("debug", script, stdin=Terminal("step 1\nvars\nquit\n"))
        self.assertEqual(status, 0, errors)
        self.assertIn("main@0> ", output)
        self.assertIn("main@1> ", output)
        self.assertIn("reserve = 20", output)

    def test_trace_fault_exit_and_fault_export(self):
        with workspace_temp() as directory:
            script = directory / "fault.cdsl"
            script.write_text('let budget = 1\nprint("start")\nassert budget > 2, "low budget"', encoding="utf-8")
            status, output, errors = self.invoke("run", script)
            self.assertEqual((status, output), (1, "start\n"))
            self.assertIn("line 3, column 1: assertion failed: low budget", errors)
            status, output, _ = self.invoke("trace", script)
            self.assertEqual(status, 1)
            self.assertIn('output "start"', output)
            self.assertIn("budget [global]: <unset> -> 1", output)
            self.assertIn("runtime error", output)
            report = directory / "fault.html"
            status, _, errors = self.invoke("export-html", script, report)
            self.assertEqual(status, 1)
            self.assertIn("assertion failed", errors)
            data = _ReportParser(report.read_text(encoding="utf-8")).report
            self.assertIn("low budget", data["ticks"][-1]["error"])

    def test_demo_and_direct_branch_export(self):
        with workspace_temp() as directory:
            demo = directory / "demo.html"
            status, output, errors = self.invoke("demo", "--output", demo)
            self.assertEqual(status, 0, errors)
            self.assertIn('"winner": "Rook"', output)
            self.assertIn('"winner": "Nova"', output)
            parsed = _ReportParser(demo.read_text(encoding="utf-8")).report
            self.assertEqual([branch["name"] for branch in parsed["branches"]], ["main", "nova-funded"])

            report = directory / "branches.html"
            script = PROJECT / "examples" / "auction_house.cdsl"
            status, _, errors = self.invoke("export-html", script, report, "--branch", "funded", "2", "nova_budget=95")
            self.assertEqual(status, 0, errors)
            parsed = _ReportParser(report.read_text(encoding="utf-8")).report
            self.assertEqual(parsed["branches"][1]["name"], "funded")

    def test_demo_with_a_budget_too_small_to_reach_the_fork(self):
        with workspace_temp() as directory:
            report = directory / "limited.html"
            status, _, errors = self.invoke("demo", report, "--max-ticks", 1)
            self.assertEqual(status, 1)
            self.assertIn("maximum tick count", errors)
            self.assertTrue(report.is_file())


if __name__ == "__main__":
    unittest.main()
