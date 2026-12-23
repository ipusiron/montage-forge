'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');

function storage(){
  let data=null;
  return {getItem:()=>data,setItem:(key,value)=>{data=value},removeItem:()=>{data=null}};
}
const roundTrip=r=>M.parse(JSON.parse(JSON.stringify(M.serialize(r))));

test('the only added portrait field is the fitting method, with a distinct label in each language',()=>{
  const d=M.design(),plain=M.record(d);
  const raw={fileName:'fictional.obj',image:'data:image/png,example',landmarks:[[2,3]],mesh:{vertices:[1,2,3]}};
  const ja=(a,b)=>a,en=(a,b)=>b;
  assert.equal(M.inputLabel(plain,ja),'');
  const kinds=['front','pair','scan','scanPair','history'];
  for(const inputKind of kinds){
    const expected={...plain,inputKind};
    assert.deepEqual(M.record({...d,...raw,inputKind}),expected);
    assert.deepEqual(M.serialize({...expected,...raw}),M.serialize(expected));
    assert.deepEqual(roundTrip(expected),expected);
  }
  for(const t of [ja,en]){
    const labels=kinds.map(inputKind=>M.inputLabel({inputKind},t));
    assert.equal(new Set(labels).size,kinds.length);
    for(const label of labels)assert.match(label,t===ja?/写真|スキャン/:/photo|scan/);
  }
});

test('fitting over testimony keeps the original and makes changed witness settings traceable',()=>{
  const d=M.design({hair:0,glasses:1,nose:4},'case');
  d.earReport='yes';
  d.confidence={face:2};
  const changed={...d,params:{...d.params,nose:1},inputKind:'pair'};
  const r=roundTrip(M.record(changed));
  assert.equal(r.source,'case');
  assert.equal(r.inputKind,'pair');
  assert.equal(r.earReport,'yes');
  assert.deepEqual(r.base,d.base);
  assert.deepEqual(r.confidence,d.confidence);
  assert.equal(M.provenance(r,'hair'),'witness');
  assert.equal(M.provenance(r,'nose'),'edited');
  assert.throws(()=>M.parse({...r,base:{...r.base,nose:1}}));
});

test('memory holds and observations survive variant saves, revisions, replacement and album reload',()=>{
  const answers={hair:8,glasses:0,beard:'forgot',mark:'unseen'};
  const observed={hair:9,glasses:0};
  const d=M.design({hair:8,glasses:0},'memory',answers,observed);
  d.confidence.face=2;
  const r=M.record({...d,params:{...d.params,hair:1,beard:2,mark:1},inputKind:'scan',family:'first'});
  const disk=storage(),shelf=M.library(disk);
  assert.equal(shelf.add(r),'ok');
  const revision={...r,revision:2,inputKind:'scanPair'};
  const variant={...revision,revision:1,family:'second',candidateRef:{batch:1,index:'7'}};
  assert.equal(shelf.addBatch([variant,revision]),'ok');
  const favorite={...variant,favorite:true};
  assert.equal(shelf.replace(0,favorite),'ok');
  const saved=M.library(disk).list();
  assert.deepEqual(saved,[favorite,revision,r]);
  for(const draft of saved.map(roundTrip)){
    assert.deepEqual(draft.base,d.base);
    assert.deepEqual(draft.answers,answers);
    assert.deepEqual(draft.observed,observed);
    assert.deepEqual(draft.confidence,{beard:3,mark:4,face:2});
    assert.deepEqual(M.recallKeys.map(k=>M.provenance(draft,k)),['edited','memory','forgot','unseen']);
    assert.throws(()=>M.parse({...draft,observed:{...observed,mark:1}}));
  }
});

test('older records remain untagged and invalid input kinds cannot corrupt the shelf',()=>{
  const plain=M.record(M.design());
  for(const [version,first,end] of [[1,5,18],[2,0,18],[3,0,29],[4,0,36],[5,0,44]]){
    const p=Object.fromEntries(M.keys.slice(first,end).map(k=>[k,0]));
    const old={...plain,version,params:p,base:p};
    assert.equal(Object.hasOwn(roundTrip(M.parse(old)),'inputKind'),false);
    if(version<5)assert.throws(()=>M.parse({...old,inputKind:'front'}));
  }
  const disk=storage(),shelf=M.library(disk);
  assert.equal(shelf.add(plain),'ok');
  const before=disk.getItem();
  for(const inputKind of ['',null,0,true,['front'],{file:'example'},'__proto__','constructor','side']){
    const bad={...plain,inputKind};
    assert.throws(()=>M.parse(bad));
    assert.throws(()=>M.record(bad));
    assert.throws(()=>shelf.addBatch([plain,bad]));
    assert.equal(disk.getItem(),before);
  }
});
