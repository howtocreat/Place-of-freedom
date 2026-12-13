# ChronoDSL

ChronoDSL is a small, deterministic rule language with a time-travel debugger. Use it to write state machines, inspect what changed, and rerun the same scenario with one changed input. It runs on Python 3.13 using the standard library.

## Quick start

Run these commands from the ChronoDSL directory.

```console
python run.py run examples/auction_house.cdsl
python run.py trace examples/dungeon_turn.cdsl
python run.py debug examples/traffic_controller.cdsl
python run.py export-html examples/bubble_trace.cdsl bubble.html
python run.py demo --output chrono-demo.html
```

Open [chrono-demo.html](chrono-demo.html) in a browser. The report embeds the source, checkpoints, and events. Use the slider to move through the trace, or pick two timelines and tick numbers to compare their variables and events side by side. The comparison opens at each timeline's final tick.

| Example | What to explore |
| --- | --- |
| [Auction House](examples/auction_house.cdsl) | Offers, bidder budgets, rejection reasons, and the winning bid |
| [Dungeon Turn](examples/dungeon_turn.cdsl) | A scout's attack plan, the warden's response, and survival assertions |
| [Bubble Trace](examples/bubble_trace.cdsl) | The comparisons and swaps that put six cargo crates in order |
| [Traffic Controller](examples/traffic_controller.cdsl) | A pedestrian crossing with a queued request and emergency override |

## Language quick reference

```text
let stock = {rations: [3, 2], open: true}
let total = 0

fn take(slot) {
    let count = stock["rations"][slot]
    if count > 1 { stock["rations"][slot] = count - 1 }
    elif count == 1 { stock["rations"][slot] = 0 }
    else { return false }
    emit "ration.taken" {slot: slot, remaining: stock["rations"][slot]}
    return true
}

while stock["open"] and take(0) {
    total = total + 1
}
assert total == 3, "expected three rations"
print("Rations issued:", total)
```

- Use braces for blocks, `#` for comments, and a newline or `;` between simple statements. Expressions inside parentheses, list literals, map literals, and brackets can span lines. A closing brace or end of input also terminates a simple statement.
- Values include integers, finite floats, double-quoted strings with JSON escapes, `true`, `false`, `null`, lists, and insertion-ordered maps. A bare map key such as `rations` is a string. Map keys can be any scalar. Parenthesize a variable to use its value as a key, as in `{(item): 5}`.
- Use `+`, `-`, `*`, `/`, `%`, equality and ordering operators, and short-circuit `and` / `or`. Precedence places arithmetic above comparisons, then `not`, `and`, and `or`. Booleans are distinct from numbers. `+` also concatenates two lists or two strings. Zero, empty containers, empty strings, `false`, and `null` are false in conditions.
- `let` binds or rebinds a name in the current scope. Assignment updates an existing binding. A function has its own locals and can read or assign globals. Blocks share their enclosing scope. Define functions at top level before calling them. A bare `return` or falling off the function body returns `null`.
- Lists and maps have value semantics. Indexed writes replace the named binding with an updated value. A map write can add a key at the final index. Lists and strings use zero-based integer indices and accept negative offsets. Only lists and maps accept indexed writes.
- `emit "name" value` records an event. `assert test, "message"` stops execution if the test is false. `run` writes the program's `print` output to stdout. Use `trace` to see events, per-tick diffs, and call depth.

| Built-in | Result |
| --- | --- |
| `len(value)` | String, list, or map size |
| `push(list, value)` | New list with the value appended. Use `items = push(items, value)` to update a binding |
| `keys(map)` | List of keys in insertion order |
| `min(...)` / `max(...)` | Smallest or largest number from arguments or one list |
| `abs(number)` / `str(value)` | Absolute value or text representation |
| `range(stop)` / `range(start, stop[, step])` | List of integers with an exclusive stop |
| `print(...)` | Record one line of output and return `null` |

## Time-travel walkthrough

Start `python run.py debug examples/auction_house.cdsl` and enter these commands.

```text
step 2
vars
why nova_budget
branch nova-funded 2 nova_budget=95
compare main nova-funded
use nova-funded
continue
events
why lot
back 3
diff 2 3
export-html chrono-demo.html
```

Tick 0 is the initial state. Each tick after it captures the state after a source action, such as an assignment, condition check, event, print, function entry, or return. In the auction, `step 2` lands just after the 67-credit budget is declared. The fork inserts a checkpoint with 95 credits and resumes before the wallets are built. Rook buys the Clockwork Moon for 70 credits on `main`. Nova wins it for 82 credits on `nova-funded`.

Use `break <line>` and `continue` to reach the next recorded execution of a source line. `goto <tick>`, `step [n]`, and `back [n]` move the cursor. `vars` shows the active frame's visible bindings and `events` lists events through the cursor. `why <var>` shows each value change through the cursor, including function frame labels and fork edits. Use `branches` to list timelines and `use <name>` to switch between their saved cursors.

A fork uses the selected checkpoint on the active timeline and accepts a literal value, including a list or map. It updates a visible binding or adds a global if the name is absent. Checkpoint execution has already happened. To change a decision, fork before its condition runs. A runtime fault records the previous resumable state so you can fork at the fault, change a value, and retry. The default budget is 10,000 execution ticks per run or branch suffix. Set `--max-ticks N` on any subcommand to change it.

The debugger accepts one command per line from stdin or `--command-file commands.txt`. For short batches, repeat `-c`.

```console
python run.py debug examples/auction_house.cdsl -c "branch nova-funded 2 nova_budget=95" -c "compare main nova-funded"
python run.py export-html examples/auction_house.cdsl auction.html --branch nova-funded 2 nova_budget=95
```

## Test and verification

Run the suite from the `free` directory.

```console
python -m unittest discover -s codex-orch/chrono-dsl/tests -v
```

Verified on Windows with Python 3.13.14. The suite exercises parsing and diagnostics, deterministic replay, forks inside recursive calls, fault recovery, debugger input modes, and the exported HTML data. All four examples were run through `run.py`. A JavaScript DOM smoke test exercised scrubbing, source highlighting, and branch comparison. Browser rendering remains unverified in the sandbox. The HTML report contains complete recorded values and event payloads, so report size grows with the trace.
