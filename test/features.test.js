'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');
const F=require('../feature-data.js');
const env={
  t:ja=>ja,title:k=>M.fields[k]?.[0]||k,
  desc:(k,v)=>M.fields[k]?.length===4?M.fields[k][2][v]:String(v),
  toothName:i=>'tooth '+i,toothSetting:v=>'code '+v,levelName:(d,k,v)=>'level '+v
};
const list=d=>Object.fromEntries(F.fields(d,env).map(r=>[r.key,r]));
const scar={type:1,size:3,color:1,strength:6,angle:-35,x:.1,y:.3,z:.2,path:[[0,.3,.2],[.1,.3,.2]]};
test('the unedited model includes all fields, resolved defaults and 12 teeth',()=>{
  const d=M.design(), r=list(d);
  assert.equal(Object.keys(r).length,60);
  for(const k of M.keys)assert.equal(r[k].value,d.params[k]);
  for(const k of ['mouthOpen','templeColor','ageYears'])assert.equal(r[k].value,M.value(d.params,k));
  assert.equal(r.mouthOpen.value,-1);
  for(let i=0;i<12;i++)assert.equal(r['dental.'+i].value,0);
  assert.equal(r['spots.count'].value,0);
  assert.equal(r.eyes.confidence,'');
  assert.equal(r.eyes.meaning,'中央');
});
test('current model values survive legacy JSON storage without exporting metadata',()=>{
  const d=M.design({...M.presets[0],hair:11,templeColor:'#1345ab',ageYears:46,mouthOpen:0,
    spots:[scar],teeth:2,dental:[0,0,43,0,0,0,0,0,0,0,0,1]});
  const entry=M.record(d,'=HiddenName','HiddenNote');
  entry.tags='HiddenTags';
  const legacy=M.serialize(entry);
  assert.notEqual(legacy.params.hair,11);
  assert.equal(legacy.params.spots[0].path,undefined);
  const restored=M.parse(legacy), before=JSON.stringify(restored);
  const r=list(restored);
  assert.equal(r.hair.value,11);
  assert.equal(r.hair.meaning,'お団子');
  assert.equal(r.ageYears.value,46);
  assert.equal(r.mouthOpen.value,0);
  assert.equal(r.templeColor.value,'#1345ab');
  assert.equal(r['dental.2'].value,43);
  assert.match(r['dental.2'].setting_note,/code 1/);
  assert.equal(r['dental.11'].value,1);
  assert.equal(r['spots.0.type'].meaning,'傷（線）');
  for(const layout of ['long','wide']){
    const rows=F.table([{id:'P01',d:restored}],layout,env);
    assert.deepEqual(rows,F.table([{id:'P01',d}],layout,env));
    assert.doesNotMatch(F.csv(rows),/Hidden|undefined|null/);
  }
  assert.equal(JSON.stringify(restored),before);
});
test('wide layout preserves 0, blank cells, face coordinates and all scar points',()=>{
  const a=M.design(),b=M.design({...a.params,spots:[scar]});
  a.confidence={hair:0};b.confidence={eyes:4};
  const [header,left,right]=F.table([{id:'A',d:a},{id:'B',d:b}],'wide',env);
  assert.equal(new Set(header).size,header.length);
  assert.deepEqual([left.length,right.length],[header.length,header.length]);
  const pair=k=>[left[header.indexOf(k)],right[header.indexOf(k)]];
  assert.deepEqual(pair('portrait'),['A','B']);
  assert.deepEqual(pair('confidence.hair'),[0,'']);
  assert.deepEqual(pair('confidence.eyes'),['',4]);
  assert.deepEqual(pair('spots.count'),[0,1]);
  assert.deepEqual(pair('spots.0.path.count'),['',2]);
  for(const k of ['type','angle','size','color','strength','x','y','z'])
    assert.deepEqual(pair('spots.0.'+k),['',scar[k]]);
  scar.path.forEach((point,i)=>['x','y','z'].forEach((axis,k)=>{
    assert.deepEqual(pair('spots.0.path.'+i+'.'+axis),['',point[k]]);
  }));
});
test('memory, witness, editing, and inactive settings stay distinguishable',()=>{
  const p={...M.presets[0],glasses:0,hair:1,beard:0};
  const memory=M.design(p,'memory',{hair:1,glasses:'forgot',mark:'unseen',beard:0});
  const m=list(memory);
  assert.equal(m.hair.basis,'memory');
  assert.equal(m.glasses.basis,'forgot');
  assert.equal(m.glasses.confidence,3);
  assert.equal(m.mark.basis,'unseen');
  assert.equal(m.mark.confidence_label,'level 4');
  for(const k of ['templeColor','hairGrey','beardGrey'])assert.ok(m[k].setting_note);
  const d=M.design(p,'case');
  d.params.hair=2;d.confidence={eyes:0};
  const r=list(d);
  assert.equal(r.hair.basis,'edited');
  assert.equal(r.nose.basis,'witness');
  assert.equal(r.eyes.basis,'draft');
  assert.equal(r.apertureRight.confidence_label,'level 0');
});
test('UTF-8 BOM, CRLF, quoted labels and safe text retain numeric negatives',()=>{
  assert.equal(F.csv([['a,b','"quoted"',-4,'=1',' +1','@foo','日本語']]),
    '\uFEFF"a,b","""quoted""",-4,\'=1,\' +1,\'@foo,日本語\r\n');
});
