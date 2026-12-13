import {Container, Graphics, Text} from 'pixi.js';
import type {Bounds, Element, Fill, Point, Snapshot, Tag} from '../contracts/snapshot';
import {TAG_FONT_FAMILY} from '../contracts/tagText';
import {type DrawingPalette, type Layer} from './drawingAppearance';
export type SceneLayers=Record<Layer,Container>;
export type Scene={layers:SceneLayers;hover:Graphics};

// Adapted from BES Drawings: sheet coordinates Y-up, Pixi coordinates Y-down;
// fixed pixel strokes keep geometry legible at any camera scale.
function outline(g:Graphics,b:Bounds,color:number){g.rect(b[0],-b[3],b[2]-b[0],b[3]-b[1]).stroke({width:1,pixelLine:true,color});}
function path(g:Graphics,points:Point[]){if(points.length<2)return;g.moveTo(points[0][0],-points[0][1]);for(let i=1;i<points.length;i++)g.lineTo(points[i][0],-points[i][1]);}
function tags(layer:Container,items:Tag[],color:number){
 const g=new Graphics();layer.addChild(g);
 for(const tag of items){
  // Native annotations can have several rotated text areas and disconnected strokes.
  // Do not draw the aggregate box in addition to the measured text frames.
  if(tag.textBoxes?.length){for(const b of tag.textBoxes){path(g,[...b,b[0]]);g.stroke({width:1,pixelLine:true,color});}}
  else if(!tag.annotationPaths?.length)outline(g,tag.box,color);
  const paths=tag.annotationPaths??(tag.leader.length>=2?[tag.leader]:[]);
  for(const p of paths){path(g,p);g.stroke({width:1,pixelLine:true,color});}
  if(tag.text){const [x,y,x2,y2]=tag.box,label=new Text({text:tag.text,style:{fontFamily:TAG_FONT_FAMILY,fontSize:100,fill:color}});label.anchor.set(.5);const scale=Math.min((x2-x)/Math.max(label.width,1),(y2-y)/Math.max(label.height,1));label.scale.set(scale);label.position.set((x+x2)/2,-(y+y2)/2);layer.addChild(label);}
 }
}
export function renderGeneratedTags(layer:Container,items:Tag[],color:number){
 for(const child of layer.removeChildren())child.destroy({children:true});
 tags(layer,items,color);
}
function drawFill(g:Graphics,f:Fill,color:number,alpha:number){const [outer,...holes]=f.rings;g.poly(outer.flatMap(([x,y])=>[x,-y])).fill({color,alpha});for(const hole of holes)g.poly(hole.flatMap(([x,y])=>[x,-y]));if(holes.length)g.cut();}
export function highlight(g:Graphics,e:Element|undefined,color:number){g.clear();if(!e)return;for(const f of e.fills??[])drawFill(g,f,color,.25);for(const p of e.geometry){path(g,p);g.stroke({width:2,pixelLine:true,color});}for(const f of e.fills??[])for(const ring of f.rings){path(g,[...ring,ring[0]]);g.stroke({width:2,pixelLine:true,color});}}
export function renderDrawingScene(root:Container,snapshot:Snapshot,palette:DrawingPalette,generated:Tag[]=[],selectedId?:string):Scene{
 for(const child of root.removeChildren())child.destroy({children:true});
 const frame=new Graphics();const b=snapshot.bounds;frame.rect(b[0],-b[3],b[2]-b[0],b[3]-b[1]).fill(palette.paper);outline(frame,snapshot.bounds,palette.sheetBorder);for(const v of snapshot.viewports)outline(frame,v.bounds,palette.viewportBorder);root.addChild(frame);
 const layers={link:new Container(),host:new Container(),existing:new Container(),generated:new Container()};
 for(const key of ['link','host'] as const){
  const fills=new Graphics(),lines=new Graphics();layers[key].addChild(fills,lines);
  for(const e of snapshot.elements){if(e.source!==key)continue;const color=palette[key];
   for(const f of e.fills??[])drawFill(fills,f,color,key==='link'?.10:.22);
   for(const p of e.geometry){path(lines,p);lines.stroke({width:1,pixelLine:true,color,alpha:key==='link'?.7:1});}
  }
 }
 tags(layers.existing,snapshot.existingTags,palette.existing);
 tags(layers.generated,generated,palette.generated);
 const selected=snapshot.elements.find(e=>e.id===selectedId);if(selected){const g=new Graphics();highlight(g,selected,palette.generated);layers[selected.source].addChild(g);}
 root.addChild(layers.link,layers.host,layers.existing,layers.generated);
 const hover=new Graphics();root.addChild(hover);return {layers,hover};
}
