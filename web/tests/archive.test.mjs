import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readChallengeZip} from '../src/contracts/archive.ts';
import {parseChallenge} from '../src/contracts/snapshot.ts';
const fixture=async name=>new Blob([await readFile(new URL(`./fixtures/${name}`,import.meta.url))]);
const smoke=async()=>readChallengeZip(await fixture('smoke.zip'));
test('reads the exporter smoke contract without geometry',async()=>{const {snapshot,settings}=await smoke();assert.equal(snapshot.snapshotId,settings.snapshotId);assert.deepEqual(snapshot.bounds,[0,0,420,297]);assert.equal(snapshot.viewports.length,1);assert.equal(snapshot.elements.length,0);assert.equal(settings.categories.length,3);});
test('reads provisional host, link and existing-tag geometry',async()=>{const {snapshot}=await readChallengeZip(await fixture('geometry.zip'));assert.equal(snapshot.elements.filter(e=>e.source==='host').length,3);assert.equal(snapshot.elements.filter(e=>e.source==='link').length,1);assert.equal(snapshot.existingTags.length,1);});
test('rejects mismatched snapshot IDs',async()=>{const {snapshot,settings}=await smoke();assert.throws(()=>parseChallenge(snapshot,{...settings,snapshotId:'other'}),/do not match/);});
test('rejects unsupported versions and coordinates',async()=>{const {snapshot,settings}=await smoke();assert.throws(()=>parseChallenge({...snapshot,schemaVersion:'unknown'},settings),/Unsupported/);assert.throws(()=>parseChallenge({...snapshot,coordinateSystem:{...snapshot.coordinateSystem,unit:'feet'}},settings),/paper mm/);});
test('rejects invalid bounds and negative tag sizes',async()=>{const {snapshot,settings}=await smoke();assert.throws(()=>parseChallenge({...snapshot,bounds:[0,0,0,3]},settings),/invalid bounds/);const categories=structuredClone(settings.categories);categories[0].tagSize.width=-2;assert.throws(()=>parseChallenge(snapshot,{...settings,categories}),/positive/);});
test('rejects truncated or non-ZIP input',async()=>{await assert.rejects(readChallengeZip(new Blob(['not a zip'])),/Invalid snapshot ZIP/);const file=await fixture('smoke.zip');await assert.rejects(readChallengeZip(file.slice(0,file.size-12)),/central directory/);});
test('rejects invalid entry names',async()=>{const b=new Uint8Array(await (await fixture('smoke.zip')).arrayBuffer());const needle=new TextEncoder().encode('settings/challenge.json');for(let i=0;i<=b.length-needle.length;i++)if(needle.every((v,j)=>v===b[i+j]))b[i]=120;await assert.rejects(readChallengeZip(new Blob([b])),/unexpected entry/);});
test('rejects CRC mismatch',async()=>{const b=new Uint8Array(await (await fixture('smoke.zip')).arrayBuffer());const dv=new DataView(b.buffer);for(let i=0;i<b.length-46;i++)if(dv.getUint32(i,true)===0x02014b50){dv.setUint32(i+16,0,true);break;}await assert.rejects(readChallengeZip(new Blob([b])),/checksum/);});

import {readChallengeArchive,writeChallengeZip} from '../src/contracts/archive.ts';
import {createDraft,materializeDraft,validDimension,resizeDraft} from '../src/contracts/settingsDraft.ts';
const measure=text=>text.length*0.5; // Injected test double; browser uses real canvas metrics.
test('edited settings round trip while preserving exact snapshot bytes',async()=>{
 const original=await readChallengeArchive(await fixture('geometry.zip'));
 const draft=createDraft(original.data.settings,measure);draft.placement.ignoreLinkedElements=true;draft.placement.skipAlreadyTaggedElements=false;draft.categories[0].enabled=false;draft.categories[1]=resizeDraft({...draft.categories[1],tagText:'Duct',fontSizeMm:'9'},measure);
 const saved=await readChallengeArchive(await writeChallengeZip(original,materializeDraft(original.data.settings,draft)));
 assert.deepEqual(saved.snapshotBytes,original.snapshotBytes);assert.deepEqual(saved.data.snapshot,original.data.snapshot);assert.equal(saved.data.settings.placement.ignoreLinkedElements,true);assert.equal(saved.data.settings.placement.skipAlreadyTaggedElements,false);assert.equal(saved.data.settings.categories[0].enabled,false);assert.deepEqual(saved.data.settings.categories[1].tagSize,{width:18,height:9});assert.equal(original.data.settings.placement.ignoreLinkedElements,false);
});
test('rejects blank, zero, negative, infinite and oversized tag dimensions even for disabled categories',async()=>{const {settings}=await smoke();for(const v of ['', '0','-1','Infinity','1e10','NaN'])assert.equal(validDimension(v),false);assert.equal(validDimension('0.25'),true);const draft=createDraft(settings,measure);draft.categories[0].enabled=false;draft.categories[0]=resizeDraft({...draft.categories[0],tagText:''},measure);assert.throws(()=>materializeDraft(settings,draft),/positive/);});
test('re-export retains unknown settings properties',async()=>{const archive=await readChallengeArchive(await fixture('smoke.zip'));archive.settingsSource.extra={foo:1};archive.settingsSource.placement.extraRule='keep';archive.settingsSource.categories[0].tagSize.extra='keep';const result=await readChallengeArchive(await writeChallengeZip(archive,archive.data.settings));assert.deepEqual(result.settingsSource.extra,{foo:1});assert.equal(result.settingsSource.placement.extraRule,'keep');assert.equal(result.settingsSource.categories[0].tagSize.extra,'keep');});
test('export rejects invalid settings and category inventory changes',async()=>{const archive=await readChallengeArchive(await fixture('smoke.zip'));const s=archive.data.settings;await assert.rejects(writeChallengeZip(archive,{...s,snapshotId:'other'}),/do not match/);await assert.rejects(writeChallengeZip(archive,{...s,categories:s.categories.slice(1)}),/inventory/);const edited=structuredClone(s);edited.categories[0].tagSize.width=0;await assert.rejects(writeChallengeZip(archive,edited),/positive/);});

test('reads geometry v0.3 including viewport, anchor regions, and capture notes',async()=>{const {snapshot,settings}=await readChallengeZip(await fixture('geometry-v03.zip'));assert.equal(snapshot.schemaVersion,'0.3-geometry');assert.equal(snapshot.snapshotId,settings.snapshotId);assert.ok(snapshot.elements.every(e=>e.viewportId&&e.anchorRegion?.segments.length));assert.ok(snapshot.captureWarnings.length);assert.deepEqual(snapshot.existingTags[0].targetIds,['e001','e002']);});
test('geometry v0.3 rejects empty or missing elements, unknown host category and invalid viewport',async()=>{const {snapshot,settings}=await readChallengeZip(await fixture('geometry-v03.zip'));assert.throws(()=>parseChallenge({...snapshot,elements:[]},settings),/requires non-empty/);assert.throws(()=>parseChallenge({...snapshot,elements:snapshot.elements.map((e,i)=>i===0?{...e,categoryId:'unknown'}:e)},settings),/Invalid geometry/);assert.throws(()=>parseChallenge({...snapshot,elements:snapshot.elements.map((e,i)=>i===0?{...e,viewportId:'missing'}:e)},settings),/Invalid geometry/);});
test('geometry v0.3 re-export preserves exact geometry and warnings',async()=>{const archive=await readChallengeArchive(await fixture('geometry-v03.zip'));const saved=await readChallengeArchive(await writeChallengeZip(archive,archive.data.settings));assert.deepEqual(saved.snapshotBytes,archive.snapshotBytes);assert.deepEqual(saved.data.snapshot,archive.data.snapshot);});

test('v0.4 fill polygons, holes, colors and alpha survive archive roundtrip',async()=>{const a=await readChallengeArchive(await fixture('geometry-v04.zip'));const e=a.data.snapshot.elements[0];assert.equal(e.color,'#C04A28');assert.equal(e.fills[0].rings.length,2);assert.equal(e.fills[0].alpha,0.6);const b=await readChallengeArchive(await writeChallengeZip(a,a.data.settings));assert.deepEqual(b.data.snapshot,a.data.snapshot);assert.deepEqual(b.snapshotBytes,a.snapshotBytes);});
test('v0.4 rejects invalid fill data and accepts fill-only elements',async()=>{const {snapshot,settings}=await readChallengeZip(await fixture('geometry-v04.zip'));const e=snapshot.elements[0];const withElement=patch=>({...snapshot,elements:[{...e,...patch},...snapshot.elements.slice(1)]});assert.throws(()=>parseChallenge(withElement({color:'#broken'}),settings),/invalid color/);assert.throws(()=>parseChallenge(withElement({fills:[{rings:[],alpha:0.5}]}),settings),/missing fill outline/);assert.throws(()=>parseChallenge(withElement({fills:[{...e.fills[0],alpha:2}]}),settings),/invalid opacity/);assert.equal(parseChallenge(withElement({geometry:[]}),settings).snapshot.elements[0].fills.length,1);});

import {measureTagSize,validTagText,validFontSize} from '../src/contracts/tagText.ts';
test('legacy text defaults to category name and nominal 3 mm height',async()=>{const {settings}=await smoke();const d=createDraft(settings,measure);assert.equal(d.categories[0].tagText,settings.categories[0].name);assert.equal(d.categories[0].height,'3');assert.equal(Number(d.categories[0].width),measure(settings.categories[0].name)*3);});
test('text size uses measured glyph width and scales with font size',()=>{const metrics=t=>t==='WWW'?2.8:0.7;assert.ok(measureTagSize('WWW',3,metrics).width>measureTagSize('iii',3,metrics).width);assert.deepEqual(measureTagSize('iii',6,metrics),{width:4.2,height:6});for(const v of ['', ' ', 'a\nb','a\tb'])assert.equal(validTagText(v),false);for(const v of ['', '0', '-2','101'])assert.equal(validFontSize(v),false);});
test('text metadata and measured sizes survive ZIP roundtrip, without measuring again',async()=>{const a=await readChallengeArchive(await fixture('geometry-v04.zip'));const d=createDraft(a.data.settings,measure);d.categories[0]=resizeDraft({...d.categories[0],tagText:'TEST',fontSizeMm:'2.5'},measure);const b=await readChallengeArchive(await writeChallengeZip(a,materializeDraft(a.data.settings,d)));assert.deepEqual(b.snapshotBytes,a.snapshotBytes);assert.equal(b.data.settings.categories[0].tagText,'TEST');assert.equal(b.data.settings.categories[0].fontSizeMm,2.5);assert.deepEqual(b.data.settings.categories[0].tagSize,{width:5,height:2.5});assert.deepEqual(createDraft(b.data.settings,()=>{throw new Error('must not remeasure');}),d);});
test('reject inconsistent tag height and text metadata',async()=>{const {snapshot,settings}=await smoke();const d=materializeDraft(settings,createDraft(settings,measure));d.categories[0].fontSizeMm=4;assert.throws(()=>parseChallenge(snapshot,d),/invalid tag text or font size/);});

// Native existing tag annotations must retain every stroke and every oriented text frame.
test('native existing annotations roundtrip without losing disconnected strokes or rotated text frames',async()=>{
 const archive=await readChallengeArchive(await fixture('geometry-v04.zip'));
 const {snapshot,settings}=archive.data;
 const t={...snapshot.existingTags[0],leader:[],annotationPaths:[[[4,5],[9,9]],[[9,9],[12,9]],[[5,12],[12,9]]],textBoxes:[[[12,9],[18,11],[17,14],[11,12]],[[20,20],[24,20],[24,22],[20,22]]]};
 const result=parseChallenge({...snapshot,existingTags:[t]},settings).snapshot.existingTags[0];
 assert.deepEqual(result.annotationPaths,t.annotationPaths);assert.deepEqual(result.textBoxes,t.textBoxes);assert.deepEqual(result.leader,[]);
 const changed={...archive,snapshotBytes:new TextEncoder().encode(JSON.stringify({...snapshot,existingTags:[t]}))};
 const saved=await readChallengeArchive(await writeChallengeZip(changed,settings));
 assert.deepEqual(saved.data.snapshot.existingTags,[result]);assert.deepEqual(saved.snapshotBytes,changed.snapshotBytes);
});
test('native existing annotation rejects invalid paths and degenerate text boxes',async()=>{
 const {snapshot,settings}=await readChallengeZip(await fixture('geometry-v04.zip'));const t=snapshot.existingTags[0];
 assert.throws(()=>parseChallenge({...snapshot,existingTags:[{...t,annotationPaths:[[[0,0]]]}]},settings),/too few points/);
 assert.throws(()=>parseChallenge({...snapshot,existingTags:[{...t,textBoxes:[[[0,0],[1,1],[2,2],[3,3]]]}]},settings),/invalid text box/);
 assert.equal(parseChallenge({...snapshot,existingTags:[{...t,targetId:null}]},settings).snapshot.existingTags[0].targetId,undefined);
});

test('rejects oversized declared JSON before allocating the decompression buffer',async()=>{
 const bytes=new Uint8Array(await (await fixture('smoke.zip')).arrayBuffer());
 const view=new DataView(bytes.buffer);
 for(let i=0;i<bytes.length-46;i++){
  if(view.getUint32(i,true)===0x02014b50){view.setUint32(i+24,256*1024*1024+1,true);break;}
 }
 await assert.rejects(readChallengeZip(new Blob([bytes])),/expanded JSON limit exceeded.*256 MiB/);
});
