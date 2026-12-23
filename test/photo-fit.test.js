'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');

// Use the actual projected landmarks and skin buffer. The texture and
// canvas output have no bearing on the measured coordinates.
global.window=global;
for(const name of ['skin','hair','cosmetics','age','temples','iris','wardrobe','dental-render','engine','photo-fit']){
  require('../'+name+'.js');
}
global.StudioMaterial={sample(){}};
const {fit}=ForgePhotoFit;
const size=520;
const canvas={width:size,getContext:()=>({
  createImageData:()=>({data:new Uint8ClampedArray(4*size*size)}),
  putImageData(){}
})};

function project(params){
  const {skinAt,pairs}=Forge3D.draw(canvas,{...params,hair:1,glasses:0},{fit:1.12,pick:true});
  const {eyes:[le,re],noseWidth:[ln,rn],mouth:[lm,rm]}=pairs;
  const center=size/2, eyeRow=(re[1]+le[1])/2;
  // Skip the neck and ear surfaces by their depth in the undeformed mesh.
  let bottom=size-1;
  while(bottom>eyeRow&&!(skinAt(center,bottom)?.z>.96))bottom--;
  const chin=[center,bottom+.5], length=chin[1]-eyeRow;
  function edge(y,z){
    let x=size-1;
    while(x>center&&!(skinAt(x,y)?.z>z))x--;
    return x+.5;
  }
  let rc=[0,0];
  for(let y=Math.round(eyeRow+.1*length);y<eyeRow+.3*length;y++){
    const x=edge(y,.70);
    if(x>rc[0])rc=[x,y];
  }
  const lc=[size-rc[0],rc[1]];
  const row=Math.round((lm[1]+rm[1]+2*chin[1])/4);
  const rj=[edge(row,.78),row],lj=[size-rj[0],row];
  return {le,re,lc,rc,lj,rj,chin,lm,rm,ln,rn};
}

const neutral=M.clean();
const keys=['skull','height','jaw','eyes','mouth','noseWidth','smile'];
const patch=p=>Object.fromEntries(keys.map(k=>[k,p[k]]));

test('all six neutral skulls survive front projection and fitting',()=>{
  for(let skull=0;skull<6;skull++){
    const p=M.clean({skull});
    assert.deepEqual(fit(project(p),neutral),patch(p));
  }
});

test('non-neutral presets recover outlines and feature controls within one step',()=>{
  for(const p of M.presets){
    const base=Object.freeze({...p,...patch(neutral)});
    const result=fit(project(p),base);
    assert.deepEqual(Object.keys(result).sort(),[...keys].sort());
    assert.equal(result.skull,p.skull);
    for(const k of keys)assert.ok(Math.abs(result[k]-p[k])<=1,k);
    const params={...base,...result};
    assert.deepEqual(M.parse(M.record(M.design(params))).params,params);
  }
});

const points={
  le:[190,200],re:[290,200],lc:[124,240],rc:[356,240],ln:[211,269],rn:[269,269],
  lm:[200,312],rm:[280,312],lj:[160,347],rj:[320,347],chin:[240,382]
};

test('translation, uniform scale and roll leave the patch unchanged',()=>{
  const original=structuredClone(points),expected=fit(points,neutral);
  assert.equal(Object.keys(expected).length,keys.length);
  for(const [scale,angle] of [[.5,.25],[4,-.19],[1,0]]){
    const c=scale*Math.cos(angle),s=scale*Math.sin(angle);
    const moved=Object.fromEntries(Object.entries(points).map(([k,[x,y]])=>
      [k,[137+x*c-y*s,41+x*s+y*c]]));
    assert.deepEqual(fit(moved,neutral),expected);
  }
  assert.deepEqual(points,original);
});

test('widening a pair of guides or lifting the corners changes the corresponding control',()=>{
  const ref=fit(points,neutral);
  for(const [pair,key] of [['e','eyes'],['n','noseWidth'],['m','mouth'],['j','jaw']]){
    const [x,y]=points['l'+pair],[u,v]=points['r'+pair];
    const wider={...points,['l'+pair]:[x-6,y],['r'+pair]:[u+6,v]};
    assert.ok(fit(wider,neutral)[key]>ref[key],key);
  }
  assert.ok(fit({...points,lm:[200,306],rm:[280,306]},neutral).smile>ref.smile);
});

test('missing, non-finite and degenerate guides cannot write invalid controls',()=>{
  for(const p of [null,{}, {...points,re:points.le}, {...points,lm:[NaN,2]},
    {...points,chin:[2,Infinity]}, {...points,rn:points.ln}, {...points,lc:undefined}]){
    assert.deepEqual(fit(p,neutral),{});
  }
  const result=fit({...points,lm:[10,320],rm:[470,320],ln:[239,269],rn:[241,269]},neutral);
  for(const k of keys){
    const [min,max]=M.bounds(k);
    assert.ok(Number.isInteger(result[k])&&result[k]>=min&&result[k]<=max,k);
  }
});
