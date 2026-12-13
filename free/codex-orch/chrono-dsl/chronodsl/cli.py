"""Command-line entry points for running, tracing, and debugging scripts."""

import argparse
from pathlib import Path
import sys

from . import __version__
from .debugger import COMMAND_ERRORS, Debugger, describe_change, describe_tick
from .html_export import export_html
from .vm import DEFAULT_MAX_TICKS, VM, compile_source, format_value


DEMO_SCRIPT = Path(__file__).resolve().parent.parent / "examples" / "auction_house.cdsl"


def _positive(text):
    try:
        value = int(text)
    except ValueError:
        raise argparse.ArgumentTypeError("expected a positive integer") from None
    if value < 1:
        raise argparse.ArgumentTypeError("expected a positive integer")
    return value


def _parser():
    parser = argparse.ArgumentParser(prog="chronodsl", description=__doc__)
    parser.add_argument("--version", action="version", version=f"ChronoDSL {__version__}")
    commands = parser.add_subparsers(dest="mode", required=True)
    descriptions = {
        "run": "execute a script and print its output",
        "trace": "show every recorded tick",
        "debug": "explore a timeline interactively or from a command script",
        "export-html": "write an offline trace inspector",
        "demo": "fork the bundled auction and export both outcomes",
    }
    for name, description in descriptions.items():
        command = commands.add_parser(name, help=description, description=description)
        command.add_argument(
            "--max-ticks", type=_positive, default=DEFAULT_MAX_TICKS,
            help=f"execution tick budget per run or fork (default: {DEFAULT_MAX_TICKS})",
        )
        if name != "demo":
            command.add_argument("script", type=Path, help="UTF-8 ChronoDSL source file")
        if name in ("export-html", "demo"):
            command.add_argument("destination", nargs="?", type=Path, metavar="OUTPUT")
            command.add_argument("-o", "--output", type=Path, help="path for the self-contained HTML report")
        if name == "debug":
            input_mode = command.add_mutually_exclusive_group()
            input_mode.add_argument(
                "-c", "--command", "--commands", action="append", metavar="COMMAND",
                help="execute a debugger command (repeatable)",
            )
            input_mode.add_argument("--command-file", type=Path, help="read one command per line from a UTF-8 file")
        if name == "export-html":
            command.add_argument(
                "--branch", action="append", nargs=3, metavar=("NAME", "TICK", "VAR=VALUE"),
                help="also export a counterfactual fork of main (repeatable)",
            )
    return parser


def _run(vm, mode, stdout, stderr):
    timeline = vm.run()
    for tick in timeline.ticks:
        if mode == "trace":
            print(describe_tick(tick), file=stdout)
            for change in tick.changes:
                print(f"  {describe_change(change, scoped=True)}", file=stdout)
            for event in tick.events:
                print(f"  event {format_value(event.name)} {format_value(event.value)}", file=stdout)
            for line in tick.output:
                print(f"  output {format_value(line)}", file=stdout)
        else:
            for line in tick.output:
                print(line, file=stdout)
    if timeline.error:
        if mode == "run":
            print(f"{vm.program.name}: {timeline.error}", file=stderr)
        return 1
    return 0


def _issue_command(session, command, stdout, stderr):
    try:
        result = session.command(command)
    except COMMAND_ERRORS as error:
        print(f"Debugger error: {error}", file=stderr)
        return False
    if result:
        print(result, file=stdout)
    return True


def _debug(session, arguments, stdin, stdout, stderr):
    lines = arguments.command
    if arguments.command_file:
        lines = arguments.command_file.read_text(encoding="utf-8-sig").splitlines()
    if lines is None and not stdin.isatty():
        lines = stdin
    if lines is not None:
        success = True
        for line in lines:
            if not _issue_command(session, line, stdout, stderr):
                success = False
            if session.closed:
                break
        return 0 if success else 1

    print("ChronoDSL debugger. Enter help for commands.", file=stdout)
    print(session.command("goto 0"), file=stdout)
    while not session.closed:
        try:
            print(f"{session.active}@{session.cursor}> ", end="", file=stdout, flush=True)
            line = stdin.readline()
        except KeyboardInterrupt:
            print(file=stdout)
            return 130
        if not line:
            print(file=stdout)
            break
        _issue_command(session, line, stdout, stderr)
    return 0


def _report(session, output, stdout, stderr):
    path = export_html(session.vm.program, session.timelines, output)
    print(f"Report written to {path}", file=stdout)
    failed = False
    for name, timeline in session.timelines.items():
        if timeline.error:
            print(f"{name}: {timeline.error}", file=stderr)
            failed = True
    return int(failed)


def _demo(session, output, stdout, stderr):
    setup = next((
        tick.number for tick in session.timeline.ticks
        if any(change.name == "nova_budget" for change in tick.changes)
    ), None)
    if setup is not None:
        print(session.command(f"branch nova-funded {setup} nova_budget=95"), file=stdout)
        print(session.command("compare main nova-funded"), file=stdout)
    return _report(session, output, stdout, stderr)


def main(argv=None, *, stdin=None, stdout=None, stderr=None):
    stdin = sys.stdin if stdin is None else stdin
    stdout = sys.stdout if stdout is None else stdout
    stderr = sys.stderr if stderr is None else stderr
    parser = _parser()
    arguments = parser.parse_args(argv)
    mode = arguments.mode
    output = None
    if mode in ("demo", "export-html"):
        if arguments.destination and arguments.output:
            parser.error("give the output path once")
        output = arguments.output or arguments.destination
        if output is None:
            if mode == "export-html":
                parser.error("export-html requires an output path")
            output = Path("chrono-demo.html")

    script = DEMO_SCRIPT if mode == "demo" else arguments.script
    try:
        source_name = "examples/auction_house.cdsl" if mode == "demo" else script.name
        program = compile_source(script.read_text(encoding="utf-8-sig"), source_name)
        vm = VM(program, max_ticks=arguments.max_ticks)
        if mode in ("run", "trace"):
            return _run(vm, mode, stdout, stderr)
        session = Debugger(vm)
        if mode == "debug":
            return _debug(session, arguments, stdin, stdout, stderr)
        if mode == "demo":
            return _demo(session, output, stdout, stderr)
        for name, tick, assignment in arguments.branch or ():
            session.add_branch(name, int(tick), assignment)
        return _report(session, output, stdout, stderr)
    except COMMAND_ERRORS as error:
        print(f"{script}: {error}", file=stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
