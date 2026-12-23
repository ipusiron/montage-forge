// Standalone geometry reader and orthographic CPU preview. No URLs, materials or textures.
(() => {
  'use strict';
  const limits=Object.freeze({bytes:20*1024*1024,vertices:300000,triangles:500000});
  const {min,max,abs,sqrt,cos,sin}=Math;
  const fail=(code='invalid')=>{throw new Error(code)};
  const checkLimit=(n,cap)=>{if(n>cap)fail('limit')};
  const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/;
  function number(s){
    if(!decimal.test(s)||!Number.isFinite(+s))fail();
    return +s;
  }
  function count(n,cap){
    if(!Number.isInteger(n)||n<0)fail();
    checkLimit(n,cap);
    return n;
  }

  // Limit each record before splitting into tokens. In particular, never split
  // a whole untrusted file into an array of lines or use its declared sizes to allocate.
  function records(text){
    let start=0;
    return ()=>{
      while(start<text.length){
        let end=start;
        while(end<text.length&&text[end]!=='\n'&&text[end]!=='\r')end++;
        checkLimit(end-start,16384);
        const row=text.slice(start,end).trim();
        start=end+1;
        if(row)return row;
      }
      return '';
    };
  }
  function geometry(){
    const xyz=[],tri=[];
    function point(x,y,z){
      checkLimit(xyz.length/3+1,limits.vertices);
      x=Math.fround(x); y=Math.fround(y); z=Math.fround(z);
      if(!(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)))fail();
      xyz.push(x,y,z);
      return xyz.length/3-1;
    }
    function polygon(ids){
      if(ids.length<3)fail();
      checkLimit(ids.length,256);
      checkLimit(tri.length/3+ids.length-2,limits.triangles);
      for(const id of ids)if(!Number.isInteger(id)||id<0||id>=limits.vertices)fail();
      // Triangle fan for the small convex polygons commonly exported by scanners.
      for(let i=2;i<ids.length;i++)tri.push(ids[0],ids[i-1],ids[i]);
    }
    function finish(format){
      if(xyz.length<9)fail('empty');
      for(const i of tri)if(i>=xyz.length/3)fail();
      const mesh={format,xyz:new Float32Array(xyz),tri:new Uint32Array(tri)};
      // Reject scans with no spatial extent before replacing the current preview.
      bounds(mesh.xyz);
      return mesh;
    }
    return {point,polygon,finish};
  }

  function obj(text){
    const next=records(text),g=geometry();
    let size=0;
    for(let line=next();line;line=next()){
      if(!/^(v|f)(?:\s|$)/.test(line))continue;
      const row=line.split('#',1)[0].trim().split(/\s+/);
      if(row[0]==='v'){
        if(row.length<4)fail();
        g.point(number(row[1]),number(row[2]),number(row[3]));
        size++;
      }else{
        checkLimit(row.length-1,256);
        g.polygon(row.slice(1).map(ref=>{
          const id=ref.split('/',1)[0];
          if(!/^[+-]?\d+$/.test(id)||+id===0)fail();
          return +id<0?size+(+id):+id-1;
        }));
      }
    }
    if(!size)fail('format');
    return g.finish('OBJ');
  }

  const types=new Map();
  for(const [name,alias,bytes,method] of [
    ['char','int8',1,'getInt8'],['uchar','uint8',1,'getUint8'],
    ['short','int16',2,'getInt16'],['ushort','uint16',2,'getUint16'],
    ['int','int32',4,'getInt32'],['uint','uint32',4,'getUint32'],
    ['float','float32',4,'getFloat32'],['double','float64',8,'getFloat64']
  ]){
    const type={bytes,method,integer:!method.startsWith('getFloat')};
    types.set(name,type);
    types.set(alias,type);
  }
  function ply(bytes,view){
    // Find the exact byte offset of the body, even for UTF-8 comments and CRLF.
    let pos=0,encoding,element;
    const schema=[],decode=new TextDecoder(),g=geometry();
    while(true){
      const start=pos;
      while(pos<bytes.length&&bytes[pos]!==10&&bytes[pos]!==13){
        checkLimit(++pos,65536);
      }
      if(pos===bytes.length)fail();
      const line=decode.decode(bytes.subarray(start,pos)).trim();
      if(bytes[pos++]===13&&bytes[pos]===10)pos++;
      if(line==='end_header')break;
      const [keyword,a,b,c,d]=line.split(/\s+/);
      if(keyword==='format'){
        if(encoding||b!=='1.0'||!['ascii','binary_little_endian','binary_big_endian'].includes(a))fail('format');
        encoding=a;
      }else if(keyword==='element'){
        checkLimit(schema.length+1,16);
        if(!a||schema.some(e=>e.name===a))fail();
        const size=count(number(b),a==='face'?limits.triangles:limits.vertices);
        element={name:a,size,props:[]};
        schema.push(element);
      }else if(keyword==='property'){
        if(!element)fail();
        checkLimit(element.props.length+1,64);
        const list=a==='list',name=list?d:b,type=types.get(list?c:a);
        const lengthType=list?types.get(b):null;
        if(!type||(list&&!lengthType?.integer))fail('format');
        if(!name||element.props.some(p=>p.name===name))fail();
        element.props.push({name,type,lengthType});
      }else if(!['ply','comment','obj_info',''].includes(keyword))fail('format');
    }
    if(!encoding)fail();
    const vertex=schema.find(e=>e.name==='vertex');
    if(!vertex||!vertex.size)fail('empty');
    const next=encoding==='ascii'?records(decode.decode(bytes.subarray(pos))):null;
    const little=encoding==='binary_little_endian';
    let tokens,field;
    function read(t){
      let v;
      if(next){
        v=number(tokens[field++]);
        if(t.integer&&!Number.isInteger(v))fail();
      }else{
        if(pos+t.bytes>view.byteLength)fail();
        v=view[t.method](pos,little);
        pos+=t.bytes;
      }
      return v;
    }
    for(const {name,size,props} of schema){
      if(!size)continue;
      if(!props.length)fail();
      if(name==='vertex'&&!['x','y','z'].every(k=>props.some(p=>p.name===k&&!p.lengthType)))fail();
      const face=props.find(p=>p.name==='vertex_indices'||p.name==='vertex_index');
      if(name==='face'&&(!face?.lengthType||!face.type.integer))fail();
      for(let i=0;i<size;i++){
        if(next){tokens=next().split(/\s+/);field=0}
        let x,y,z;
        for(const p of props){
          if(p.lengthType){
            const n=count(read(p.lengthType),p===face?256:4096);
            if(name==='face'&&p===face){
              const ids=[];
              for(let j=0;j<n;j++)ids.push(read(p.type));
              g.polygon(ids);
            }else for(let j=0;j<n;j++)read(p.type);
          }else{
            const v=read(p.type);
            if(p.name==='x')x=v;
            if(p.name==='y')y=v;
            if(p.name==='z')z=v;
          }
        }
        if(next&&field!==tokens.length)fail();
        if(name==='vertex')g.point(x,y,z);
      }
    }
    if(next?next():pos!==bytes.length)fail();
    return g.finish('PLY');
  }

  function stl(view,text){
    // STL duplicates shared vertices. Weld exact matches so normals can be smoothed.
    const g=geometry(),shared=new Map();
    function vertex(x,y,z){
      const key=x+','+y+','+z;
      if(!shared.has(key))shared.set(key,g.point(x,y,z));
      return shared.get(key);
    }
    if(text===undefined){
      const n=count(view.getUint32(80,true),limits.triangles);
      for(let i=0;i<n;i++){
        const ids=[];
        for(let j=0;j<3;j++){
          const k=96+50*i+12*j;
          ids.push(vertex(view.getFloat32(k,true),view.getFloat32(k+4,true),view.getFloat32(k+8,true)));
        }
        g.polygon(ids);
      }
    }else{
      const next=records(text);
      next(); // solid name
      for(let line=next();;line=next()){
        if(/^endsolid(?:\s|$)/i.test(line))break;
        if(!/^facet\s+normal\s/i.test(line)||!/^outer\s+loop$/i.test(next()))fail();
        const ids=[];
        for(let j=0;j<3;j++){
          const row=next().split(/\s+/);
          if(row.length!==4||row[0].toLowerCase()!=='vertex')fail();
          ids.push(vertex(number(row[1]),number(row[2]),number(row[3])));
        }
        if(next().toLowerCase()!=='endloop'||next().toLowerCase()!=='endfacet')fail();
        g.polygon(ids);
      }
      if(next())fail();
    }
    return g.finish('STL');
  }

  function parse(buffer){
    if(!(buffer instanceof ArrayBuffer))fail();
    if(!buffer.byteLength)fail('empty');
    checkLimit(buffer.byteLength,limits.bytes);
    const bytes=new Uint8Array(buffer),view=new DataView(buffer);
    // Keep the UTF-8 BOM in the byte stream so binary payload offsets stay exact.
    const i=bytes[0]===239&&bytes[1]===187&&bytes[2]===191?3:0;
    if(bytes[i]===112&&bytes[i+1]===108&&bytes[i+2]===121&&(bytes[i+3]===10||bytes[i+3]===13))return ply(bytes,view);
    // The arbitrary binary STL title can itself begin with "solid".
    if(bytes.length>=84&&84+50*view.getUint32(80,true)===bytes.length)return stl(view);
    if(bytes.includes(0))fail('format');
    const text=new TextDecoder().decode(bytes);
    return /^\s*solid(?:\s|$)/i.test(text)?stl(view,text):obj(text);
  }

  function bounds(xyz){
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let i=0;i<xyz.length;i+=3){
      x0=min(x0,xyz[i]);x1=max(x1,xyz[i]);
      y0=min(y0,xyz[i+1]);y1=max(y1,xyz[i+1]);
      z0=min(z0,xyz[i+2]);z1=max(z1,xyz[i+2]);
    }
    const extent=max(x1-x0,y1-y0,z1-z0);
    if(!Number.isFinite(extent)||extent<=0)fail('empty');
    return {x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,extent};
  }

  // Geometry is immutable during the preview. Reuse only while its owner is alive.
  const cache=new WeakMap();
  function prepare(mesh){
    if(cache.has(mesh))return cache.get(mesh);
    const {xyz,tri}=mesh,{x,y,z,extent}=bounds(xyz);
    const p=new Float32Array(xyz.length),normal=new Float32Array(xyz.length);
    for(let i=0;i<p.length;i+=3){
      p[i]=(xyz[i]-x)/extent;
      p[i+1]=(xyz[i+1]-y)/extent;
      p[i+2]=(xyz[i+2]-z)/extent;
    }
    for(let i=0;i<tri.length;i+=3){
      const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      for(let j=i;j<i+3;j++){
        const k=tri[j]*3;
        normal[k]+=nx;
        normal[k+1]+=ny;
        normal[k+2]+=nz;
      }
    }
    for(let i=0;i<normal.length;i+=3){
      const nx=normal[i],ny=normal[i+1],nz=normal[i+2];
      const length=sqrt(nx*nx+ny*ny+nz*nz)||1;
      normal[i]=nx/length;normal[i+1]=ny/length;normal[i+2]=nz/length;
    }
    const data={p,normal,screen:new Float32Array(p.length/3*4)};
    cache.set(mesh,data);
    return data;
  }

  function project(mesh,n,{yaw=0,pitch=0,roll=0,side=0,zoom=1,panX=0,panY=0}){
    const {p,normal,screen}=prepare(mesh);
    const rad=Math.PI/180;
    const ay=cos(yaw*rad),by=sin(yaw*rad),ax=cos(pitch*rad),bx=sin(pitch*rad);
    const ar=cos(roll*rad),br=sin(roll*rad),as=cos(side*rad),bs=sin(side*rad);
    // Y up, +Z toward the viewer. Apply side in the corrected coordinate system.
    function rotate(x,y,z){
      const u=ay*x+by*z,w=ay*z-by*x;
      const v=ax*y-bx*w,d=bx*y+ax*w;
      const r=ar*u+br*v;
      return [as*r+bs*d,ar*v-br*u,as*d-bs*r];
    }
    const [xx,yx,zx]=rotate(1,0,0),[xy,yy,zy]=rotate(0,1,0),[xz,yz,zz]=rotate(0,0,1);
    const scale=n*.90*zoom,cx=n*(.5+panX)-.5,cy=n*(.5+panY)-.5;
    for(let i=0,j=0;i<p.length;i+=3,j+=4){
      const x=p[i],y=p[i+1],z=p[i+2];
      screen[j]=cx+scale*(xx*x+xy*y+xz*z);
      screen[j+1]=cy-scale*(yx*x+yy*y+yz*z);
      screen[j+2]=scale*(zx*x+zy*y+zz*z);
      const u=normal[i],v=normal[i+1],w=normal[i+2];
      const nz=zx*u+zy*v+zz*w;
      // Two-sided lighting permits scans with reversed winding and partial surfaces.
      const sign=nz<0?-1:1;
      const nx=(xx*u+xy*v+xz*w)*sign,ny=(yx*u+yy*v+yz*w)*sign,f=abs(nz);
      const key=max(0,.14-.52*nx+.46*ny+.55*f);
      const fill=max(0,.78*nx+.25*ny+.37*f);
      const rim=(1-f)*(1-f);
      screen[j+3]=76+120*key+36*fill+28*rim+15*key*key;
    }
    return screen;
  }

  function faces(n,p,tri,depth,light,quick){
    // Limit projected overdraw too. A small file can repeat large, overlapping
    // triangles. Fall back to the bounded point preview instead of hanging.
    let budget=quick?6000000:24000000;
    let visible=false;
    for(let i=0;i<tri.length;i+=3){
      const a=4*tri[i],b=4*tri[i+1],c=4*tri[i+2];
      const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
      const x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(n-1,Math.floor(max(ax,bx,cx)));
      const y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(n-1,Math.floor(max(ay,by,cy)));
      if(x0>x1||y0>y1)continue;
      const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay;
      const area=ux*vy-uy*vx;
      if(abs(area)<1e-6)continue;
      budget-=(x1-x0+1)*(y1-y0+1);
      if(budget<0)return false;
      const du=vy/area,dv=-uy/area;
      const az=p[a+2],uz=p[b+2]-az,vz=p[c+2]-az;
      const la=p[a+3],lu=p[b+3]-la,lv=p[c+3]-la;
      for(let y=y0;y<=y1;y++){
        let u=((x0-ax)*vy-(y-ay)*vx)/area;
        let v=((y-ay)*ux-(x0-ax)*uy)/area;
        for(let k=y*n+x0,end=y*n+x1;k<=end;k++,u+=du,v+=dv){
          if(u<-.000001||v<-.000001||u+v>1.000001)continue;
          const z=az+u*uz+v*vz;
          if(z<=depth[k])continue;
          depth[k]=z;
          light[k]=la+u*lu+v*lv;
          visible=true;
        }
      }
    }
    return visible;
  }

  function dots(n,p,depth,light,zoom,quick){
    const stride=quick?max(1,Math.ceil(p.length/4/80000)):1;
    const r=min(4,max(1.08,n*.52*sqrt(4*stride/p.length)*sqrt(zoom)));
    for(let i=0;i<p.length;i+=4*stride){
      const a=p[i],b=p[i+1],z=p[i+2];
      const l=178+130*z/(n*zoom);
      for(let y=max(0,Math.ceil(b-r));y<=min(n-1,b+r);y++){
        for(let x=max(0,Math.ceil(a-r));x<=min(n-1,a+r);x++){
          const k=y*n+x,d=((x-a)*(x-a)+(y-b)*(y-b))/(r*r);
          if(d>1||z<=depth[k])continue;
          depth[k]=z;
          light[k]=l-22*d;
        }
      }
    }
  }

  function draw(canvas,mesh,view={}){
    const n=canvas.width,ctx=canvas.getContext('2d');
    const image=ctx.createImageData(n,n),pixels=image.data;
    const depth=new Float32Array(n*n).fill(-Infinity),light=new Float32Array(n*n);
    const p=project(mesh,n,view),{tri}=mesh;
    const points=view.points||!tri.length||(view.quick&&tri.length>360000)||
      !faces(n,p,tri,depth,light,view.quick);
    if(points){
      depth.fill(-Infinity);
      dots(n,p,depth,light,view.zoom||1,view.quick);
    }
    // Local depth differences soften the sockets and define the lip and nose folds.
    const d=max(1,Math.round(n*.012)),row=d*n;
    const offsets=[d,-d,row,-row,row+d,-row-d,row-d,-row+d];
    for(let k=0,j=0;k<depth.length;k++,j+=4){
      pixels[j+3]=255;
      if(depth[k]===-Infinity){
        pixels[j]=27;pixels[j+1]=38;pixels[j+2]=49;
        continue;
      }
      let l=light[k];
      if(!view.quick&&!points&&k>=row&&k<depth.length-row&&k%n>=d&&k%n<n-d){
        let shade=0;
        for(let q=0;q<offsets.length;q+=2){
          const a=depth[k+offsets[q]],b=depth[k+offsets[q+1]];
          shade+=min(1,max(0,((a+b)*.5-depth[k])/d));
        }
        l-=13*shade;
      }
      pixels[j]=points?l*.75:l*1.05;
      pixels[j+1]=l;
      pixels[j+2]=points?l*1.09+12:l*.91+8;
    }
    ctx.putImageData(image,0,0);
    // Row-major depth in screen pixels. The closest surface has the greatest
    // value and untouched background pixels remain at negative infinity.
    return depth;
  }
  window.ForgeScanMesh=Object.freeze({parse,draw,limits});
})();
