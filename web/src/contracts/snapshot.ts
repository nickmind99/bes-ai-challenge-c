import {validTagText,validFontSize} from './tagText.ts';
export type Point = [number, number];
export type Bounds = [number, number, number, number];
export type Fill = {rings: Point[][]; color?: string; alpha?: number};
export type Element = { id: string; source: 'host' | 'link'; categoryId: string; geometry: Point[][]; fills?: Fill[]; color?: string; anchor?: Point; viewportId?: string; anchorRegion?: {type: 'segments'; segments: Point[][]} };
export type Tag = { box: Bounds; leader: Point[]; annotationPaths?: Point[][]; textBoxes?: Point[][]; text?: string; fontSizeMm?: number; targetId?: string; targetIds?: string[]; viewportId?: string };
export type Snapshot = {
  schemaVersion: string; snapshotId: string;
  coordinateSystem: {unit: 'mm'; space: 'sheetPaper'; origin: 'bottom-left'; yAxis: 'up'};
  bounds: Bounds; viewports: {id: string; bounds: Bounds}[];
  elements: Element[]; existingTags: Tag[]; captureWarnings?: string[];
};
export type Category = {id: string; name: string; enabled: boolean; tagText?: string; fontSizeMm?: number; tagSize: {width: number; height: number}};
export type Settings = {schemaVersion: string; snapshotId: string; placement: {ignoreLinkedElements: boolean; skipAlreadyTaggedElements: boolean}; categories: Category[]};
export type Challenge = {snapshot: Snapshot; settings: Settings};

type Obj = Record<string, unknown>;
function obj(v: unknown, path: string): Obj { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${path}: expected object`); return v as Obj; }
function text(v: unknown, path: string): string { if (typeof v !== 'string' || !v.trim()) throw new Error(`${path}: expected non-empty string`); return v; }
function bool(v: unknown, path: string): boolean { if(typeof v !== 'boolean') throw new Error(`${path}: expected boolean`); return v; }
function num(v: unknown, path: string): number { if(typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v)>1e9) throw new Error(`${path}: invalid number`); return v; }
function array(v: unknown, path: string): unknown[] { if(!Array.isArray(v)) throw new Error(`${path}: expected array`); return v; }
function point(v: unknown, path: string): Point { const a=array(v,path); if(a.length!==2) throw new Error(`${path}: expected [x,y]`); return [num(a[0],path),num(a[1],path)]; }
function bounds(v: unknown,path: string): Bounds { const a=array(v,path); if(a.length!==4) throw new Error(`${path}: expected [minX,minY,maxX,maxY]`); const b=a.map(n=>num(n,path)) as Bounds; if(b[2]<=b[0]||b[3]<=b[1]) throw new Error(`${path}: invalid bounds`); return b; }
function pathPoints(v: unknown,path: string, min=2): Point[] {const a=array(v,path).map((p,i)=>point(p,`${path}[${i}]`));if(a.length<min)throw new Error(`${path}: too few points`);return a;}
function textBox(v:unknown,p:string):Point[] {const a=pathPoints(v,p,4);if(a.length!==4||Math.abs(a.reduce((sum,q,i)=>{const r=a[(i+1)%a.length];return sum+q[0]*r[1]-q[1]*r[0];},0))<=0.0001)throw new Error(`${p}: invalid text box`);return a;}
function unique<T extends {id:string}>(items:T[],path:string):T[]{const ids=new Set<string>();for(const item of items){if(ids.has(item.id))throw new Error(`${path}: duplicate ID ${item.id}`);ids.add(item.id);}return items;}

function anchorRegion(v:unknown,p:string):NonNullable<Element['anchorRegion']>{const o=obj(v,p);if(o.type!=='segments')throw new Error(`${p}: unsupported anchor region`);const segments=array(o.segments,p).map(g=>pathPoints(g,p));if(!segments.length||segments.some(g=>g.length!==2))throw new Error(`${p}: invalid anchor segments`);return {type:'segments',segments};}
function color(v:unknown,p:string):string {if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw new Error(`${p}: invalid color`);return v;}
function fill(v:unknown,p:string):Fill {const o=obj(v,p),rings=array(o.rings,p).map(r=>pathPoints(r,p,3));if(!rings.length)throw new Error(`${p}: missing fill outline`);const alpha=o.alpha==null?undefined:num(o.alpha,p);if(alpha!==undefined&&(alpha<0||alpha>1))throw new Error(`${p}: invalid opacity`);return {rings,...(o.color==null?{}:{color:color(o.color,p)}),...(alpha===undefined?{}:{alpha})};}
/** Supports original smoke archives and real geometry archives. */
export function parseChallenge(snapshotValue: unknown, settingsValue: unknown): Challenge {
 const s=obj(snapshotValue,'snapshot'), c=obj(settingsValue,'settings');
 const snapshotId=text(s.snapshotId,'snapshotId'), schemaVersion=text(s.schemaVersion,'schemaVersion');
 if(!['0.2-smoke','0.3-geometry','0.4-fills'].includes(schemaVersion)) throw new Error(`Unsupported schema version: ${schemaVersion}`);
 if(c.snapshotId!==snapshotId||c.schemaVersion!==schemaVersion) throw new Error('Snapshot and settings IDs or versions do not match');
 const cs=obj(s.coordinateSystem,'coordinateSystem');
 if(cs.unit!=='mm'||cs.space!=='sheetPaper'||cs.origin!=='bottom-left'||cs.yAxis!=='up') throw new Error('Expected sheet paper mm, bottom-left origin, Y up');
 const categories=unique(array(c.categories,'categories').map((v,i):Category=>{const p=`categories[${i}]`, o=obj(v,p), size=obj(o.tagSize,`${p}.tagSize`);const width=num(size.width,p),height=num(size.height,p);if(width<=0||height<=0)throw new Error(`${p}: tag dimensions must be positive`);const hasText=o.tagText!==undefined||o.fontSizeMm!==undefined;
 if(hasText&&(typeof o.tagText!=='string'||!validTagText(o.tagText)||typeof o.fontSizeMm!=='number'||!validFontSize(String(o.fontSizeMm))||height!==o.fontSizeMm))throw new Error(`${p}: invalid tag text or font size`);
 return {id:text(o.id,p),name:text(o.name,p),enabled:bool(o.enabled,p),tagSize:{width,height},...(hasText?{tagText:o.tagText as string,fontSizeMm:o.fontSizeMm as number}:{})};}),'categories');
 const viewports=unique(array(s.viewports,'viewports').map((v,i)=>{const p=`viewports[${i}]`,o=obj(v,p);return {id:text(o.id,p),bounds:bounds(o.bounds,p)};}),'viewports');
 if(schemaVersion!=='0.2-smoke' && (!Array.isArray(s.elements)||!s.elements.length||!Array.isArray(s.existingTags))) throw new Error('Geometry snapshot requires non-empty elements and existingTags array');
 const elements=unique(array(s.elements===undefined?[]:s.elements,'elements').map((v,i):Element=>{const p=`elements[${i}]`,o=obj(v,p);if(o.source!=='host'&&o.source!=='link')throw new Error(`${p}: unknown source`);return {id:text(o.id,p),source:o.source,categoryId:text(o.categoryId,p),geometry:array(o.geometry,p).map((g,j)=>pathPoints(g,`${p}.geometry[${j}]`)),...(o.fills==null?{}:{fills:array(o.fills,p).map(f=>fill(f,p))}),...(o.color==null?{}:{color:color(o.color,p)}),...(o.anchor===undefined?{}:{anchor:point(o.anchor,p)}),...(o.viewportId===undefined?{}:{viewportId:text(o.viewportId,p)}),...(o.anchorRegion===undefined?{}:{anchorRegion:anchorRegion(o.anchorRegion,p)})};}),'elements');
 const existingTags=array(s.existingTags===undefined?[]:s.existingTags,'existingTags').map((v,i):Tag=>{const p=`existingTags[${i}]`,o=obj(v,p);return {box:bounds(o.box,p),leader:pathPoints(o.leader===undefined?[]:o.leader,p,0),...(o.annotationPaths===undefined?{}:{annotationPaths:array(o.annotationPaths,`${p}.annotationPaths`).map((v,j)=>pathPoints(v,`${p}.annotationPaths[${j}]`))}),...(o.textBoxes===undefined?{}:{textBoxes:array(o.textBoxes,`${p}.textBoxes`).map((v,j)=>textBox(v,`${p}.textBoxes[${j}]`))}),...(o.targetId==null?{}:{targetId:text(o.targetId,p)}),...(o.targetIds===undefined?{}:{targetIds:array(o.targetIds,p).map(v=>text(v,p))}),...(o.viewportId===undefined?{}:{viewportId:text(o.viewportId,p)})};});
 if(existingTags.some(t=>t.leader.length===1))throw new Error('Tag leader must be empty or have at least two points');
 if(schemaVersion!=='0.2-smoke') {
  const viewIds=new Set(viewports.map(v=>v.id)), categoryIds=new Set(categories.map(v=>v.id)), hostIds=new Set(elements.filter(e=>e.source==='host').map(e=>e.id));
  if(elements.some(e=>!e.viewportId||!viewIds.has(e.viewportId)||(!e.geometry.length&&!e.fills?.length)||(e.source==='host'&&(!categoryIds.has(e.categoryId)||!e.anchor)))) throw new Error('Invalid geometry element viewport, category or anchor');
  if(existingTags.some(t=>!t.viewportId||!viewIds.has(t.viewportId)||[...(t.targetIds??[]),...(t.targetId?[t.targetId]:[])].some(id=>!hostIds.has(id)))) throw new Error('Invalid existing tag target or viewport');
 }
 const captureWarnings=s.captureWarnings===undefined?undefined:array(s.captureWarnings,'captureWarnings').map(v=>text(v,'captureWarnings'));
 const placement=obj(c.placement,'placement');
 return {snapshot:{schemaVersion,snapshotId,coordinateSystem:{unit:'mm',space:'sheetPaper',origin:'bottom-left',yAxis:'up'},bounds:bounds(s.bounds,'bounds'),viewports,elements,existingTags,...(captureWarnings===undefined?{}:{captureWarnings})},settings:{schemaVersion,snapshotId,placement:{ignoreLinkedElements:bool(placement.ignoreLinkedElements,'ignoreLinkedElements'),skipAlreadyTaggedElements:bool(placement.skipAlreadyTaggedElements,'skipAlreadyTaggedElements')},categories}};
}
