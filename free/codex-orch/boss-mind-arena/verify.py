"""Verify offline assets and run deterministic JavaScript tests with Node.js."""

import argparse
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent
SCRIPTS = [
    "src/predictor.js", "src/engine.js", "src/audio.js", "src/renderer.js", "src/app.js"
]
REQUIRED = ["index.html", "styles.css", *SCRIPTS, "README.md", "verify.py"]
EXTERNAL = re.compile(r"\b(?:https?|ftp|wss?)://|//[a-z\d][a-z\d.-]*\.[a-z]{2,}", re.I)
NETWORK_API = re.compile(
    r"\b(?:fetch\s*\(|XMLHttpRequest\b|WebSocket\b|EventSource\b|"
    r"sendBeacon\s*\(|serviceWorker\b|import\s*\()", re.I
)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def local_asset(ref):
    url = urlsplit(ref)
    check(ref and not (url.scheme or url.netloc) and not ref.startswith(("/", "\\")),
          f"Only relative file references are allowed: {ref!r}")
    target = (ROOT / url.path).resolve() if url.path else ROOT / "index.html"
    check(target.is_relative_to(ROOT) and target.is_file(),
          f"Asset is missing or outside the game folder: {ref!r}")


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.styles = []

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        for attr in ("src", "href", "poster"):
            if attr in attrs:
                local_asset(attrs[attr])
        check("srcset" not in attrs, "Unexpected srcset dependency.")
        if tag == "script":
            check("defer" in attrs and "async" not in attrs and not attrs.get("type"),
                  "Scripts must load in document order as classic deferred scripts.")
            self.scripts.append(attrs.get("src"))
        elif tag == "link" and attrs.get("rel") == "stylesheet":
            self.styles.append(attrs.get("href"))

    handle_startendtag = handle_starttag


def static_checks():
    for name in REQUIRED:
        check((ROOT / name).is_file() and (ROOT / name).stat().st_size > 0, f"Missing or empty {name}")
    for name in ["index.html", "styles.css", *SCRIPTS]:
        source = (ROOT / name).read_text(encoding="utf-8")
        check(not EXTERNAL.search(source) and not NETWORK_API.search(source),
              f"External URL or network API in {name}")
    markup = Assets()
    markup.feed((ROOT / "index.html").read_text(encoding="utf-8"))
    check(markup.scripts == SCRIPTS, "Incorrect classic script load order.")
    check(markup.styles == ["styles.css"], "The game stylesheet is missing.")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    check(not re.search(r"@import\b", css, re.I), "CSS imports are unnecessary.")
    for url in re.findall(r"url\(\s*([^)]*?)\s*\)", css, re.I):
        local_asset(url.strip("'\042"))
    print(f"Offline checks passed for {len(REQUIRED)} required files.", flush=True)


SIMULATION = r"""
'use strict';

const assert = require('node:assert/strict');
const { Predictor, actions, maxEntropy } = require('./src/predictor.js');
const { Match, bosses, contains, bounds, stepSeconds, duration } = require('./src/engine.js');

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function validForecast(prediction) {
  assert.equal(prediction.probabilities.length, actions.length);
  assert.ok(Math.abs(prediction.probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(prediction.probabilities.every(p => p > 0 && p <= 1));
  assert.ok(prediction.entropy >= 0 && prediction.entropy <= maxEntropy + 1e-9);
}

const cycle = ['left', 'strike', 'right', 'strike', 'guard', 'dash'];
function benchmark(repetitive, seed) {
  const model = new Predictor();
  const random = rng(seed);
  let early = 0;
  let late = 0;
  let lateEntropy = 0;
  for (let i = 0; i < 250; i++) {
    const actual = repetitive ? cycle[i % cycle.length] : actions[Math.floor(random() * actions.length)];
    const guess = model.forecast();
    validForecast(guess);
    assert.deepEqual(model.observe(actual), guess, 'Reads must be scored before training on the current action.');
    const correct = Number(guess.action === actual);
    if (i < 12) early += correct;
    if (i >= 100) {
      late += correct;
      lateEntropy += guess.entropy;
    }
  }
  return [early / 12, late / 150, lateEntropy / 150];
}
for (const [id, profile] of Object.entries(bosses)) {
  const model = new Predictor(profile.model);
  const unseen = model.forecast();
  assert.deepEqual(unseen.probabilities, [0.2, 0.2, 0.2, 0.2, 0.2]);
  assert.equal(unseen.action, null);
  assert.ok(Math.abs(unseen.entropy - maxEntropy) < 1e-9);
  for (let i = 0; i < 180; i++) model.observe(cycle[i % cycle.length]);
  assert.equal(model.forecast().action, 'left', id + ' must learn the cycle');
  assert.ok(model.counts('order1:3')[1] > 0 && model.counts('order1:3')[4] > 0);
  assert.ok(model.counts('order2:0,3')[1] > 3 && model.counts('order2:0,3')[4] === 0);
}

const pattern = benchmark(true, 7);
const randomTrials = Array.from({ length: 16 }, (_, i) => benchmark(false, i + 311));
const randomAverage = index => randomTrials.reduce((sum, run) => sum + run[index], 0) / randomTrials.length;
const randomAccuracy = randomAverage(1);
assert.ok(pattern[1] > 0.90 && pattern[1] - pattern[0] >= 0.20);
assert.ok(randomAccuracy > 0.16 && randomAccuracy < 0.24);
assert.ok(pattern[1] - randomAccuracy > 0.65);
assert.ok(pattern[2] < randomAverage(2) - 0.2);
console.log('Predictor: repetitive early ' + (100 * pattern[0]).toFixed(1) + '%, late ' +
  (100 * pattern[1]).toFixed(1) + '%; random late ' + (100 * randomAccuracy).toFixed(1) + '%.');
console.log('Mean late entropy: ' + pattern[2].toFixed(2) + ' bits repetitive, ' +
  randomAverage(2).toFixed(2) + ' bits random.');

const rand = rng(804);
for (const [key, habitual] of [['hit', 'right'], ['tell', 'left'], ['low', 'guard']]) {
  const model = new Predictor();
  for (let i = 0; i < 160; i++) {
    const inContext = rand() < 0.45;
    model.observe(inContext ? habitual : actions[Math.floor(rand() * actions.length)], { [key]: inContext });
  }
  const aware = model.forecast({ [key]: true });
  assert.equal(aware.action, habitual);
  assert.equal(aware.pattern?.key, key);
  assert.ok(aware.probabilities[actions.indexOf(habitual)] >
    model.forecast().probabilities[actions.indexOf(habitual)] + 0.08);
}
const shift = new Predictor({ halfLife: 12 });
for (let i = 0; i < 36; i++) shift.observe('left', { hit: true });
assert.equal(shift.forecast({ hit: true }).action, 'left');
const oldWeight = shift.counts('hit')[0];
for (let i = 0; i < 36; i++) shift.observe('guard', { hit: true });
assert.equal(shift.forecast({ hit: true }).action, 'guard');
assert.ok(Math.abs(shift.counts('hit')[0] / oldWeight - 0.125) < 1e-9);
console.log('Predictor: both Markov orders, all three context rows, normalized posteriors and recency passed.');

const test = new Match({ ready: 0, random: rng(5) });
assert.equal(test.duration, duration);
test.setPaused(true);
test.step({ x: 1, strike: true });
assert.equal(test.elapsed, 0);
assert.equal(test.brain.samples, 0);
test.setPaused(false);
test.step({ x: -1, dash: true });
assert.equal(test.player.dashSide, true);
assert.equal(test.brain.samples, 1);
for (let i = 0; i < 27; i++) test.step({ x: -1, dash: true });
assert.equal(test.brain.samples, 1, 'Dash cooldown must prevent sampling the same input again.');
assert.ok(test.player.x < 130);
assert.ok(test.player.x >= bounds.left);

function telegraph(match, key) {
  for (let i = 0; i < 28; i++) match.brain.observe(key, { tell: true });
  match.boss.timer = 0;
  match.step();
  assert.equal(match.boss.phase, 'tell');
  assert.equal(match.boss.attack.key, key);
  return match.boss.attack;
}

const counter = new Match({ ready: 0, random: rng(96) });
const cutoff = telegraph(counter, 'right');
assert.ok(cutoff.x > counter.player.x);
assert.equal(cutoff.firstAction, null);
assert.ok(contains(cutoff, cutoff));
assert.ok(!contains(cutoff, { x: cutoff.x - 150, y: cutoff.y }));
counter.step({ x: 1, dash: true });
assert.equal(cutoff.firstAction, 'right');
while (counter.boss.phase === 'tell') counter.step();
assert.equal(counter.stats.punishes, 1);
assert.ok(counter.player.hp < counter.player.maxHp && counter.context().hit);
assert.equal(counter.exploits.values().next().value.action, 'right');

function atCloseRange(boss) {
  const match = new Match({ boss, ready: 0, random: rng(7) });
  match.boss.x = 320;
  match.boss.y = match.player.y;
  return match;
}
const bait = atCloseRange('gambler');
telegraph(bait, 'strike');
bait.step({ guard: true });
assert.equal(bait.boss.phase, 'recover');
assert.ok(bait.drainEvents().some(event => event.type === 'bait'));

const armorTest = boss => {
  const match = atCloseRange(boss);
  match.step({ strike: true });
  return match.boss.maxHp - match.boss.hp;
};
assert.ok(armorTest('sentinel') < armorTest('mirror'));

function defensiveMove(late) {
  const match = atCloseRange('mirror');
  telegraph(match, 'dash');
  while (match.boss.timer > (late ? 0.11 : 0.30)) match.step();
  match.step({ guard: true });
  while (match.boss.phase === 'tell') match.step();
  return match;
}
const parry = defensiveMove(true);
assert.equal(parry.stats.parries, 1);
assert.equal(parry.player.hp, parry.player.maxHp);
assert.ok(parry.boss.hp < parry.boss.maxHp && parry.hitstop > 0);
const blocked = defensiveMove(false);
assert.equal(blocked.stats.parries, 0);
assert.ok(blocked.player.hp < blocked.player.maxHp);
assert.ok(blocked.player.hp > blocked.player.maxHp - 10);
console.log('Combat: pause, dash cooldown, forecast-driven cutoff, confirmed punish, feint bait, armor and parry passed.');

function verifyState(match, last) {
  const { player, boss, remaining } = match;
  assert.ok(remaining <= last + 1e-9 && remaining >= 0);
  for (const unit of [player, boss]) {
    assert.ok(Number.isFinite(unit.hp) && unit.hp >= 0 && unit.hp <= unit.maxHp);
    assert.ok(unit.x >= bounds.left && unit.x <= bounds.right);
    assert.ok(unit.y >= bounds.top && unit.y <= bounds.bottom);
  }
  assert.equal(Boolean(boss.attack), boss.phase === 'tell');
}
function runMatch(id, policy, seed, seconds = duration) {
  const match = new Match({ boss: id, random: rng(seed), seconds });
  const events = new Set();
  for (let i = 0; i < 12000 && !match.result; i++) {
    const last = match.remaining;
    match.step(policy(match, i));
    verifyState(match, last);
    for (const event of match.drainEvents()) events.add(event.type);
  }
  assert.ok(match.result, 'Full duel must terminate.');
  assert.ok(events.has('fight') && events.has('end'));
  const elapsed = match.elapsed;
  const samples = match.brain.samples;
  match.step({ strike: true, dash: true });
  assert.equal(match.elapsed, elapsed, 'Completed matches are immutable to input.');
  assert.equal(match.brain.samples, samples);
  assert.ok(elapsed <= seconds + stepSeconds);
  return { match, events };
}
function pressure(match, frame) {
  const { player: p, boss: b } = match;
  const gap = Math.hypot(p.x - b.x, p.y - b.y);
  const x = Math.sign(b.x - p.x);
  const y = Math.abs(b.y - p.y) > 17 ? Math.sign(b.y - p.y) : 0;
  if (b.attack && b.attack.breaker) {
    return { x: Math.sign(p.x - b.attack.x) || (p.x > 440 ? -1 : 1),
      y: p.y > 245 ? -1 : 1, dash: b.timer < 0.48 && b.timer > 0.26 };
  }
  if (b.attack && contains(b.attack, p) && b.timer < 0.11 && b.timer > 0.03) return { guard: true };
  return { x: gap > 63 ? x : 0, y: gap > 60 ? y : 0, strike: gap < 123 && frame % 4 === 0 };
}
for (const id of Object.keys(bosses)) {
  const { match, events } = runMatch(id, pressure, 536);
  assert.ok(events.has('telegraph') && events.has('impact') && events.has('bossHit'));
  assert.ok(match.result.samples > 15);
  assert.equal(match.result.outcome, 'win');
  console.log('Full ' + id + ' duel: ' + match.result.outcome + ' at ' + match.elapsed.toFixed(1) +
    's, ' + match.result.samples + ' moves, ' + match.stats.parries + ' parries.');
}
const idle = runMatch('gambler', () => ({}), 97);
assert.equal(idle.match.result.outcome, 'loss');
assert.equal(idle.match.player.hp, 0);
assert.equal(idle.match.result.entropy, null);
const timeout = runMatch('sentinel', () => ({}), 92, 0.2);
assert.equal(timeout.match.result.outcome, 'draw');
assert.ok(timeout.match.result.timedOut && timeout.match.remaining === 0);
console.log('Combat: complete matches, loss, time-limit draw and post-match invariants passed.');
"""


def find_node():
    node = shutil.which("node")
    if node or sys.platform != "win32":
        return node
    cache = Path.home() / ".cache" / "codex-runtimes" / "codex-primary-runtime"
    bundled = cache / "dependencies" / "node" / "bin" / "node.exe"
    return str(bundled) if bundled.is_file() else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node", help="Node executable (overrides automatic discovery)")
    args = parser.parse_args()
    try:
        static_checks()
        node = args.node or find_node()
        check(node, "Node.js was not found. Put node on PATH or provide --node to run the simulations.")
        result = subprocess.run([node, "-"], input=SIMULATION,
                                cwd=ROOT, encoding="utf-8", timeout=45, check=False)
        return result.returncode
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        print(f"Verification incomplete: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
