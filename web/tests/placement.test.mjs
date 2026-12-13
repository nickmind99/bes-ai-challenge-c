import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {readChallengeZip} from '../src/contracts/archive.ts';import {parseChallenge} from '../src/contracts/snapshot.ts';
import {eligible,pickElement,anchorFor,makePlacement,placementTag,inside,makeResult} from '../src/contracts/placement.ts';
const fixture=async()=>readChallengeZip(new Blob([await readFile(new URL('./fixtures/geometry.zip',import.meta.url))]));
test('eligible host categories only; known existing target skipped',async()=>{const {snapshot,settings}=await fixture();assert.equal(eligible(snapshot,settings).length,3);const c=parseChallenge({...snapshot,existingTags:[{...snapshot.existingTags[0],targetId:'e001'}]},settings);assert.deepEqual(eligible(c.snapshot,c.settings).map(e=>e.id),['e002','e003']);c.settings.placement.skipAlreadyTaggedElements=false;c.settings.categories.find(c=>c.id==='OST_DuctCurves').enabled=false;assert.deepEqual(eligible(c.snapshot,c.settings).map(e=>e.id),['e001','e002']);});
test('geometry hit testing uses nearest segment and tolerance',async()=>{const {snapshot,settings}=await fixture(),es=eligible(snapshot,settings);assert.equal(pickElement(es,[66,130],8)?.id,'e001');assert.equal(pickElement(es,[77,130],8)?.id,'e002');assert.equal(pickElement(es,[390,290],8),undefined);});
test('placement JSON and rendered box use category sizes and anchor',async()=>{const {snapshot,settings}=await fixture(),e=snapshot.elements[0],cat=settings.categories[0];const p=makePlacement(e,cat,[100,130]);assert.deepEqual(p,{targetId:'e001',position:[87.5,127],leader:[[65,130],[87.5,130]]});assert.deepEqual(placementTag(p,cat).box,[87.5,127,112.5,133]);assert.deepEqual(makeResult(snapshot,[p]),{schemaVersion:snapshot.schemaVersion,snapshotId:snapshot.snapshotId,placements:[p]});assert.equal(inside(placementTag(p,cat).box,snapshot.bounds),true);assert.equal(inside(placementTag(makePlacement(e,cat,[0,0]),cat).box,snapshot.bounds),false);});
test('fallback anchor is midpoint of longest geometry segment',()=>{assert.deepEqual(anchorFor({id:'e',source:'host',categoryId:'a',geometry:[[[0,0],[2,0],[2,10]]]}),[2,5]);});

test('all targets of an existing multi-target tag are excluded',async()=>{const {snapshot,settings}=await readChallengeZip(new Blob([await readFile(new URL('./fixtures/geometry-v03.zip',import.meta.url))]));assert.deepEqual(eligible(snapshot,settings).map(e=>e.id),['e003']);});

import {tagBlockReason} from '../src/contracts/placement.ts';
const square={id:'square',source:'host',categoryId:'a',geometry:[],fills:[{rings:[[[0,0],[100,0],[100,100],[0,100]],[[40,40],[60,40],[60,60],[40,60]]]}]};
test('fill interior selects element; holes do not',()=>{assert.equal(pickElement([square],[20,20],2)?.id,'square');assert.equal(pickElement([square],[50,50],2),undefined);assert.equal(pickElement([square],[40,50],2)?.id,'square');assert.equal(pickElement([square],[130,130],2),undefined);});
test('host layer takes priority over overlapping links; topmost fill wins',()=>{const link={...square,id:'link',source:'link'},top={...square,id:'top'};assert.equal(pickElement([square,link],[20,20],2)?.id,'square');assert.equal(pickElement([square,top],[20,20],2)?.id,'top');});
test('tag blocking reasons match eligibility',async()=>{const {snapshot,settings}=await fixture();const e=snapshot.elements[0];assert.equal(tagBlockReason(e,snapshot,settings),undefined);assert.match(tagBlockReason({...e,source:'link'},snapshot,settings),/Linked/);settings.categories.find(c=>c.id===e.categoryId).enabled=false;assert.match(tagBlockReason(e,snapshot,settings),/Enable/);settings.categories.find(c=>c.id===e.categoryId).enabled=true;snapshot.existingTags[0].targetId=e.id;assert.match(tagBlockReason(e,snapshot,settings),/Already tagged/);});

import {demoTaggable,pickElements} from '../src/contracts/placement.ts';
test('manual example accepts disabled and already-tagged host but candidate rules stay intact',async()=>{const {snapshot,settings}=await fixture();const e=snapshot.elements[0];settings.categories.find(c=>c.id===e.categoryId).enabled=false;snapshot.existingTags[0].targetId=e.id;assert.equal(demoTaggable(e,settings),true);assert.equal(eligible(snapshot,settings).some(x=>x.id===e.id),false);assert.equal(demoTaggable({...e,source:'link'},settings),false);});
test('overlapping hits offer alternatives and closed unfilled contour is selectable inside',()=>{const closed={...square,id:'closed',fills:undefined,geometry:[[[0,0],[100,0],[100,100],[0,100],[0,0]]]};assert.equal(pickElement([closed],[30,30],2)?.id,'closed');assert.deepEqual(pickElements([square,closed],[30,30],2).map(e=>e.id),['closed','square']);assert.equal(pickElement([closed],[103,50],2),undefined);});
test('generated tag inherits configured text and exact size',async()=>{const {snapshot,settings}=await fixture(),e=snapshot.elements[0],category={...settings.categories[0],tagText:'TEST',fontSizeMm:3,tagSize:{width:10,height:3}};const p=makePlacement(e,category,[100,130]);const t=placementTag(p,category);assert.equal(t.text,'TEST');assert.equal(t.fontSizeMm,3);assert.deepEqual(t.box,[95,128.5,105,131.5]);assert.equal(p.text,undefined);});

test('moving a tag preserves target, dimensions and anchor and updates JSON',async()=>{
 const {snapshot,settings}=await fixture();const {moveTag,movePlacement}=await import('../src/contracts/placement.ts');const e=snapshot.elements[0],c=settings.categories[0],p=makePlacement(e,c,[100,130]),original=placementTag(p,c);
 const moved=moveTag(original,[20,127],snapshot.bounds);assert.deepEqual(moved.box,[20,127,45,133]);assert.deepEqual(moved.leader,[[65,130],[45,130]]);assert.deepEqual(movePlacement(p,moved),{targetId:e.id,position:[20,127],leader:moved.leader});assert.deepEqual(original.box,[87.5,127,112.5,133]);assert.deepEqual(movePlacement({...p,targetId:'other'},moved),{...p,targetId:'other'});
});
test('moving a tag clamps to sheet bounds including nonzero origin',async()=>{
 const {moveTag}=await import('../src/contracts/placement.ts');const tag={targetId:'a',box:[20,30,45,36],leader:[[50,50],[45,33]],text:'A'};const bounds=[10,20,100,80];const moved=moveTag(tag,[200,-100],bounds);assert.deepEqual(moved.box,[75,20,100,26]);assert.equal(inside(moved.box,bounds),true);assert.equal(moved.text,'A');assert.deepEqual(moveTag(tag,[NaN,0],bounds),tag);
});
test('generated tag hit test selects topmost body, not leader',async()=>{
 const {pickGeneratedTag}=await import('../src/contracts/placement.ts');const a={targetId:'a',box:[10,10,30,20],leader:[[0,0],[10,15]]},b={...a,targetId:'b'};assert.equal(pickGeneratedTag([a,b],[15,15])?.targetId,'b');assert.equal(pickGeneratedTag([a,b],[5,7.5]),undefined);assert.equal(pickGeneratedTag([{...a,targetId:undefined}],[15,15]),undefined);
});

import {buildLeader,parsePlacementResult,moveTag} from '../src/contracts/placement.ts';
import {drawingPalettes} from '../src/viewer/drawingAppearance.ts';
test('challenge palette has four distinct layer colors in each theme',()=>{
 for(const p of Object.values(drawingPalettes))assert.equal(new Set([p.host,p.link,p.existing,p.generated]).size,4);
});
test('optional elbow adds a horizontal landing, straight default unchanged',()=>{
 const box=[100,80,125,86],a=[50,55];
 assert.deepEqual(buildLeader(a,box),[a,[100,83]]);
 assert.deepEqual(buildLeader(a,box,true),[a,[97,83],[100,83]]);
 const moved=moveTag({targetId:'a',box,leader:buildLeader(a,box,true)},[120,90],[0,0,300,300]);
 assert.deepEqual(moved.leader,[a,[117,93],[120,93]]);
});
test('candidate result import accepts straight and bent leaders and imperfect geometry',async()=>{
 const {snapshot,settings}=await fixture();const e=snapshot.elements[0],c=settings.categories[0];
 const p=makePlacement(e,c,[130,160],true);
 const r=makeResult(snapshot,[p]);assert.deepEqual(parsePlacementResult(r,snapshot,settings),r);
 const outside={...p,position:[-100,-100]};assert.deepEqual(parsePlacementResult(makeResult(snapshot,[outside]),snapshot,settings).placements,[outside]);
 assert.deepEqual(parsePlacementResult(makeResult(snapshot,[]),snapshot,settings).placements,[]);
});
test('candidate result import rejects wrong ID, duplicate and non-host targets and malformed coordinates',async()=>{
 const {snapshot,settings}=await fixture(),p=makePlacement(snapshot.elements[0],settings.categories[0],[130,160]);const r=makeResult(snapshot,[p]);
 assert.throws(()=>parsePlacementResult({...r,snapshotId:'other'},snapshot,settings),/does not match/);
 assert.throws(()=>parsePlacementResult({...r,schemaVersion:'wrong'},snapshot,settings),/does not match/);
 assert.throws(()=>parsePlacementResult({...r,placements:[p,p]},snapshot,settings),/Duplicate/);
 assert.throws(()=>parsePlacementResult({...r,placements:[{...p,targetId:'unknown'}]},snapshot,settings),/non-host/);
 const link=snapshot.elements.find(e=>e.source==='link');assert.ok(link);assert.throws(()=>parsePlacementResult({...r,placements:[{...p,targetId:link.id}]},snapshot,settings),/non-host/);
 for(const position of [[NaN,0],[Infinity,0],['1',2],[1,2,3]])assert.throws(()=>parsePlacementResult({...r,placements:[{...p,position}]},snapshot,settings),/coordinates/);
 assert.throws(()=>parsePlacementResult({...r,placements:[{...p,leader:[p.leader[0]]}]},snapshot,settings),/leader/);
});

import {setTagElbow,pickLeaderHandle,constrainAnchor,moveLeaderHandle} from '../src/contracts/placement.ts';
const handleElement={id:'a',source:'host',categoryId:'c',geometry:[[[10,20],[80,20]]],anchor:[40,20],anchorRegion:{type:'segments',segments:[[[10,20],[80,20]]]}};
const handleTag={targetId:'a',box:[100,80,125,86],leader:[[40,20],[100,83]]};
test('toggle elbow after placement, including collinear leaders',()=>{
 const t=setTagElbow(handleTag,true);assert.equal(t.leader.length,3);assert.deepEqual(t.leader[0],handleTag.leader[0]);assert.deepEqual(t.box,handleTag.box);assert.deepEqual(setTagElbow(t,false),handleTag);
 const straight={...handleTag,leader:[[40,83],[100,83]]};assert.deepEqual(setTagElbow(straight,true).leader,[[40,83],[70,83],[100,83]]);
});
test('pick nearest handle with tolerance and no elbow on straight tag',()=>{
 const t=setTagElbow(handleTag,true);assert.equal(pickLeaderHandle(t,[40,21],2),'anchor');assert.equal(pickLeaderHandle(t,t.leader[1],2),'elbow');assert.equal(pickLeaderHandle(handleTag,t.leader[1],1),undefined);assert.equal(pickLeaderHandle(t,[0,0],2),undefined);
});
test('anchor adjustment clamps to allowed segment and preserves target and elbow',()=>{
 const t=setTagElbow(handleTag,true);const moved=moveLeaderHandle(t,'anchor',[120,50],handleElement,[0,0,300,300]);assert.deepEqual(moved.leader[0],[80,20]);assert.deepEqual(moved.leader[1],t.leader[1]);assert.deepEqual(moved.box,t.box);assert.equal(moved.targetId,t.targetId);assert.deepEqual(constrainAnchor(handleElement,[0,-10]),[10,20]);
});
test('anchor without explicit region stays inside fill or on nearest edge, not inside holes',()=>{
 assert.deepEqual(constrainAnchor(square,[20,20]),[20,20]);assert.deepEqual(constrainAnchor(square,[120,20]),[100,20]);const p=constrainAnchor(square,[50,50]);assert.equal(Math.min(Math.abs(p[0]-40),Math.abs(p[0]-60),Math.abs(p[1]-40),Math.abs(p[1]-60)),0);
});
test('drag elbow changes only leader; tag movement preserves adjusted elbow offset',()=>{
 const t=setTagElbow(handleTag,true),m=moveLeaderHandle(t,'elbow',[75,83],handleElement,[0,0,300,300]);assert.deepEqual(m.leader,[[40,20],[75,83],[100,83]]);assert.deepEqual(m.box,t.box);const moved=moveTag(m,[120,90],[0,0,300,300]);assert.deepEqual(moved.leader,[[40,20],[95,93],[120,93]]);assert.deepEqual(moveLeaderHandle(t,'elbow',[NaN,0],handleElement,[0,0,300,300]),t);
});

test('moving the elbow across all sides of the tag keeps both attachment points fixed',()=>{
 const t=setTagElbow(handleTag,true);
 for(const point of [[170,83],[112,120],[112,40],[50,40]]){
  const moved=moveLeaderHandle(t,'elbow',point,handleElement,[0,0,300,300]);
  assert.deepEqual(moved.leader,[t.leader[0],point,t.leader[2]]);
  assert.deepEqual(moved.box,t.box);
 }
});
test('moving anchor does not change attachment on tag or manually edited elbow',()=>{
 for(const t of [handleTag,setTagElbow(handleTag,true)]){
  const moved=moveLeaderHandle(t,'anchor',[80,20],handleElement,[0,0,300,300]);
  assert.deepEqual(moved.leader,[[80,20],...t.leader.slice(1)]);
 }
});
test('moving body recomputes attachment on the nearest side and retains manual elbow offset',()=>{
 const t=setTagElbow(handleTag,true),edited=moveLeaderHandle(t,'elbow',[150,100],handleElement,[0,0,300,300]);
 const moved=moveTag(edited,[120,90],[0,0,300,300]);
 assert.deepEqual(moved.leader,[[40,20],[170,110],[120,93]]);
});
