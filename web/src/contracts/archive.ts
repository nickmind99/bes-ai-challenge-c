import {parseChallenge, type Challenge, type Settings} from './snapshot.ts';

// Deliberately narrow ZIP reader: the .NET exporter writes two ordinary ZIP entries.
// No filesystem extraction, ZIP64, encryption, or arbitrary files. Read the central
// directory so data descriptors from ZipArchive do not affect decompression.
const MAX_ARCHIVE=64*1024*1024, MAX_JSON=256*1024*1024;
const names=['snapshot.json','settings/challenge.json'] as const;
const decoder=new TextDecoder('utf-8',{fatal:true});
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function fail(message:string):never{throw new Error(`Invalid snapshot ZIP: ${message}`);}
async function inflate(data:Uint8Array,expected:number):Promise<Uint8Array>{
 if(typeof DecompressionStream==='undefined')throw new Error('Use a recent Chrome, Edge or Firefox browser');
 const stream=new Blob([new Uint8Array(data)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
 const reader=stream.getReader(),out=new Uint8Array(expected);let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(size+value.length>expected)fail('expanded size exceeds declared size');out.set(value,size);size+=value.length;}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 if(size!==expected)fail('expanded size mismatch');return out;
}
export type ChallengeArchive={data:Challenge;snapshotBytes:Uint8Array;settingsSource:unknown};
export async function readChallengeArchive(file:Blob):Promise<ChallengeArchive>{
 if(file.size>MAX_ARCHIVE||file.size<22)fail('archive size outside supported range');
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
 const check=(offset:number,size:number)=>{if(offset<0||size<0||offset+size>bytes.length)fail('truncated archive');};
 const u16=(o:number)=>{check(o,2);return v.getUint16(o,true);},u32=(o:number)=>{check(o,4);return v.getUint32(o,true);};
 let end=-1;for(let o=bytes.length-22;o>=Math.max(0,bytes.length-65557);o--){if(u32(o)===0x06054b50&&o+22+u16(o+20)===bytes.length){end=o;break;}}
 if(end<0)fail('missing central directory');
 const count=u16(end+10),centralSize=u32(end+12),centralOffset=u32(end+16);
 if(u16(end+4)||u16(end+6)||u16(end+8)!==count||count<2||count>3||centralOffset+centralSize!==end)fail('unsupported directory layout');
 let offset=centralOffset,total=0;const found=new Map<string,unknown>();const seen=new Set<string>();let snapshotBytes:Uint8Array|undefined;
 for(let i=0;i<count;i++){
  if(offset+46>end||u32(offset)!==0x02014b50)fail('invalid directory entry');
  const flags=u16(offset+8),method=u16(offset+10),crc=u32(offset+16),packed=u32(offset+20),size=u32(offset+24),nl=u16(offset+28),xl=u16(offset+30),cl=u16(offset+32),local=u32(offset+42);
  if(offset+46+nl+xl+cl>end||u16(offset+34)!==0)fail('invalid directory entry lengths');
  const name=decoder.decode(bytes.subarray(offset+46,offset+46+nl));offset+=46+nl+xl+cl;
  if(seen.has(name))fail(`duplicate ${name}`);seen.add(name);
  if(name==='settings/'&&size===0)continue;
  if(!names.some(n=>n===name))fail(`unexpected entry ${name}`);
  total+=size;if(size>MAX_JSON||total>MAX_JSON)fail(`expanded JSON limit exceeded (maximum ${MAX_JSON / 1024 / 1024} MiB; use compact JSON for large drawings)`);
  if((flags&~0x080e)!==0||(method!==0&&method!==8))fail('unsupported compression or flags');
  if(local+30>centralOffset||u32(local)!==0x04034b50||u16(local+6)!==flags||u16(local+8)!==method)fail('invalid local header');
  const lnl=u16(local+26),lxl=u16(local+28),start=local+30+lnl+lxl;
  if(start+packed>centralOffset||decoder.decode(bytes.subarray(local+30,local+30+lnl))!==name)fail('invalid entry range or name');
  const packedBytes=bytes.subarray(start,start+packed);
  const plain=method===0?packedBytes:await inflate(packedBytes,size);
  if(plain.length!==size||crc32(plain)!==crc)fail(`size or checksum mismatch for ${name}`);
  if(name===names[0])snapshotBytes=plain;
  try{found.set(name,JSON.parse(decoder.decode(plain)));}catch{fail(`invalid JSON in ${name}`);}
 }
 if(offset!==end||!names.every(n=>found.has(n)))fail('missing required JSON files');
 const settingsSource=found.get(names[1]);
 return {data:parseChallenge(found.get(names[0]),settingsSource),snapshotBytes:snapshotBytes!,settingsSource};
}
export async function readChallengeZip(file:Blob):Promise<Challenge>{return (await readChallengeArchive(file)).data;}

/** Only update editable settings; preserve extra source properties and original snapshot bytes. */
export async function writeChallengeZip(archive:ChallengeArchive,settings:Settings):Promise<Blob>{
 const source=archive.settingsSource as Record<string,unknown>&{placement:Record<string,unknown>;categories:(Record<string,unknown>&{id:string;tagSize:Record<string,unknown>})[]};
 const edited=new Map(settings.categories.map(c=>[c.id,c]));
 if(settings.categories.length!==source.categories.length||edited.size!==source.categories.length||source.categories.some(c=>!edited.has(c.id)))throw new Error('Category inventory cannot be modified');
 const merged={...source,placement:{...source.placement,...settings.placement},categories:source.categories.map(c=>{const next=edited.get(c.id)!;return {...c,enabled:next.enabled,...(next.tagText===undefined?{}:{tagText:next.tagText,fontSizeMm:next.fontSizeMm}),tagSize:{...c.tagSize,...next.tagSize}};})};
 if(settings.snapshotId!==archive.data.snapshot.snapshotId||settings.schemaVersion!==archive.data.snapshot.schemaVersion)throw new Error('Snapshot and settings IDs or versions do not match');
 parseChallenge(JSON.parse(decoder.decode(archive.snapshotBytes)),merged);
 const settingsBytes=new TextEncoder().encode(JSON.stringify(merged,null,2)+'\n');
 const files=[archive.snapshotBytes,settingsBytes];
 if(files.reduce((n,b)=>n+b.length,0)>MAX_JSON)fail(`expanded JSON limit exceeded (maximum ${MAX_JSON / 1024 / 1024} MiB; use compact JSON for large drawings)`);
 const entries=await Promise.all(files.map(async (plain,i)=>{
  let packed=plain,method=0;
  if(typeof CompressionStream!=='undefined'){
   try{const stream=new Blob([new Uint8Array(plain)]).stream().pipeThrough(new CompressionStream('deflate-raw'));const candidate=new Uint8Array(await new Response(stream).arrayBuffer());if(candidate.length<plain.length){packed=candidate;method=8;}}catch{/* Stored ZIP fallback. */}
  }
  return {name:new TextEncoder().encode(names[i]),plain,packed,method,crc:crc32(plain)};
 }));
 const localSize=entries.reduce((n,e)=>n+30+e.name.length+e.packed.length,0),centralSize=entries.reduce((n,e)=>n+46+e.name.length,0),size=localSize+centralSize+22;
 if(size>MAX_ARCHIVE)fail('archive exceeds supported size');
 const out=new Uint8Array(size),view=new DataView(out.buffer);const w16=(o:number,n:number)=>view.setUint16(o,n,true),w32=(o:number,n:number)=>view.setUint32(o,n,true);
 let local=0,central=localSize;
 for(const e of entries){
  w32(local,0x04034b50);w16(local+4,20);w16(local+6,0x800);w16(local+8,e.method);w16(local+12,33);w32(local+14,e.crc);w32(local+18,e.packed.length);w32(local+22,e.plain.length);w16(local+26,e.name.length);out.set(e.name,local+30);out.set(e.packed,local+30+e.name.length);
  w32(central,0x02014b50);w16(central+4,20);w16(central+6,20);w16(central+8,0x800);w16(central+10,e.method);w16(central+14,33);w32(central+16,e.crc);w32(central+20,e.packed.length);w32(central+24,e.plain.length);w16(central+28,e.name.length);w32(central+42,local);out.set(e.name,central+46);
  local+=30+e.name.length+e.packed.length;central+=46+e.name.length;
 }
 w32(central,0x06054b50);w16(central+8,entries.length);w16(central+10,entries.length);w32(central+12,centralSize);w32(central+16,localSize);
 return new Blob([out],{type:'application/zip'});
}
