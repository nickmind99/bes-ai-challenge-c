import type {Settings} from './snapshot.ts';
import {DEFAULT_FONT_SIZE_MM,measureTagSize,validTagText,validFontSize,type MeasureText} from './tagText.ts';
export type CategoryDraft={id:string;name:string;enabled:boolean;tagText:string;fontSizeMm:string;width:string;height:string};
export type SettingsDraft={placement:Settings['placement'];categories:CategoryDraft[]};
export function resizeDraft(c:CategoryDraft,measure?:MeasureText):CategoryDraft{
 if(!validTagText(c.tagText)||!validFontSize(c.fontSizeMm))return {...c,width:'',height:''};
 try {const size=measureTagSize(c.tagText,Number(c.fontSizeMm),measure);
 return {...c,width:String(size.width),height:String(size.height)};}catch{return {...c,width:'',height:''};}
}
export function createDraft(settings:Settings,measure?:MeasureText):SettingsDraft{return {placement:{...settings.placement},categories:settings.categories.map(c=>{
 const draft={id:c.id,name:c.name,enabled:c.enabled,tagText:c.tagText??c.name,fontSizeMm:String(c.fontSizeMm??DEFAULT_FONT_SIZE_MM),width:String(c.tagSize.width),height:String(c.tagSize.height)};
 // A configured archive is authoritative; legacy archives get measured category-name defaults.
 return c.tagText!==undefined&&c.fontSizeMm!==undefined?draft:resizeDraft(draft,measure);
 })};}
export function validDimension(value:string){const n=Number(value);return value.trim()!==''&&Number.isFinite(n)&&n>0&&n<=1e9;}
export function validCategoryDraft(c:CategoryDraft){return validTagText(c.tagText)&&validFontSize(c.fontSizeMm)&&validDimension(c.width)&&validDimension(c.height)&&Number(c.height)===Number(c.fontSizeMm);}
export function materializeDraft(original:Settings,draft:SettingsDraft):Settings{
 if(draft.categories.some(c=>!validCategoryDraft(c)))throw new Error('All tag texts, font sizes and measured dimensions must be valid and positive.');
 return {...original,placement:{...draft.placement},categories:draft.categories.map(c=>({id:c.id,name:c.name,enabled:c.enabled,tagText:c.tagText,fontSizeMm:Number(c.fontSizeMm),tagSize:{width:Number(c.width),height:Number(c.height)}}))};
}
