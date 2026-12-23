'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../model.js');

// Draw fictional heads into memory. No files, camera or browser are needed.
global.window=global;
for(const name of ['skin','hair','cosmetics','age','temples','iris','wardrobe','dental-render','engine','profile-fit']){
  require('../'+name+'.js');
}
global.StudioMaterial={sample(){}};
const {estimate,fit,project,template}=ForgeProfileFit;
const neutral=M.clean(),size=440;

function render(params,dir){
  const img={width:size,height:size,data:new Uint8ClampedArray(4*size*size)};
  const canvas={width:size,getContext:()=>({createImageData:()=>img,putImageData(source){img.data.set(source.data)}})};
  const result=Forge3D.draw(canvas,{...params,hair:1,glasses:0},{yaw:90*dir,fit:.935});
  return {img,result};
}
function check(result,{nose,chin},tolerance){
  assert.deepEqual(Object.keys(result).sort(),['chin','nose']);
  assert.ok(Math.abs(result.nose-nose)<=tolerance,'expected nose '+nose+', received '+result.nose);
  assert.ok(Math.abs(result.chin-chin)<=tolerance,'expected chin '+chin+', received '+result.chin);
}

test('all six skulls keep neutral depth after projection to either side',()=>{
  for(const dir of [-1,1])for(let skull=0;skull<6;skull++){
    const params=M.clean({skull}),{result}=render(params,dir);
    const guides=project(result,dir);
    assert.deepEqual(guides.eye,result.points.eyes);
    assert.ok(Math.abs(result.edge[Math.floor(guides.nose[1])]-guides.nose[0])<=2);
    assert.deepEqual(fit(guides,{...params,nose:3,chin:-4},dir),{nose:0,chin:0});
  }
});

test('non-neutral projections recover both depths to one step across the slider range',()=>{
  const variants=[...M.presets,M.clean({nose:-4,chin:4}),M.clean({nose:4,chin:-4}),
    M.clean({height:3,nose:-2,chin:-2}),M.clean({ageYears:12,nose:1,chin:2})];
  for(const [i,params] of variants.entries()){
    const dir=i%2?-1:1,{result}=render(params,dir);
    const base=Object.freeze({...params,nose:0,chin:0});
    const patch=fit(project(result,dir),base,dir);
    check(patch,params,1);
    const edited={...base,...patch};
    assert.deepEqual(M.parse(M.record(M.design(edited))).params,edited);
  }
});

test('translation, scale, rotation and reflection leave depth unchanged',()=>{
  const points=template(600,710);
  points.nose[0]+=11;points.chin[0]-=16;
  const original=structuredClone(points),expected=fit(points,neutral);
  assert.ok(expected.nose>0&&expected.chin<0);
  for(const dir of [-1,1])for(const [scale,roll] of [[.4,-.21],[3,.18],[1,0]]){
    const a=scale*Math.cos(roll),b=scale*Math.sin(roll);
    const rotated=Object.fromEntries(Object.entries(points).map(([k,[x,y]])=>
      [k,[300+dir*(a*x-b*y),50+a*y+b*x]]));
    assert.deepEqual(fit(rotated,neutral,dir),expected);
  }
  assert.deepEqual(points,original);
});

test('a visible profile yields editable guides on opaque and transparent backgrounds',()=>{
  for(const dir of [-1,1]){
    const params=M.clean({skull:2,nose:3,chin:-1});
    const {img,result}=render(params,dir);
    if(dir===1)for(let i=0;i<img.data.length;i+=4){
      const a=img.data[i+3]/255;
      for(let c=0;c<3;c++)img.data[i+c]=a*img.data[i+c]+(1-a)*230;
      img.data[i+3]=255;
    }
    const pixels=img.data.slice();
    const {points,automatic}=estimate(img,dir);
    assert.ok(automatic);
    assert.deepEqual(img.data,pixels);
    const drawn=project(result,dir);
    for(const k of Object.keys(drawn)){
      const dx=points[k][0]-drawn[k][0],dy=points[k][1]-drawn[k][1];
      assert.ok(Math.hypot(dx,dy)<.05*size,k+' '+dx+' '+dy);
    }
    check(fit(points,{...params,nose:0,chin:0},dir),params,1);
    assert.equal(estimate(img,-dir).automatic,false);
  }
});

test('a blank, small, striped or front-facing picture falls back to mirrored guides',()=>{
  const blank={width:200,height:260,data:new Uint8ClampedArray(200*260*4)};
  const stripes=structuredClone(blank);
  for(let i=0;i<stripes.data.length;i+=4)stripes.data[i+3]=(i/4)%10<5?255:0;
  for(const img of [blank,{width:24,height:60,data:new Uint8ClampedArray(24*60*4)},stripes,render(neutral,0).img]){
    const right=estimate(img),left=estimate(img,-1);
    assert.deepEqual(right,{points:template(img.width,img.height),automatic:false});
    assert.equal(left.automatic,false);
    for(const [k,[x,y]] of Object.entries(right.points)){
      assert.ok(Math.abs(left.points[k][0]+x-(img.width-1))<1e-7);
      assert.equal(left.points[k][1],y);
    }
  }
});

test('reject crossed, non-finite, missing and reversed guides, and clamp extreme edits',()=>{
  const points=template(600,600);
  for(const bad of [null,{}, {...points,eye:null},{...points,chin:[NaN,2]},
    {...points,nose:points.eye},{...points,bottom:[0,Infinity]},{...points,chin:points.mouth}]){
    assert.deepEqual(fit(bad,neutral),{});
  }
  assert.deepEqual(fit(points,neutral,-1),{});
  assert.deepEqual(fit(points,null),{});
  const extreme={...points,nose:[590,350],chin:[550,460]};
  assert.deepEqual(fit(extreme,neutral),{nose:4,chin:4});
});
