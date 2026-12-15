# tagplacer

Automatic tag placement for BES AI Challenge snapshot archives.

Pipeline:
1. **Code** – select the elements that need a tag (`source == "host"`, category enabled, not already tagged).
2. **Code** – bundles of neighbouring parallel elements get an ordered column of tags.
3. **Agent** (any LangChain chat model) – for every other element the model picks one of the
   pre-checked options or its own spot through the `place_tag` tool. The tool checks every rule
   and rejects invalid placements (max 3 tries). If the model fails, code places the best valid spot.
   Viewports run in parallel.
4. **Code** – an element left without a spot gets room by moving the tags around it.

The rule list is in `tagplacer/rules.py` (`RULES`). It goes into the agent's system prompt and every
rule is checked by `Board.check`. The approach and the results are described in [REPORT.md](REPORT.md).

## Setup

Python 3.9+.

```sh
python3 -m venv .venv
.venv/bin/pip install -r tags/requirements.txt
```

## Usage

Run from the `tags/` directory.

```sh
# Archive summary and the number of tag targets
../.venv/bin/python -m tagplacer info ../data/snapshots/03_snapshot.zip

# Place tags -> ../results/03_result.json + 03_report.json (tokens, runtime, missing).
# Sends drawing coordinates to the AI provider: run only with authorisation.
export OPENAI_API_KEY=...           # default model openai:gpt-4.1-mini
../.venv/bin/python -m tagplacer place ../data/snapshots/03_snapshot.zip --allow-external-ai

# Re-check a result against every rule (no AI)
../.venv/bin/python -m tagplacer validate ../data/snapshots/03_snapshot.zip ../results/03_result.json
```

Another provider: install its LangChain package and set its key, e.g.
`pip install langchain-anthropic`, `export ANTHROPIC_API_KEY=...`, `--model anthropic:claude-sonnet-5-5`.
