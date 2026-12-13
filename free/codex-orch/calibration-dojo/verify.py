"""Run the offline resource, question-bank, scoring, and storage checks."""

import argparse
from collections import Counter
from html.parser import HTMLParser
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent
SCRIPTS = ("src/scoring.js", "src/questions.js", "src/storage.js", "src/app.js")
CATEGORIES = {
    "Science", "Technology", "History", "Geography", "Economics & Math", "Everyday Quantities"
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_url(value, directory):
    if not value or value.startswith(("#", "data:")):
        return
    url = urlsplit(value)
    require(
        not (url.scheme or url.netloc or value.startswith(("/", "\\")) or "\\" in value),
        f"Expected a file-relative URL, found {value!r}",
    )
    target = (directory / unquote(url.path)).resolve()
    require(target.is_relative_to(ROOT) and target.is_file(), f"Missing or out-of-scope asset {value!r}")


class EntryPoint(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.scripts = []
        self.styles = []
        self.ids = set()
        self.label_targets = []
        self.fragments = []

    def handle_starttag(self, tag, items):
        attrs = dict(items)
        require(tag not in {"base", "iframe", "embed", "object"}, f"Unexpected <{tag}>")
        require("srcset" not in attrs, "Unexpected srcset. Check every candidate for offline use.")
        require(not any(key.startswith("on") for key in attrs), "Use a local script for event listeners.")
        require(
            not (tag == "meta" and (attrs.get("http-equiv") or "").lower() == "refresh"),
            "Unexpected page redirect.",
        )
        for name in ("src", "href", "xlink:href", "poster", "action", "formaction"):
            if attrs.get(name):
                value = attrs[name]
                check_url(value, ROOT)
                if value.startswith("#"):
                    self.fragments.append(value[1:])
        if tag == "script":
            require(attrs.get("type", "").lower() in {"", "text/javascript"}, "Use classic JavaScript scripts.")
            require(attrs.get("src") and "defer" in attrs and "async" not in attrs, "Scripts must load locally in order.")
            self.scripts.append(attrs["src"])
        if tag == "link":
            rel = attrs.get("rel", "").lower().split()
            require("modulepreload" not in rel, "Module preloading is incompatible with this entry point.")
            if "stylesheet" in rel:
                self.styles.append(attrs.get("href"))
        if "id" in attrs:
            require(attrs["id"] not in self.ids, f"Duplicate HTML id {attrs['id']!r}")
            self.ids.add(attrs["id"])
        if tag == "label" and attrs.get("for"):
            self.label_targets.append(attrs["for"])

    handle_startendtag = handle_starttag


def check_files():
    for name in ("index.html", "styles.css", *SCRIPTS, "README.md", "verify.py"):
        target = ROOT / name
        require(target.is_file() and target.stat().st_size > 0, f"Missing or empty file {name}")

    parser = EntryPoint()
    html = (ROOT / "index.html").read_text(encoding="utf-8-sig")
    require(not re.search(r"https?://", html, re.I), "External HTTP URL in index.html.")
    parser.feed(html)
    parser.close()
    require(tuple(parser.scripts) == SCRIPTS, "Classic scripts must load in dependency order.")
    require(parser.styles == ["styles.css"], "Missing the local stylesheet.")
    missing_ids = set(parser.fragments + parser.label_targets) - parser.ids
    require(not missing_ids, f"Unresolved references in HTML: {sorted(missing_ids)}")

    css = (ROOT / "styles.css").read_text(encoding="utf-8-sig")
    require(not re.search(r"@import\b", css, re.I), "The stylesheet must be self-contained.")
    for match in re.finditer(r"url\(\s*(['\"]?)(.*?)\1\s*\)", css, re.I):
        check_url(match.group(2), ROOT)
    forbidden = re.compile(
        r"^\s*(?:import\b|export\s+(?:default|const|function|\{))|"
        r"\b(?:import|fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(",
        re.M,
    )
    for name in SCRIPTS:
        js = (ROOT / name).read_text(encoding="utf-8-sig")
        require(not forbidden.search(js), f"Found a module or network API in {name}")
    print("Offline entry point and local assets OK")


def run_js(runtime, env, *arguments, source=None):
    result = subprocess.run(
        [runtime, *arguments],
        cwd=ROOT,
        env=env,
        input=source,
        text=True,
        encoding="utf-8",
        capture_output=True,
        timeout=30,
    )
    require(
        result.returncode == 0,
        "JavaScript exited with code " + str(result.returncode) + "\n" + result.stdout + result.stderr,
    )
    return result.stdout


def check_bank(bank):
    categories = bank["categories"]
    require(set(categories) == CATEGORIES and len(categories) == len(CATEGORIES), "Question categories differ.")
    questions = bank["questions"]
    require(isinstance(questions, list) and len(questions) >= 60, "Expected at least 60 questions.")
    ids, prompts = set(), set()
    by_category = Counter()
    answers = Counter()
    for entry in questions:
        ident = entry["id"]
        require(isinstance(ident, str) and re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", ident), "Invalid ID")
        require(ident not in ids, f"Duplicate ID {ident}")
        ids.add(ident)
        prompt = entry["prompt"]
        require(isinstance(prompt, str) and len(prompt.strip()) >= 20, f"Missing prompt for {ident}")
        key = " ".join(prompt.casefold().split()).strip("?.")
        require(key not in prompts, f"Duplicate prompt for {ident}")
        prompts.add(key)
        category, mode = entry["category"], entry["mode"]
        require(category in CATEGORIES and mode in {"binary", "interval"}, f"Bad mode or category for {ident}")
        by_category[category, mode] += 1
        answer = entry["answer"]
        if mode == "binary":
            require(type(answer) is bool and "unit" not in entry, f"Invalid binary answer for {ident}")
            answers[category, answer] += 1
        else:
            require(type(answer) in {int, float} and math.isfinite(answer), f"Invalid interval answer for {ident}")
            require(isinstance(entry.get("unit"), str) and entry["unit"].strip(), f"Missing unit for {ident}")
        require(isinstance(entry["explanation"], str) and len(entry["explanation"].strip()) >= 30,
                f"Missing explanation for {ident}")
        source = entry["source"]
        require(isinstance(source["label"], str) and source["label"].strip(), f"Missing source for {ident}")
        if "url" in source:
            url = urlsplit(source["url"])
            require(url.scheme == "https" and url.hostname and not url.username and not url.password,
                    f"Invalid source link for {ident}")
        else:
            require(category == "Economics & Math" and source["label"].startswith(("Derivation", "Formula")),
                    f"Add a primary source or a math derivation for {ident}")

    for category in categories:
        require(min(by_category[category, "binary"], by_category[category, "interval"]) >= 5,
                f"Both modes need at least five questions in {category}")
        require(answers[category, True] > 0 and answers[category, False] > 0,
                f"Binary outcomes must vary in {category}")
    totals = Counter(question["mode"] for question in questions)
    print(f"Question bank OK ({totals['binary']} binary, {totals['interval']} interval, {len(categories)} categories)")


JS_TESTS = r"""
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const scoring = require("./src/scoring.js");
const questionBank = require("./src/questions.js");
const storage = require("./src/storage.js");
let groups = 0;
function test(label, run) {
  try { run(); groups += 1; }
  catch (error) { console.error(label); throw error; }
}
function near(actual, expected, tolerance = 1e-12) {
  assert(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test("classic-script globals", () => {
  const context = vm.createContext({});
  for (const script of ["scoring", "questions", "storage"]) {
    vm.runInContext(fs.readFileSync("src/" + script + ".js", "utf8"), context);
  }
  near(context.DojoScoring.brier(.9, true), .01);
  assert.equal(context.DojoQuestions.questions.length, questionBank.questions.length);
  assert.equal(typeof context.DojoStorage.create, "function");
});

test("individual Brier and natural log loss", () => {
  near(scoring.brier(.8, true), .04);
  near(scoring.brier(.8, false), .64);
  near(scoring.logLoss(.8, true), .22314355131420976);
  near(scoring.logLoss(.8, false), 1.6094379124341003);
  near(scoring.logLoss(.5, 0), .6931471805599453);
  assert.equal(scoring.brier(0, 0), 0);
  assert.equal(scoring.brier(1, 0), 1);
  assert(scoring.logLoss(0, true) > 30 && scoring.logLoss(1, false) > 30);
  assert(scoring.logLoss(0, false) < 1e-12 && scoring.logLoss(1, true) < 1e-12);
  assert(Number.isFinite(scoring.logLoss(0, true)) && Number.isFinite(scoring.logLoss(1, false)));
  for (const fn of [scoring.brier, scoring.logLoss]) {
    for (const invalid of [NaN, Infinity, -.1, 1.1, "0.5"]) assert.throws(() => fn(invalid, 1));
    for (const invalid of [null, "true", 2]) assert.throws(() => fn(.5, invalid));
  }
});

test("binary reliability and resolution", () => {
  const rows = [...Array.from({length: 10}, (_, i) => ({p: .2, outcome: i < 2})),
                ...Array.from({length: 10}, (_, i) => ({p: .8, outcome: i < 8}))];
  const data = scoring.auditBinary(rows);
  assert.equal(data.count, 20);
  assert.equal(data.bins.length, 10);
  assert.equal(data.bins[2].count, 10);
  assert.equal(data.bins[8].count, 10);
  near(data.bins[2].mean, .2);
  near(data.bins[8].observed, .8);
  near(data.baseRate, .5);
  near(data.reliability, 0);
  near(data.resolution, .09);
  near(data.uncertainty, .25);
  near(data.brier, .16);
  near(data.groupedBrier, .16);
  near(data.withinBin, 0);
  near(data.logLoss, .5004024235381879);
  near(data.bias, 0);
});

test("within-bin variation and boundary bins", () => {
  const mixed = scoring.auditBinary([{p: .11, outcome: 1}, {p: .19, outcome: 0}]);
  near(mixed.brier, .4141);
  near(mixed.groupedBrier, .3725);
  near(mixed.withinBin, .0416);
  const reversed = scoring.auditBinary([{p: .19, outcome: 1}, {p: .11, outcome: 0}]);
  near(reversed.withinBin, -.0384);
  const endpoints = scoring.auditBinary([0, .099999, .1, .9, 1].map(p => ({p, outcome: 0})));
  assert.deepEqual(endpoints.bins.map(bin => bin.count), [2, 1, 0, 0, 0, 0, 0, 0, 0, 2]);
  const empty = scoring.auditBinary([]);
  for (const key of ["brier", "groupedBrier", "logLoss", "bias", "reliability", "resolution", "uncertainty", "withinBin"]) {
    assert.equal(empty[key], null);
  }
  assert(empty.bins.every(bin => bin.count === 0 && bin.mean === null && bin.observed === null));
});

test("confidence bias and proper scoring", () => {
  near(scoring.auditBinary([{p: .9, outcome: 0}]).bias, .9);
  near(scoring.auditBinary([{p: .4, outcome: 0}]).bias, -.4);
  near(scoring.auditBinary([{p: .5, outcome: 1}, {p: .5, outcome: 0}]).bias, 0);
  for (const metric of [scoring.brier, scoring.logLoss]) {
    const expected = (p) => .7 * metric(p, 1) + .3 * metric(p, 0);
    assert(expected(.7) < expected(.6) && expected(.7) < expected(.8));
  }
});

test("interval scoring and inclusive coverage", () => {
  assert.deepEqual(scoring.interval(-3, 2, -3), {hit: true, width: 5, score: 5});
  assert.deepEqual(scoring.interval(-3, 2, 2), {hit: true, width: 5, score: 5});
  assert.deepEqual(scoring.interval(-3, 2, -4), {hit: false, width: 5, score: 15});
  assert.deepEqual(scoring.interval(-3, 2, 4), {hit: false, width: 5, score: 25});
  assert.throws(() => scoring.interval(2, 2, 2));
  assert.throws(() => scoring.interval(2, -3, 0));
  assert.throws(() => scoring.interval(-Infinity, 2, 0));
  assert.throws(() => scoring.interval(-1e308, 1e308, 0));
  const result = scoring.auditIntervals([-4, -3, 0, 1, 2, 3].map(actual => ({lower: -3, upper: 2, actual})));
  assert.deepEqual(result, { count: 6, hits: 4, below: 1, above: 1, coverage: 4 / 6 });
  assert.equal(scoring.auditIntervals([]).coverage, null);
});

test("temperature fit against analytic optimum", () => {
  const sample = [1, 1, 0].map(outcome => ({p: .8, outcome}));
  const fit = scoring.fitTemperature(sample);
  near(fit.temperature, 2);
  assert.equal(fit.atLimit, false);
  near(scoring.calibrate(.8, fit.temperature), 2 / 3);
  near(scoring.calibrate(.2, fit.temperature), 1 / 3);
  near(scoring.calibrate(.5, fit.temperature), .5);
  near(scoring.calibrate(.8, 1), .8);
  const ref = -((2 * Math.log(2 / 3) + Math.log(1 / 3)) / 3);
  near(fit.logLoss, ref);
  for (const t of [.05, .25, .5, 1, 1.5, 2.5, 3, 10, 20]) {
    const trial = sample.reduce((sum, row) => sum + scoring.logLoss(scoring.calibrate(row.p, t), row.outcome), 0) / sample.length;
    assert(fit.logLoss < trial);
  }
  const sharp = [1, 1, 1, 0].map(outcome => ({p: .6, outcome}));
  const sharper = scoring.fitTemperature(sharp);
  near(scoring.calibrate(.6, sharper.temperature), .75);
  assert(sharper.temperature < 1);
});

test("temperature fit limits and degenerate samples", () => {
  const high = scoring.fitTemperature([{p: .95, outcome: 0}, {p: .01, outcome: 1}]);
  const low = scoring.fitTemperature([{p: 1, outcome: 1}, {p: 0, outcome: 0}]);
  assert(high.atLimit && low.atLimit);
  near(high.temperature, 20);
  near(low.temperature, .05);
  assert(Number.isFinite(low.logLoss));
  assert.equal(scoring.fitTemperature([]), null);
  assert.equal(scoring.fitTemperature([{p: .5, outcome: 1}]), null);
  assert.throws(() => scoring.calibrate(.5, 0));
});

const records = () => {
  const values = new Map();
  return {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
};
const forecast = {title: "Will the train arrive by noon?", p: .65, due: "2028-02-29", category: "Technology"};
const make = (backend) => storage.create({questionBank, scoring, getStorage: () => backend});
test("persistence, resolution, and history merge", () => {
  const backend = records();
  const first = make(backend);
  first.recordPractice("venus-spin", { p: .7 });
  first.recordPractice("moon-distance", { lower: 350000, upper: 410000 });
  const created = first.addPrediction(forecast);
  const second = make(backend);
  assert.equal(second.snapshot().practice.length, 2);
  assert.deepEqual(second.snapshot().predictions, [created]);
  const backup = first.exportJSON();
  const importer = make(records());
  assert.equal(importer.importJSON(backup), 3);
  assert.equal(importer.importJSON(backup), 0);
  second.resolvePrediction(created.id, false);
  assert.throws(() => second.resolvePrediction(created.id, true));
  const resolvedBackup = second.exportJSON();
  assert.equal(importer.importJSON(resolvedBackup), 0);
  assert.equal(importer.snapshot().predictions[0].outcome, false);
  importer.importJSON(backup);
  assert.equal(importer.snapshot().predictions[0].outcome, false);
  first.refresh();
  assert.deepEqual(first.snapshot(), importer.snapshot());
});

test("invalid history and fallback", () => {
  const failing = make({ getItem: () => null, setItem: () => { throw new Error("Quota"); } });
  assert.throws(() => failing.addPrediction({...forecast, due: "2027-02-29"}));
  failing.addPrediction(forecast);
  assert(failing.warning());
  assert.equal(failing.snapshot().predictions.length, 1);
  const old = failing.exportJSON();
  assert.throws(() => failing.importJSON("invalid JSON"));
  const broken = JSON.parse(old);
  broken.predictions.push({...broken.predictions[0]});
  assert.throws(() => failing.importJSON(JSON.stringify(broken)));
  broken.predictions.pop();
  broken.predictions[0].title = "Conflicting title";
  assert.throws(() => failing.importJSON(JSON.stringify(broken)));
  assert.equal(failing.exportJSON(), old);
  assert(make(null).warning());
  assert(make({getItem: () => "garbled"}).warning());
});
console.log(groups + " JavaScript scoring, browser-global, and storage test groups passed");
"""


def verify():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", help="Path to a Node.js executable if node is unavailable on PATH")
    args = parser.parse_args()
    check_files()

    runtime = args.node or shutil.which("node")
    if runtime is None and os.name == "nt":
        launcher = shutil.which("code.cmd")
        if launcher:
            executable = Path(launcher).parent.parent / "Code.exe"
            if executable.is_file():
                runtime = str(executable)
    require(runtime, "Install Node.js, add the Windows VS Code launcher to PATH, or pass --node PATH.")
    env = os.environ.copy()
    # Windows installations of VS Code can supply their bundled Node runtime.
    if Path(runtime).name.lower() in {"code.exe", "code - insiders.exe"}:
        env["ELECTRON_RUN_AS_NODE"] = "1"
    version = run_js(runtime, env, "--version").strip()
    require(re.fullmatch(r"v\d+\.\d+\.\d+(?:[-+].*)?", version), f"Expected a Node runtime, got {version!r}")
    for name in SCRIPTS:
        run_js(runtime, env, "--check", name)
    print(f"Classic JavaScript syntax OK ({version})")

    bank_json = run_js(runtime, env, "-", source='process.stdout.write(JSON.stringify(require("./src/questions.js")));')
    check_bank(json.loads(bank_json))
    print(run_js(runtime, env, "-", source=JS_TESTS).strip())
    print("Calibration Dojo verification passed.")


if __name__ == "__main__":
    try:
        verify()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as exc:
        print(f"Verification failed: {exc}", file=sys.stderr)
        sys.exit(1)
