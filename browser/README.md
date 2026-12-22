# Browser control benchmark

19 tasks, 10 browser tools, any number of models. Every run is one agent CLI, one model, one tool, one task, in a fresh browser.

## Layout

| Path | What it is |
|---|---|
| `config/tasks-public.json` | P1 to P10: tasks on live public sites, with their graders |
| `config/tasks-lab.json` | S1 to S9: tasks on the local lab pages, with their graders |
| `config/conditions.json` | One entry per tool: the agent's instructions, the command rules, start, stop and health commands |
| `config/conditions.vm.json` | Overrides for running the tools inside VMs |
| `config/hosts.example.json` | Copy to `config/hosts.json`: your VMs (ssh targets), scratch folder, and guest paths |
| `fixtures/` | The lab pages, served by `src/server.ts` on `127.0.0.1:3241` |
| `vendor/<tool>/PROVENANCE.txt` | Where each tool's own skill comes from and how to fetch it |
| `src/matrix.ts` | The model × tool runner used for the published leaderboard |
| `src/cli.ts` | A simpler runner: one model (Codex), tools on the same machine |
| `src/validators.ts`, `src/judge.ts`, `src/validation.ts` | Answer graders, the LLM judge, and the command rules |

## Rules every run follows

- The agent sees only the tool under test and that tool's own skill, in a bare home folder.
- After the tool starts, the VM brings Finder to the front, so the browser works in the background as it would while a person uses another app. A browser that is the frontmost app drops OS-level (trusted) input.
- Keep the guests unlocked: turn off the screen saver and run `caffeinate -dimsu` in each. A locked screen leaves no window for trusted input.
- Every shell command must start with the tool's command. No curl, wget, python, web search, other browser tools, or reading the bench's own files.
- At most 8 tool commands per task. Commands that only close the agent's own session, tab, or group (cleanup) do not count toward the cap.
- The final reply ends with `ANSWER:` and `EVIDENCE:` lines. Graders read the answer; P3 answers go to the LLM judge (`config/models.json`). P9 is checked against a dated answer key in `config/tasks-public.json`, and goes to the judge, along with the key, when it has anything beyond the expected names and a few plain words (an extra name, a quoted citation, winners for another year).

## Run the model × tool matrix

This is how the published data was made: agents run on a macOS host, each tool runs in its own browser inside a macOS VM, and forwarding shims carry each tool command over ssh.

1. On the host: install [Bun](https://bun.sh), run `bun install` at the repo root, and sign in to each agent CLI you want to test (`codex`, `claude`, `grok`, `agy`, `opencode`). Models are listed in `MODELS` in `src/matrix.ts`.
2. In each VM: install the tools at the versions you want to test (the published run used the versions on the leaderboard), Chrome for Testing, Bun, and a copy of this repo. Start the lab pages there with `bun browser/src/server.ts`.
3. On the host, fetch each tool's skill into `vendor/<tool>-skill/<skill name>/` as its `PROVENANCE.txt` shows. A run whose skill is missing stops with a setup failure before the agent starts. Interceptor's skill is read from its install (`/Library/Application Support/Interceptor/skills/interceptor-browser`).
4. `cp browser/config/hosts.example.json browser/config/hosts.json` and fill in your VMs.
5. Run:

```sh
bun browser/src/matrix.ts setup                       # ssh masters, shims, OpenCode warm-up
bun browser/src/matrix.ts probe --model sonnet --tool playwright-cli --task P1 --vm vm1   # one run, printed
bun browser/src/matrix.ts plan --round r1 --reps 2    # queue every model × tool × task
bun browser/src/matrix.ts start --round r1            # one worker per (VM, tool) slot
```

Set `ACC_PROVIDER_CAP="opencode=18"` (any provider: `claude`, `codex`, `agy`, `grok`, `opencode`) on `start` to limit how many runs one provider has in flight. A run that never reached the model (a usage limit or sign-in failure, no tokens used) goes back in the queue; `export.ts` keeps the attempt that reached the model. Each slot gives OpenCode its own data folder, because parallel runs sharing one session database failed with "database is locked".

Rows land in `browser/runs/r1/*.jsonl`. To regrade saved transcripts after a grader change: `bun browser/src/matrix.ts regrade --round r1 --mode cleanup --offline --out <new folder>`.

If the Codex account that runs the judge is at its usage limit, set `ACC_JUDGE_AGY=gemini-4-neon-high` on `start` (or on `regrade`) to judge through Antigravity instead, and say so in the README's grading note. It is more lenient on P3: check that each passed answer names the license and quotes where the page shows it.

To publish a round: `bun browser/src/export.ts browser/runs/r1 data/browser-<date>.jsonl --date <date> --versions <tool>=<version>,...`, then `bun leaderboard.ts`. The export keeps the published fields and replaces local paths, host names, addresses, and session ids (including the values in your `hosts.json`) with placeholders. The leaderboard shows each tool from its most recent date.

## Run the single-model runner

`src/cli.ts` runs one Codex model against tools installed on the same machine, using `config/conditions.json` as is.

```sh
bun browser/src/cli.ts run --suite public_web --condition playwright-cli --task P1
bun browser/src/cli.ts matrix --condition interceptor,axi --repeat 2
bun browser/src/cli.ts report
```

## Data format

Each line of `data/browser-<date>.jsonl` is one run:

| Field | Meaning |
|---|---|
| `model`, `modelId`, `provider` | Model key, the exact model id, and the agent CLI that ran it |
| `tool`, `toolVersion`, `task`, `suite`, `rep` | Tool id and version, task id, `public_web` or `lab`, and the pass number |
| `pass`, `gradeMode`, `reason` | The grade; `gradeMode` is `deterministic`, `judge`, or `invalid` (a rule break, no answer, or over the cap) |
| `answer` | The agent's final answer (first 600 characters) |
| `secs`, `input`, `cached`, `output` | Wall-clock seconds and token counts |
| `commands`, `cleanupCommands`, `skillReads`, `commandLog` | Tool commands run (each cut to 200 characters), how many were cleanup, and how many times the agent read its skill |

`data/effort-<date>.jsonl` has the same fields. It holds one model at several effort levels with Interceptor only (the model key ends in the level, such as `opus-5-6-low`), feeds the effort table, and does not count toward the rankings.

Local paths, host names, and session ids in `reason`, `answer`, and `commandLog` are replaced with placeholders such as `<run>`, `<cwd>`, and `<vm-ip>`.
