/** One line of Arial regular, in sheet-paper mm. Width is measured, not estimated from character count. */
export const TAG_FONT_FAMILY='Arial';
export const DEFAULT_FONT_SIZE_MM=3;
export type MeasureText=(text:string)=>number;
let ctx:CanvasRenderingContext2D|null|undefined;
export const browserMeasureText:MeasureText=text=>{
 if(ctx===undefined)ctx=document.createElement('canvas').getContext('2d');
 if(!ctx)throw new Error('Canvas text measurement is unavailable');
 ctx.font=`100px ${TAG_FONT_FAMILY}`;
 const m=ctx.measureText(text);
 return Math.max(m.width, m.actualBoundingBoxLeft+m.actualBoundingBoxRight||0)/100;
};
export function validTagText(text:string){return text.trim().length>0&&text.length<=200&&!/[\r\n\t]/.test(text);}
export function validFontSize(value:string){const n=Number(value);return value.trim()!==''&&Number.isFinite(n)&&n>=0.1&&n<=100;}
export function measureTagSize(text:string,fontSizeMm:number,measure:MeasureText=browserMeasureText){
 if(!validTagText(text)||!validFontSize(String(fontSizeMm)))throw new Error('Enter single-line tag text and a font size from 0.1 to 100 mm.');
 const width=Math.ceil(measure(text)*fontSizeMm*1000)/1000;
 if(!Number.isFinite(width)||width<=0)throw new Error('Invalid measured tag width');
 return {width,height:fontSizeMm};
}
