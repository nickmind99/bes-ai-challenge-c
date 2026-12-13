import {useEffect,useState} from 'react';
import type {Theme} from '../viewer/drawingAppearance';
const key='bes-ai-challenge-theme';
function stored():Theme|null{try{const v=localStorage.getItem(key);return v==='light'||v==='dark'?v:null;}catch{return null;}}
function system():Theme{return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}
export function useTheme(){
 const [override,setOverride]=useState<Theme|null>(stored),[preferred,setPreferred]=useState<Theme>(system);
 useEffect(()=>{const query=window.matchMedia('(prefers-color-scheme: dark)');const sync=()=>setPreferred(query.matches?'dark':'light');query.addEventListener('change',sync);sync();return()=>query.removeEventListener('change',sync);},[]);
 const theme=override??preferred;
 function setPreference(value:Theme|null){setOverride(value);try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key);}catch{/* private browsing */}}
 return {theme,toggle:()=>setPreference(theme==='dark'?'light':'dark'),reset:()=>setPreference(null),overridden:override!==null};
}
