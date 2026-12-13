import type {Bounds,Category,Element,Point,Settings,Snapshot,Tag} from './snapshot.ts';
/** Provisional example output. Position is the lower-left corner in sheet paper mm. */
export type Placement={targetId:string;position:Point;leader:Point[]};
export type PlacementResult={schemaVersion:string;snapshotId:string;placements:Placement[]};
export function eligible(snapshot:Snapshot,settings:Settings):Element[]{
 const enabled=new Set(settings.categories.filter(c=>c.enabled).map(c=>c.id));
 const already=new Set(snapshot.existingTags.flatMap(t=>[...(t.targetIds??[]),...(t.targetId?[t.targetId]:[])]));
 return snapshot.elements.filter(e=>e.source==='host'&&enabled.has(e.categoryId)&&(!settings.placement.skipAlreadyTaggedElements||!already.has(e.id)));
}
function projectSegment(p:Point,a:Point,b:Point):Point{const x=b[0]-a[0],y=b[1]-a[1],d=x*x+y*y,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/d)):0;return [a[0]+t*x,a[1]+t*y];}
function segmentDistance(p:Point,a:Point,b:Point){const q=projectSegment(p,a,b);return Math.hypot(p[0]-q[0],p[1]-q[1]);}
function inRing(p:Point,ring:Point[]):boolean {let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
const hitBounds=new WeakMap<Element,Bounds>();
function boundsForHit(e:Element):Bounds {const cached=hitBounds.get(e);if(cached)return cached;const b:Bounds=[Infinity,Infinity,-Infinity,-Infinity];for(const path of [...e.geometry,...(e.fills??[]).flatMap(f=>f.rings)])for(const [x,y] of path){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);}hitBounds.set(e,b);return b;}
export function pickElements(elements:Element[],p:Point,tolerance:number):Element[]{
 const hits:{element:Element;distance:number;index:number}[]=[];
 for(let i=0;i<elements.length;i++){const e=elements[i],b=boundsForHit(e);
  if(p[0]<b[0]-tolerance||p[0]>b[2]+tolerance||p[1]<b[1]-tolerance||p[1]>b[3]+tolerance)continue;
  let distance=Infinity;
  for(const path of e.geometry){
   for(let j=1;j<path.length;j++)distance=Math.min(distance,segmentDistance(p,path[j-1],path[j]));
   // Closed contours without a fill are also selectable inside their outline.
   if(!e.fills?.length&&path.length>=4&&Math.hypot(path[0][0]-path.at(-1)![0],path[0][1]-path.at(-1)![1])<1e-6&&inRing(p,path))distance=0;
  }
  for(const f of e.fills??[]){if(inRing(p,f.rings[0])&&!f.rings.slice(1).some(r=>inRing(p,r)))distance=0;
   else for(const ring of f.rings)for(let j=0;j<ring.length;j++)distance=Math.min(distance,segmentDistance(p,ring[j],ring[(j+1)%ring.length]));}
  if(distance<=tolerance)hits.push({element:e,distance,index:i});
 }
 return hits.sort((a,b)=>Number(a.element.source==='link')-Number(b.element.source==='link')||a.distance-b.distance||b.index-a.index).map(h=>h.element);
}
export function pickElement(elements:Element[],p:Point,tolerance:number):Element|undefined{return pickElements(elements,p,tolerance)[0];}
/** The manual JSON example is not the candidate algorithm: any host category may be demonstrated. */
export function demoTaggable(e:Element,settings:Settings){return e.source==='host'&&settings.categories.some(c=>c.id===e.categoryId);}
export function tagBlockReason(e:Element,snapshot:Snapshot,settings:Settings):string|undefined{
 if(e.source!=='host')return 'Linked elements cannot be tagged.';
 const category=settings.categories.find(c=>c.id===e.categoryId);
 if(!category?.enabled)return 'Enable this category in Challenge settings to tag it.';
 if(settings.placement.skipAlreadyTaggedElements&&snapshot.existingTags.some(t=>t.targetId===e.id||t.targetIds?.includes(e.id)))return 'Already tagged; excluded by the current challenge settings.';
 return undefined;
}
export function anchorFor(e:Element):Point{
 if(e.anchor)return [...e.anchor];
 let best=0,anchor:Point|undefined;
 for(const path of e.geometry)for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!anchor||d>best){best=d;anchor=[(a[0]+b[0])/2,(a[1]+b[1])/2];}}
 if(!anchor)throw new Error('Element has no anchor or geometry');return anchor;
}
export function makePlacement(element:Element,category:Category,center:Point,withElbow=false):Placement{
 const {width:w,height:h}=category.tagSize;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||!center.every(Number.isFinite))throw new Error('Invalid placement dimensions or coordinates');
 const a=anchorFor(element),x=center[0],y=center[1];
 const box:Bounds=[x-w/2,y-h/2,x+w/2,y+h/2];
 return {targetId:element.id,position:[x-w/2,y-h/2],leader:buildLeader(a,box,withElbow)};
}
export function placementTag(p:Placement,category:Category):Tag{const [x,y]=p.position;return {box:[x,y,x+category.tagSize.width,y+category.tagSize.height],leader:p.leader,targetId:p.targetId,...(category.tagText===undefined?{}:{text:category.tagText,fontSizeMm:category.fontSizeMm})};}
export function inside(box:Bounds,bounds:Bounds){return box[0]>=bounds[0]&&box[1]>=bounds[1]&&box[2]<=bounds[2]&&box[3]<=bounds[3];}
export function makeResult(snapshot:Snapshot,placements:Placement[]):PlacementResult{return {schemaVersion:snapshot.schemaVersion,snapshotId:snapshot.snapshotId,placements};}

function nearestSide(anchor:Point,box:Bounds):Point{
 const [x,y,x2,y2]=box,cx=(x+x2)/2,cy=(y+y2)/2;
 const sides:Point[]=[[x,cy],[x2,cy],[cx,y],[cx,y2]];
 return sides.reduce((best,p)=>Math.hypot(p[0]-anchor[0],p[1]-anchor[1])<Math.hypot(best[0]-anchor[0],best[1]-anchor[1])?p:best);
}
/** Topmost generated tag body wins; existing tags and leaders are not draggable. */
export function pickGeneratedTag(tags:Tag[],point:Point):Tag|undefined{
 for(let i=tags.length-1;i>=0;i--){const t=tags[i];if(t.targetId&&point[0]>=t.box[0]&&point[0]<=t.box[2]&&point[1]>=t.box[1]&&point[1]<=t.box[3])return t;}
 return undefined;
}
/** Move a tag body without changing its target, dimensions or anchor; clamp to sheet bounds. */
export function moveTag(tag:Tag,position:Point,bounds:Bounds):Tag{
 const w=tag.box[2]-tag.box[0],h=tag.box[3]-tag.box[1],anchor=tag.leader[0];
 if(!anchor||!position.every(Number.isFinite)||w>bounds[2]-bounds[0]||h>bounds[3]-bounds[1])return tag;
 const x=Math.max(bounds[0],Math.min(position[0],bounds[2]-w)),y=Math.max(bounds[1],Math.min(position[1],bounds[3]-h));
 const box:Bounds=[x,y,x+w,y+h];
 const leader=buildLeader(anchor,box,tag.leader.length>2);
 // Preserve a manually adjusted elbow relative to its attachment when moving the body.
 if(tag.leader.length===3){const oldDefault=buildLeader(anchor,tag.box,true),oldElbow=tag.leader[1];
  if(oldDefault.length!==3||Math.hypot(oldDefault[1][0]-oldElbow[0],oldDefault[1][1]-oldElbow[1])>1e-8){
   const oldEnd=tag.leader[2],end=nearestSide(anchor,box),elbow:Point=[oldElbow[0]+end[0]-oldEnd[0],oldElbow[1]+end[1]-oldEnd[1]];
   return {...tag,box,leader:[anchor,elbow,end]};
  }
 }
 return {...tag,box,leader:tag.leader.length===3&&leader.length===2?forcedElbow(anchor,box):leader};
}
export function movePlacement(placement:Placement,tag:Tag):Placement{
 if(placement.targetId!==tag.targetId)return placement;
 return {...placement,position:[tag.box[0],tag.box[1]],leader:tag.leader};
}

/** A straight leader is sufficient. Optional elbow adds a short landing at the tag side. */
export function buildLeader(anchor:Point,box:Bounds,withElbow=false):Point[]{
 const attach=nearestSide(anchor,box), start:Point=[...anchor];
 if(!withElbow)return [start,attach];
 const [x,y,x2,y2]=box;
 let elbow:Point;
 if(attach[0]===x||attach[0]===x2){
  const direction=attach[0]===x?-1:1;
  const gap=(anchor[0]-attach[0])*direction;
  if(gap<=1e-6||Math.abs(anchor[1]-attach[1])<=1e-6)return [start,attach];
  elbow=[attach[0]+direction*Math.min(3,gap/2),attach[1]];
 }else{
  const direction=attach[1]===y?-1:1;
  const gap=(anchor[1]-attach[1])*direction;
  if(gap<=1e-6||Math.abs(anchor[0]-attach[0])<=1e-6)return [start,attach];
  elbow=[attach[0],attach[1]+direction*Math.min(3,gap/2)];
 }
 return [start,elbow,attach];
}

/** Optional manual controls; the result remains a simple leader polyline. */
function forcedElbow(anchor:Point,box:Bounds):Point[]{
 const leader=buildLeader(anchor,box,true);if(leader.length===3)return leader;
 const end=leader[1];return [anchor,[(anchor[0]+end[0])/2,(anchor[1]+end[1])/2],end];
}
export function setTagElbow(tag:Tag,enabled:boolean):Tag{
 const anchor=tag.leader[0];if(!anchor)return tag;
 if(enabled&&tag.leader.length===3)return tag;
 return {...tag,leader:enabled?forcedElbow(anchor,tag.box):buildLeader(anchor,tag.box)};
}
export type LeaderHandle='anchor'|'elbow';
export function pickLeaderHandle(tag:Tag,p:Point,tolerance:number):LeaderHandle|undefined{
 const a=tag.leader[0],b=tag.leader.length===3?tag.leader[1]:undefined;
 const da=a?Math.hypot(p[0]-a[0],p[1]-a[1]):Infinity,db=b?Math.hypot(p[0]-b[0],p[1]-b[1]):Infinity;
 return Math.min(da,db)>tolerance?undefined:da<=db?'anchor':'elbow';
}
/** Prefer the exported allowed anchor segments. Otherwise stay on the target's visible geometry. */
export function constrainAnchor(element:Element,p:Point):Point{
 const region=element.anchorRegion?.segments;
 if(!region?.length&&pickElement([element],p,1e-8))return [...p];
 const paths=region?.length?region:[...element.geometry,...(element.fills??[]).flatMap(f=>f.rings.map(r=>[...r,r[0]]))];
 let best=Infinity,q:Point|undefined;
 for(const path of paths)for(let i=1;i<path.length;i++){const candidate=projectSegment(p,path[i-1],path[i]),d=Math.hypot(p[0]-candidate[0],p[1]-candidate[1]);if(d<best){best=d;q=candidate;}}
 return q??anchorFor(element);
}
export function moveLeaderHandle(tag:Tag,handle:LeaderHandle,p:Point,element:Element,bounds:Bounds):Tag{
 if(!p.every(Number.isFinite)||!tag.leader[0]||tag.targetId!==element.id)return tag;
 if(handle==='elbow'){
  if(tag.leader.length!==3)return tag;
  const elbow:Point=[Math.max(bounds[0],Math.min(bounds[2],p[0])),Math.max(bounds[1],Math.min(bounds[3],p[1]))];
  // Moving the elbow must never change either endpoint. Reattach only when moving the tag body.
  return {...tag,leader:[tag.leader[0],elbow,tag.leader[2]]};
 }
 const anchor=constrainAnchor(element,p);
 return {...tag,leader:[anchor,...tag.leader.slice(1)]};
}

/** Validate structure and identity, not geometric quality: flawed placements must remain visible. */
export function parsePlacementResult(value:unknown,snapshot:Snapshot,settings:Settings):PlacementResult{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Result must be a JSON object.');
 const o=value as Record<string,unknown>;
 if(o.snapshotId!==snapshot.snapshotId||o.schemaVersion!==snapshot.schemaVersion)throw new Error('Result snapshot ID or schema version does not match the open snapshot.');
 if(!Array.isArray(o.placements)||o.placements.length>snapshot.elements.length)throw new Error('Invalid placements array.');
 const elements=new Map(snapshot.elements.filter(e=>e.source==='host').map(e=>[e.id,e]));
 const cats=new Set(settings.categories.map(c=>c.id)),seen=new Set<string>();
 const point=(p:unknown):Point=>{if(!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e9))throw new Error('Invalid placement coordinates.');return [p[0],p[1]];};
 const placements=o.placements.map((item:unknown,i:number):Placement=>{
  if(!item||typeof item!=='object'||Array.isArray(item))throw new Error(`Invalid placement ${i+1}.`);
  const p=item as Record<string,unknown>,id=p.targetId;
  if(typeof id!=='string'||!elements.has(id)||!cats.has(elements.get(id)!.categoryId))throw new Error(`Placement ${i+1}: unknown or non-host target.`);
  if(seen.has(id))throw new Error(`Duplicate placement target: ${id}`);seen.add(id);
  if(!Array.isArray(p.leader)||p.leader.length<2||p.leader.length>32)throw new Error(`Placement ${i+1}: leader must contain 2–32 points.`);
  return {targetId:id,position:point(p.position),leader:p.leader.map(point)};
 });
 return makeResult(snapshot,placements);
}
