"""Debugger commands shared by the REPL and batch scripts."""

import re

from .html_export import export_html
from .lexer import LanguageError
from .vm import VM, diff_bindings, format_value


HELP = """\
step [n]                         Move forward n ticks
back [n]                         Move back n ticks
goto <tick>                       Jump to a checkpoint
continue                          Advance to the next breakpoint or end
break <line>                      Add a source-line breakpoint
vars                              Show visible variables at the cursor
events                            Show events through the cursor
diff <tickA> <tickB>               Compare visible variables on this timeline
why <var>                         Show changes to a variable through the cursor
branch <name> <tick> <var>=<value>  Fork a checkpoint on the active timeline
use <name>                        Switch timelines
branches                          List recorded timelines
compare <branchA> <branchB>       Compare terminal states, events, and output
export-html <output.html>         Save the whole session as an offline report
help                              Show these commands
quit                              End the debugger\
"""
BRANCH_NAME = re.compile(r"[A-Za-z_][A-Za-z_0-9-]*")
COMMAND_ERRORS = (ValueError, LanguageError, OSError)


def describe_tick(tick):
    where = f"line {tick.line}, column {tick.location.column}" if tick.location else "checkpoint"
    text = f"tick {tick.number} | {where} | depth {tick.call_depth} | {tick.summary}"
    return f"{text}\n  {tick.error}" if tick.error else text


def describe_change(change, *, scoped=False):
    scope = f" [{change.scope}]" if scoped else ""
    return f"{change.name}{scope}: {format_value(change.before)} -> {format_value(change.after)}"


def events_through(timeline, number):
    for tick in timeline.ticks[:number + 1]:
        for event in tick.events:
            yield tick.number, event


def _describe_event(number, event):
    return f"tick {number} | {format_value(event.name)} {format_value(event.value)}"


def _arguments(rest, count, usage):
    parts = rest.split()
    if len(parts) != count:
        raise ValueError(f"usage: {usage}")
    return parts


class Debugger:
    def __init__(self, vm: VM):
        self.vm = vm
        self.timelines = {"main": vm.run()}
        self.active = "main"
        self.cursors = {"main": 0}
        self.breakpoints = set()
        self.closed = False

    @property
    def timeline(self):
        return self.timelines[self.active]

    @property
    def cursor(self):
        return self.cursors[self.active]

    def _get(self, name):
        if name not in self.timelines:
            raise ValueError(f"unknown timeline {name!r}")
        return self.timelines[name]

    def _position(self, number):
        end = len(self.timeline.ticks) - 1
        if not 0 <= number <= end:
            raise ValueError(f"tick must be between 0 and {end}")
        self.cursors[self.active] = number
        return f"{self.active} | {describe_tick(self.timeline.ticks[number])}"

    def add_branch(self, name, tick, assignment):
        if not BRANCH_NAME.fullmatch(name):
            raise ValueError("branch name must start with a letter or underscore")
        if name in self.timelines:
            raise ValueError(f"timeline {name!r} already exists")
        variable, equals, literal = assignment.partition("=")
        if not equals or not variable.strip() or not literal.strip():
            raise ValueError("branch edit requires <var>=<value>")
        timeline = self.vm.fork(self.timeline, name, tick, variable.strip(), literal)
        self.timelines[name] = timeline
        self.cursors[name] = tick + 1
        return timeline

    def compare(self, left_name, right_name):
        left, right = self._get(left_name), self._get(right_name)
        left_end, right_end = left.ticks[-1], right.ticks[-1]
        lines = [f"{left.name} (tick {left_end.number}) -> {right.name} (tick {right_end.number})"]
        for timeline in (left, right):
            lines.append(f"  {timeline.name}: {timeline.error or 'completed'}")
        changes = diff_bindings(left_end.snapshot.variables, right_end.snapshot.variables)
        lines.append("Final variables")
        lines.extend(f"  {describe_change(change)}" for change in changes)
        if not changes:
            lines.append("  No differences")
        lines.append("Event streams")
        left_events = list(events_through(left, left_end.number))
        right_events = list(events_through(right, right_end.number))
        streams = [
            [f"{format_value(event.name)} {format_value(event.value)}" for _, event in events]
            for events in (left_events, right_events)
        ]
        if streams[0] == streams[1]:
            lines.append(f"  Same {len(left_events)} event(s)")
        else:
            for timeline, events in ((left, left_events), (right, right_events)):
                lines.append(f"  {timeline.name} ({len(events)})")
                lines.extend(f"    {_describe_event(number, event)}" for number, event in events)
        lines.append("Printed output")
        outputs = [tuple(line for tick in timeline.ticks for line in tick.output) for timeline in (left, right)]
        if outputs[0] == outputs[1]:
            lines.append(f"  Same {len(outputs[0])} line(s)")
        else:
            for timeline, output in zip((left, right), outputs):
                lines.append(f"  {timeline.name} ({len(output)})")
                lines.extend(f"    {format_value(line)}" for line in output)
        return "\n".join(lines)

    def command(self, line):
        """Execute one command and return its display text."""
        parts = line.strip().split(maxsplit=1)
        if not parts or parts[0].startswith("#"):
            return ""
        command, rest = parts[0], parts[1] if len(parts) == 2 else ""
        end = len(self.timeline.ticks) - 1
        ticks = self.timeline.ticks
        if command in ("continue", "vars", "events", "branches", "help", "quit"):
            _arguments(rest, 0, command)
        match command:
            case "step" | "back":
                (count,) = _arguments(rest or "1", 1, f"{command} [n]")
                count = int(count)
                if count < 1:
                    raise ValueError("step count must be positive")
                destination = min(end, self.cursor + count) if command == "step" else max(0, self.cursor - count)
                return self._position(destination)
            case "goto":
                (number,) = _arguments(rest, 1, "goto <tick>")
                return self._position(int(number))
            case "continue":
                for tick in ticks[self.cursor + 1:]:
                    if tick.line in self.breakpoints:
                        return self._position(tick.number)
                return self._position(end)
            case "break":
                (line_number,) = _arguments(rest, 1, "break <line>")
                line_number = int(line_number)
                if not 1 <= line_number <= len(self.vm.program.source_lines):
                    raise ValueError("breakpoint must name an existing source line")
                self.breakpoints.add(line_number)
                return f"Breakpoint at line {line_number}"
            case "vars":
                variables = ticks[self.cursor].snapshot.variables
                return "\n".join(
                    f"{name} = {format_value(value)}" for name, value in sorted(variables.items())
                ) or "No visible variables"
            case "events":
                return "\n".join(
                    _describe_event(number, event) for number, event in events_through(self.timeline, self.cursor)
                ) or "No events through this tick"
            case "diff":
                left, right = map(int, _arguments(rest, 2, "diff <tickA> <tickB>"))
                if not (0 <= left <= end and 0 <= right <= end):
                    raise ValueError(f"ticks must be between 0 and {end}")
                changes = diff_bindings(ticks[left].snapshot.variables, ticks[right].snapshot.variables)
                return "\n".join(map(describe_change, changes)) or "No variable differences"
            case "why":
                (name,) = _arguments(rest, 1, "why <var>")
                history = []
                for tick in ticks[:self.cursor + 1]:
                    where = f"line {tick.line}" if tick.line else tick.summary
                    history.extend(
                        f"tick {tick.number} | {where} | {describe_change(change, scoped=True)}"
                        for change in tick.changes if change.name == name
                    )
                return "\n".join(history) or f"No changes to {name!r} through this tick"
            case "branch":
                parts = rest.split(maxsplit=2)
                if len(parts) != 3:
                    raise ValueError("usage: branch <name> <tick> <var>=<value>")
                name, tick, assignment = parts
                timeline = self.add_branch(name, int(tick), assignment)
                outcome = timeline.error or "completed"
                return f"{name} forked from {self.active}@{tick}, ending at tick {len(timeline.ticks) - 1} | {outcome}"
            case "use":
                (name,) = _arguments(rest, 1, "use <name>")
                self._get(name)
                self.active = name
                return self._position(self.cursor)
            case "branches":
                return "\n".join(
                    f"{'*' if name == self.active else ' '} {name} | tick {len(timeline.ticks) - 1}"
                    + (f" | forked from {timeline.parent}@{timeline.fork_tick}" if timeline.parent else "")
                    for name, timeline in self.timelines.items()
                )
            case "compare":
                left, right = _arguments(rest, 2, "compare <branchA> <branchB>")
                return self.compare(left, right)
            case "export-html":
                if len(rest) >= 2 and rest[0] == rest[-1] and rest[0] in "'\"":
                    rest = rest[1:-1]
                if not rest.strip():
                    raise ValueError("usage: export-html <output.html>")
                output = export_html(self.vm.program, self.timelines, rest)
                return f"Report written to {output}"
            case "help":
                return HELP
            case "quit":
                self.closed = True
                return ""
            case _:
                raise ValueError(f"unknown command {command!r}; enter help for commands")
