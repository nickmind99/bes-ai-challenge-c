const element = {
  id: 'e_001',
  source: 'host',
  categoryId: 'OST_PipeCurves',
  viewportId: 'v_001',
  geometry: [[[20, 30], [100, 30]]],
  anchor: [60, 30],
  anchorRegion: { type: 'segments', segments: [[[20, 30], [100, 30]]] },
};

const category = {
  id: 'OST_PipeCurves',
  name: 'Pipes',
  enabled: true,
  tagText: 'Pipe',
  fontSizeMm: 3,
  tagSize: { width: 12, height: 3 },
};

const result = {
  schemaVersion: '0.4-fills',
  snapshotId: 'example',
  placements: [{ targetId: 'e_001', position: [74, 45], leader: [[60, 30], [74, 46.5]] }],
};

function JsonExample({ value }: { value: unknown }) {
  return <pre tabIndex={0}>{JSON.stringify(value, null, 2).replace(/\[\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\s*\]/g, '[$1, $2]')}</pre>;
}

function PlacementDiagram() {
  return (
    <svg className="help-diagram" viewBox="0 0 600 190" role="img" aria-label="Illustrative input geometry and output labels attached by leaders">
      <g fontSize="12" fill="currentColor">
        <text x="16" y="18">INPUT · drawing geometry</text>
        <text x="326" y="18">OUTPUT · tag placements</text>
      </g>
      {[12, 322].map(x => (
        <g key={x}>
          <rect x={x} y="32" width="266" height="146" rx="3" fill="var(--bg)" stroke="var(--line)" />
          <g stroke="#64afd8" fill="#64afd8" fillOpacity=".12">
            <rect x={x + 24} y="43" width="10" height="124" />
            <rect x={x + 190} y="43" width="10" height="124" />
          </g>
          <g stroke="var(--text)" fill="var(--text)" fillOpacity=".19">
            {[58, 91, 124].map(y => <rect key={y} x={x + 45} y={y} width="96" height="8" />)}
            <rect x={x + 218} y="82" width="27" height="12" />
          </g>
        </g>
      ))}
      <path d="M288 104H311 M304 98L311 104L304 110" fill="none" stroke="var(--muted)" strokeWidth="2" />
      <g stroke="#49bd89" fill="none" strokeWidth="1.3">
        {[62, 95, 128].map(y => (
          <g key={y}>
            <path d={`M416 ${y}L475 ${y + 12}`} />
            <rect x="475" y={y + 5} width="32" height="14" />
            <circle cx="416" cy={y} r="2" fill="#49bd89" />
          </g>
        ))}
      </g>
      <g fill="#49bd89" fontSize="9" textAnchor="middle">
        {[74, 107, 140].map(y => <text key={y} x="491" y={y + 3}>Pipe</text>)}
      </g>
    </svg>
  );
}

export const guideSteps = ['Overview', 'Input data', 'Requirements', 'Output JSON', 'Submission'] as const;

export function ChallengeGuideContent({ step }: { step: number }) {
  return (
    <>
      <section className="guide-step" id="guide-step-1" role="tabpanel" aria-labelledby="guide-tab-1" tabIndex={0} hidden={step !== 0}>
        <h3><span>01</span> Objective and environment</h3>
        <div className="guide-intro">
          <strong>Automatically annotate a drawing</strong>
          <p>Given a simplified engineering drawing and its settings, generate a readable tag layout. Each tag is a rectangular label connected to a drawing element by a leader.</p>
          <PlacementDiagram />
          <p>You have up to 6 hours. We expect a prototype, not a production system. Multiple correct layouts are possible.</p>
        </div>
        <p>Choose your language, libraries, architecture and approach. There is no prescribed model or placement algorithm. Python is preferred for this role, but other languages are accepted. AWS deployment and RAG are not required. Explain your choices and trade-offs. Do not hardcode results or manually author the submitted placements.</p>
        <p>The supplied viewer is an inspection tool. You do not need to modify it, install Revit or integrate your solution with the viewer. Run your own solution independently.</p>
        <p>Open the separate <strong>Platform guide</strong> (book icon in the toolbar) for viewer controls and the archive workflow. Use the supplied snapshot ZIPs as your inputs.</p>
        <div className="guide-card"><h4>Supplied dataset</h4><p>Read <code>data/references/Annotation_Pattern_Atlas.pdf</code> (32 paired examples) and the two real drawing crops for drafting intent. These illustrate acceptable approaches, not a unique solution.</p><p><strong>Required:</strong> <code>03_snapshot.zip</code> and <code>02_snapshot.zip</code> in <code>data/snapshots/</code>. The other six archives are optional; 00 and 04 are large stress cases. Prioritize the two required cases within the six-hour limit; submit partial results and explain limitations if necessary.</p><p>All eight assignment snapshots start without existing tags. Keep the original settings for assessed results. Treat drawing data as confidential; do not publish, redistribute or send it to external services without authorization from BES.</p></div>
        <p>To start the viewer, run <code>docker compose up --build -d</code> from the package root and open <code>http://localhost:5179</code>. See README for setup details.</p>
      </section>

      <section className="guide-step" id="guide-step-2" role="tabpanel" aria-labelledby="guide-tab-2" tabIndex={0} hidden={step !== 1}>
        <h3><span>02</span> Input contract</h3>
        <pre>{'snapshot.zip\n├── snapshot.json\n└── settings/\n    └── challenge.json'}</pre>
        <p>Extract these two JSON files locally for your solution. In the viewer, click geometry to inspect an element and use Settings to inspect the configuration. Both files carry the same <code>snapshotId</code> and <code>schemaVersion</code>.</p>
        <div className="guide-columns guide-code-pair">
          <div><h4>snapshot.json · element</h4><JsonExample value={element} /></div>
          <div><h4>settings/challenge.json · category</h4><JsonExample value={category} /></div>
        </div>
        <dl className="guide-fields">
          <dt>bounds / viewports</dt><dd>Rectangles [minX, minY, maxX, maxY]. All coordinates are in sheet paper millimetres, X right, Y up. Viewports share the sheet coordinate system. Empty viewport frames are not targets.</dd>
          <dt>elements</dt><dd>Host and linked objects with unique IDs, categories and viewport references. <code>geometry</code> is an array of paths of [x,y] points. Optional <code>fills</code> contains polygons (outer ring, then holes). Display colors and capture notes are informational. Some supplied drawings have capture warnings. Linked geometry is supported but absent from the eight assignment snapshots.</dd>
          <dt>anchor</dt><dd>The supplied leader start for a host element. Optional <code>anchorRegion.segments</code> contains allowed line segments for moving the anchor.</dd>
          <dt>categories</dt><dd>Enabled categories identify eligible host targets. Use the exact numeric <code>tagSize.width</code> and <code>tagSize.height</code>. Text and font size are display metadata; no text measurement is required.</dd>
          <dt>placement</dt><dd><code>ignoreLinkedElements</code> controls whether linked geometry is an obstacle. <code>skipAlreadyTaggedElements</code> excludes host targets referenced by existing tags when enabled.</dd>
          <dt>existingTags</dt><dd>Existing annotation bounds and paths with optional <code>targetId</code> or <code>targetIds</code>. Newer exports may include <code>textBoxes</code> and <code>annotationPaths</code>; older exports may be approximate. Text content is not included. Layer visibility affects display only. All eight supplied assignment snapshots have an empty existingTags array. Other inputs may contain annotations; preserve them and respect the skip-existing setting.</dd>
        </dl>
      </section>

      <section className="guide-step" id="guide-step-3" role="tabpanel" aria-labelledby="guide-tab-3" tabIndex={0} hidden={step !== 2}>
        <h3><span>03</span> Expected placement quality</h3>
        <div className="guide-card">
          <h4>Eligibility and geometric constraints</h4>
          <ul>
            <li>Attempt every eligible host element in enabled categories. Never tag linked elements. Respect the supplied skip-existing rule and return at most one placement per target.</li>
            <li>Keep the complete tag rectangle inside its target viewport and sheet, using the supplied width and height.</li>
            <li>Avoid overlap between tag bodies, drawing geometry and existing annotations. Disabled host categories remain obstacles; respect the linked-geometry flag. Filled areas count as obstacles, except holes unless occupied by other geometry.</li>
            <li>Start the leader at the supplied anchor or on an allowed anchor segment. End it at the midpoint of a tag side. Keep the complete leader inside its target viewport and sheet. Straight and bent leaders are acceptable.</li>
            <li>Avoid leader crossings and intersections with other tag bodies. Avoid unnecessary intersections with unrelated geometry; contact at the target anchor is expected.</li>
          </ul>
        </div>
        <div className="guide-card">
          <h4>Readability and completeness</h4>
          <ul>
            <li>Prefer clear, reasonably short leaders, consistent spacing and visual alignment.</li>
            <li>Group nearby tags when that improves readability; separate placements are also valid. A visual group still contains individual tags for individual targets.</li>
            <li>If a valid placement cannot be found, omit that target and explain why. Partial solutions are welcome, but omissions affect coverage.</li>
          </ul>
        </div>
        <p>Do not alter the original geometry, category selection or tag dimensions for submission. Changing settings is allowed only for separate experiments.</p>
        <p>The manual tools described in the Platform guide demonstrate the output format; they are not an automatic solution and do not check collisions.</p>
      </section>

      <section className="guide-step" id="guide-step-4" role="tabpanel" aria-labelledby="guide-tab-4" tabIndex={0} hidden={step !== 3}>
        <h3><span>04</span> Output contract</h3>
        <div className="guide-columns">
          <div><JsonExample value={result} /></div>
          <div>
            <p>Produce <code>result.json</code> for each assigned snapshot. Copy its exact <code>schemaVersion</code> and <code>snapshotId</code>.</p>
            <p>Each placement references one host element using <code>targetId</code>. <code>position</code> is the lower-left corner of the tag rectangle, not its center.</p>
            <p><code>leader</code> is an ordered list of 2–32 finite [x,y] points from the element to the tag. A straight leader needs two points. Additional points may represent bends.</p>
            <p>Use the stored tag dimensions from the settings; no extra box or text fields are needed. The example uses a 12 × 3 mm tag and illustrative coordinates only.</p>
            <p>An empty or partial <code>placements</code> array is structurally valid but not necessarily a good result.</p>
          </div>
        </div>
      </section>

      <section className="guide-step" id="guide-step-5" role="tabpanel" aria-labelledby="guide-tab-5" tabIndex={0} hidden={step !== 4}>
        <h3><span>05</span> Review, submit and evaluation</h3>
        <p>Open the exact input ZIP used by your solution. Click <strong>Import result</strong> and select its JSON. Use zoom, pan and layer toggles to inspect the layout.</p>
        <p><strong>Green means generated, not validated.</strong> The viewer checks the result structure, snapshot identity, host target IDs and duplicate targets. It does not check enabled-category eligibility, completeness or geometric correctness, and is not a scoring tool.</p>
        <div className="guide-card">
          <h4>Deliverables</h4>
          <ul>
            <li>Source code or repository with concise, reproducible run instructions, including external dependencies or API requirements. Never include API keys.</li>
            <li>Generated result JSON for the two required snapshots (and any optional cases attempted), with a clear mapping to the input. If time runs out, submit partial results.</li>
            <li>A short explanation of your approach, AI usage if any, trade-offs, limitations, missing targets and possible improvements. Report approximate runtime and how results were checked.</li>
            <li>If using an LLM or another external AI service, identify the provider/model, describe handling of invalid responses and service failures, what data is sent externally under applicable data-handling permissions, and report available token usage and estimated run cost (or explain why unavailable).</li>
          </ul>
        </div>
        <div className="guide-card">
          <h4>Evaluation</h4>
          <p>We evaluate coverage, geometric validity, readability and consistency, reproducibility, and technical reasoning. When external AI services are used, reliability, data handling and resource usage are also considered. A short note on production trade-offs is welcome; no production deployment is expected. Different valid solutions are welcome. We may run your solution on a new snapshot or with different category settings during evaluation.</p>
        </div>
      </section>
    </>
  );
}
