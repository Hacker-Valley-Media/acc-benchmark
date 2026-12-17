# ACC Benchmark: agent notes

Public repo. Everything committed here is published.

- `data/browser-<date>.jsonl` is the source of every leaderboard number. Never hand-edit a score; regrade from transcripts with `bun browser/src/matrix.ts regrade` and re-export.
- `bun leaderboard.ts` rewrites `docs/index.html` and the blocks between the `<!-- top -->` and `<!-- home -->` markers in `README.md`. Edit the generator, not the generated text.
- Keep the Interceptor section last on the page and in the README.
- Before committing, scan the diff and the commit message for local paths (`/Users/`, `/Volumes/`), host names, IP addresses, emails, session ids, and keys. `browser/config/hosts.json` and `browser/runs/` are gitignored and must stay that way.
- Third-party tool skills are not committed; `browser/vendor/*/PROVENANCE.txt` says how to fetch each one.
- Checks: `bun test browser/src` and `./node_modules/.bin/tsc -p .`.
