'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../model.js');

test('each field has a translated control; random and preset values fit the editor',()=>{
  assert.deepEqual(M.groups.flatMap(g=>g[2]).sort(),[...M.keys].sort());
  for(const k of M.keys){
    const f=M.fields[k];
    if(f.length===4)assert.equal(f[2].length,f[3].length);
  }
  for(const p of [...M.presets, M.random(()=>0), M.random(()=>.99999), ...Array.from({length:100},()=>M.random())])
    assert.deepEqual(M.parse(M.record(M.design(p))).params,p);
});
test('studio and witness records round trip independently of edits',()=>{
  const d=M.design({hair:0,glasses:1,nose:4,chin:2},'case');
  assert.equal(M.provenance(d,'chin'),'draft');
  assert.equal(M.provenance(d,'nose'),'witness');
  d.params.glasses=0;
  assert.equal(M.provenance(d,'glasses'),'edited');
  const r=M.record(d,'  A   ','example');
  assert.equal(r.name,'A');
  assert.deepEqual(M.parse(JSON.parse(JSON.stringify(r))),r);
  assert.throws(()=>M.parse({...r,base:M.presets[0]}));
});
test('unknown features survive edits and differ from changed answers',()=>{
  const answers={hair:2,glasses:0,mark:'unseen',beard:'forgot'};
  const d=M.design({hair:2,glasses:0,beard:1},'memory',answers);
  d.params.beard=2;d.params.glasses=1;
  const r=M.parse(M.record(d));
  assert.deepEqual(r.answers,answers);
  assert.deepEqual(M.recallKeys.map(k=>M.provenance(r,k)),['memory','edited','forgot','unseen']);
  for(const a of [{},null,[],{...answers,hair:1},{...answers,beard:'?'}])
    assert.throws(()=>M.parse({...r,answers:a}));
});
test('hairstyle IDs stay stable across old portraits and the expanded random pools',()=>{
  assert.deepEqual(M.fields.hair[2],['短髪','なし','前髪あり','長めの直毛','坊主','オールバック','センター分け','ボブ','長めのウェーブ','カーリー','ポニーテール','お団子']);
  assert.deepEqual(M.fields.hair[3],['Short','None','Bangs','Long straight','Buzz cut','Swept back','Center part','Bob','Long waves','Curls','Ponytail','Bun']);
  assert.deepEqual(M.bounds('hair'),[0,11]);
  for(const [version,first,end] of [[1,5,18],[2,0,18],[3,0,29],[4,0,36],[5,0,44]]){
    const legacy=hair=>Object.fromEntries(M.keys.slice(first,end).map(k=>[k,k==='hair'?hair:0]));
    for(let hair=0;hair<4;hair++){
      const old={...M.record(M.design()),version,params:legacy(hair),base:legacy(3-hair)};
      const r=M.parse(old);
      assert.equal(r.params.hair,hair);
      assert.equal(r.base.hair,3-hair);
      assert.deepEqual(M.serialize(r),r);
      if(version<5){
        assert.throws(()=>M.parse({...old,params:legacy(4)}));
        assert.throws(()=>M.parse({...old,hairStyles:{params:4}}));
      }
    }
  }
  for(const gender of [1,2]){
    const seen=new Set();
    for(let i=0;i<100;i++)seen.add(M.random(()=>i/100,{gender}).hair);
    for(let hair=4;hair<=11;hair++)assert.ok(seen.has(hair));
  }
});
test('v5 albums preserve the draft, original, answer and observation for every hairstyle',()=>{
  const entries=[],fallback=[0,1,2,3,0,0,2,3,3,2,3,0];
  for(let hair=0;hair<12;hair++){
    const answers={hair,glasses:0,beard:0,mark:0};
    const d=M.design({hair,hairGrey:8,ageYears:32,spots:[scar()]},'memory',answers,{...answers,hair:(hair+1)%12});
    d.params.hair=(hair+2)%12;
    d.family='style-'+hair;
    const r=M.record(d),before=M.copy(r),json=M.serialize(r);
    assert.deepEqual(r,before);
    assert.deepEqual(M.serialize(json),json);
    assert.deepEqual(M.parse(JSON.parse(JSON.stringify(json))),r);
    assert.equal(M.provenance(M.parse(json),'hair'),'edited');
    const {hairStyles,...legacy}=json;
    for(const slot of ['params','base','answers','observed']){
      const id=r[slot].hair;
      assert.equal(legacy[slot].hair,fallback[id]);
      assert.equal(hairStyles?.[slot],id<4?undefined:id);
    }
    assert.deepEqual(M.serialize(M.parse(legacy)),legacy);
    entries.push(r);
  }
  const unsure=M.design({hair:11},'memory',{hair:'unseen',glasses:0,beard:0,mark:0},{glasses:1,beard:0,mark:0});
  entries.push(M.record({...unsure,family:'unknown'}));
  const witness=M.design({hair:0,glasses:1,nose:4},'case');
  witness.params.hair=10;
  entries.push(M.record({...witness,family:'witness'}));
  let raw=null;
  const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v}};
  assert.equal(M.library(storage).addBatch(entries),'ok');
  assert.deepEqual(M.library(storage).list(),entries);
  for(const old of JSON.parse(raw)){
    delete old.hairStyles;
    assert.doesNotThrow(()=>M.parse(old));
  }
});
test('unknown IDs and inconsistent hairstyle extensions cannot replace stored values',()=>{
  const a={hair:4,beard:0,glasses:0,mark:0};
  const r=M.record(M.design({hair:4},'memory',a,a)),json=M.serialize(r);
  for(const hair of [-1,12,4.5,'4',null]){
    assert.throws(()=>M.parse({...r,params:{...r.params,hair}}));
    assert.throws(()=>M.parse({...r,observed:{...r.observed,hair}}));
  }
  for(const hairStyles of [null,[],{},'4',{other:4},{params:3},{params:6},{params:'4'},{params:12},
    {base:4},{answers:4},{base:4,answers:5},{...json.hairStyles,observed:1.5}])
    assert.throws(()=>M.parse({...json,hairStyles}));
  assert.throws(()=>M.parse({...json,params:r.params}));
  assert.throws(()=>M.parse({...json,observed:undefined}));
  assert.throws(()=>M.parse({...M.record(M.design()),hairStyles:{answers:4}}));
});
test('legacy records gain defaults without invented answers',()=>{
  const original=M.record(M.design(M.presets[0],'memory'));
  const old=r=>Object.fromEntries(Object.entries(r).slice(5,18));
  const r=M.parse({...original, version:1, params:old(original.params),base:old(original.base)});
  assert.equal(r.params.hairColor,0);
  assert.equal(r.answers,undefined);
  assert.equal(r.version,5);
});
test('bad parameters, source, lengths and control codes are refused',()=>{
  const r=M.record(M.design());
  for(const change of [{version:99},{params:[]},{params:{...r.params,nose:50}},
      {name:'a'.repeat(37)},{source:'other'},{note:'\u202E'},{name:'\u0001'}])
    assert.throws(()=>M.parse({...r,...change}));
});
test('two tabs and limits do not overwrite saved data',()=>{
  const db=new Map(),local={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  const a=M.library(local),b=M.library(local);
  const r=M.record(M.design());
  for(let i=0;i<M.limit;i++)assert.equal(a.add(r),'ok');
  assert.equal(a.add(r),'full');
  assert.equal(b.add(r),'stale');
  assert.equal(a.list().length,M.limit);
  local.removeItem=local.setItem=()=>{throw Error()};
  assert.equal(a.remove(0),'denied');
  assert.equal(a.list().length,M.limit);
});
test('storage error leaves the working draft or offers a clearly temporary album',()=>{
  const r=M.record(M.design());
  const broken=M.library({getItem:()=>'{',setItem:()=>assert.fail()});
  assert.equal(broken.issue(),'damaged');assert.equal(broken.add(r),'temporary');
  assert.equal(M.library().issue(),'blocked');
  const full=M.library({getItem:()=>null,setItem:()=>{throw Error()}});
  assert.equal(full.add(r),'quota');assert.equal(full.list().length,0);
});
test('v2 migrations preserve edits and generate no inferred confidence',()=>{
  const d=M.design(M.presets[2]);
  const old=p=>Object.fromEntries(Object.entries(p).slice(0,18));
  const r=M.parse({version:2,params:old(d.params),base:old(d.base),name:'',note:'',source:'studio'});
  assert.deepEqual(old(r.params),old(d.params));
  assert.equal(r.params.age,0);assert.deepEqual(r.confidence,{});
  assert.throws(()=>M.parse({...r,version:2}));
});
test('a location, the 5 confidence levels, tags and history round trip',()=>{
  const s={x:-.4,y:7,z:1.38,type:1,size:3,angle:45,color:2,strength:10};
  const d=M.design({...M.presets[2],spots:[s]});
  d.confidence={face:0,nose:1,eyes:2,hair:3,glasses:4};
  Object.assign(d,{tags:'城 夜',revision:4,favorite:true,family:'abc-123'});
  const r=M.record(d,'探偵');
  assert.deepEqual(M.parse(r),r);
  d.params.spots[0].angle=35;
  assert.deepEqual(M.changed(r.params,d.params),['spots']);
  for(const invalid of [{confidence:{lips:0}},{confidence:{eyes:5}},{tags:'a'.repeat(61)},
       {favorite:1},{family:'a#'},{revision:0}])assert.throws(()=>M.parse({...r,...invalid}));
  for(const spots of [null,Array(13).fill(s),...[{y:NaN},{z:11},{type:-1},{angle:181},{size:0},{strength:11},{color:5},{extra:true}].map(c=>[{...s,...c}])])
    assert.throws(()=>M.parse({...r,params:{...r.params,spots}}));
});
test('vary only the weak ratings, with witness values and placed marks protected',()=>{
  const d=M.design({nose:4,glasses:1},'case');
  assert.deepEqual(M.vary(d),d.params);
  d.confidence={skin:0,eyes:1,glasses:2,hair:3,nose:4};
  const varied=M.vary(d);
  assert.deepEqual(new Set(M.changed(d.params,varied)),new Set(['bridge','tip','noseWidth','hairColor','hairGrey']));
  const a=M.design({},'memory',{hair:'unseen',mark:'forgot',glasses:0,beard:0});
  assert.deepEqual(a.confidence,{hair:4,mark:3});
  assert.deepEqual(M.changed(a.params,M.vary(a,()=>0)).sort(),['hair','hairColor','mark']);
  assert.deepEqual(M.changed(a.params,M.vary(a,()=>.99)).sort(),['hair','hairColor','hairGrey','mark']);
});
test('empty, witness-only and single-field variant ranges have exact bounds',()=>{
  const d=M.design({nose:4,glasses:1,ear:-4},'case');
  for(const confidence of [{},{skin:0,eyes:1,glasses:4}]){
    const v=M.variants({...d,confidence});
    assert.deepEqual(v.keys,[]);
    assert.equal(v.total,0n);
    assert.deepEqual(v.sample(24,()=>assert.fail()),[]);
    assert.throws(()=>v.at(0n),RangeError);
  }
  d.confidence={ear:2};
  const v=M.variants(d);
  assert.deepEqual(v.keys,['ear']);
  assert.equal(v.total,8n);
  assert.deepEqual(Array.from({length:8},(_,i)=>v.at(BigInt(i)).ear),[-3,-2,-1,0,1,2,3,4]);
  for(const i of [-1n,8n,0,1.5])assert.throws(()=>v.at(i),RangeError);
  assert.deepEqual(v.sample(0),[]);
  for(const n of [-1,1.5,Infinity,NaN])assert.throws(()=>v.sample(n),RangeError);
});
test('witness locks protect current edits, confidence and placed marks are independent copies',()=>{
  const s={x:-.4,y:7,z:1.38,type:1,size:3,angle:45,color:2,strength:10};
  const d=M.design({nose:4,glasses:1,hair:0,spots:[s]},'case');
  Object.assign(d.params,{nose:2,glasses:0,hair:1,bridge:-3});
  d.confidence={skin:0,eyes:1,glasses:2,nose:3,hair:4};
  const before=M.copy(d),v=M.variants(d);
  assert.deepEqual(new Set(v.keys),new Set(['hairColor','noseWidth','bridge','tip']));
  assert.equal(v.total,4n*9n**3n-1n);
  for(const p of [v.at(0n),v.at(v.total-1n),...v.sample(48)]){
    const changes=M.changed(before.params,p);
    assert.ok(changes.length&&changes.every(k=>v.keys.includes(k)));
    assert.deepEqual(M.parse(M.record({...d,params:p})).params,p);
    p.spots[0].angle=10;
  }
  assert.deepEqual(d,before);
  d.params.spots[0].angle=15;d.params.nose=0;d.confidence={};
  assert.deepEqual(v.at(0n).spots,[s]);
  assert.equal(v.at(0n).nose,2);
});
test('exhaustive pages and a full sample cover the same product including partial changes',()=>{
  const d=M.design({hair:1,hairColor:2,mark:3},'memory',
    {hair:'unseen',mark:'forgot',beard:0,glasses:0});
  const v=M.variants(d),expected=new Set();
  for(let hair=0;hair<12;hair++)for(let hairColor=0;hairColor<4;hairColor++)for(let mark=0;mark<4;mark++)for(let hairGrey=0;hairGrey<(hair===1?1:9);hairGrey++){
    const p={...d.params,hair,hairColor,mark,hairGrey};
    if(M.changed(d.params,p).length)expected.add(JSON.stringify(p));
  }
  assert.equal(v.total,1599n);
  const pages=[];
  for(let start=0n;start<v.total;start+=24n)
    for(let i=start;i<start+24n&&i<v.total;i++)pages.push(v.at(i));
  assert.deepEqual(new Set(pages.map(p=>JSON.stringify(p))),expected);
  assert.ok(pages.slice(0,17).every(p=>M.changed(d.params,p).length===1));
  assert.ok(pages.slice(17).every(p=>M.changed(d.params,p).length>=2));
  for(const rnd of [()=>0,()=>.999999999,Math.random]){
    const sample=v.sample(1600,rnd);
    assert.equal(sample.length,1599);
    assert.deepEqual(new Set(sample.map(p=>JSON.stringify(p))),expected);
  }
});
test('all regions are represented early and huge pages retain precise distinct indices',()=>{
  const d=M.design();
  for(const region of Object.keys(M.regions))d.confidence[region]=2;
  const v=M.variants(d);
  assert.deepEqual(new Set(v.keys),new Set(M.keys));
  assert.equal(v.total,188700454828112782144536575999999999n);
  for(const [i,fields] of Object.values(M.regions).entries()){
    const changes=M.changed(d.params,v.at(BigInt(i)));
    assert.equal(changes.length,1);
    assert.ok(fields.includes(changes[0]));
  }
  const indices=[0n,1n,2n**53n,2n**53n+1n,v.total-2n,v.total-1n];
  assert.equal(new Set(indices.map(i=>JSON.stringify(v.at(i)))).size,indices.length);
  assert.equal(M.changed(d.params,v.at(v.total-1n)).length,M.keys.length);
  for(const size of [24,48,72])for(const rnd of [()=>0,()=>.999999999,Math.random]){
    const sample=v.sample(size,rnd);
    assert.equal(new Set(sample.map(p=>JSON.stringify(p))).size,size);
    assert.ok(sample.every(p=>M.changed(d.params,p).length>0));
  }
});
test('v3 portraits preserve prior styling, spots and confidence without inferring makeup',()=>{
  const spot={x:.2,y:6.9,z:1.5,type:0,size:2,angle:9,color:1,strength:5};
  const d=M.design({age:4,hair:2,beard:2,skinDetail:3,spots:[spot]});
  d.confidence={hair:0,eyes:2};
  const r=M.record(d,'A','B');
  const legacy=p=>Object.fromEntries(Object.entries(p).filter(([k])=>M.keys.slice(0,29).includes(k)||k==='spots'));
  const saved={...r,version:3,params:legacy(r.params),base:legacy(r.base)};
  assert.deepEqual(M.parse(saved),r);
  for(const patch of [{lipTint:2},{beard:3},{age:undefined},{jaw:12}])
    assert.throws(()=>M.parse({...saved,params:{...saved.params,...patch}}));
  assert.throws(()=>M.parse({...r,params:legacy(r.params)}));
});
test('v4 adds no visible teeth, eye offsets or extra skin effects',()=>{
  const r=M.record(M.design({age:4,aperture:2,beardGrey:4,glasses:2,skinDetail:1,eyeLine:3}));
  const old=p=>Object.fromEntries(M.keys.slice(0,36).map(k=>[k,p[k]]));
  const v4={...r,version:4,params:old(r.params),base:old(r.base)};
  assert.deepEqual(M.parse(v4),r);
  for(const bad of [{glasses:4},{teeth:1},{eyeLine:undefined}])
    assert.throws(()=>M.parse({...v4,params:{...v4.params,...bad}}));
});
test('teeth only vary in color when shown; details and frames can be varied separately',()=>{
  const d=M.design({toothColor:3,glasses:6,apertureRight:3,apertureLeft:-3});
  for(const [region,count] of [['teeth',24],['ageing',24],['blemishes',15],['glasses',6]]){
    d.confidence={[region]:2};
    const pool=M.variants(d);
    assert.equal(pool.total,BigInt(count));
    const seen=new Set();
    for(let i=0n;i<pool.total;i++){
      const p=pool.at(i);
      if(!p.teeth)assert.equal(p.toothColor,3);
      assert.ok(M.changed(d.params,p).every(k=>M.regions[region].includes(k)));
      seen.add(JSON.stringify(p));
    }
    assert.equal(seen.size,count);
  }
  const m=M.design({teeth:4,toothColor:2,glasses:6,wrinkles:2,pigmentation:3,sagging:2,acne:1,
    spots:[6,7].map(type=>({x:-.4,y:7,z:1.38,type,size:3,angle:45,color:2,strength:10}))},
    'memory',{hair:0,glasses:6,mark:0,beard:0});
  const r=M.record(m);
  assert.deepEqual(M.parse(r),r);
  for(const bad of [{apertureLeft:-5},{teeth:7},{toothColor:4},{glasses:7},{sagging:5},{acne:4}])
    assert.throws(()=>M.parse({...r,params:{...r.params,...bad}}));
});
test('new ratings vary independently and never multiply absent hair by hidden shades',()=>{
  const d=M.design({beardGrey:6,hair:1,hairGrey:7,mark:2});
  for(const [region,count] of [['hair',399],['beard',28],['makeup',319],['brows',566]]){
    d.confidence={[region]:3};
    const pool=M.variants(d),settings=new Set();
    assert.equal(pool.total,BigInt(count));
    for(let i=0n;i<pool.total;i++){
      const p=pool.at(i);
      if(p.beard===0)assert.equal(p.beardGrey,6);
      if(p.hair===1)assert.equal(p.hairGrey,7);
      assert.ok(M.changed(d.params,p).every(k=>M.regions[region].includes(k)));
      assert.deepEqual(M.parse(M.record({...d,params:p})).params,p);
      settings.add(JSON.stringify(p));
    }
    assert.equal(settings.size,count);
    assert.ok(!settings.has(JSON.stringify(d.params)));
  }
});
test('both stubble options can be answered and transferred from the exercise',()=>{
  for(const beard of [3,4]){
    const d=M.design({hair:2,glasses:1,beard,mark:3,eyeLine:3,lipTint:4},'memory',{hair:2,glasses:1,beard,mark:3});
    assert.equal(M.provenance(M.parse(M.record(d)),'beard'),'memory');
  }
});
test('replace is atomic and stale writes cannot overwrite another tab',()=>{
  const local={text:null,getItem(){return this.text},setItem(k,v){this.text=v}};
  const a=M.library(local),r=M.record(M.design());
  a.add(r);const b=M.library(local);
  assert.equal(a.replace(1,r),'missing');
  assert.equal(a.replace(0,{...r,name:'A'}),'ok');
  assert.equal(b.replace(0,r),'stale');
  local.setItem=()=>{throw Error()};
  assert.equal(a.replace(0,r),'quota');
  assert.equal(a.list()[0].name,'A');
});

test('all starter selections, shade IDs and generated faces survive a save',()=>{
  assert.deepEqual([...M.shadeOrder].sort(),[0,1,2,3,4,5,6,7]);
  for(const [collection] of M.collections.entries()){
    for(const [gender] of M.genders.entries()){
      for(const tone of [-1,...M.shadeOrder]){
        const filters={collection,gender,tone},sketches=M.startingFaces(filters);
        assert.equal(sketches.length,8);
        assert.equal(new Set(sketches.map(p=>JSON.stringify(p))).size,8);
        for(const p of [...sketches,M.random(()=>0,filters),M.random(()=>.999999,filters)]){
          if(tone!==-1)assert.equal(p.tone,tone);
          if(gender===1){assert.equal(p.beard,0);assert.notEqual(p.skinDetail,3)}
          const r=M.parse(M.record(M.design(p)));
          assert.deepEqual(r.params,p);
          assert.ok(!('gender' in r||'collection' in r));
        }
      }
    }
  }
  const a=M.startingFaces({gender:1}),b=M.startingFaces({gender:2});
  assert.ok(a.every((face,i)=>M.changed(face,b[i]).some(k=>k==='jaw'||k==='brows')));
  for(const tone of [0,1,2,3])assert.equal(M.parse(M.record(M.design({tone}))).params.tone,tone);
  assert.throws(()=>M.parse(M.record(M.design({tone:8}))));
});

test('unfiltered shuffle uses each shade once and avoids repeats at cycle boundaries',()=>{
  let seed=1234;
  for(const rand of [()=>0,()=>.999999,()=>((seed=1664525*seed+1013904223)>>>0)/4294967296]){
    const next=M.generator(rand);
    let previous=-1;
    for(let round=0;round<25;round++){
      const tones=new Set();
      for(let i=0;i<8;i++){
        const p=next();
        assert.notEqual(p.tone,previous);
        tones.add(p.tone);previous=p.tone;
      }
      assert.equal(tones.size,8);
    }
    for(const collection of [0,1,6,2,0]){
      const p=next({gender:1,collection,tone:6});
      assert.equal(p.tone,6);assert.equal(p.beard,0);
    }
  }
});

test('optional details compare against defaults without changing the old editor axes',()=>{
  const ageMap=[28,18,40,55,75];
  for(const [age,ageYears] of ageMap.entries()){
    const p=M.clean({age});
    const defaults={ageYears,templeColor:0,mouthOpen:-1,dental:Array(12).fill(0)};
    for(const [key,val] of Object.entries(defaults)){
      assert.ok(!M.keys.includes(key));
      assert.deepEqual(M.value(p,key),val);
    }
    assert.deepEqual(M.changed(p,{...p,...defaults}),[]);
    assert.deepEqual(M.changed(p,{...p,ageYears:ageYears+1}),['ageYears']);
    assert.deepEqual(M.changed(p,{...p,age:(age+1)%5}),['age']);
  }
  const d=M.design({ageYears:27});
  Object.assign(d.params,{age:3,ageYears:60,templeColor:'#aB0123',mouthOpen:0,dental:Array(12).fill(45)});
  assert.deepEqual(M.changed(d.base,d.params),['ageYears','templeColor','mouthOpen','dental']);
  assert.deepEqual(M.changed(d.params,d.base),M.changed(d.base,d.params));
  assert.deepEqual(M.changed(d.params,M.copy(d.params)),[]);
  assert.equal(M.value(d.params,'ageYears'),60);
  assert.equal(M.value(d.params,'jaw'),d.params.jaw);
});

test('v5 JSON isolates both sets of details and accepts studio preview exports',()=>{
  const old=M.record(M.design());
  assert.deepEqual(M.serialize(old),old);
  const preview=M.parse({...old,ageYears:5,templeColor:'#00Ddef'});
  assert.equal(preview.params.ageYears,5);
  assert.equal(preview.params.templeColor,'#00Ddef');
  assert.deepEqual(preview.base,old.base);
  const original={ageYears:5,templeColor:8,mouthOpen:100,dental:Array(12).fill(0)};
  const d=M.design({age:1,...original});
  Object.assign(d.params,{age:4,ageYears:90,templeColor:'#123450',mouthOpen:-1});
  d.params.dental[11]=45;
  assert.equal(original.dental[11],0);
  assert.equal(d.base.dental[11],0);
  const r=M.record(d),json=M.serialize(r);
  assert.equal(json.version,5);
  assert.equal(json.dental[11],45);
  assert.deepEqual(json.baseExtras,original);
  assert.deepEqual(Object.keys(json.params),M.keys);
  assert.deepEqual(Object.keys(json.base),M.keys);
  assert.deepEqual(M.parse(JSON.parse(JSON.stringify(json))),r);
  assert.deepEqual(M.serialize(json),json);
  json.dental[11]=0;
  json.baseExtras.dental[0]=3;
  assert.equal(r.params.dental[11],45);
  assert.equal(r.base.dental[0],0);
});

test('invalid detail values, sparse teeth, disguised fields and duplicate keys fail import',()=>{
  const r=M.record(M.design());
  const bad={
    ageYears:[4,91,8.1,'40',null],
    templeColor:[-1,9,1.2,'1','#123','#zzzzzz','#ff0000ff','red',null],
    mouthOpen:[-2,101,9.2,false,null],
    dental:[null,{},Array(12),Array(11).fill(0),Array(13).fill(0),
      ...[-1,6,19,28,37,46,50,0.5,'1',null].map(v=>[...Array(11).fill(0),v])]
  };
  for(const [k,values] of Object.entries(bad))for(const v of values){
    assert.throws(()=>M.parse({...r,[k]:v}));
    assert.throws(()=>M.parse({...r,params:{...r.params,[k]:v}}));
    assert.throws(()=>M.parse({...r,baseExtras:{[k]:v}}));
  }
  for(const baseExtras of [null,[],false,{age:2},{unexpected:1}])assert.throws(()=>M.parse({...r,baseExtras}));
  assert.throws(()=>M.parse({...r,ageYears:24,params:{...r.params,ageYears:25}}));
  assert.throws(()=>M.parse({...r,baseExtras:{templeColor:2},base:{...r.base,templeColor:0}}));
  for(let i=0;i<=4;i++)for(let j=0;j<=5;j++)
    assert.equal(M.parse({...r,dental:Array(12).fill(i*10+j)}).params.dental[0],i*10+j);
});

test('the album stores old-reader-compatible JSON and restores editable details on reload',()=>{
  let raw=null;
  const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v}};
  const album=M.library(storage);
  const d=M.design({age:1,ageYears:15,templeColor:1,dental:Array(12).fill(0)});
  d.family='test-01';
  d.params.mouthOpen=99;d.params.dental[4]=32;
  const r=M.record(d);
  assert.equal(album.add(r),'ok');
  assert.deepEqual(JSON.parse(raw),[M.serialize(r)]);
  const again=M.library(storage),entry=again.list()[0];
  assert.equal(again.issue(),'');
  assert.deepEqual(entry,r);
  entry.params.dental[4]=42;
  assert.deepEqual(again.list(),[r]);
  assert.equal(again.replace(0,entry),'ok');
  assert.deepEqual(M.library(storage).list(),[entry]);
});

test('variations sync year only when age group changes and preserve each manual tooth',()=>{
  const d=M.design({age:2,ageYears:43,teeth:1,mouthOpen:66,templeColor:3,dental:Array(12).fill(24)});
  d.confidence={skin:4,teeth:4};
  const v=M.variants(d);
  let age=false,teeth=false;
  for(const p of [M.vary(d,()=>0),...Array.from({length:64},(_,i)=>v.at(BigInt(i)))]){
    if(p.age!==d.params.age)age=true;
    if(p.teeth!==d.params.teeth)teeth=true;
    assert.equal(p.ageYears,p.age===d.params.age?43:[28,18,40,55,75][p.age]);
    assert.equal(p.mouthOpen,66);assert.equal(p.templeColor,3);
    assert.deepEqual(p.dental,d.params.dental);
    assert.notEqual(p.dental,d.params.dental);
    assert.deepEqual(M.parse(M.serialize(M.record({...d,params:p}))).params,p);
  }
  assert.ok(age&&teeth);
});

test('the exercise keeps its evidence distinct from later edits and guesses',()=>{
  const answers={hair:'forgot',glasses:2,beard:0,mark:'unseen'};
  const d=M.design({glasses:2,beard:0},'memory',answers,{glasses:1,beard:0});
  d.params.glasses=0;
  const exported=M.serialize(M.record(d));
  const again=M.parse(JSON.parse(JSON.stringify(exported)));
  assert.deepEqual(again.observed,{glasses:1,beard:0});
  assert.equal(again.answers.glasses,2);
  assert.equal(again.params.glasses,0);
  assert.equal(M.provenance(again,'glasses'),'edited');
  assert.equal(M.provenance(again,'mark'),'unseen');
  for(const observed of [{},null,[],{glasses:1,beard:0,hair:1},{glasses:1,beard:10},{glasses:1,beard:0,other:0}])
    assert.throws(()=>M.parse({...exported,observed}));
  const older=M.parse({...exported,observed:undefined});
  assert.equal(older.observed,undefined);
});
test('systematic browsing changes beard shape before the subtle grey settings',()=>{
  const d=M.design({beard:2,beardGrey:0});
  d.confidence={beard:3};
  const pool=M.variants(d);
  assert.notEqual(pool.at(0n).beard,2);
  const unique=new Set();
  for(let i=0n;i<pool.total;i++)unique.add(JSON.stringify(pool.at(i)));
  assert.equal(BigInt(unique.size),pool.total);
});

test('a shortlist is added in one write and keeps separate records and evidence',()=>{
  let raw=null,writes=0;
  const db={getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++}};
  const a=M.library(db),stale=M.library(db);
  const design=M.design(M.presets[0],'memory',{hair:'forgot',glasses:1,beard:'forgot',mark:'unseen'},{glasses:2});
  design.params.dental=[0,0,0,4,0,0,0,0,2,0,0,0];
  const entries=[2,3,4].map(i=>M.record({...design,params:{...design.params,glasses:i},family:'batch-'+i,favorite:true},'案 '+i));
  assert.equal(a.addBatch(entries),'ok');
  assert.equal(writes,1);
  assert.deepEqual(M.library(db).list(),entries);
  assert.equal(stale.addBatch(entries),'stale');
  assert.throws(()=>a.addBatch([entries[0],{...entries[1],family:'unsafe value'}]));
  assert.equal(a.addBatch(Array(22).fill(entries[0])),'full');
  assert.equal(writes,1);
  db.setItem=()=>{throw Error()};
  assert.equal(a.addBatch(entries),'quota');
  assert.deepEqual(a.list(),entries);
  const blocked=M.library();
  assert.equal(blocked.addBatch(entries),'temporary');
  assert.deepEqual(blocked.list(),entries);
});

test('the right-ear account is optional witness evidence, never a portrait setting',()=>{
  const p={hair:0,glasses:1,nose:4};
  const original=M.design(p,'case');
  assert.equal(M.parse(M.serialize(M.record(original))).earReport,undefined);
  for(const earReport of ['unknown','no','yes']){
    const r=M.parse(M.serialize(M.record({...original,earReport})));
    assert.equal(r.earReport,earReport);
    assert.deepEqual(M.changed(original.params,r.params),[]);
  }
  assert.throws(()=>M.parse({...M.record(original),earReport:'maybe'}));
  assert.throws(()=>M.parse({...M.record(M.design(p)),earReport:'yes'}));
});

test('saved selection numbers survive JSON and filtering without changing names or notes',()=>{
  const record=M.record(M.design(M.presets[0]),'案 02','元のメモ');
  const refs=[{batch:1,index:'3'},{batch:0,index:'123456789012345678901234567890'}];
  assert.equal(M.parse(record).candidateRef,undefined);
  for(const candidateRef of refs){
    const read=M.parse(JSON.parse(JSON.stringify(M.serialize({...record,candidateRef}))));
    assert.deepEqual(read,{...record,candidateRef});
    assert.notEqual(read.candidateRef,candidateRef);
  }
  for(const candidateRef of [null,{}, {batch:-1,index:'1'}, {batch:3,index:'73'}, {batch:0,index:2}, {batch:0,index:'0'}, {batch:0,index:'NaN'}])
    assert.throws(()=>M.parse({...record,candidateRef}));
});

function scar(path=[[-.4,6.98,1.3],[-.33,7.02,1.27],[-.28,7,1.23]]){
  const [x,y,z]=path[Math.floor(path.length/2)];
  return {x,y,z,type:1,size:3,angle:45,color:2,strength:10,path};
}

test('a freehand scar occupies one slot and both sets of paths round trip outside v5 marks',()=>{
  const mark={x:0,y:6,z:1,type:0,size:2,angle:0,color:0,strength:8};
  const d=M.design({spots:[mark,scar()],ageYears:37,templeColor:4});
  d.params.spots=[scar([[.1,7,1],[.26,7,1]]),mark,scar()];
  d.params.spots[2].path[0][2]=1.31;
  d.params.mouthOpen=50;
  const r=M.record(d),snapshot=M.copy(r);
  const json=JSON.parse(JSON.stringify(M.serialize(r)));
  assert.deepEqual(r,snapshot);
  assert.equal(json.version,5);
  assert.deepEqual(json.spotPaths,[r.params.spots[0].path,null,r.params.spots[2].path]);
  assert.deepEqual(json.baseSpotPaths,[null,r.base.spots[1].path]);
  for(const s of [...json.params.spots,...json.base.spots]){
    assert.equal(Object.keys(s).length,8);
    assert.ok(!('path' in s));
  }
  assert.deepEqual(M.serialize(json),json);
  const restored=M.parse(json);
  assert.deepEqual(restored,r);
  json.spotPaths[0][0][0]=0;
  assert.deepEqual(restored,r);
  const {spotPaths,baseSpotPaths,...old}=json;
  const plain=M.parse(old);
  assert.deepEqual(M.serialize(plain),old);
  assert.equal(plain.params.spots[0].type,1);
  assert.deepEqual(M.changed(plain.params,r.params),['spots']);
  const full=M.record(M.design({spots:Array(12).fill(scar())}));
  assert.deepEqual(M.parse(M.serialize(full)),full);
  full.params.spots.push(mark);
  assert.throws(()=>M.serialize(full));
});

test('undo snapshots, comparisons, candidates and the album keep independent scar points',()=>{
  const d=M.design({spots:[scar()]});
  d.family='scar-history';
  d.confidence={eyes:3,mark:4};
  const undo=M.copy(d);
  d.params.spots[0].path[0][0]=-.39;
  const redo=M.copy(d);
  assert.deepEqual(undo.params.spots,d.base.spots);
  assert.deepEqual(M.changed(undo.params,redo.params),['spots']);
  const s=d.params.spots[0];
  assert.deepEqual(M.changed(d.params,{...d.params,spots:[{path:s.path,...s}]}),[]);
  const v=M.variants(d);
  for(const p of [M.vary(d),v.at(0n),...v.sample(4)]){
    assert.deepEqual(p.spots,redo.params.spots);
    assert.ok(!M.changed(d.params,p).includes('spots'));
    p.spots[0].path[0][0]=-.38;
  }
  assert.deepEqual(d,redo);
  let text=null;
  const db={getItem:()=>text,setItem:(k,v)=>{text=v}};
  const a=M.library(db),items=[M.record(undo),M.record(redo)];
  assert.equal(a.addBatch(items),'ok');
  assert.deepEqual(M.library(db).list(),items);
  const entry=a.list()[0];
  delete entry.params.spots;
  assert.equal(a.replace(0,entry),'ok');
  assert.deepEqual(M.library(db).list(),[entry,items[1]]);
  assert.equal('spotPaths' in JSON.parse(text)[0],false);
});

test('path geometry, anchors and brush settings are checked on the draft and its base',()=>{
  const r=M.record(M.design()),check=s=>M.parse({...r,params:{...r.params,spots:[s]}});
  const line=(n,step)=>Array.from({length:n},(_,i)=>[i*step,7,1]);
  for(const path of [line(80,.01),line(21,.125),[[10,-10,0],[10,-10,.16]],[[0,0,1.2],[0,0,1.36]]])
    assert.deepEqual(check(scar(path)).params.spots[0].path,path);
  const good=scar(),invalid=[
    {type:0},{type:2},{type:7},{size:9},{angle:-181},{color:5},{strength:0},{unrecognized:true},
    {x:good.x+.01},{y:good.y+.01},{z:good.z-.01},
    scar(line(81,.01)),scar(line(22,.125)),scar(line(2,.161)),scar(line(2,0)),
    scar([[0,0,0],[.1,.1,.1]]),scar([[10.01,0,0],[10,0,0]]),scar([[-10.01,0,0],[-10,0,0]]),
    ...[null,undefined,{},'line',[],[[1,2,3]],Array(3)].map(path=>({path})),
    ...[null,{},[0,0],[0,0,1,0],Array(3),[NaN,0,1],[0,Infinity,1],[0,0,-Infinity],
        [0,'0',1],[false,0,1],[0,0,null]].map(point=>({path:[point,[0,0,1]],x:0,y:0,z:1}))
  ];
  for(const patch of invalid){
    const s={...good,...patch};
    assert.throws(()=>check(s));
    assert.throws(()=>M.parse({...r,base:{...r.base,spots:[s]}}));
  }
  assert.throws(()=>M.parse({...r,params:{...r.params,spots:Array(1)}}));
});

test('misaligned, duplicated or malformed path extensions cannot replace a stored mark',()=>{
  const r=M.record(M.design({spots:[scar()]})),json=M.serialize(r);
  const bad=[null,{},[],[null],Array(1),[undefined],[[]],[...json.spotPaths,null],[[[0,0,1],[.01,0,1]]]];
  for(const value of bad){
    assert.throws(()=>M.parse({...json,spotPaths:value}));
    assert.throws(()=>M.parse({...json,baseSpotPaths:value}));
  }
  assert.throws(()=>M.parse({...json,params:r.params}));
  assert.throws(()=>M.parse({...json,base:r.base}));
  assert.throws(()=>M.parse({...json,params:M.clean()}));
  const mark={...json.params.spots[0],type:0};
  assert.throws(()=>M.parse({...json,params:{...json.params,spots:[mark]}}));
  for(const [version,count] of [[3,29],[4,36]]){
    const legacy=spots=>({...Object.fromEntries(M.keys.slice(0,count).map(k=>[k,0])),spots});
    const old={...r,version,params:legacy(json.params.spots),base:legacy(json.base.spots)};
    assert.deepEqual(M.parse(old).params.spots,json.params.spots);
    assert.throws(()=>M.parse({...old,params:legacy(r.params.spots)}));
    assert.throws(()=>M.parse({...old,spotPaths:json.spotPaths}));
  }
});

test('oversized batches leave a readable album for v5 readers',()=>{
  let text=null;
  const db={getItem:()=>text,setItem:(k,v)=>{text=v}};
  const a=M.library(db);
  const path=Array.from({length:80},(_,i)=>[-.1234567890123456+i*.001,6.123456789012345,1.234567890123456]);
  const r=M.record({...M.design({spots:Array(12).fill(scar(path))}),family:'long-paths'});
  assert.equal(a.add(r),'ok');
  const before=text;
  assert.equal(a.addBatch(Array(6).fill(r)),'quota');
  assert.equal(text,before);
  assert.deepEqual(a.list(),[r]);
  assert.deepEqual(M.library(db).list(),[r]);
});

// Exercise the generator with reproducible samples of the visible cheek surface.
const cheeks = require('../cheek-marks.js');
function cheekFrame(){
  return {width:500,zoom:1,yaw:0,centers:[[186,280],[314,280]],skinAt(u,v){
    const x=(u-250)/150,y=7-(v-280)/150;
    if(Math.abs(x)<.29||Math.abs(x)>.55||y<6.8||y>7.05)return null;
    return {x,y,z:1.36};
  }};
}
function markSequence(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

test('random marks retain canonical skin coordinates and can be edited after a file round trip',()=>{
  const frame=cheekFrame(),rnd=markSequence(32);
  for(const [recipe,types] of Object.entries({mole:[0],pair:[0,0],trio:[0,0,0],scar:[1],both:[1,0]})){
    const spots=cheeks.generate(recipe,frame,[],[],types.length,rnd);
    assert.deepEqual(spots.map(s=>s.type),types);
    const rec=M.record(M.design({spots}));
    assert.deepEqual(M.parse(M.serialize(rec)).params.spots,spots);
    for(const s of spots){
      assert.ok(s.strength>=6&&s.strength<=10);
      if(s.type===0)assert.ok(s.size>=1&&s.size<=3);
      else assert.ok(s.path.length>=2&&s.path.every(([x,y])=>Math.sign(x)===Math.sign(s.x)&&y>=6.8&&y<=7.05));
    }
    assert.equal(cheeks.generate(recipe,frame,[],[],types.length-1,rnd),null);
  }
});
test('random marks avoid a hidden face, the far cheek and existing artwork',()=>{
  const frame=cheekFrame(),rnd=markSequence(74);
  assert.equal(cheeks.generate('scar',{...frame,skinAt:()=>null},[],[],12,rnd),null);
  const anchor={x:-.4,y:6.9,z:1.36};
  const one={...frame,skinAt:()=>anchor};
  const drawn={...anchor,type:1,size:3,path:[[-.38,6.88,1.36],[-.4,6.9,1.36]]};
  assert.equal(cheeks.generate('mole',one,[drawn],[],11,rnd),null);
  assert.equal(cheeks.generate('mole',{...one,preset:drawn},[],[],12,rnd),null);
  assert.equal(cheeks.generate('pair',one,[],[],12,rnd),null);
  for(const yaw of [-90,90]){
    const spots=cheeks.generate('both',{...frame,yaw},[],[],2,rnd);
    assert.ok(spots.every(s=>s.x*yaw<0));
  }
});
test('surprise respects the last free slot and never mutates kept or rerolled marks',()=>{
  const frame=cheekFrame(),rnd=markSequence(61);
  const kept=Object.freeze(cheeks.generate('trio',frame,[],[],3,rnd).map(Object.freeze));
  const old=Object.freeze(cheeks.generate('scar',frame,kept,[],1,rnd).map(Object.freeze));
  const types=new Set();
  for(let i=0;i<32;i++){
    const next=cheeks.generate('auto',frame,kept,old,1,rnd);
    assert.equal(next.length,1);
    assert.ok(!kept.includes(next[0])&&!old.includes(next[0]));
    types.add(next[0].type);
  }
  assert.equal(types.size,2);
});

test('variant explanations multiply the actual settings and exclude the current portrait',()=>{
  for(const source of ['studio','case']){
    const d=M.design({hair:1,teeth:0,beard:0},source);
    for(const region of Object.keys(M.regions)){
      d.confidence[region]=2;
      const pool=M.variants(d);
      assert.equal(pool.factors.reduce((n,f)=>n*f.count,1n)-1n,pool.total);
      for(const factor of pool.factors){
        assert.ok(factor.fields.length && factor.count>0n);
        for(const key of factor.fields)assert.ok(M.fields[key][0]&&M.fields[key][1]);
      }
    }
  }
});
