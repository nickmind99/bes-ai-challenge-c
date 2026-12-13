import {useState} from 'react';
import {duplicateCategoryNames,matchesCategory,type SettingsStatus} from './settingsPresentation';
import type {SettingsDraft} from '../contracts/settingsDraft';
import {resizeDraft,validCategoryDraft} from '../contracts/settingsDraft';
import {validTagText,validFontSize} from '../contracts/tagText';
export function SettingsEditor({draft,onChange,onReset,dirty,disabled,status,exportedFilename}:{draft:SettingsDraft;onChange:(value:SettingsDraft)=>void;onReset:()=>void;dirty:boolean;disabled:boolean;status:SettingsStatus;exportedFilename?:string}){
 const [query,setQuery]=useState(''),[enabledOnly,setEnabledOnly]=useState(false);
 const duplicates=duplicateCategoryNames(draft.categories);
 const visible=draft.categories.filter(c=>matchesCategory(c,query,enabledOnly));
 const update=(id:string,patch:Partial<SettingsDraft['categories'][number]>)=>onChange({...draft,categories:draft.categories.map(c=>c.id===id?(patch.tagText!==undefined||patch.fontSizeMm!==undefined?resizeDraft({...c,...patch}):{...c,...patch}):c)});
 return <>
  <div className="settings-heading"><h3>Challenge settings</h3><span className={`settings-status status-${status}`} role="status" title={status==='exported'?`Download initiated: ${exportedFilename}. The opened ZIP is unchanged.`:status==='unexported'?'Export ZIP to keep these edits.':'Matches the opened configuration.'}>{status==='unexported'?'Unexported':status==='exported'?'ZIP exported':'Original'}</span></div>
  <fieldset disabled={disabled}>
   <label className="option" title="Allow tags to overlap linked geometry"><input type="checkbox" checked={draft.placement.ignoreLinkedElements} onChange={e=>onChange({...draft,placement:{...draft.placement,ignoreLinkedElements:e.target.checked}})}/><span>Ignore linked elements</span></label>
   <label className="option" title="Exclude elements that already have a tag from the challenge targets"><input type="checkbox" checked={draft.placement.skipAlreadyTaggedElements} onChange={e=>onChange({...draft,placement:{...draft.placement,skipAlreadyTaggedElements:e.target.checked}})}/><span>Skip already tagged elements</span></label>
   <div className="settings-heading categories-heading"><h3>Categories to tag</h3><small>{draft.categories.filter(c=>c.enabled).length}/{draft.categories.length}</small></div>
   <div className="category-actions"><button title="Include all host categories as tag targets" onClick={()=>onChange({...draft,categories:draft.categories.map(c=>({...c,enabled:true}))})}>Select all</button><button title="Exclude all categories from tagging" onClick={()=>onChange({...draft,categories:draft.categories.map(c=>({...c,enabled:false}))})}>Deselect all</button></div>
   <div className="category-filter"><input type="search" placeholder="Find category…" aria-label="Find category by name or ID" value={query} onChange={e=>setQuery(e.target.value)}/><label className="option"><input type="checkbox" checked={enabledOnly} onChange={e=>setEnabledOnly(e.target.checked)}/><span>Enabled only</span></label>{(query.trim()||enabledOnly)&&<p className="muted small">Showing {visible.length} of {draft.categories.length}. Select / Deselect all affect every category.</p>}</div>
   <div className="category-list">{!visible.length&&<p className="muted small">No matching categories.</p>}{visible.map(c=><div className="category" key={c.id}>
    <label className="option category-toggle" title="Include this category as a target; unchecked geometry remains an obstacle"><input type="checkbox" checked={c.enabled} onChange={e=>update(c.id,{enabled:e.target.checked})}/><span className="category-name"><strong>{c.name}</strong>{duplicates.has(c.name)&&<small title={c.id}>{c.id}</small>}</span></label>
    <div className="tag-text-fields">
     <label>Tag text<input title="Text displayed in the tag; width is calculated automatically" type="text" maxLength={200} value={c.tagText} aria-label={`${c.name} (${c.id}) tag text`} aria-invalid={!validTagText(c.tagText)} onChange={e=>update(c.id,{tagText:e.target.value})}/></label>
     <div className="dimensions"><label>Font size (mm)<input title="Font height in sheet paper millimetres" type="number" min="0.1" max="100" step="0.1" value={c.fontSizeMm} aria-invalid={!validFontSize(c.fontSizeMm)} aria-label={`${c.name} (${c.id}) font size`} onChange={e=>update(c.id,{fontSizeMm:e.target.value})}/></label><label>Tag size (mm)<output title="Calculated width × height used by the algorithm">{c.width&&c.height?`${Number(c.width).toFixed(2)} × ${Number(c.height).toFixed(2)}`:'—'}</output></label></div>
    </div>
   </div>)}</div>
   {draft.categories.some(c=>!validCategoryDraft(c))&&<p className="validation-error" role="alert">Enter single-line text and a font size from 0.1 to 100 mm.</p>}
   <button title="Restore the settings from the opened ZIP" className="reset-settings" disabled={!dirty||disabled} onClick={onReset}>Reset settings</button>
  </fieldset>
  <p className="muted small">Export ZIP to download the current settings. The opened archive is never overwritten. Changing settings clears example tags.</p>
 </>;
}
