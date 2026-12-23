'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');
const create=require('../draft.js');

function memory(text=null){
  return {text,writes:0,
    getItem(key){assert.equal(key,'montage-forge.draft.v1');return this.text},
    setItem(key,value){this.getItem(key);this.writes++;this.text=value}
  };
}
const face=i=>M.design(M.presets[i]);

test('drafts retain face parameters, drawn scars and ratings, excluding free text and source files',()=>{
  const storage=memory(),session=create(M,storage),d=face(1);
  d.params.spots=[{type:1,x:.1,y:7,z:1,size:3,angle:15,color:2,strength:8,path:[[.02,7,1],[.1,7,1],[.15,7,1]]}];
  Object.assign(d.params,{hair:11,ageYears:41,templeColor:'#432100',mouthOpen:42,dental:[3,11,4,...Array(9).fill(0)]});
  d.confidence.eyes=3;
  d.inputKind='scanPair';
  const privateData={name:'privateName',note:'privateNote',tags:'privateTag',family:'privateId',
    photo:'data:image/jpeg;base64,privateBytes',mesh:'privateMesh',filename:'private.obj',favorite:true};
  assert.equal(session.status(),'ready');
  assert.ok(session.save({...d,...privateData},{...face(2),...privateData}));
  assert.doesNotMatch(storage.text,/private|data:image/);
  assert.deepEqual(create(M,storage).initial,{current:d,previous:face(2)});
  assert.ok(session.save(d,face(2)));
  assert.equal(storage.writes,1);
});
test('off deletes both local faces, survives reopening and refuses new writes until explicitly enabled',()=>{
  const storage=memory(),session=create(M,storage);
  session.save(face(1),face(2));
  assert.ok(session.toggle(face(1),face(2)));
  const off=create(M,storage);
  assert.equal(off.status(),'off');
  assert.deepEqual(off.initial,{current:null,previous:null});
  assert.equal(off.save(face(2)),false);
  assert.deepEqual(JSON.parse(storage.text),{version:1,enabled:false});
  assert.ok(off.toggle(face(3)));
  assert.deepEqual(create(M,storage).initial.current,face(3));
});
test('two tabs and a deletion cannot be silently overwritten',()=>{
  const storage=memory(),first=create(M,storage),second=create(M,storage);
  first.save(face(1));
  assert.equal(second.save(face(2)),false);
  assert.equal(second.status(),'stale');
  assert.equal(second.toggle(face(3)),false);
  assert.deepEqual(create(M,storage).initial.current,face(1));
  storage.text=null;
  assert.equal(first.save(face(1)),false);
  assert.equal(storage.text,null);
});
test('bad or unavailable storage never replaces the working face with unverified data',()=>{
  for(const text of ['{','null','x'.repeat(131073),'{"enabled":true,"version":3}',
    '{"version":1,"enabled":true,"current":{"version":5,"params":{}}}']){
    const storage=memory(text),session=create(M,storage);
    assert.equal(session.status(),'damaged');
    assert.equal(session.initial.current,null);
    assert.equal(session.save(face(1)),false);
    assert.equal(storage.text,text);
    assert.ok(session.toggle(face(1)));
    assert.equal(create(M,storage).status(),'off');
  }
  for(const storage of [undefined,{getItem(){throw Error()}}]){
    const s=create(M,storage);
    assert.equal(s.status(),'blocked');
    assert.equal(s.save(face(0)),false);
  }
  const storage=memory(),s=create(M,storage);
  s.save(face(2));
  const set=storage.setItem;
  storage.setItem=()=>{throw Error('quota')};
  assert.equal(s.save(face(1)),false);
  assert.equal(s.status(),'failed');
  assert.deepEqual(create(M,storage).initial.current,face(2));
  storage.setItem=set;
  assert.ok(s.save(face(1)));
  assert.equal(s.status(),'saved');
});
test('a damaged thumbnail does not discard the active draft or its memory answers',()=>{
  const storage=memory(),s=create(M,storage);
  const p=M.presets[2];
  const d=M.design(p,'memory',{hair:p.hair,glasses:'forgot',mark:'unseen',beard:p.beard},
    {hair:p.hair,beard:p.beard});
  assert.ok(s.save(d,face(0)));
  const data=JSON.parse(storage.text);
  data.previous.params.tone=-1;
  storage.text=JSON.stringify(data);
  assert.deepEqual(create(M,storage).initial,{current:d,previous:null});
});
