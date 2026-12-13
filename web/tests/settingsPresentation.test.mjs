import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compactFilename,draftKey,settingsStatus,duplicateCategoryNames,matchesCategory} from '../src/app/settingsPresentation.ts';

const categories=[
 {id:'OST_ConduitCenterLine',name:'Center line',tagText:'Center line',enabled:true,fontSizeMm:'3',width:'10',height:'3'},
 {id:'OST_ConduitFittingCenterLine',name:'Center line',tagText:'Center line',enabled:false,fontSizeMm:'3',width:'10',height:'3'},
 {id:'OST_PipeCurves',name:'Pipes',tagText:'P-01',enabled:true,fontSizeMm:'3',width:'10',height:'3'}
];
const original={placement:{ignoreLinkedElements:false,skipAlreadyTaggedElements:true},categories};

test('export status tracks edits separately from the opened archive',()=>{
 const initial=draftKey(original),edited=draftKey({...original,placement:{...original.placement,ignoreLinkedElements:true}});
 assert.equal(settingsStatus(initial,initial),'original');
 assert.equal(settingsStatus(edited,initial),'unexported');
 const record={draftKey:edited,filename:'test-configured.zip'};
 assert.equal(settingsStatus(edited,initial,record),'exported');
 assert.equal(settingsStatus(initial,initial,record),'original');
 assert.equal(settingsStatus(edited,initial,record),'exported');
 const another=draftKey({...original,categories:categories.map(c=>({...c,enabled:false}))});
 assert.equal(settingsStatus(another,initial,record),'unexported');
 assert.equal(settingsStatus(edited,initial,null),'unexported');
});
test('an unchanged configuration can also be exported',()=>{
 const key=draftKey(original);
 assert.equal(settingsStatus(key,key,{draftKey:key,filename:'export.zip'}),'exported');
});
test('long snapshot filenames are compact while extension and ends remain visible',()=>{
 assert.equal(compactFilename('sample.zip'),'sample.zip');
 const name='123456789012345678901234567890123456789012345678901234567890_snapshot.zip';
 const display=compactFilename(name);
 assert.equal(display.length,52);assert.ok(display.startsWith(name.slice(0,22)));assert.ok(display.endsWith(name.slice(-29)));assert.ok(display.includes('…'));
});
test('duplicate labels retain their distinct IDs',()=>{
 assert.deepEqual([...duplicateCategoryNames(categories)],['Center line']);
 assert.equal(categories[0].name,categories[1].name);assert.notEqual(categories[0].id,categories[1].id);
});
test('category filters match names, IDs, labels and enabled state without changing the draft',()=>{
 const before=JSON.stringify(categories);
 assert.deepEqual(categories.filter(c=>matchesCategory(c,'  CENTER LINE ',false)),categories.slice(0,2));
 assert.deepEqual(categories.filter(c=>matchesCategory(c,'fitting',false)),[categories[1]]);
 assert.deepEqual(categories.filter(c=>matchesCategory(c,'center',true)),[categories[0]]);
 assert.deepEqual(categories.filter(c=>matchesCategory(c,'p-01',false)),[categories[2]]);
 assert.deepEqual(categories.filter(c=>matchesCategory(c,'missing',false)),[]);
 assert.equal(JSON.stringify(categories),before);
});
