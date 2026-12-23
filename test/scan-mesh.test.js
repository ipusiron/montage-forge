'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../scan-mesh.js');
const {parse,draw,limits}=ForgeScanMesh;
const encode=s=>new TextEncoder().encode(s).buffer;
const read=s=>parse(encode(s));
const bad=(input,code='invalid')=>assert.throws(
  ()=>parse(typeof input==='string'?encode(input):input),{message:code}
);
const quad='v 0 0 0\nv 2 0 0\nv 2 2 0\nv 0 2 0\n';

test('OBJ geometry, one-based / relative indices, omitted material, UV and normal references',()=>{
  const mesh=read('\ufeff# head\nmtllib external.mtl\n'+quad+'f 1/9/8 2//1 -2 -1 # four\n');
  assert.equal(mesh.format,'OBJ');
  assert.ok(mesh.xyz instanceof Float32Array);
  assert.ok(mesh.tri instanceof Uint32Array);
  assert.deepEqual([...mesh.xyz],[0,0,0,2,0,0,2,2,0,0,2,0]);
  assert.deepEqual([...mesh.tri],[0,1,2,0,2,3]);
  assert.equal(read(quad).tri.length,0);
  assert.equal(read('v -.2 0 1e-3 1 0 0\rv .4 2. 5\rv 1 2 3').xyz[0],Math.fround(-.2));
});
test('malformed OBJ coordinates and indices never silently wrap or truncate',()=>{
  bad(quad+'v');
  bad(quad+'f\n');
  bad('v '+'1'.repeat(16000)+'_ 0 0');
  for(const pos of ['1 0','0 0 NaN','0 0 INF','0 0 1e39','12more 0 0','0x10 0 0'])bad(quad+'v '+pos);
  for(const refs of ['1 2','1 -5 2','1 0 2','1 2 5','1 2 1.5','1 2 -0','1 2 3foo','1 2 4294967297'])bad(quad+'f '+refs);
  bad('v 0 0 0\nv 0 0 0\nv 0 0 0','empty');
  bad('v 1 1 1','empty');
  bad('not a model','format');
  bad('','empty');
  bad(quad+'f '+'1 '.repeat(257),'limit');
  bad('a'.repeat(16385),'limit');
  bad(new ArrayBuffer(limits.bytes+1),'limit');
});

const header=[
  'ply','format ascii 1.0','comment フィクション','element vertex 4',
  'property uchar red','property double z','property float32 x','property float y',
  'element face 1','property list uchar int vertex_indices','property int group','end_header',''
].join('\r\n');
const body='125 0 0 0\n128 0 2 0\n130 0 2 2\n135 0 0 2\n4 0 1 2 3 17\n';
test('ASCII PLY follows property order and skips unrelated scalar and list data',()=>{
  const mesh=read(header+body);
  assert.deepEqual(read('\ufeff'+header+body),mesh);
  assert.equal(mesh.format,'PLY');
  assert.deepEqual([...mesh.xyz],[...read(quad).xyz]);
  assert.deepEqual([...mesh.tri],[0,1,2,0,2,3]);
  const start=header.slice(0,header.indexOf('element face'));
  const cloud=read(start+'element edge 1\nproperty list uchar int neighbors\nend_header\n'+
    body.split('4 0 1')[0]+'2 0 1\n');
  assert.equal(cloud.tri.length,0);
  assert.deepEqual([...cloud.xyz],[...mesh.xyz]);
});
function binaryPly(little){
  const prefix=new Uint8Array(encode(header.replace('ascii',little?'binary_little_endian':'binary_big_endian')));
  const buf=new ArrayBuffer(prefix.length+4*17+21),v=new DataView(buf);
  new Uint8Array(buf).set(prefix);
  let i=prefix.length;
  for(const [x,y] of [[0,0],[2,0],[2,2],[0,2]]){
    v.setUint8(i++,75);
    v.setFloat64(i,0,little);i+=8;
    v.setFloat32(i,x,little);i+=4;
    v.setFloat32(i,y,little);i+=4;
  }
  v.setUint8(i++,4);
  for(const id of [0,1,2,3,17]){v.setInt32(i,id,little);i+=4}
  return buf;
}
test('binary PLY handles exact byte offsets after UTF-8 and CRLF, mixed types and both byte orders',()=>{
  for(const little of [true,false]){
    const buf=binaryPly(little);
    assert.deepEqual(parse(buf),read(header+body));
    const bom=new Uint8Array(buf.byteLength+3);
    bom.set([239,187,191]);
    bom.set(new Uint8Array(buf),3);
    assert.deepEqual(parse(bom.buffer),parse(buf));
    bad(buf.slice(0,-1));
    new DataView(buf).setInt32(buf.byteLength-8,-1,little);
    bad(buf);
  }
});
test('PLY rejects missing geometry, invalid types, malicious counts and short records',()=>{
  bad(header.replace('float y','float w')+body);
  bad(header.replace('float y','constructor y')+body,'format');
  bad(header.replace('vertex 4','vertex -1'));
  bad(header.replace('vertex 4','vertex '+(limits.vertices+1)),'limit');
  bad(header.replace('face 1','face '+(limits.triangles+1)),'limit');
  bad(header.replace('list uchar int','list float int')+body,'format');
  bad(header+body.replace('4 0 1','257 0 1'),'limit');
  bad(header+body.replace('4 0 1','4 1.5 1'));
  bad(header+body.replace('4 0 1','4 6 1'));
  bad(header+body.slice(0,-4));
  bad(header+body+'0 0 0');
});

const stl='solid demo\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 2 0 0\n'+
          'vertex 2 2 0\nendloop\nendfacet\nendsolid demo';
test('ASCII and binary STL, including binary files with a solid title, weld shared coordinates',()=>{
  const ascii=read(stl);
  assert.equal(ascii.format,'STL');
  assert.deepEqual([...ascii.tri],[0,1,2]);
  bad(stl.replace('endfacet',''));
  bad(stl.replace('vertex 2','vertex NaN'));
  const b=new ArrayBuffer(184),v=new DataView(b);
  new Uint8Array(b).set(new TextEncoder().encode('solid demo'));
  v.setUint32(80,2,true);
  for(const [i,points] of [[0,[0,0,0,2,0,0,2,2,0]],[1,[0,0,0,2,2,0,0,2,0]]]){
    points.forEach((x,j)=>v.setFloat32(96+50*i+4*j,x,true));
  }
  const mesh=parse(b);
  assert.deepEqual([...mesh.xyz],[...read(quad).xyz]);
  assert.deepEqual([...mesh.tri],[0,1,2,0,2,3]);
  bad(b.slice(0,-1),'format');
  v.setFloat32(96,NaN,true);
  bad(b);
});

function snapshot(mesh,options,width=101){
  let pixels;
  const ctx={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
    putImageData:im=>{pixels=im.data}
  };
  const depth=draw({width,getContext:()=>ctx},mesh,options);
  const at=(x,y)=>pixels[4*(x+width*y)];
  return {at,pixels,depth,ink:(x,y)=>at(x,y)!==at(0,0)};
}
test('returned depth is in screen pixels, positive toward the viewer, with a background sentinel',()=>{
  const mesh=read('v -1 -1 -1\nv 1 1 -1\nv 0 0 1');
  const {depth}=snapshot(mesh);
  assert.ok(depth instanceof Float32Array);
  assert.equal(depth.length,101*101);
  assert.equal(depth[0],-Infinity);
  assert.ok(Math.abs(depth[50*101+50]-45.45)<1e-4);
  assert.ok(Math.abs(depth[95*101+5]+45.45)<1e-4);
  const surface=snapshot(read(quad+'f 1 2 3 4'));
  assert.equal(surface.depth[0],-Infinity);
  assert.equal(surface.depth[50*101+50],0);
});
test('opaque raster, two-sided surface, point mode, centering and pan',()=>{
  const mesh=read(quad+'f 1 2 3 4');
  const front=snapshot(mesh);
  assert.ok(front.ink(5,5)&&front.ink(95,95)&&front.ink(50,50));
  assert.ok(!front.ink(4,5)&&!front.ink(95,96));
  assert.ok(front.pixels.every((v,i)=>i%4!==3||v===255));
  assert.deepEqual(snapshot(read(quad+'f 4 3 2 1')).pixels,front.pixels);
  assert.ok(!snapshot(mesh,{points:true}).ink(50,50));
  assert.ok(snapshot(mesh,{quick:true}).ink(50,50));
  const moved=snapshot(mesh,{zoom:.2,panX:.25,panY:.3});
  assert.ok(moved.ink(75,80)&&!moved.ink(50,50));
  assert.deepEqual([...mesh.xyz],[...read(quad).xyz]);
});
test('nose projects right for positive yaw, down for pitch, and side is applied AFTER roll',()=>{
  const cloud=read('v -1 -1 -1\nv 1 1 -1\nv 0 0 1');
  assert.ok(snapshot(cloud).ink(50,50));
  assert.ok(snapshot(cloud,{yaw:90}).ink(95,50));
  assert.ok(snapshot(cloud,{pitch:90}).ink(50,95));
  assert.ok(snapshot(cloud,{yaw:90,roll:90}).ink(50,95));
  assert.ok(snapshot(cloud,{roll:90,side:90}).ink(95,50));
  assert.ok(snapshot(cloud,{roll:90,side:-90}).ink(5,50));
});
test('depth buffer hides the back triangle regardless of input order',()=>{
  const vertices='v -1 -1 0\nv 1 -1 0\nv 0 1 0\nv -1 -1 -.9\nv 1 -1 -.1\nv 0 1 -.5\n';
  const front='f 1 2 3\n',back='f 4 5 6\n';
  const center=faces=>snapshot(read(vertices+faces)).at(50,50);
  assert.notEqual(center(front),center(back));
  assert.equal(center(front+back),center(front));
  assert.equal(center(back+front),center(front));
});
test('high overdraw remains bounded and falls back to the point preview',()=>{
  const mesh=read(quad+'f 1 2 3 4\n'.repeat(400));
  const result=snapshot(mesh,{quick:true});
  assert.ok(result.ink(5,5)&&!result.ink(50,50));
});
