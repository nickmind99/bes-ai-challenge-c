# tagplacer

Automatic tag placement for BES AI Challenge snapshot archives.

Pipeline:
1. **Deterministic** – read the archive and select the elements that need a tag
   (`source == "host"`, category enabled, not already tagged).
2. **Agent** (any LangChain chat model) – for each element Python prepares the element
   description and pre-validated placement options; the model answers with one `place_tag`
   call. A deterministic rule check runs inside `place_tag` and rejects any placement that
   breaks a hard rule, returning the violations so the model can retry (max 3 tries).
   Viewports run in parallel; inside a viewport elements go one by one.
3. Write `result.json` and a report with token usage (cost = tokens x the provider's prices).

## Setup

Requires Python 3.9+ and an API key for the chosen LLM provider.

```sh
python3 -m venv .venv
.venv/bin/pip install -r tags/requirements.txt
```

## Usage

Run from the `tags/` directory:

```sh
# Summarise an archive and count its tag targets
../.venv/bin/python -m tagplacer info ../data/snapshots/03_snapshot.zip

# Place tags (sends drawing coordinates to the AI provider - only with authorisation).
# The key comes from the provider's environment variable.
export OPENAI_API_KEY=...           # default model openai:gpt-4.1-mini
../.venv/bin/python -m tagplacer place ../samples/quick-start.zip --allow-external-ai

# Another provider: install its LangChain package and pass --model provider:model
../.venv/bin/pip install langchain-anthropic
export ANTHROPIC_API_KEY=...
../.venv/bin/python -m tagplacer place ../samples/quick-start.zip --allow-external-ai --model anthropic:claude-opus-5-5
```
