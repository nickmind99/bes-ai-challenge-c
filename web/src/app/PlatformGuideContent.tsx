import type { ReactNode } from 'react';

export const platformSteps = ['Open ZIP', 'Inspect', 'Settings', 'Manual tags', 'Results'] as const;

// Synthetic vector illustrations, using the same theme tokens as Challenge Assignment.
// They describe viewer controls, not a suggested placement algorithm.
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return <svg className="help-diagram" viewBox="0 0 760 220" role="img" aria-label={label} fontFamily="Segoe UI, Arial, sans-serif" fontSize="12" fill="currentColor">{children}</svg>;
}
function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx="5" fill="var(--bg)" stroke="var(--line)" />;
}
function Button({ x, y, w, label, active = false }: { x: number; y: number; w: number; label: string; active?: boolean }) {
  return <g><rect x={x} y={y} width={w} height="26" rx="4" fill={active ? 'var(--accent)' : 'var(--button)'} stroke={active ? 'var(--accent)' : 'var(--line)'} /><text x={x + w / 2} y={y + 17} textAnchor="middle" fill={active ? 'var(--primary-text)' : 'currentColor'} fontSize="11">{label}</text></g>;
}
function Arrow({ x, y, to }: { x: number; y: number; to: number }) {
  return <path d={`M${x} ${y}H${to}m-7 -5 7 5 -7 5`} fill="none" stroke="var(--muted)" strokeWidth="1.5" />;
}
function Check({ x, y, label, checked = true, color }: { x: number; y: number; label: string; checked?: boolean; color?: string }) {
  return <g><rect x={x} y={y - 10} width="12" height="12" rx="2" stroke={checked ? 'var(--accent)' : 'var(--muted)'} fill={checked ? 'var(--accent)' : 'none'} />{checked && <path d={`M${x+2.5} ${y-4}l2.5 2.5 4.5 -5`} stroke="var(--primary-text)" fill="none" strokeWidth="1.5" />}{color && <rect x={x+19} y={y-9} width="9" height="9" rx="1" fill={color}/>}<text x={x+(color ? 34 : 19)} y={y} fontSize="11">{label}</text></g>;
}
function Note({ children }: { children: ReactNode }) {
  return <p className="small muted">{children}</p>;
}
function OpenDiagram() {
  return <Figure label="Start Docker, open the local viewer and select a snapshot ZIP">
    <Panel x={8} y={24} w={222} h={184}/><Panel x={266} y={24} w={486} h={184}/>
    <text x="20" y="16" fontWeight="600">01 · Start the local viewer</text><text x="278" y="16" fontWeight="600">02 · Open a drawing</text>
    <text x="22" y="47" fill="var(--muted)" fontSize="11">Terminal · project root</text>
    <rect x="20" y="58" width="198" height="64" rx="4" fill="var(--panel)" stroke="var(--line)"/>
    <g fontFamily="Consolas, monospace" fontSize="11"><text x="29" y="78">docker compose up</text><text x="29" y="96">--build -d</text></g>
    <text x="22" y="149" fontSize="11" fill="var(--muted)">Browser</text><text x="22" y="168" fontSize="12">http://localhost:5179</text>
    <Arrow x={236} y={116} to={259}/>
    <rect x="266" y="24" width="486" height="31" rx="5" fill="var(--surface)" stroke="var(--line)"/>
    <text x="280" y="44" fontWeight="600"><tspan fill="var(--accent)">BES</tspan> AI Challenge</text>
    <rect x="324" y="68" width="369" height="124" rx="6" fill="none" stroke="var(--muted)" strokeDasharray="5 5"/>
    <text x="509" y="98" textAnchor="middle" fontSize="15" fontWeight="600">Open a drawing</text><text x="509" y="119" textAnchor="middle" fill="var(--muted)">Drop a snapshot ZIP here</text>
    <Button x={444} y={133} w={130} label="Choose archive" active/>
  </Figure>;
}
function WorkspaceDiagram() {
  return <Figure label="Viewer overview with layer visibility on the left, drawing and fit control in the centre and Element inspector on the right">
    <Panel x={6} y={7} w={748} h={206}/>
    <rect x="6" y="7" width="748" height="30" rx="4" fill="var(--surface)" stroke="var(--line)"/>
    <text x="18" y="26" fontWeight="600"><tspan fill="var(--accent)">BES</tspan> AI Challenge</text>
    <Button x={449} y={9} w={84} label="Export ZIP"/><Button x={539} y={9} w={48} label="Close"/><Button x={595} y={9} w={106} label="Import result" active/>
    <g stroke="var(--line)"><path d="M164 37V213M558 37V213"/></g>
    <text x="18" y="56" fontWeight="600">Snapshot</text><text x="18" y="72" fontSize="10" fill="var(--muted)">sample.zip</text>
    <text x="18" y="94" fontWeight="600">Layers</text>
    <Check x={18} y={113} label="Host elements" color="#a6afb9"/><Check x={18} y={132} label="Linked elements" color="#64afd8"/><Check x={18} y={151} label="Existing tags" color="#d7a63d"/><Check x={18} y={170} label="Generated tags" color="#49bd89"/>
    <Button x={174} y={44} w={86} label="Create tag"/><Button x={510} y={44} w={38} label="Fit"/>
    <rect x="196" y="82" width="330" height="116" fill="none" stroke="var(--muted)" strokeDasharray="4 4"/>
    <g stroke="var(--muted)" fill="var(--muted)" fillOpacity=".12"><rect x="226" y="106" width="154" height="8"/><rect x="226" y="139" width="154" height="8"/><rect x="226" y="172" width="154" height="8"/></g>
    <rect x="226" y="139" width="154" height="8" fill="var(--accent)" fillOpacity=".18" stroke="var(--accent)"/>
    <g stroke="#64afd8" fill="#64afd8" fillOpacity=".12"><rect x="424" y="92" width="12" height="94"/></g>
    <g stroke="#49bd89" fill="none"><path d="M300 176L450 162"/><rect x="450" y="155" width="50" height="14"/></g>
    <g fontSize="11"><text x="568" y="54" fill="var(--muted)">Settings</text><text x="638" y="54" fontWeight="600">Element</text><text x="705" y="54" fill="var(--muted)">Result</text></g>
    <path d="M624 60H686" stroke="var(--accent)" strokeWidth="2"/>
    <text x="570" y="82" fontWeight="600">Element JSON</text>
    <g fontSize="10" fontFamily="Consolas, monospace"><text x="570" y="104">{'{'}</text><text x="578" y="119">{'"id": "e_002",'}</text><text x="578" y="134">{'"source": "host",'}</text><text x="578" y="149">{'"anchor": [60, 30]'}</text><text x="570" y="164">{'}'}</text></g>
    <Button x={570} y={179} w={164} label="Download element JSON"/>
  </Figure>;
}
function SettingsDiagram() {
  return <Figure label="Example settings draft with one enabled category, followed by Export ZIP preserving snapshot.json and writing challenge.json">
    <Panel x={8} y={10} w={270} h={200}/><text x="20" y="30" fontWeight="600">Settings</text><text x="264" y="30" textAnchor="end" fontSize="10" fill="var(--pending)">Unexported</text>
    <Check x={20} y={49} label="Ignore linked elements" checked={false}/><Check x={20} y={66} label="Skip already tagged elements"/>
    <path d="M20 78H266" stroke="var(--line)"/><text x="20" y="94" fontWeight="600">Categories to tag</text>
    <Check x={20} y={114} label="Pipes"/><Check x={156} y={114} label="Walls" checked={false}/>
    <text x="20" y="134" fontSize="10" fill="var(--muted)">Tag text</text><rect x="20" y="140" width="246" height="21" rx="3" stroke="var(--line)" fill="var(--surface)"/><text x="27" y="154">Pipe</text>
    <text x="20" y="177" fontSize="10" fill="var(--muted)">Font size (mm)</text><text x="155" y="177" fontSize="10" fill="var(--muted)">Tag size (mm)</text>
    <rect x="20" y="182" width="98" height="19" rx="3" stroke="var(--line)" fill="var(--surface)"/><text x="28" y="195">3</text><text x="155" y="195" fontSize="10">Auto-calculated</text>
    <Arrow x={287} y={110} to={313}/><Button x={322} y={97} w={104} label="Export ZIP" active/><Arrow x={435} y={110} to={461}/>
    <Panel x={470} y={35} w={282} h={151}/><text x="484" y="57" fontWeight="600" fontSize="12">sample-configured.zip</text>
    <path d="M484 66H738" stroke="var(--line)"/>
    <g fontFamily="Consolas, monospace" fontSize="11"><text x="484" y="88">snapshot.json</text><text x="484" y="124">settings/</text><text x="496" y="145">challenge.json</text></g>
    <text x="738" y="88" textAnchor="end" fill="var(--muted)" fontSize="10">unchanged</text><text x="738" y="145" textAnchor="end" fill="var(--accent)" fontSize="10">updated</text>
    <text x="611" y="203" textAnchor="middle" fontSize="10" fill="var(--muted)">Source ZIP stays unchanged</text>
  </Figure>;
}
function ManualDiagram() {
  return <Figure label="Create a manual tag by selecting a host element and clicking the label centre; edit the blue anchor and amber elbow handles">
    {[8, 262, 516].map(x=><Panel key={x} x={x} y={30} w={236} h={180}/>)}
    <text x="8" y="18" fontWeight="600">1 · Select host</text><text x="262" y="18" fontWeight="600">2 · Place centre</text><text x="516" y="18" fontWeight="600">3 · Edit tag</text>
    <Button x={20} y={40} w={91} label="Create tag" active/>
    {[8,262,516].map(x=><g key={x} stroke="var(--muted)" fill="var(--muted)" fillOpacity=".12"><rect x={x+20} y="105" width="84" height="10"/><rect x={x+20} y="157" width="84" height="10"/></g>)}
    <rect x="28" y="105" width="84" height="10" stroke="var(--accent)" fill="var(--accent)" fillOpacity=".25"/>
    <path d="M65 107l3 22 5-7 8-2Z" fill="var(--text)" stroke="var(--bg)"/>
    <text x="126" y="190" fontSize="10" textAnchor="middle" fill="var(--muted)">Click visible host geometry</text>
    <path d="M324 110L410 75" stroke="#49bd89" fill="none" strokeDasharray="4 4"/>
    <rect x="410" y="65" width="66" height="20" rx="1" stroke="#49bd89" fill="none" strokeDasharray="4 3"/>
    <path d="M437 75H449M443 69V81" stroke="var(--text)"/><text x="443" y="100" fontSize="10" textAnchor="middle" fill="var(--muted)">Click centre</text>
    <text x="380" y="190" fontSize="10" textAnchor="middle" fill="var(--muted)">Position the example label</text>
    <g stroke="#49bd89" fill="none" strokeWidth="1.6"><path d="M578 110L630 75H666"/><rect x="666" y="65" width="66" height="20"/></g><text x="699" y="79" fill="currentColor" fontSize="10" textAnchor="middle">Pipe</text>
    <circle cx="578" cy="110" r="5" fill="#60a5fa" stroke="var(--bg)"/><rect x="625" y="70" width="10" height="10" fill="#f0a84b" stroke="var(--bg)"/>
    <path d="M578 117L559 134" stroke="var(--muted)"/><text x="530" y="145" fontSize="10">Anchor</text><path d="M630 68L620 55" stroke="var(--muted)"/><text x="590" y="50" fontSize="10">Elbow</text><text x="699" y="102" fontSize="10" textAnchor="middle">Drag label</text>
    <Check x={529} y={192} label="Leader elbow"/>
  </Figure>;
}
function ResultDiagram() {
  return <Figure label="Open the matching ZIP, import result.json and review generated tags in the Result inspector">
    <Panel x={8} y={16} w={192} h={188}/><text x="20" y="36" fontWeight="600">Matching input</text>
    <rect x="20" y="49" width="168" height="31" rx="4" stroke="var(--line)" fill="var(--surface)"/><text x="31" y="68">sample.zip</text>
    <rect x="20" y="90" width="168" height="31" rx="4" stroke="var(--line)" fill="var(--surface)"/><text x="31" y="109">result.json</text>
    <Button x={20} y={137} w={168} label="Import result" active/><text x="104" y="186" textAnchor="middle" fontSize="10" fill="var(--muted)">Same snapshot and settings</text>
    <Arrow x={207} y={110} to={230}/><Panel x={238} y={16} w={514} h={188}/>
    <path d="M530 16V204" stroke="var(--line)"/><text x="251" y="36" fontWeight="600">Drawing</text><text x="544" y="36" fontWeight="600">Result</text>
    <g stroke="var(--muted)" fill="var(--muted)" fillOpacity=".12">{[67,114,161].map(y=><rect key={y} x="264" y={y} width="92" height="9"/>)}</g>
    <g stroke="#49bd89" fill="none">{[71,118,165].map(y=><g key={y}><path d={`M310 ${y}L403 ${y-9}`}/><rect x="403" y={y-17} width="58" height="16"/></g>)}</g>
    <g fontSize="10" fill="currentColor" textAnchor="middle">{[71,118,165].map(y=><text key={y} x="432" y={y-5}>Pipe</text>)}</g>
    <text x="544" y="56" fontSize="11">Imported result</text><text x="544" y="74" fill="var(--muted)" fontSize="10">Read-only · 3 tags</text>
    <rect x="544" y="84" width="194" height="56" rx="4" stroke="var(--line)" fill="var(--panel)"/><text x="553" y="101" fontSize="11">Result JSON · 3 tag(s)</text><text x="553" y="120" fontFamily="Consolas, monospace" fontSize="10">{'"placements": […]'}</text>
    <Button x={544} y={151} w={113} label="Download JSON"/><Button x={664} y={151} w={74} label="Clear tags"/>
    <text x="544" y="192" fontSize="10" fill="var(--muted)">Green ≠ geometric validation</text>
  </Figure>;
}
function Section({ index, step, title, children }: { index: number; step: number; title: string; children: ReactNode }) {
  return <section className="guide-step" id={`platform-step-${index+1}`} role="tabpanel" aria-labelledby={`platform-tab-${index+1}`} tabIndex={0} hidden={step!==index}>
    <h3><span>{String(index+1).padStart(2,'0')}</span> {title}</h3>{children}
  </section>;
}
export function PlatformGuideContent({ step }: { step: number }) {
  return <>
    <Section index={0} step={step} title="Start the platform and open an archive">
      <div className="guide-intro"><strong>Local inspection and result review</strong><p>The viewer opens supplied snapshot archives and displays your results. You do not need Revit or a connection between the viewer and your solution.</p><OpenDiagram/><Note>Illustration of the local startup and file selection controls.</Note></div>
      <div className="guide-columns"><div className="guide-card"><h4>Start the viewer</h4><ol><li>Extract the platform package and start Docker.</li><li>In the platform root run:</li></ol><pre>docker compose up --build -d</pre><p>Open <code>http://localhost:5179</code> in your browser.</p></div><div className="guide-card"><h4>Open the supplied ZIP</h4><pre>{'snapshot.zip\n├── snapshot.json\n└── settings/\n    └── challenge.json'}</pre><p>Choose an archive from data/snapshots/ or drop it onto the drawing area. Start with 03_snapshot.zip; samples/quick-start.zip is an optional small demonstration. All eight assignment snapshots start without existing tags. Keep the two JSON files from the same ZIP together when using them in your solution.</p></div></div>
      <p>For task requirements, use <strong>Challenge Assignment</strong> (question-mark icon). This guide explains the viewer only.</p>
    </Section>
    <Section index={1} step={step} title="Navigate and inspect the drawing">
      <div className="guide-intro"><WorkspaceDiagram/><Note>Schematic workspace with a synthetic drawing and an illustrative excerpt of an element JSON. Layer colours follow the selected theme.</Note></div>
      <div className="guide-columns"><div className="guide-card"><h4>Canvas controls</h4><ul><li><strong>Scroll:</strong> zoom at the cursor.</li><li><strong>Drag empty space</strong> or use the middle mouse button to pan.</li><li><strong>Fit:</strong> use the fit icon in the top-right of the canvas to restore the full sheet view.</li><li><strong>Theme:</strong> switch dark/light; Auto follows browser preference when available.</li></ul></div><div className="guide-card"><h4>Layers and element inspector</h4><ul><li>Toggle host, linked, existing and generated geometry on the left. Visibility does not change placement settings or delete any geometry or annotations.</li><li>Hover to highlight an element; click to inspect its JSON in <strong>Element</strong>.</li><li>If elements overlap, use the inspector dropdown to select one.</li><li>Use <strong>Download element JSON</strong> to export the selected element.</li></ul></div></div>
    </Section>
    <Section index={2} step={step} title="Configure and save a snapshot">
      <div className="guide-intro"><strong>Settings edits are temporary</strong><p>Use Export ZIP to persist a new configuration. The source archive is never overwritten.</p><SettingsDiagram/><Note>Illustrative configuration: only Pipes is enabled; the exact tag size is calculated by the viewer. Search or enable the Enabled only filter to find categories; filters do not change the configuration.</Note></div>
      <dl className="guide-fields"><dt>Categories to tag</dt><dd>Enable host categories to be tagged. Disabled categories remain obstacles.</dd><dt>Tag text / Font size</dt><dd>Change the label and its height in paper millimetres. Tag dimensions are calculated automatically.</dd><dt>Ignore linked elements</dt><dd>Ignore linked geometry as an obstacle when enabled. Linked elements are never targets.</dd><dt>Skip already tagged elements</dt><dd>Exclude host targets referenced by existing tags when enabled. The supplied assignment snapshots have none, so this flag does not change their initial eligibility.</dd></dl>
      <div className="guide-card"><h4>Export, reset and reopen</h4><p><strong>Export ZIP</strong> saves the current settings in <code>settings/challenge.json</code> and preserves <code>snapshot.json</code> byte for byte. It does not include manual or imported placements.</p><p><strong>Unexported</strong> and the amber dot indicate edits that have not been exported. <strong>ZIP exported</strong> means a download was initiated for the current configuration; check your Downloads folder. <strong>Reset settings</strong> restores the opened configuration, not the last export. Reopen the exported ZIP to make it your new baseline. The viewer warns before discarding unexported settings.</p><p>Changing settings clears manual examples. Use the original assigned ZIP for assessed submissions; export separate copies only for experiments.</p></div>
    </Section>
    <Section index={3} step={step} title="Create and edit a manual tag example">
      <div className="guide-intro"><strong>Understand the result format interactively</strong><ManualDiagram/><Note>Blue circle: anchor handle. Amber square: optional elbow handle. The illustrated geometry is synthetic.</Note></div>
      <div className="guide-columns"><div className="guide-card"><h4>Create and move</h4><ol><li>Click <strong>Create tag</strong> in the top-left of the canvas.</li><li>Select a visible host element with category settings.</li><li>Click the desired centre of the new tag.</li><li>Click or drag the label to select or reposition it.</li></ol></div><div className="guide-card"><h4>Adjust and export</h4><ol><li>Drag the blue anchor handle to adjust the leader start.</li><li>In <strong>Result</strong>, enable <strong>Leader elbow</strong> to add a bend; drag the amber handle to adjust it.</li><li>Inspect <strong>Result JSON</strong>; click <strong>Download JSON</strong> to save the example.</li><li>Use <strong>Clear tags</strong> to remove examples.</li></ol></div></div>
      <p>Manual examples do not enforce all challenge constraints (including category eligibility) and do not check collisions. They demonstrate the output contract, not an automatic placement solution.</p>
    </Section>
    <Section index={4} step={step} title="Import and review your solution's result">
      <div className="guide-intro"><strong>Open the exact input used by your solution</strong><p>Use the same snapshot and configuration that produced the result file.</p><ResultDiagram/><Note>Illustration of imported generated tags and the read-only Result inspector.</Note></div>
      <div className="guide-columns"><div className="guide-card"><h4>Review the output</h4><ol><li>Open the matching input ZIP.</li><li>Click <strong>Import result</strong> and select your generated JSON.</li><li>Use zoom, pan and layer controls to inspect tags and leaders.</li><li>Open <strong>Result JSON</strong> to inspect or download it.</li></ol></div><div className="guide-card"><h4>Two different exports</h4><p><strong>Export ZIP:</strong> input geometry and current challenge settings.</p><p><strong>Download JSON:</strong> result placements only, as <code>result.json</code>.</p><p>Imported results are read-only. Use <strong>Clear tags</strong> before changing settings or creating manual examples.</p></div></div>
      <p><strong>Green means generated, not validated.</strong> Successful import checks the data contract, including host target IDs and duplicates, but not category eligibility, coverage or geometric correctness. Your solution runs independently of the viewer.</p>
    </Section>
  </>;
}
