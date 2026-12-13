import type {SettingsDraft,CategoryDraft} from '../contracts/settingsDraft.ts';

export type SettingsStatus = 'original' | 'unexported' | 'exported';
export type ExportRecord = {draftKey:string;filename:string};
export function draftKey(draft:SettingsDraft):string{return JSON.stringify(draft);}
export function settingsStatus(current:string,original:string,exported?:ExportRecord|null):SettingsStatus{
 if(exported?.draftKey===current)return 'exported';
 return current===original?'original':'unexported';
}
export function compactFilename(name:string):string{
 return name.length<=52?name:`${name.slice(0,22)}…${name.slice(-29)}`;
}
export function duplicateCategoryNames(categories:CategoryDraft[]):Set<string>{
 const counts=new Map<string,number>();
 for(const c of categories)counts.set(c.name,(counts.get(c.name)??0)+1);
 return new Set([...counts].filter(([,n])=>n>1).map(([name])=>name));
}
export function matchesCategory(c:CategoryDraft,query:string,enabledOnly:boolean):boolean{
 const needle=query.trim().toLowerCase();
 return (!enabledOnly||c.enabled)&&(!needle||[c.name,c.id,c.tagText].some(v=>v.toLowerCase().includes(needle)));
}
