import {useEffect,useMemo,useRef,useState} from 'react';
import {readChallengeArchive,writeChallengeZip,type ChallengeArchive} from '../contracts/archive';
import {createDraft,materializeDraft,validCategoryDraft,type SettingsDraft} from '../contracts/settingsDraft';
import {demoTaggable,tagBlockReason,inside,makePlacement,makeResult,movePlacement,pickElements,placementTag,parsePlacementResult,setTagElbow,type Placement} from '../contracts/placement';
import type {Point,Tag} from '../contracts/snapshot';
import {SettingsEditor} from './SettingsEditor';
import {compactFilename,draftKey,settingsStatus,type ExportRecord} from './settingsPresentation';
import {useTheme} from './useTheme';
import {ToolIcon} from './ToolIcon';
import {ChallengeHelp} from './ChallengeHelp';
import {PlatformHelp} from './PlatformHelp';
import {DrawingCanvas} from '../viewer/DrawingCanvas';
import {drawingPalettes,type Layer,type Layers} from '../viewer/drawingAppearance';
const defaultLayers:Layers={host:true,link:true,existing:true,generated:true};
const layerItems:{id:Layer;name:string}[]=[{id:'host',name:'Host elements'},{id:'link',name:'Linked elements'},{id:'existing',name:'Existing tags'},{id:'generated',name:'Generated tags'}];
type Mode='idle'|'select'|'position';
const tabs=[{id:'settings',label:'Settings'},{id:'element',label:'Element'},{id:'result',label:'Result'}] as const;
type InspectorTab=typeof tabs[number]['id'];
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function App(){
 const [loaded,setLoaded]=useState<{name:string;archive:ChallengeArchive}|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[fitToken,setFitToken]=useState(0),[layers,setLayers]=useState(defaultLayers);
 const {theme,toggle,reset,overridden}=useTheme(),palette=drawingPalettes[theme];
 const [draft,setDraft]=useState<SettingsDraft|null>(null),[exporting,setExporting]=useState(false);
 const [exported,setExported]=useState<ExportRecord|null>(null);
 const [mode,setMode]=useState<Mode>('idle'),[selectedId,setSelectedId]=useState<string>(),[hitIds,setHitIds]=useState<string[]>([]),[placements,setPlacements]=useState<Placement[]>([]),[hint,setHint]=useState('');
 const [tab,setTab]=useState<InspectorTab>('settings');
 const [selectedTagId,setSelectedTagId]=useState<string>(),[importedName,setImportedName]=useState<string>(),[resultBusy,setResultBusy]=useState(false);
 const fileInput=useRef<HTMLInputElement>(null),resultInput=useRef<HTMLInputElement>(null),request=useRef(0),resultRequest=useRef(0);
 function clearDemo(){setSelectedTagId(undefined);resultRequest.current++;setResultBusy(false);setImportedName(undefined);setMode('idle');setSelectedId(undefined);setHitIds([]);setPlacements([]);setHint('');}
 async function open(file:File){if(!canLeaveSettings())return;const id=++request.current;resultRequest.current++;setResultBusy(false);setBusy(true);setError('');try{const data=await readChallengeArchive(file);if(id!==request.current)return;const nextDraft=createDraft(data.data.settings);if(data.data.snapshot.captureWarnings?.length)console.info('Snapshot capture notes:',data.data.snapshot.captureWarnings);setLoaded({name:file.name,archive:data});setDraft(nextDraft);setExported(null);clearDemo();setTab('settings');setLayers(defaultLayers);setFitToken(v=>v+1);}catch(e){if(id===request.current)setError(e instanceof Error?e.message:String(e));}finally{if(id===request.current)setBusy(false);}}
 function clear(){if(!canLeaveSettings())return;request.current++;setLoaded(null);setDraft(null);setExported(null);setBusy(false);setError('');clearDemo();setTab('settings');if(fileInput.current)fileInput.current.value='';}
 const s=loaded?.archive.data.snapshot,c=loaded?.archive.data.settings;
 const originalKey=useMemo(()=>c?draftKey(createDraft(c)):'',[c]);
 const currentKey=draft?draftKey(draft):'';
 const dirty=!!draft&&currentKey!==originalKey;
 const status=settingsStatus(currentKey,originalKey,exported);
 const unexported=status==='unexported';
 function canLeaveSettings(){return !unexported||window.confirm('Settings have changed without a ZIP export. Discard these changes?');}
 useEffect(()=>{
  if(!unexported)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);
 },[unexported]);
 const valid=!!draft&&draft.categories.every(validCategoryDraft);
 const settings=useMemo(()=>c&&draft&&valid?materializeDraft(c,draft):null,[c,draft,valid]);
 const targets=useMemo(()=>s&&settings?s.elements.filter(e=>demoTaggable(e,settings)):[],[s,settings]);
 const selected=s?.elements.find(e=>e.id===selectedId);
 const generated=useMemo(()=>{const items:Tag[]=[];if(s&&settings)for(const p of placements){const e=s.elements.find(e=>e.id===p.targetId),category=settings.categories.find(c=>c.id===e?.categoryId);if(category)items.push(placementTag(p,category));}return items;},[s,settings,placements]);
 const selectedTag=generated.find(t=>t.targetId===selectedTagId);
 const result=s?makeResult(s,placements):null;
 const changeDraft=(next:SettingsDraft)=>{if(JSON.stringify(next)!==JSON.stringify(draft)){clearDemo();if(placements.length)setHint('Example tags cleared because settings changed.');}setDraft(next);};
 async function save(){if(!loaded||!settings||exporting)return;setExporting(true);setError('');try{const filename=loaded.name.replace(/\.zip$/i,'')+'-configured.zip';download(await writeChallengeZip(loaded.archive,settings),filename);setExported({draftKey:currentKey,filename});}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setExporting(false);}}
 function start(){if(importedName||resultBusy)return;if(mode!=='idle'){setMode('idle');setHint('');return;}setLayers(old=>({...old,host:true,generated:true}));setSelectedId(undefined);setSelectedTagId(undefined);setHitIds([]);setMode('select');setTab('element');setHint('Click any visible host element.');}
 function onPoint(p:Point,tolerance:number){if(!s||busy||exporting||resultBusy)return;
  if(mode==='idle'||mode==='select'){
   setSelectedTagId(undefined);
   const hits=pickElements(s.elements.filter(e=>layers[e.source]&&(mode==='idle'||e.source==='host')),p,tolerance);
   setHitIds(hits.map(e=>e.id));const e=hits[0];setSelectedId(e?.id);if(e)setTab('element');
   if(mode==='idle'){setHint('');return;}
   if(!e||!settings){setHint('No host geometry under the cursor. Hover to locate an element, then click.');return;}
   if(!demoTaggable(e,settings)){setHint('This host element has no category settings.');return;}
   setMode('position');setHint('Click the center of the new tag.');return;
  }
  const e=targets.find(e=>e.id===selectedId),category=settings?.categories.find(c=>c.id===e?.categoryId);if(!e||!category){setMode('select');setHint('Select a host element again.');return;}
  try{const placement=makePlacement(e,category,p),tag=placementTag(placement,category);if(!inside(tag.box,s.bounds)){setHint('The tag must fit inside the sheet. Choose another position.');return;}setPlacements(old=>[...old.filter(t=>t.targetId!==e.id),placement]);setLayers(old=>({...old,generated:true}));setMode('idle');selectTag(e.id);setHint('Drag the tag or its anchor. Enable an elbow in Result.');}catch(e){setHint(e instanceof Error?e.message:String(e));}
 }
 function selectTag(id:string){setSelectedTagId(id);setSelectedId(undefined);setHitIds([]);setTab('result');}
 function onTagMoved(tag:Tag){if(!s||!settings||busy||exporting||resultBusy||importedName||mode!=='idle'||!placements.some(p=>p.targetId===tag.targetId))return;setPlacements(old=>old.map(p=>movePlacement(p,tag)));if(tag.targetId)selectTag(tag.targetId);setHint('Tag updated.');}
 async function importResult(file:File){
  if(!s||!settings||busy||exporting||resultBusy)return;
  const id=++resultRequest.current;setResultBusy(true);setError('');
  try{
   if(file.size>20*1024*1024)throw new Error('Result JSON exceeds 20 MB.');
   const text=await file.text();if(id!==resultRequest.current)return;
   const next=parsePlacementResult(JSON.parse(text),s,settings);
   setMode('idle');setSelectedId(undefined);setSelectedTagId(undefined);setHitIds([]);setPlacements(next.placements);setImportedName(file.name);setLayers(old=>({...old,generated:true}));setTab('result');setHint(`Imported ${next.placements.length} placement(s). Geometry has not been validated.`);
  }catch(e){if(id===resultRequest.current)setError(e instanceof Error?e.message:String(e));}
  finally{if(id===resultRequest.current)setResultBusy(false);}
 }
 const counts:Record<Layer,number>={host:s?.elements.filter(e=>e.source==='host').length??0,link:s?.elements.filter(e=>e.source==='link').length??0,existing:s?.existingTags.length??0,generated:generated.length};
 return <div className={`app theme-${theme}`}>
  <header>
   <img className="logo" src="/bes-logo.png" alt="BES"/><strong>BES AI Challenge</strong>
   <input ref={fileInput} type="file" accept=".zip,application/zip" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void open(f);}}/>
   <input ref={resultInput} type="file" accept=".json,application/json" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importResult(f);}}/>
   <div className="header-actions">
    {s&&<>
     <div className="toolbar-group" role="group" aria-label="Snapshot actions"><span className="toolbar-label">Snapshot</span><div className="toolbar-buttons">
      <button className={unexported?'export-pending':undefined} title={unexported?'Unexported settings: download a new ZIP to keep them':'Download a new snapshot ZIP with the current settings; the opened file is not overwritten'} disabled={!valid||busy||exporting||resultBusy} onClick={()=>void save()}>{unexported&&<span className="export-dot" aria-hidden="true"/>}{exporting?'Exporting…':'Export ZIP'}{unexported&&<span className="sr-only"> — unexported settings</span>}</button>
      <button title="Close this snapshot and return to the start screen" disabled={exporting} onClick={clear}>Close</button>
     </div></div>
     <div className="toolbar-group" role="group" aria-label="Result actions"><span className="toolbar-label">Result</span><div className="toolbar-buttons">
      <button className="primary" title="Open the result.json produced by your algorithm" disabled={!valid||busy||exporting||resultBusy} onClick={()=>resultInput.current?.click()}>{resultBusy?'Opening…':'Import result'}</button>
     </div></div>
    </>}
    <div className="toolbar-utilities" role="group" aria-label="Appearance and help">
     <button type="button" className="theme-icon-button" onClick={toggle} title={theme==='dark'?'Switch to light theme':'Switch to dark theme'} aria-label={theme==='dark'?'Switch to light theme':'Switch to dark theme'}><ToolIcon name={theme==='dark'?'sun':'moon'}/></button>
     {overridden&&<button className="system-theme" onClick={reset} title="Follow the browser theme automatically">Auto</button>}
     <PlatformHelp/>
     <ChallengeHelp/>
    </div>
   </div>
  </header>
  {error&&<div className="error-banner" role="alert">{error}<button onClick={()=>setError('')} title="Dismiss error" aria-label="Dismiss error">×</button></div>}
  <div className={`layout${s?'':' empty-layout'}`}>
   {s&&loaded&&<aside><h3>Snapshot</h3><p className="filename snapshot-filename" title={loaded.name} aria-label={loaded.name}>{compactFilename(loaded.name)}</p><dl><dt>Sheet size</dt><dd>{(s.bounds[2]-s.bounds[0]).toFixed(1)} × {(s.bounds[3]-s.bounds[1]).toFixed(1)} mm</dd></dl><h3>Layers</h3>{layerItems.map(item=><label className="layer" key={item.id} title={item.id==='existing'?'Show existing tag geometry (legacy snapshots may be approximate); display only':`Show or hide ${item.name.toLowerCase()} (display only)`}><input type="checkbox" checked={layers[item.id]} onChange={e=>setLayers(old=>({...old,[item.id]:e.target.checked}))}/><span className="swatch" style={{background:`#${palette[item.id].toString(16).padStart(6,'0')}`}}/>{item.name}<small>{counts[item.id]}</small></label>)}</aside>}
   <main onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f&&!exporting)void open(f);}}>{s?<><DrawingCanvas snapshot={s} layers={layers} fitToken={fitToken} theme={theme} generated={generated} selectedId={selectedId} selectedTagId={selectedTagId} onTagSelected={selectTag} onPoint={onPoint} onTagMoved={importedName||resultBusy?undefined:onTagMoved} placing={mode!=='idle'} selectingHost={mode==='select'}/><div className="canvas-tool canvas-tool-left"><button className={`tag-tool ${mode!=='idle'?'primary':''}`} disabled={!valid||!s.elements.some(e=>e.source==='host')||busy||exporting||resultBusy||!!importedName} onClick={start} aria-pressed={mode!=='idle'} title={importedName?'Clear imported results before creating an example':mode!=='idle'?'Cancel manual tag placement':!s.elements.some(e=>e.source==='host')?'No host geometry in this snapshot':'Select an element and place a manual tag example'}><ToolIcon name="tag"/>{mode==='idle'?'Create tag':'Cancel tag'}</button></div><div className="canvas-tool canvas-tool-right"><button className="canvas-fit" title="Fit the entire drawing into the viewport" aria-label="Fit drawing" onClick={()=>setFitToken(v=>v+1)}><ToolIcon name="fit"/></button></div>{hint?<div className="canvas-message" role="status">{hint}</div>:!s.elements.length&&!s.existingTags.length&&<div className="canvas-message">{s.schemaVersion==='0.2-smoke'?'This archive contains drawing outlines only':'No visible geometry'}</div>}</>:<div className="placeholder"><div><h2>Open a drawing</h2><p>Drop a snapshot ZIP here or choose a file. Open the platform guide (book icon) for controls or Help (?) for the assignment.</p><button className="primary" title="Open the supplied snapshot ZIP" disabled={busy||exporting} onClick={()=>fileInput.current?.click()}>{busy?'Opening…':'Choose archive'}</button></div></div>}</main>
   {s&&<aside className="inspector">
    <div className="inspector-tabs" role="tablist" aria-label="Inspector">
     {tabs.map((item,i)=><button key={item.id} id={`tab-${item.id}`} role="tab" title={item.id==='settings'?'Configure which elements to tag and label sizes':item.id==='element'?'Inspect the selected drawing element':'View or download generated placements'} aria-selected={tab===item.id} aria-controls={`panel-${item.id}`} tabIndex={tab===item.id?0:-1} onClick={()=>setTab(item.id)} onKeyDown={e=>{let next:number;if(e.key==='ArrowRight')next=(i+1)%tabs.length;else if(e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();setTab(tabs[next].id);document.getElementById(`tab-${tabs[next].id}`)?.focus();}}>{item.label}{item.id==='settings'&&unexported&&<span className="export-dot" aria-label="Unexported settings"/>}{item.id==='result'&&placements.length>0&&<small>{placements.length}</small>}</button>)}
    </div>
    <div className="inspector-content" key={tab} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
     {tab==='settings'&&(c&&draft?<SettingsEditor key={s.snapshotId+loaded?.name} draft={draft} status={status} exportedFilename={exported?.filename} onChange={changeDraft} onReset={()=>changeDraft(createDraft(c))} dirty={dirty} disabled={busy||exporting||resultBusy||!!importedName}/>:<><h3>Challenge settings</h3><p className="muted">Settings appear after import.</p></>)}
     {tab==='element'&&<section className="example-panel">
      <h3>Element</h3>
      {selected&&s&&settings&&tagBlockReason(selected,s,settings)&&<p className="muted small">Challenge rule: {tagBlockReason(selected,s,settings)}</p>}
      {s&&hitIds.length>1&&<label className="small">Overlapping elements<select title="Choose which overlapping element to inspect or tag" className="element-options" value={selectedId??''} onChange={e=>setSelectedId(e.target.value)}>{hitIds.map(id=>{const e=s.elements.find(el=>el.id===id)!;return <option key={id} value={id}>{e.categoryId.replace(/^OST_/,'')} · {id}</option>;})}</select></label>}
      {selected?<details open key={selected.id}><summary title="Expand or collapse the selected element data">Element JSON</summary><pre tabIndex={0}>{JSON.stringify(selected,null,2)}</pre><button title="Download the selected element as JSON" onClick={()=>download(new Blob([JSON.stringify(selected,null,2)+'\n'],{type:'application/json'}),'element.json')}>Download element JSON</button></details>:<p className="muted small">Click an element in the drawing.</p>}
     </section>}
     {tab==='result'&&<section className="example-panel"><h3>{importedName?'Imported result':'Tag examples'}</h3>{importedName?<><p className="filename">{importedName}</p><p className="muted small">Read-only result. Green indicates generated tags, not validated geometry. Clear tags to edit settings or create examples.</p></>:<p className="muted small">Create a tag or import your algorithm’s result.</p>}
      {!importedName&&selectedTag&&<div className="tag-edit"><div className="settings-heading"><strong>Selected tag</strong><small>{selectedTag.targetId}</small></div><label className="option" title="Add or remove the optional leader bend"><input type="checkbox" checked={selectedTag.leader.length===3} onChange={e=>onTagMoved(setTagElbow(selectedTag,e.target.checked))}/><span>Leader elbow <small>Optional</small></span></label><p className="small muted">Drag the blue circle to adjust the anchor. Drag the amber square to move only the elbow. Drag the label to move the tag.</p></div>}
      {(placements.length>0||importedName)&&result?<><details open><summary title="Expand or collapse the result JSON">Result JSON · {placements.length} tag(s)</summary><pre tabIndex={0}>{JSON.stringify(result,null,2)}</pre></details><div className="example-actions"><button title="Download the current placements as result.json" onClick={()=>download(new Blob([JSON.stringify(result,null,2)+'\n'],{type:'application/json'}),'result.json')}>Download JSON</button><button title="Remove all generated or imported tags" onClick={clearDemo}>Clear tags</button></div></>:<p className="muted small">No generated tags yet.</p>}
     </section>}
    </div>
   </aside>}
  </div>{s&&<footer><span>Scroll to zoom · Drag to pan · Click to inspect · Manual tags can be moved and edited</span></footer>}
 </div>;
}
