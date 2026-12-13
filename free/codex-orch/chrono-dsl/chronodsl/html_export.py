"""Export a self-contained, interactive HTML trace report."""

from collections.abc import Mapping
import json
from pathlib import Path

from .vm import Program, Timeline, format_value


def _tick_data(tick):
    return {
        "number": tick.number,
        "line": tick.line,
        "column": tick.location.column if tick.location else None,
        "summary": tick.summary,
        "depth": tick.call_depth,
        "frame": tick.snapshot.frame.function if tick.snapshot.frame else None,
        "variables": {name: format_value(value) for name, value in tick.snapshot.variables.items()},
        "changes": [
            [change.name, change.scope, format_value(change.before), format_value(change.after)]
            for change in tick.changes
        ],
        "events": [[event.name, format_value(event.value)] for event in tick.events],
        "output": tick.output,
        "error": tick.error,
    }


def render_html(program: Program, timelines: Mapping[str, Timeline]) -> str:
    if not timelines:
        raise ValueError("a report needs at least one timeline")
    records = []
    record_ids = {}
    branches = []
    for name, timeline in timelines.items():
        indexes = []
        for tick in timeline.ticks:
            identity = id(tick)
            if identity not in record_ids:
                record_ids[identity] = len(records)
                records.append(_tick_data(tick))
            indexes.append(record_ids[identity])
        branches.append({
            "name": name,
            "parent": timeline.parent,
            "forkTick": timeline.fork_tick,
            "ticks": indexes,
        })
    data = {"name": program.name, "source": program.source_lines, "ticks": records, "branches": branches}
    payload = json.dumps(data, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    # A literal '<' could close the inert JSON script element before JSON.parse runs.
    payload = payload.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    return PAGE.replace("__REPORT_DATA__", payload, 1)


def export_html(program: Program, timelines: Mapping[str, Timeline], output: str | Path) -> Path:
    path = Path(output)
    html = render_html(program, timelines)
    destination = path.absolute()
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(html, encoding="utf-8")
    return path


PAGE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>ChronoDSL · Timeline Inspector</title>
<style>
:root {
  color-scheme: dark;
  --bg: #0d131c;
  --panel: #141e2b;
  --inset: #101824;
  --line: #2b3949;
  --text: #e8eef5;
  --muted: #a5b4c6;
  --amber: #ffcc7f;
  --mint: #89e2c9;
  --danger: #ff9c9e;
  --mono: ui-monospace, "Cascadia Code", Consolas, monospace;
  font: 15px/1.5 system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; }
main { max-width: 1450px; margin: auto; padding: 36px clamp(16px, 4vw, 60px) 54px; }
header { display: flex; gap: 18px; justify-content: space-between; align-items: end; margin-bottom: 24px; }
h1, h2, h3, p { margin: 0; }
h1 { font-size: clamp(1.8rem, 4.5vw, 3.1rem); line-height: 1.06; letter-spacing: -.045em; }
h2 { font-size: 1.03rem; font-weight: 680; }
h3 { font-size: .92rem; font-weight: 650; color: var(--muted); }
.brand { font: 700 .79rem var(--mono); color: var(--mint); margin-bottom: 8px; }
.source-name { color: var(--muted); font: .8rem var(--mono); overflow-wrap: anywhere; text-align: right; }
.panel, .toolbar { border: 1px solid var(--line); background: var(--panel); border-radius: 12px; min-width: 0; }
.toolbar { padding: 13px 16px; display: flex; flex-wrap: wrap; gap: 14px; align-items: end; }
.field { display: grid; gap: 4px; min-width: 0; }
.field > span { color: var(--muted); font-size: .78rem; }
button, select, input[type=number] {
  font: 600 .85rem var(--mono); border: 1px solid var(--line); border-radius: 6px;
  background: var(--inset); color: var(--text); min-height: 34px; padding: 5px 8px;
}
button { cursor: pointer; }
button:hover:not(:disabled) { border-color: var(--amber); color: var(--amber); }
button:disabled { opacity: .46; cursor: default; }
:focus-visible { outline: 2px solid var(--mint); outline-offset: 3px; }
input[type=range] { width: 100%; min-height: 34px; margin: 0; accent-color: var(--amber); }
.scrub { flex: 1 1 190px; }
.nav { display: flex; gap: 6px; }
.tick-count { font: 600 .86rem var(--mono); color: var(--amber); min-width: 12ch; padding-bottom: 7px; text-align: right; }
.workspace { display: grid; grid-template-columns: 1.13fr 1fr; gap: 14px; margin-top: 14px; align-items: start; }
.panel-heading { padding: 13px 16px; border-bottom: 1px solid var(--line); }
.panel-body { padding: 15px 16px; min-width: 0; }
.scroll { overflow: auto; scrollbar-color: #46576c var(--inset); }
#source { height: 430px; background: var(--inset); padding: 9px 0; border-radius: 0 0 12px 12px; }
.source-row { display: grid; grid-template-columns: 4ch max-content; gap: 1ch; border-left: 3px solid transparent; padding: 1px 12px; width: max-content; min-width: 100%; font: .84rem/1.6 var(--mono); }
.source-row .line-number { color: var(--muted); text-align: right; user-select: none; }
.source-row code { white-space: pre; tab-size: 4; }
.source-row.active { background: #322b24; border-color: var(--amber); }
.source-row.active .line-number { color: var(--amber); }
.stack { display: grid; gap: 12px; }
.meta { color: var(--muted); font: .8rem/1.5 var(--mono); overflow-wrap: anywhere; }
#summary { color: var(--amber); font: 650 .95rem/1.5 var(--mono); overflow-wrap: anywhere; }
.fault { color: var(--danger); white-space: pre-wrap; overflow-wrap: anywhere; }
.printed { margin: 0; color: var(--text); font: .81rem/1.55 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.empty { color: var(--muted); font-size: .85rem; }
.data-block { display: grid; gap: 5px; min-width: 0; }
.data-block .scroll { max-height: 260px; }
table { border-collapse: collapse; width: 100%; font: .81rem/1.5 var(--mono); table-layout: fixed; }
th, td { text-align: left; vertical-align: top; padding: 6px 8px; overflow-wrap: anywhere; white-space: pre-wrap; border-bottom: 1px solid var(--line); }
th { color: var(--muted); font-weight: 650; }
tr:last-child td { border-bottom: 0; }
.binding { width: 26%; }
.positive { color: var(--mint); }
.changed { background: #1b2e34; }
.events { list-style: none; padding: 0; margin: 0; font: .81rem/1.55 var(--mono); }
.events li { padding: 5px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; white-space: pre-wrap; }
.events li:last-child { border-bottom: 0; }
.event-label { color: var(--mint); }
.timeline-section { margin-top: 14px; }
.compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.compare-col { border: 1px solid var(--line); border-radius: 9px; padding: 12px; min-width: 0; }
.compare-controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; }
.compare-controls select { max-width: 100%; }
.compare-col .meta { margin: 7px 0; }
.compare-col .scroll { max-height: 170px; }
.pick-tick { width: 9ch; }
details > summary { cursor: pointer; color: var(--muted); font-weight: 600; }
details > summary:hover { color: var(--text); }
@media (max-width: 760px) {
  header { align-items: start; flex-direction: column; gap: 8px; }
  .source-name { text-align: left; }
  .workspace { grid-template-columns: 1fr; }
  #source { height: 270px; }
}
@media (max-width: 470px) {
  .compare-grid { grid-template-columns: 1fr; }
  .toolbar, .panel-body, .panel-heading { padding-left: 11px; padding-right: 11px; }
}
</style>
</head>
<body>
<main>
  <header>
    <div><p class="brand">ChronoDSL</p><h1>Timeline Inspector</h1></div>
    <p class="source-name" id="source-name"></p>
  </header>
  <section class="toolbar" aria-label="Timeline controls">
    <label class="field"><span>Timeline</span><select id="timeline"></select></label>
    <label class="field scrub"><span>Execution tick</span><input id="scrubber" type="range" min="0" value="0"></label>
    <div class="nav"><button id="previous" type="button">Previous</button><button id="next" type="button">Next</button></div>
    <output class="tick-count" id="tick-count" for="scrubber"></output>
  </section>
  <div class="workspace">
    <section class="panel">
      <div class="panel-heading"><h2>Source</h2></div>
      <div id="source" class="scroll" tabindex="0" aria-label="Source code"></div>
    </section>
    <section class="panel">
      <div class="panel-heading"><h2>Checkpoint</h2></div>
      <div class="panel-body stack">
        <div aria-live="polite"><p id="summary"></p><p class="meta" id="location"></p><p class="fault" id="fault" hidden></p></div>
        <div class="data-block"><h3>Variable changes</h3><div id="changes" class="scroll"></div></div>
        <details open class="data-block">
          <summary>Visible variables</summary><div id="variables" class="scroll"></div>
        </details>
        <div id="printed" class="data-block" hidden></div>
      </div>
    </section>
  </div>
  <section class="panel timeline-section">
    <div class="panel-heading"><h2>Event stream</h2></div>
    <div class="panel-body"><div class="scroll" style="max-height: 240px" id="events"></div></div>
  </section>
  <section class="panel timeline-section">
    <div class="panel-heading"><h2>Compare timelines</h2></div>
    <div class="panel-body stack">
      <div class="compare-grid">
        <div class="compare-col">
          <div class="compare-controls">
            <label class="field"><span>Left timeline</span><select id="left"></select></label>
            <label class="field"><span>Left tick</span><input class="pick-tick" id="left-tick" type="number" min="0"></label>
          </div>
          <p id="left-meta" class="meta"></p><div id="left-events" class="scroll"></div>
        </div>
        <div class="compare-col">
          <div class="compare-controls">
            <label class="field"><span>Right timeline</span><select id="right"></select></label>
            <label class="field"><span>Right tick</span><input class="pick-tick" id="right-tick" type="number" min="0"></label>
          </div>
          <p id="right-meta" class="meta"></p><div id="right-events" class="scroll"></div>
        </div>
      </div>
      <div class="data-block">
        <h3>Variable comparison</h3><div class="scroll" id="comparison"></div>
      </div>
    </div>
  </section>
  <noscript><p>Enable JavaScript to browse the embedded trace.</p></noscript>
</main>
<script id="report-data" type="application/json">__REPORT_DATA__</script>
<script>
"use strict";
const report = JSON.parse(document.getElementById("report-data").textContent);
const get = id => document.getElementById(id);
const timeline = get("timeline"), scrubber = get("scrubber");
const left = get("left"), right = get("right");
const leftTick = get("left-tick"), rightTick = get("right-tick");
const tickAt = (branch, index) => report.ticks[branch.ticks[index]];
const final = branch => branch.ticks.length - 1;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function table(target, headings, rows, empty) {
  target.replaceChildren();
  if (!rows.length) {
    target.append(element("p", empty, "empty"));
    return;
  }
  const result = element("table");
  const header = result.createTHead().insertRow();
  headings.forEach((label, index) => {
    const cell = element("th", label, index === 0 ? "binding" : "");
    cell.scope = "col";
    header.append(cell);
  });
  const body = result.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    if (row.changed) line.className = "changed";
    row.values.forEach((value, index) => {
      const cell = line.insertCell();
      cell.textContent = value;
      if (row.changed && index === row.values.length - 1) cell.className = "positive";
    });
  }
  target.append(result);
}

// Cache event positions so scrubbing does not scan unrelated checkpoints.
const eventStreams = report.branches.map(branch => branch.ticks.flatMap((record, index) =>
  report.ticks[record].events.map(([name, value]) => ({index, name, value}))
));

function paintEvents(target, branchIndex, through) {
  target.replaceChildren();
  const list = element("ol", undefined, "events");
  for (const event of eventStreams[branchIndex]) {
    if (event.index > through) break;
    const row = element("li");
    row.append(element("span", "@" + event.index + "  " + event.name + "  ", "event-label"));
    row.append(document.createTextNode(event.value));
    list.append(row);
  }
  target.append(list.children.length ? list : element("p", "No events through this tick.", "empty"));
}

get("source-name").textContent = report.name;
const source = get("source");
const sourceLines = report.source.map((line, index) => {
  const row = element("div", undefined, "source-row");
  const number = element("span", String(index + 1), "line-number");
  number.setAttribute("aria-hidden", "true");
  row.append(number, element("code", line || " "));
  source.append(row);
  return row;
});
if (!sourceLines.length) source.append(element("p", "Empty source", "empty panel-body"));

for (const select of [timeline, left, right]) {
  report.branches.forEach((branch, index) => {
    const option = element("option", branch.name);
    option.value = index;
    select.append(option);
  });
}

let highlighted;
function inspect() {
  const branch = report.branches[Number(timeline.value)];
  const index = Number(scrubber.value);
  const tick = tickAt(branch, index);
  const where = tick.line ? "Line " + tick.line + ", column " + tick.column : "Checkpoint";
  get("tick-count").textContent = index + " / " + final(branch);
  get("summary").textContent = tick.summary;
  get("location").textContent = where + " · depth " + tick.depth + (tick.frame ? " · " + tick.frame : "");
  const fault = get("fault");
  fault.hidden = !tick.error;
  fault.textContent = tick.error || "";
  get("previous").disabled = index === 0;
  get("next").disabled = index === final(branch);

  if (highlighted) {
    highlighted.classList.remove("active");
    highlighted.removeAttribute("aria-current");
  }
  highlighted = sourceLines[tick.line - 1];
  if (highlighted) {
    highlighted.classList.add("active");
    highlighted.setAttribute("aria-current", "step");
    const top = highlighted.offsetTop - source.offsetTop;
    if (top < source.scrollTop || top + highlighted.offsetHeight > source.scrollTop + source.clientHeight) {
      source.scrollTop = top - source.clientHeight / 2;
    }
  }
  table(get("changes"), ["Binding", "Before", "After"], tick.changes.map(
    ([name, scope, before, after]) => ({values: [name + "\n" + scope, before, after], changed: true})
  ), "No variables changed at this tick.");
  table(get("variables"), ["Name", "Value"], Object.keys(tick.variables).sort().map(
    name => ({values: [name, tick.variables[name]]})
  ), "No visible variables.");
  const printed = get("printed");
  printed.hidden = !tick.output.length;
  printed.replaceChildren(element("h3", "Printed output"), element("pre", tick.output.join("\n"), "printed"));
  paintEvents(get("events"), Number(timeline.value), index);
}

const cursors = report.branches.map(() => 0);
function pickTimeline() {
  const branch = report.branches[Number(timeline.value)];
  scrubber.max = final(branch);
  scrubber.value = cursors[Number(timeline.value)];
  inspect();
}
function moveTo(index) {
  scrubber.value = index;
  cursors[Number(timeline.value)] = Number(scrubber.value);
  inspect();
}
timeline.addEventListener("change", pickTimeline);
scrubber.addEventListener("input", () => moveTo(Number(scrubber.value)));
get("previous").addEventListener("click", () => moveTo(Number(scrubber.value) - 1));
get("next").addEventListener("click", () => moveTo(Number(scrubber.value) + 1));

function compareSide(select, field, prefix) {
  const branchIndex = Number(select.value);
  const branch = report.branches[branchIndex];
  const index = Math.max(0, Math.min(final(branch), Math.trunc(field.valueAsNumber || 0)));
  const tick = tickAt(branch, index);
  field.value = index;
  const ancestry = branch.parent === null ? "" : " · forked from " + branch.parent + "@" + branch.forkTick;
  const status = tick.error || (index === final(branch) ? "completed" : tick.summary);
  get(prefix + "-meta").textContent = status + ancestry;
  paintEvents(get(prefix + "-events"), branchIndex, index);
  return tick.variables;
}

function compare() {
  const a = compareSide(left, leftTick, "left");
  const b = compareSide(right, rightTick, "right");
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const rows = names.map(name => {
    const before = Object.hasOwn(a, name) ? a[name] : "<unset>";
    const after = Object.hasOwn(b, name) ? b[name] : "<unset>";
    return {values: [name, before, after], changed: before !== after};
  });
  table(get("comparison"), ["Variable", "Left value", "Right value"], rows, "No visible variables.");
}

function pickComparison(select, field) {
  field.max = final(report.branches[Number(select.value)]);
  field.value = field.max;
}
left.addEventListener("change", () => { pickComparison(left, leftTick); compare(); });
right.addEventListener("change", () => { pickComparison(right, rightTick); compare(); });
leftTick.addEventListener("change", compare);
rightTick.addEventListener("change", compare);
right.value = report.branches.length > 1 ? 1 : 0;
pickComparison(left, leftTick);
pickComparison(right, rightTick);
pickTimeline();
compare();
</script>
</body>
</html>
"""
