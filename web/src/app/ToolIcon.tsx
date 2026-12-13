// Icons copied from BES Drawings App.tsx.
export function ToolIcon({name}:{name:'sun'|'moon'|'tag'|'help'|'fit'|'close'|'left'|'right'}){
 const paths={fit:<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,left:<path d="m15 6-6 6 6 6"/>,right:<path d="m9 6 6 6-6 6"/>,help:<><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4m.1 3h.01"/></>,sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,moon:<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>,tag:<><path d="M3 4h10l8 8-9 9-9-9V4Z"/><circle cx="8" cy="9" r="1.5"/></>};
 return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
