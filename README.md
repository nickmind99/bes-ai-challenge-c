# BES AI Challenge — Intelligent tag placement

A standalone take-home exercise for AI Engineer (LLM / AWS) candidates. The supplied web viewer is a local inspection and demonstration tool; your task is to develop a separate solution that automatically annotates engineering drawings.

## Quick start

1. Extract the package and install Docker Desktop (or Docker Engine with Compose v2).
2. From the directory containing `docker-compose.yml`, run:

   ```sh
   docker compose up --build -d
   ```

3. Open http://localhost:5179 in a recent Chrome, Edge or Firefox browser.
4. Open **Help (?)** in the top-right corner for the assignment and input/output contract, or the **Platform guide** (book icon) for viewer controls. Use **Choose archive** to open `data/snapshots/03_snapshot.zip`.

The first build requires internet access to download container images and npm dependencies. No Revit, .NET SDK, API credentials, database or remote server is needed to run the viewer. The viewer is bound to localhost. If port 5179 is occupied, set `BES_DOCKER_WEB_PORT` to a free port in the environment or in a local `.env` file and use that port in the browser.

```sh
docker compose ps
docker compose down
```

## Assignment

**Time budget: up to 6 hours.** We expect a prototype, not a production system.

Given a snapshot ZIP, produce a JSON file containing automatically generated tag placements. A tag is a rectangular text label with a leader linking it to its drawing element. The objective is to create a readable, consistent layout while respecting the supplied settings and geometric constraints.

You are free to choose your language, libraries, architecture and approach. There is no prescribed model, algorithm or unique correct layout. Python is preferred for this role, but other languages are accepted. AWS deployment, a RAG system and viewer integration are not required. Explain the approach you chose and why. Do not hardcode a result for a particular drawing or manually author the submitted placements. The viewer is supplied as-is; extending it or integrating your solution into it is not required.

### Supplied data and scope

The complete dataset is included in `data/`. The annotation atlas contains 32 controlled comparisons of undesirable and preferred layouts. The two cropped drawing references illustrate actual drafting conventions: direct inline leaders and ordered staircase leaders. Use these as examples of design intent, not as exact answers or mandatory routing templates. The reference images are not target snapshots.

| File | Purpose |
| --- | --- |
| `data/references/Annotation_Pattern_Atlas.pdf` | Synthetic drafting examples and explanations |
| `data/references/inline_annotation.png` | Real inline annotation example |
| `data/references/staircase_annotation.webp` | Real ordered staircase example |
| `data/snapshots/03_snapshot.zip` | Required: first practical case |
| `data/snapshots/02_snapshot.zip` | Required: second practical case |
| `data/snapshots/01_snapshot.zip`, `05_snapshot.zip`, `06_snapshot.zip`, `07_snapshot.zip` | Optional additional cases |
| `data/snapshots/00_snapshot.zip`, `04_snapshot.zip` | Optional large-drawing stress tests |

Prioritize the two required snapshots within the six-hour time budget. Additional cases are optional; do not spend extra time just to process all eight. If the time budget prevents completion, submit the partial results you have and describe the limitations. Keep each original archive and its settings unchanged for assessed runs. All eight supplied assignment snapshots start with `existingTags: []`. No reference placements are embedded in these inputs. Some snapshots contain capture warnings (incomplete fill capture or approximate viewport transforms); interpret the geometry as supplied. The reference drawing crops may include multiline text, but the exercise uses the simplified rectangular tag dimensions stored in each archive, not reproduction of the original text.

Treat the supplied data as confidential. Do not publish it in a public repository or redistribute it. Do not send confidential drawing data to external services unless explicitly authorized by BES. If using an authorized external service, explain what data was sent. The synthetic atlas is separate from the assignment input geometry.

### Requirements

- Attempt every host element whose category is enabled. Never tag linked elements. Respect `skipAlreadyTaggedElements` when relevant. Return at most one placement per target.
- Place each complete tag rectangle inside its target viewport (and inside the sheet). Keep the supplied tag dimensions unchanged.
- Avoid overlapping tag rectangles, existing annotations and drawing geometry, including disabled host categories. Respect `ignoreLinkedElements` when deciding whether linked geometry is an obstacle. Geometry includes paths and filled areas; holes in fills are empty space unless other geometry occupies them.
- A leader must start at the supplied anchor, or on an allowed anchor segment if present, and end at the midpoint of a tag side. Keep the complete leader within the target viewport and sheet. Straight or bent leaders are acceptable. Avoid leader crossings, intersections with other tag bodies and unnecessary intersections with unrelated geometry. Contact with the target at the anchor is expected.
- Aim for short, clear leaders, consistent spacing and alignment. Group nearby tags where that improves legibility; independent placements are acceptable where grouping is unsuitable. Grouping here means visual arrangement, not a single tag for multiple elements.
- If a valid placement cannot be found, omit that target and explain the limitation. Partial solutions are welcome, but omissions are considered in coverage. Do not change the supplied snapshot or settings to make the task easier.

### Data contract

Each input ZIP contains exactly two files:

```text
snapshot.json
settings/challenge.json
```

Both contain the same `schemaVersion` and `snapshotId`. All eight assignment snapshots use `0.4-fills`. All coordinates and dimensions are in sheet paper millimetres: X right, Y up. Viewports share one sheet coordinate system. `bounds` is `[minX, minY, maxX, maxY]`.

In `snapshot.json`, `elements` contain `id`, `source`, `categoryId`, `viewportId`, `geometry` (paths of `[x,y]` points), optional `fills` (each fill has `rings`: outer ring then holes), `anchor` for host elements, and optional `anchorRegion.segments` (allowed line segments). `existingTags` contains existing annotation bounds and leader paths if present; newer exports may also include `textBoxes` (oriented text frames) and `annotationPaths` (captured annotation linework). Older exports may contain approximate geometry. Text content is not included. Toggling this layer affects display only. All supplied assignment snapshots have an empty `existingTags` array. The contract still supports existing annotations for other inputs; if present, preserve them and respect the skip-existing setting. Empty viewport frames do not represent tag targets. Display colors and capture notes are informational. Linked elements are supported by the contract, although the eight assignment snapshots contain no linked geometry.

In `settings/challenge.json`, `categories` defines the enabled categories and numeric `tagSize.width` and `tagSize.height`. Use those stored dimensions, not a font measurement. `tagText` and `fontSizeMm` are display metadata. `placement` defines the two flags described above. Category and element IDs are opaque identifiers; do not infer geometry from them.

Output `result.json` (illustrative values only):

```json
{
  "schemaVersion": "0.4-fills",
  "snapshotId": "example",
  "placements": [
    {
      "targetId": "e_001",
      "position": [74, 45],
      "leader": [[60, 30], [74, 46.5]]
    }
  ]
}
```

Copy the exact input identity fields. `position` is the lower-left corner of the tag rectangle, not its center. `leader` lists 2–32 finite points in order from element to tag. The example uses a tag size of 12 × 3 mm. Do not add a separate tag rectangle or text field. A partial or empty `placements` array is structurally valid but not necessarily a good result.

### Inspect and submit

Open the exact input ZIP used to generate your result, then select **Import result** and load the JSON. The viewer checks the result structure, snapshot identity, host target IDs and duplicate targets, not geometric correctness, enabled-category eligibility, completeness or score. Green means a generated tag, not a verified collision-free placement. The **Create tag** tool is only a manual contract demonstration; it does not solve the assignment. Settings can be changed for experiments, but submissions must use the original supplied configuration.

Submit:

- Source code (archive or repository) and concise reproducible run instructions, including any external dependencies or API requirements. Never include API keys.
- Generated result JSON for both required snapshots and any optional cases attempted, with a clear mapping to the input file. Submit partial results if the time budget runs out.
- A brief explanation of the approach, AI usage if any, trade-offs, limitations, missing targets and possible improvements. Report approximate runtime and how results were checked. If using an LLM or other external AI service, identify the provider/model, describe how invalid responses and service failures are handled, what data is sent externally, and report available token usage and estimated run cost (or explain why unavailable).

We evaluate coverage of eligible elements, geometric validity, readability and consistency, reproducibility, and technical reasoning. When external AI services are used, reliability, data handling and resource usage are also considered. A short note on production trade-offs is welcome; no production deployment is expected. Different valid solutions are welcome. We may run your solution on a new snapshot or with different category settings during evaluation.

## Package layout

```text
README.md                 Setup and assignment
docker-compose.yml        Local viewer service
deploy/docker/            Container build and runtime configuration
web/                      Viewer source and contract regression tests
data/references/          Annotation atlas and two real drafting examples
data/snapshots/           Eight supplied snapshot ZIPs
samples/                  Synthetic quick-start input; see samples/README.md
```

The small quick-start snapshot is for exploring the viewer and contract. The assignment dataset is included in `data/snapshots/`. The older synthetic files in `web/tests/fixtures` are developer regression fixtures only, not assignment inputs or reference solutions.

## Optional viewer development

If you need to inspect or develop the viewer itself, use Node.js 24 and run from `web/`:

```sh
npm ci
npm test
npm run build
npm run dev
```

The tests exercise the data contract and manual editing utilities; they are not candidate placement scoring tests. The local development server uses port 5173; Docker uses 5179 by default. The viewer keeps drawing files in the browser and does not upload them to a service.
