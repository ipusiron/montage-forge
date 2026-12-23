'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js'), C=require('../clues.js');
const clue=(key,...values)=>({key,values});
const hair=clue('hair',0), frames=clue('glasses',1), nose=clue('nose',4);
const marks=[hair,frames,nose];

test('Every order in the station gives the same two portraits and never fills in the chin',()=>{
  const f=C.station();
  assert.equal(new Set(f.map(x=>JSON.stringify(x))).size,16);
  for(const a of marks)for(const b of marks.filter(x=>x!==a)){
    const c=marks.find(x=>x!==a&&x!==b);
    assert.equal(C.evaluate(f,[a]).matches.length,8);
    assert.equal(C.evaluate(f,[a,b]).matches.length,4);
    const result=C.evaluate(f,[a,b,c]);
    assert.deepEqual(result.matches,[8,10]);
    assert.deepEqual(result.counts,[2,2,2]);
    assert.deepEqual(C.question(f,result.matches,Object.keys(f[0])),{
      key:'chin',groups:[[-4,1],[4,1]],worst:1
    });
    for(const chin of [-4,4]){
      const guess={...clue('chin',chin),guess:true};
      const extra=C.evaluate(f,[a,b,c,guess]);
      assert.deepEqual(extra.heard,[8,10]);
      assert.deepEqual(extra.matches,chin===4?[10]:[8]);
      assert.equal(extra.counts[3],1);
      assert.deepEqual(C.evaluate(f,[a,b,c]).matches,[8,10]);
    }
  }
});
test('Values are alternatives within one account. Incompatible accounts give zero, not the closest sketch',()=>{
  const f=C.station();
  const first=clue('glasses',1,2);
  assert.equal(C.evaluate(f,[first]).matches.length,16);
  const contradictory=C.evaluate(f,[hair,clue('hair',7),frames]);
  assert.deepEqual(contradictory.matches,[]);
  assert.deepEqual(contradictory.counts,[4,4,0]);
  assert.deepEqual(contradictory.reasons[1],[1,2]);
  assert.deepEqual(C.evaluate(f,[frames,frames]).counts,[0,0]);
  assert.equal(C.question(f,[],['hair','glasses']),null);
  assert.equal(C.question(f,[0],['hair','glasses']),null);
});
test('Single removals agree with recalculation on a 72-sketch page and never mutate the drafts',()=>{
  const d=M.design();
  d.confidence={glasses:3,hair:3,nose:2};
  const pool=M.variants(d);
  const f=Array.from({length:72},(_,i)=>Object.freeze(pool.at(BigInt(i))));
  const original=JSON.stringify(f);
  for(let n=1;n<=72;n++){
    const conditions=[clue('glasses',f[n-1].glasses,2),{...clue('hair',0,f[n-1].hair),guess:true},clue('nose',f[n-1].nose)];
    const ans=C.evaluate(f,conditions);
    assert.ok(ans.matches.includes(n-1));
    assert.ok(ans.matches.every(i=>ans.heard.includes(i)));
    conditions.forEach((_,j)=>{
      assert.equal(C.evaluate(f,conditions.filter((_,i)=>i!==j)).matches.length-ans.matches.length,ans.counts[j]);
    });
  }
  assert.equal(JSON.stringify(f),original);
});
test('Suggest the most even worst case, not the field with the most values. Ties use sheet order',()=>{
  const f=Array.from({length:8},(_,i)=>({hair:i<6?0:i,eyes:i%2,nose:i%2}));
  const q=C.question(f,f.map((_,i)=>i),['hair','eyes','nose']);
  assert.deepEqual(q,{key:'eyes',groups:[[0,4],[1,4]],worst:4});
});

test('An inactive color cannot split two otherwise identical sketches',()=>{
  const a=M.clean({hair:1,hairGrey:4,beardGrey:2,toothColor:1});
  const b=M.clean({hair:1,hairGrey:1,beardGrey:3,toothColor:2});
  const faces=[a,b].map(C.settings);
  assert.equal(C.question(faces,[0,1],['hairGrey','beardGrey','toothColor']),null);
  assert.equal(a.hairGrey,4);
  assert.equal(C.settings({...b,mouthOpen:15}).toothColor,2);
  assert.deepEqual(C.split([{v:null},{v:0},{v:2}],[0,1,2],'v'),[[0,1],[2,1],[null,1]]);
});
