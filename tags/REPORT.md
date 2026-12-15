# Report

## Approach

Rules are checked by code, and the LLM only chooses among valid placements.

1. **Targets** (code): `source == "host"`, category enabled in `settings/challenge.json`, no existing tag.
2. **Bundles** (code): neighbouring parallel elements of one category (anchors ≤ 10 mm apart, nothing
   else between them) get one column of tags in the same order as the elements. Groups are
   all-or-nothing: a group that does not fit goes to the agent element by element.
3. **Agent** (LLM, one conversation per element): code sends the element description, nearby tags,
   untagged neighbours and up to 6 pre-checked options with scores. The model answers with one
   `place_tag` call (an option or its own x, y, side). `place_tag` runs the full rule check, stores
   only valid placements and returns the violations so the model can retry (max 3 calls).
   Viewports run in parallel threads; inside a viewport elements go one by one, so every call sees the
   tags already placed.
4. **Fallback** (code): if the model fails (API error, no tool call, 3 rejections), code places the
   best-scored valid option.
5. **Make room** (code): an element with no free spot gets one by removing the tags within 30 mm,
   placing it first and putting the others back; everything is undone if one of them cannot be put back.

All rules are in `rules.py` (`RULES`): hard rules H1–H11 (README contract) and soft rules S1–S6
(atlas: short leaders, few crossings, angled leader with a horizontal landing, clearance,
aligned columns). The same text is the agent's system prompt and every rule is checked by `Board.check`.
Geometry: shapely STRtrees over drawing paths, fills, existing annotations and new tags.

## AI usage

- Provider/model: OpenAI `gpt-4.1-mini` by default, through LangChain `init_chat_model`, so
  any LangChain provider works (`--model provider:model`). The key is read from the provider's
  environment variable (`OPENAI_API_KEY`); there are no keys in the code.
- Invalid responses: no tool call or an invalid placement → the violations go back to the model (max 3 calls);
  an invalid placement is never stored. Service failures: LangChain retries (2) and a 120 s timeout;
  after that the deterministic fallback places the tag. A run never stops because of the LLM.
- Data sent externally: per element only coordinates and ids: element id, category name, anchor,
  bounding box, viewport bounds, nearby tag positions, neighbour anchors and placement options.
  No file contents, sheet names or project data. The agent only runs with `--allow-external-ai`.
- Tokens and cost: counted from the provider's usage metadata and written to `<name>_report.json`.
  About 1.8k input and 15 output tokens per call. At $0.40 / $1.60 per 1M tokens, one call costs about $0.0008.

## Results

| snapshot | targets | placed | in columns | agent | fallback | moved neighbours | missing | LLM calls | tokens in / out | cost | runtime |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 03 | 259 | **259** | 150 | 108 | 0 | 1 | 0 | 108 | 194.9k / 1.5k | ~$0.08 | 111 s |
| 02 | 546 | **482** | 159 | 309 | 0 | 14 | 64 | 310 | 568.6k / 4.4k | ~$0.23 | 545 s |

Model `openai:gpt-4.1-mini`. Numbers come from `03_report.json` and `02_report.json` of the submitted run. Total cost is about $0.31.

Offline test with a fake model that fails every 3rd call: 03 got 259/259 tags in 43 s; 02 got 483/546 in 255 s.

## How results were checked

`python -m tagplacer validate <archive> <result.json>` loads the file as written (rounded
coordinates), re-checks every tag against all rules with all other tags present and reports
missing targets, hard-rule violations and soft-rule warnings. Result for the submitted files: 03 has 259/259 tags and 02 has 482/546 tags. Both have 0 format errors and 0 hard-rule violations.
Soft-rule warnings: S2 (leader crosses unrelated geometry) is reported for 185 tags in 03 and 308 in 02.

## Missing targets and limitations

- 02: 64 of 546 elements have no tag (ids listed in `02_report.json`). Each of them has a valid spot on an empty sheet, but
  the spots are taken by neighbours' tags in dense areas. Re-placing the tags within 30 mm, or also
  moving the column tags, did not help (481–483 placed).
- Elements are placed greedily, one by one, so an early tag can take the only spot of a later one.
- The search only tries tags close to the element. Long leaders into free space are not tried.
- Many leaders cross unrelated geometry (soft rule S2) in dense drawings.
- One LLM call per element is slow (most of the runtime) and adds limited quality over the scored options.

## Possible improvements

- A global placement step (e.g. local search / simulated annealing over all tags of a viewport)
  instead of greedy order, to close the remaining gaps.
- Wider candidate search with longer leaders for dense areas.
- Call the LLM only for elements where the options are close in score or cross geometry, and place
  the rest by code. This makes the run faster and cheaper.
- Production: cache results per snapshot and send only coordinates to an approved or self-hosted model.
