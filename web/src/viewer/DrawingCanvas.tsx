import {Application as PixiApp,Container,Graphics} from 'pixi.js';
import {useEffect,useRef,useState} from 'react';
import type {Snapshot,Point,Tag,Element} from '../contracts/snapshot';
import {drawingPalettes,type Theme,type Layers,type Layer} from './drawingAppearance';
import {renderDrawingScene,renderGeneratedTags,highlight,type SceneLayers} from './drawingScene';

import {pickElement,pickGeneratedTag,moveTag,pickLeaderHandle,moveLeaderHandle,type LeaderHandle} from '../contracts/placement';
type Runtime={app:PixiApp;root:Container;layers?:SceneLayers;hover?:Graphics;hoverId?:string;handles?:Graphics};
export function DrawingCanvas({snapshot,layers,fitToken,theme,generated,selectedId,selectedTagId,onTagSelected,onPoint,onTagMoved,placing,selectingHost}:{snapshot:Snapshot;layers:Layers;fitToken:number;theme:Theme;generated:Tag[];selectedId?:string;selectedTagId?:string;onTagSelected?:(id:string)=>void;onPoint?:(p:Point,tolerance:number)=>void;onTagMoved?:(tag:Tag)=>void;placing:boolean;selectingHost:boolean}){
 const host=useRef<HTMLDivElement>(null),runtime=useRef<Runtime|null>(null),transform=useRef({x:0,y:0,scale:1});
 const [ready,setReady]=useState(false),[error,setError]=useState('');
 const currentSnapshot=useRef(snapshot);currentSnapshot.current=snapshot;
 const interaction=useRef({onPoint,onTagMoved,onTagSelected,placing,selectingHost,layers,theme,selectedId,selectedTagId,generated});interaction.current={onPoint,onTagMoved,onTagSelected,placing,selectingHost,layers,theme,selectedId,selectedTagId,generated};
 function showHover(e?:Element){const r=runtime.current;if(!r?.hover||r.hoverId===e?.id)return;r.hoverId=e?.id;highlight(r.hover,e,0x00c4a7);}
 function paintHandles(preview?:Tag){const r=runtime.current,state=interaction.current,g=r?.handles;if(!g)return;g.clear();if(state.placing||!state.onTagMoved||!state.layers.generated)return;const tag=preview??state.generated.find(t=>t.targetId===state.selectedTagId);if(!tag)return;const scale=transform.current.scale,size=5/scale,palette=drawingPalettes[state.theme],a=tag.leader[0],b=tag.leader.length===3?tag.leader[1]:undefined;
  if(a)g.circle(a[0],-a[1],size).fill(palette.anchorHandle).stroke({width:1,pixelLine:true,color:palette.handleBorder});
  if(b)g.rect(b[0]-size,-b[1]-size,size*2,size*2).fill(palette.elbowHandle).stroke({width:1,pixelLine:true,color:palette.handleBorder});
 }
 function at(e:PointerEvent,canvas:HTMLCanvasElement):Point {const rect=canvas.getBoundingClientRect(),t=transform.current;return [(e.clientX-rect.left-t.x)/t.scale,-(e.clientY-rect.top-t.y)/t.scale];}
 function hoverAt(e:PointerEvent,canvas:HTMLCanvasElement){const state=interaction.current,p=at(e,canvas);if(!state.placing&&state.onTagMoved&&state.layers.generated&&(state.generated.some(t=>t.targetId===state.selectedTagId&&pickLeaderHandle(t,p,8/transform.current.scale))||pickGeneratedTag(state.generated,p))){showHover();canvas.style.cursor='move';return;}const hit=pickElement(currentSnapshot.current.elements.filter(el=>state.layers[el.source]&&(!state.selectingHost||el.source==='host')),p,8/transform.current.scale);showHover(hit?.id===state.selectedId?undefined:hit);canvas.style.cursor=state.placing?'crosshair':hit?'pointer':'grab';}
 function applyTransform(){const r=runtime.current;if(!r)return;const t=transform.current;r.root.position.set(t.x,t.y);r.root.scale.set(t.scale);paintHandles();}
 // Same fit and pointer-centred zoom mathematics as BES Drawings.
 function fit(){const r=runtime.current;if(!r)return;const b=currentSnapshot.current.bounds,w=r.app.renderer.width,h=r.app.renderer.height;if(w<=0||h<=0)return;const scale=Math.min(w*.85/(b[2]-b[0]),h*.85/(b[3]-b[1]),5000);transform.current={scale,x:w/2-(b[0]+b[2])*scale/2,y:h/2+(b[1]+b[3])*scale/2};applyTransform();}
 useEffect(()=>{
  const parent=host.current!,app=new PixiApp();let disposed=false,initialized=false;let observer:ResizeObserver|undefined;
  (async()=>{try{await app.init({resizeTo:parent,background:drawingPalettes[theme].background,antialias:false});initialized=true;if(disposed){app.destroy(true,{children:true});return;}parent.appendChild(app.canvas);const root=new Container();app.stage.addChild(root);runtime.current={app,root};setReady(true);observer=new ResizeObserver(()=>{if(runtime.current?.app===app){app.resize();fit();}});observer.observe(parent);}catch(e){if(!disposed)setError(e instanceof Error?e.message:String(e));}})();
  return()=>{disposed=true;observer?.disconnect();if(initialized&&runtime.current?.app===app){runtime.current=null;app.destroy(true,{children:true});}};
 },[]);
 useEffect(()=>{const r=runtime.current;if(!ready||!r)return;r.app.renderer.background.color=drawingPalettes[theme].background;const scene=renderDrawingScene(r.root,snapshot,drawingPalettes[theme],interaction.current.generated,selectedId);r.layers=scene.layers;r.hover=scene.hover;r.hoverId=undefined;r.handles=new Graphics();r.root.addChild(r.handles);paintHandles();},[ready,snapshot,theme,selectedId]);
 useEffect(()=>{const layer=runtime.current?.layers?.generated;if(ready&&layer)renderGeneratedTags(layer,generated,drawingPalettes[theme].generated);paintHandles();},[ready,snapshot,theme,selectedId,generated,selectedTagId,placing,layers]);
 useEffect(()=>{if(ready)fit();},[ready,snapshot]);
 useEffect(()=>{const scene=runtime.current?.layers;if(scene)for(const key of Object.keys(layers) as Layer[])scene[key].visible=layers[key];showHover();},[ready,snapshot,layers,theme,generated,selectedId]);
 useEffect(()=>{if(ready)fit();},[ready,fitToken]);
 useEffect(()=>{
  const r=runtime.current;if(!ready||!r)return;const canvas=r.app.canvas;let pointer:{id:number;x:number;y:number;startX:number;startY:number;dragged:boolean;button:number;tag?:Tag;offset?:Point;handle?:LeaderHandle;element?:Element}|null=null;
  const paintTags=(preview?:Tag)=>{const state=interaction.current,layer=runtime.current?.layers?.generated;if(layer)renderGeneratedTags(layer,preview?state.generated.map(t=>t.targetId===preview.targetId?preview:t):state.generated,drawingPalettes[state.theme].generated);paintHandles(preview);};
  const wheel=(e:WheelEvent)=>{e.preventDefault();if(pointer?.tag)return;showHover();const rect=canvas.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top,t=transform.current;const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);const next=Math.max(.000001,Math.min(5000,t.scale*Math.exp(-delta*.001))),k=next/t.scale;t.x=px-(px-t.x)*k;t.y=py-(py-t.y)*k;t.scale=next;applyTransform();};
  const down=(e:PointerEvent)=>{
   if(pointer||!(e.button===0||e.button===1))return;e.preventDefault();const state=interaction.current,p=at(e,canvas);
   const canEdit=e.button===0&&!state.placing&&!!state.onTagMoved&&state.layers.generated;
   const selected=canEdit?state.generated.find(t=>t.targetId===state.selectedTagId):undefined;
   const handle=selected?pickLeaderHandle(selected,p,8/transform.current.scale):undefined;
   const tag=canEdit?(handle?selected:pickGeneratedTag(state.generated,p)):undefined;
   const element=tag?currentSnapshot.current.elements.find(el=>el.id===tag.targetId):undefined;
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,dragged:false,button:e.button,tag,handle,element,offset:tag?[p[0]-tag.box[0],p[1]-tag.box[1]]:undefined};
   canvas.setPointerCapture(e.pointerId);showHover();canvas.style.cursor=tag?'move':'grabbing';
  };
  function draggedTag(p:NonNullable<typeof pointer>,point:Point):Tag|undefined{
   if(!p.tag)return undefined;
   if(p.handle&&p.element)return moveLeaderHandle(p.tag,p.handle,point,p.element,currentSnapshot.current.bounds);
   if(p.offset)return moveTag(p.tag,[point[0]-p.offset[0],point[1]-p.offset[1]],currentSnapshot.current.bounds);
   return p.tag;
  }
  const move=(e:PointerEvent)=>{if(!pointer){hoverAt(e,canvas);return;}if(pointer.id!==e.pointerId)return;if(!pointer.dragged&&Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)<4)return;pointer.dragged=true;if(pointer.tag){paintTags(draggedTag(pointer,at(e,canvas)));return;}transform.current.x+=e.clientX-pointer.x;transform.current.y+=e.clientY-pointer.y;pointer.x=e.clientX;pointer.y=e.clientY;applyTransform();};
  const up=(e:PointerEvent)=>{if(pointer?.id!==e.pointerId)return;const p=pointer;pointer=null;canvas.style.cursor=interaction.current.placing?'crosshair':'grab';if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(p.tag){paintTags();if(e.type==='pointerup'){if(p.dragged){const moved=draggedTag(p,at(e,canvas));if(moved)interaction.current.onTagMoved?.(moved);}else if(p.tag.targetId)interaction.current.onTagSelected?.(p.tag.targetId);}return;}if(e.type==='pointerup'&&!p.dragged&&p.button===0&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<4){interaction.current.onPoint?.(at(e,canvas),8/transform.current.scale);}};
  const leave=()=>showHover();canvas.style.cursor='grab';canvas.addEventListener('pointerleave',leave);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
  return()=>{canvas.removeEventListener('pointerleave',leave);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);};
 },[ready,snapshot]);
 useEffect(()=>{const canvas=runtime.current?.app.canvas;if(canvas)canvas.style.cursor=placing?'crosshair':'grab';},[ready,placing]);
 return <div className="canvas-host" ref={host}>{error&&<div role="alert" className="canvas-message error">Renderer initialization failed: {error}</div>}</div>;
}
