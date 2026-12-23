// Montage Forge · offline portrait finishes. Work on the visible surfaces
// of the actual model, including its freehand marks and transparent lenses.
(() => {
  'use strict';
  const {abs, min, max, floor, round, exp, sqrt, sin, cos, imul} = Math;
  const SKIN=0, EYE=1, FRAME=2, CLOTH=3, INNER=4, HAIR=5, METAL=6, ENAMEL=9;
  const sq = x => x*x;
  const sat = x => min(1,max(0,x));
  const bell = (x,y=0) => exp(-x*x-y*y);
  const mix = (a,b,t) => a+t*(b-a);

  // Fixed grain, independent of the camera history, the next random face
  // and the number of times the same design was previewed.
  const texture=new Float32Array(256*256);
  let seed=57921;
  for(let i=0;i<texture.length;i++){
    seed=(imul(seed,1664525)+1013904223)>>>0;
    texture[i]=seed/4294967296-.5;
  }
  function noise(x,y){
    const ix=floor(x),iy=floor(y),u=x-ix,v=y-iy;
    const a=ix&255,b=(ix+1)&255,c=(iy&255)<<8,d=((iy+1)&255)<<8;
    return mix(mix(texture[c+a],texture[c+b],u),mix(texture[d+a],texture[d+b],u),v);
  }

  // A separable running average with clamped borders. The radius is in
  // output pixels; a small portrait needs a correspondingly finer stroke.
  function blur(src,tmp,dst,n,r){
    const f=1/(2*r+1);
    for(let j=0;j<src.length;j+=n){
      let s=src[j]*(r+1);
      for(let i=1;i<=r;i++)s+=src[j+i];
      for(let i=0;i<n;i++){
        tmp[j+i]=s*f;
        s+=src[j+min(n-1,i+r+1)]-src[j+max(0,i-r)];
      }
    }
    for(let i=0;i<n;i++){
      let s=tmp[i]*(r+1);
      for(let j=1;j<=r;j++)s+=tmp[i+j*n];
      for(let j=0;j<n;j++){
        dst[j*n+i]=s*f;
        s+=tmp[min(n-1,j+r+1)*n+i]-tmp[max(0,j-r)*n+i];
      }
    }
  }

  // Soft shadow under the hairline, glasses, nose and chin. Sample
  // occluders in a cone around the light, in the same units as the head.
  function shadowMap({depth,material,N:n},{scale,lx,ly}){
    const out=new Float32Array(n*n), taps=[];
    const span=min(n*.16,.28*scale);
    for(let ring=1;ring<=6;ring++){
      const t=ring*ring/36;
      for(let ray=-2;ray<=2;ray++){
        const k=ray*.45;
        const dx=round((lx+k*ly)*span*t),dy=round((-ly+k*lx)*span*t);
        taps.push([dx,dx+dy*n,.009+t*span/scale*.73,(7-ring)/105]);
      }
    }
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const z=depth[i];
      if(z===-100 || material[i]!==SKIN)continue;
      let acc=0;
      for(let j=0;j<taps.length;j++){
        const tap=taps[j],p=i+tap[1];
        if(p<0 || p>=depth.length || x+tap[0]<0 || x+tap[0]>=n)continue;
        acc+=tap[3]*sat((depth[p]-z-tap[2])*16);
      }
      out[i]=acc;
    }
    return out;
  }

  // Use the visible strands, including wisps over skin or empty background.
  // The scalp texture only describes the undercoat, never the hairs over it.
  function hairStrokes({N:n,depth,material,samples,filaments},p,{axis:A,bias:B}={}){
    const ink=new Float32Array(n*n);
    if(!A || !B)return ink; // Bare skin or cropped stubble, with no long strokes.
    const hair=i=>depth[i]!==-100 && material[i]===HAIR;
    for(let i=n+1;i<ink.length-n-1;i++){
      if(!hair(i) || i%n===n-1 || !hair(i+1) || !hair(i+n))continue;
      // All three samples must be the undercoat. A strand can extend
      // beyond the mesh, where texture samples may be from a prior frame.
      if(filaments[i]!==-100 || filaments[i+1]!==-100 || filaments[i+n]!==-100)continue;
      const j=4*i,dx=samples[j+4]-samples[j],dy=samples[j+4*n]-samples[j];
      const norm=dx*dx+dy*dy;
      if(norm<.01||norm>9000)continue;
      A[i]=(dy*dy-dx*dx)/norm;
      B[i]=-2*dx*dy/norm;
    }
    const temp=new Float32Array(n*n),r=max(2,round(n/198));
    blur(A,temp,A,n,r);
    blur(B,temp,B,n,r);
    for(let i=0;i<ink.length;i++)if(hair(i)){
      // Empty or conflicting directions carry no information. In particular
      // atan2(0,0) must not turn a sparse temple into horizontal stripes.
      if(sq(A[i])+sq(B[i])<.008){A[i]=B[i]=0;continue;}
      const t=.5*Math.atan2(B[i],A[i]);
      A[i]=cos(t);
      B[i]=sin(t);
    }

    let state=84712;
    const random=()=>((state=(imul(state,1664525)+1013904223)>>>0)/4294967296);
    for(let trial=0;trial<n*65;trial++){
      const origin=floor(random()*ink.length);
      if(!hair(origin)||(!A[origin]&&!B[origin]))continue;
      const span=8+n*(.013+.066*random());
      const start=random()>.5?1:-1;
      const tint=1.58*(random()-.5);
      const end=2+random()*random()*n*(p.hair===2 ? .037 : .023);
      let x=origin%n,y=floor(origin/n),dx=A[origin]*start,dy=B[origin]*start;
      let over=0;
      const curl=(random()-.5)*.062;
      for(let k=0;k<span;k++){
        x+=dx;y+=dy;
        if(x<0||y<0||x>=n-1||y>=n-1)break;
        const X=floor(x),Y=floor(y),i=X+Y*n;
        if(hair(i)){
          if(!A[i]&&!B[i])break;
          const side=dx*A[i]+dy*B[i]<0?-1:1;
          dx=mix(dx,A[i]*side,.21);
          dy=mix(dy,B[i]*side,.21);
          over=0;
        }else{
          const drift=(dy<.33 || depth[i]===-100) ? .23 : 1;
          if(++over>end*drift || (depth[i]!==-100 && material[i]!==SKIN))break;
          dx-=curl*dy;
          dy+=curl*dx;
        }
        const a=x-X,b=y-Y;
        const alpha=(over?abs(tint)*1.57*(1-over/end):tint)*sin(Math.PI*k/span);
        ink[i]+=alpha*(1-a)*(1-b);
        ink[i+1]+=alpha*a*(1-b);
        ink[i+n]+=alpha*(1-a)*b;
        ink[i+n+1]+=alpha*a*b;
      }
    }
    return ink;
  }

  function photo(data,p,light){
    const {depth,material,img,samples,N:n}=data,pixels=img.data;
    const shadow=shadowMap(data,light),hair=hairStrokes(data,p,light.flow);
    const {lx,scale}=light, side=lx<0?1:-1;
    const r=max(2,round(scale*.028));
    const tips=[[38,29,24],[79,44,27],[149,111,71],[112,105,101]][p.hairColor];
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const j=i*4,z=depth[i],m=material[i];
      const X=x/n-.5,Y=y/n-.5;
      const mottling=4*noise(8*X,8*Y)+2*noise(24*X,24*Y);
      const wall=56+118*bell((X+.135*side)*1.8,(Y-.035)*1.52)+mottling;
      const a=pixels[j+3]/255;
      let R=pixels[j],G=pixels[j+1],B=pixels[j+2];
      if(z!==-100){
        const u=samples[j],v=samples[j+1],diffuse=samples[j+2],spec=samples[j+3];
        const key=sat(.52-X*side-.45*Y), shade=shadow[i];
        // Grazing light on the side facing away from the softbox.
        const near=x>r && x<n-r && y>r && y<n-r;
        const rim=near?sat((z-depth[i+r*side])*scale/r*.39-.19)*sat(.45+2*side*X):0;
        let k=.85+.34*key-.12*sq(2*Y),glow=0;
        if(m===SKIN){
          // Model-space fine and broad variations in colour and roughness.
          const ax=abs(u),jitter=texture[data.tex[i]&65535];
          const pigment=noise(21*u,19*v)+.57*noise(53*u,47*v);
          const relief=noise(104*u,112*v)+.57*jitter;
          const facial=sat((z+.056)*2.2);
          const flush=facial*(bell((ax-.416)/.235,(v-7.04)/.173)+.78*bell(ax/.19,(v-6.929)/.145));
          const lips=facial*bell(ax/.2,(v-6.586)/.075);
          const socket=facial*bell((ax-.311)/.212,(v-7.313)/.116);
          const brow=facial*bell((ax-.29)/.26,(v-7.526)/.15);
          const bounce=sat(1-diffuse);
          k*=.914+.11*diffuse+.04*pigment+.044*relief-.47*shade-.085*socket;
          glow=(spec*(.32+1.17*flush+.61*brow+1.12*lips)+sq(spec)*.038)*
                (1+.64*relief+.26*pigment)*(1-shade)*sat((G-18)/65);
          glow+=.62*rim*rim*(22+21*bounce);
          const scatter=(.122*bounce+.044*flush+.11*shade+.034*pigment);
          R=R*k*(1+.32*scatter)+glow+3*flush;
          G=G*k*(1-.35*scatter)+glow*.96;
          B=B*k*(1-.09*scatter)+glow*.95+4*bounce;
        }else if(m===HAIR){
          // The comb already shades the individual hairs. Sampling the
          // underlying scalp's specular term here would outline its seams.
          const fiber=hair[i]/sqrt(1+sq(hair[i]));
          const silk=bell((Y+.32)/.094,(X+.136*side)/.248);
          k*=.94+.108*fiber;
          glow=(.76+fiber*.6)*(15*silk+rim*19)+9*fiber;
          R=R*k+glow;
          G=G*k+glow*.97;
          B=B*k+glow*1.04;
        }else if(m===EYE){
          const radius=sqrt(u*u+v*v);
          // Softbox reflection and a darker outer ring of the iris.
          const iris=bell((radius-.058)/.009);
          const corner=bell((abs(u)-.118)/.027);
          const reflected=bell((u+.026*side)/.042,(v-.015)/.013);
          const catchlight=24*reflected+23*bell((u-.031*side)/.025,(v+.022)/.012);
          let lash=0,tear=0;
          for(let s=1;s<=max(2,scale*.033);s++){
            if(i>=s*n && (depth[i-s*n]===-100 || material[i-s*n]!==EYE))lash=max(lash,1-s/(scale*.036));
            if(i+s*n<depth.length && (depth[i+s*n]===-100 || material[i+s*n]!==EYE))tear=max(tear,1-s/(scale*.016));
          }
          k*=.94-.16*iris-.15*sat(v*30)-.25*lash;
          const gleam=catchlight+tear*(24+24*noise(49*u,75*v));
          R=R*k+gleam+5*corner;
          G=G*k+gleam-7*corner;
          B=B*k+gleam*1.11-4*corner;
        }else if(m===CLOTH){
          const knit=sin((x+y)*2.18)*cos((x-y)*1.622);
          k*=.82+.097*knit+.25*noise(26*X,5*Y)+.29*diffuse;
          R*=k;G*=k;B*=k;
        }else if(m===FRAME || m===METAL){
          glow=spec*1.14;
          R+=glow;G+=glow;B+=glow;
        }
        // Slightly cooler fill, and a rolled-off highlight response.
        const cool=.03+.054*(1-key);
        R=mix(R,G,cool+.069)-3;
        B=mix(B,G,.055)+4;
        G+=.01*(R-G)-1;
        R-=.0034*sq(max(0,R-204));
        G-=.0034*sq(max(0,G-204));
        B-=.0034*sq(max(0,B-204));
      }
      const veil=(z===-100 || m===SKIN) ? .57*sat(hair[i]) : 0;
      pixels[j]=mix(mix(wall*.954-6,R,a),tips[0],veil);
      pixels[j+1]=mix(mix(wall+5,G,a),tips[1],veil);
      pixels[j+2]=mix(mix(wall*1.018+12,B,a),tips[2],veil);
      pixels[j+3]=255;
    }

    // Gather the edge of the silhouette against the finished background.
    // Keep the eyes sharp and let the collar and the back of the head soften.
    const src=new Uint8ClampedArray(pixels);
    for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
      const i=y*n+x,j=i*4;
      const t=depth[i]===-100 ? .67 : material[i]===EYE ? .21 : .37+.39*sat(.75-depth[i]);
      const grain=texture[imul(i,3491)&65535]*4;
      for(let c=j;c<j+3;c++){
        const mean=(src[c-4]+src[c+4]+src[c-4*n]+src[c+4*n])*.25;
        pixels[c]=mix(src[c],mean,t)+grain;
      }
    }
  }

  function pencil(data,p,light){
    const {depth,material,img,N:n}=data,pixels=img.data;
    const tone=shadowMap(data,light),hair=hairStrokes(data,p,light.flow);
    const tmp=new Float32Array(tone.length),soft=new Float32Array(tone.length);
    const fine=new Float32Array(tone.length);
    const unit=max(.61,n/850);
    // Leave highlights nearly bare, with stronger pressure at folds and
    // contact shadows. Darker complexions still need room for modelling.
    const target=[185,159,124,88,201,173,143,104][p.tone];
    for(let i=0;i<tone.length;i++){
      const j=4*i,m=material[i];
      let v=.264*pixels[j]+.65*pixels[j+1]+.086*pixels[j+2];
      if(depth[i]!==-100){
        if(m===SKIN) v=mix(v,v*163/target,.67)*(1-.42*tone[i]);
        if(m===HAIR) v+=19;
      }
      tone[i]=1-sat(mix(222,v,pixels[j+3]/255)/222);
    }
    blur(tone,tmp,fine,n,max(1,round(1.15*unit)));
    blur(fine,tmp,soft,n,round(6.6*unit));
    // Two passes of rough, broken hatching. Their pressure changes with the
    // shading underneath. A broad noisy warp keeps the strokes off a grid.
    for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const j=i*4,X=x/unit,Y=y/unit;
      const fiber=texture[imul(i,737)&65535];
      const tooth=noise(X*.48,Y*.51);
      const paper=249+fiber*6+tooth*5+noise(X*.059,Y*.06)*4;
      const wobble=12*noise(.012*X,.01*Y)+1.35*noise(.074*X,.069*Y)+fiber*.61;
      const u=.791*X+.61*Y+wobble;
      const v=.791*Y-.61*X+.47*wobble;
      const slash=noise(u*.446,v*.021), cross=noise(v*.357,u*.029);
      const ink=sat((slash+.078+tooth*.18)*2.69);
      const hatch=ink+.73*sat((cross-.025+fiber*.09)*3.3);
      const base=fine[i], broad=soft[i];
      // Differences on two scales define a fine lead and a softer stroke.
      const line=max(0,base-broad-.016), hairline=max(0,tone[i]-base-.044);
      const edge=sat(3.06*line+1.73*hairline);
      const pressure=sat((.59*base+.23*broad+.18*tone[i]-.155)*1.31);
      const fill=pressure*(.694+.24*hatch+.27*fiber+.23*tooth);
      const stroke=edge*(.9+.34*tooth+.32*fiber+.29*slash);
      let mark=fill+(1-fill)*stroke;
      // Smudge the graphite on the face, keeping the local contrast of
      // cheek marks and the shape of each tooth even on the shaded side.
      if(depth[i]!==-100){
        const m=material[i];
        if(m===SKIN || m===EYE || m===ENAMEL || m===INNER){
          const detail=tone[i]-broad;
          const shade=m===ENAMEL ? .82*tone[i] : .79*pressure+.64*detail+.22*edge;
          mark=mix(mark,shade,m===SKIN ? .71 : .85);
        }
      }
      if(material[i]===CLOTH && depth[i]!==-100){
        const fade=sat((y/n-.867)*8);
        const slant=noise(.27*(X-.32*Y+wobble),.017*Y);
        mark*=1-fade*(.86-.35*ink-.11*cross-.39*slant);
      }
      if(depth[i]===-100)mark+=broad*.45*hatch;
      if(depth[i]!==-100 && material[i]===HAIR){
        const lead=hair[i]/sqrt(1+sq(hair[i]));
        mark=mix(mark,.96*tone[i]-.201*lead+.115*fiber,.73*(1-.62*edge));
      }else if(depth[i]===-100 || material[i]===SKIN){
        // Let fine graphite strokes fade into skin without speckling the
        // outline. Never overdraw the arms of glasses, the eyes or clothing.
        mark+=.39*sat(hair[i])*(1-mark);
      }
      const graphite=sat(mark);
      pixels[j]=mix(paper,30,graphite);
      pixels[j+1]=mix(paper-3,31,graphite);
      pixels[j+2]=mix(paper-10,34,graphite);
      pixels[j+3]=255;
    }
  }

  function draw(canvas,params,view,style){
    window.Forge3D.draw(canvas,params,{...view,pick:false,finish:style==='pencil'?pencil:photo});
  }
  // Share the exact same wrapping rules between individual prints and the
  // sheet. Each source or confidence note starts on a fresh line.
  function noteLines(ctx,note,width){
    const rows=[];
    ctx.font='26px sans-serif';
    for(const line of note){
      let current='';
      for(const word of line.match(/[a-zA-Z0-9’]+[.,!?)]*\s*|.[。、！？）]*/gu)||[]){
        if(current&&ctx.measureText(current+word).width>width){rows.push(current.trim());current=''}
        current+=word;
      }
      if(current)rows.push(current.trim());
    }
    return rows;
  }

  // Only one small render target is needed. The UI yields between tiles
  // so a cancelled sheet never has to finish the remaining portraits.
  function sheet(canvas,params,view,{angles,styles,note,credit}){
    const width=1800,edge=512,step=530,margin=36,left=192,top=176;
    const lower=top+step*2+edge;
    const ctx=canvas.getContext('2d');
    const rows=noteLines(ctx,note,width-2*margin);
    canvas.width=width;
    canvas.height=lower+76+36*rows.length;
    const frame=document.createElement('canvas');
    frame.width=frame.height=edge;
    const gold='#efbc7c',paper='#f5efe7';
    ctx.fillStyle='#17181a';
    ctx.fillRect(0,0,width,canvas.height);
    ctx.fillStyle=gold;
    ctx.font='bold 54px Georgia,serif';
    ctx.fillText('Montage Forge',margin,75);
    ctx.textAlign='right';
    ctx.font='bold 32px sans-serif';
    ctx.fillText(credit,width-margin,73);
    ctx.fillStyle='#525458';
    ctx.fillRect(margin,103,width-margin*2,2);
    ctx.fillRect(margin,lower+24,width-margin*2,2);
    ctx.textAlign='left';
    for(const [i,[yaw,label]] of angles.entries()){
      const angle=yaw+'°';
      ctx.font='bold 31px monospace';
      const angleWidth=ctx.measureText(angle).width;
      ctx.fillStyle=paper;
      ctx.font='bold 34px sans-serif';
      const x=left+step*i+(edge-ctx.measureText(label).width-angleWidth-20)/2;
      ctx.fillText(label,x,154);
      ctx.fillStyle=gold;
      ctx.font='bold 31px monospace';
      ctx.textAlign='right';
      ctx.fillText(angle,2*(left+step*i)+edge-x,154);
      ctx.textAlign='left';
    }
    for(const [i,[,label]] of styles.entries()){
      const y=top+step*i;
      ctx.fillStyle=gold;
      ctx.font='bold 33px sans-serif';
      ctx.fillText(label,margin,y+edge/2+11,left-margin-14);
      // The raw 3D pass is transparent. Give it the studio backdrop.
      for(const j of angles.keys()){
        const x=left+step*j;
        const wall=ctx.createRadialGradient(x+220,y+178,0,x+220,y+178,410);
        wall.addColorStop(0,'#697173');
        wall.addColorStop(1,'#262b30');
        ctx.fillStyle=wall;
        ctx.fillRect(x,y,edge,edge);
      }
    }
    ctx.fillStyle=paper;
    ctx.font='26px sans-serif';
    rows.forEach((s,i)=>ctx.fillText(s,margin,lower+70+i*36,width-margin*2));
    return (row,col)=>{
      const camera={...view,yaw:angles[col][0],pitch:0};
      const style=styles[row][0];
      if(style==='3d')window.Forge3D.draw(frame,params,camera);
      else draw(frame,params,camera,style);
      ctx.drawImage(frame,left+col*step,top+row*step);
    };
  }
  window.ForgeFinish=Object.freeze({draw,noteLines,sheet});
})();
