// Starting handles for a single, close, front-facing portrait. No image or
// intermediate measurements survive the call. Left/right refer to the picture.
(() => {
  'use strict';
  const {abs, min, max, round} = Math;
  const clamp = (v, lo, hi) => min(hi, max(lo, v));

  // Coordinates relative to the midpoint of the eyes, in units of eye spacing.
  function guide(x, y, d) {
    const at = (u,v) => [x+u*d, y+v*d];
    return {
      le:at(-.5,0), re:at(.5,0), lc:at(-1.16,.4), rc:at(1.16,.4),
      ln:at(-.29,.69), rn:at(.29,.69), lm:at(-.4,1.12), rm:at(.4,1.12),
      lj:at(-.8,1.47), rj:at(.8,1.47), chin:at(0,1.82)
    };
  }
  function template(width,height) {
    const w = width-1, h = height-1;
    return guide(w/2,h*.46,min(w*.28,h*.22));
  }

  // Box-filter once. Summed areas keep the cost of a patch independent of size.
  function sample({data,width,height}, w, h) {
    const stride = w+1;
    const light = new Float64Array(stride*(h+1)), red = new Float64Array(light.length);
    for (let y=0; y<h; y++) {
      const y0=round(y*height/h), y1=round((y+1)*height/h);
      let row=0, color=0;
      for (let x=0; x<w; x++) {
        const x0=round(x*width/w), x1=round((x+1)*width/w);
        let sum=0, tint=0;
        for (let j=y0; j<y1; j++) {
          for (let i=4*(j*width+x0); i<4*(j*width+x1); i+=4) {
            const a=data[i+3]/255;
            sum+=(.3*data[i]+.6*data[i+1]+.1*data[i+2])*a+128*(1-a);
            tint+=(data[i]-data[i+1])*a;
          }
        }
        const n=(x1-x0)*(y1-y0), k=(y+1)*stride+x+1;
        row+=sum/n;
        color+=tint/n;
        light[k]=light[k-stride]+row;
        red[k]=red[k-stride]+color;
      }
    }
    return (x,y,rx,ry,channel=false) => {
      const l=clamp(round(x-rx),0,w-1), r=clamp(round(x+rx),l+1,w);
      const t=clamp(round(y-ry),0,h-1), b=clamp(round(y+ry),t+1,h);
      const buf=channel?red:light;
      return (buf[b*stride+r]+buf[t*stride+l]-buf[t*stride+r]-buf[b*stride+l])/((r-l)*(b-t));
    };
  }

  // Seek small dark patches between lighter patches. Keep a bounded number of
  // local peaks per scale to avoid pairing every pixel on a textured background.
  function eyes(avg,w,h,d) {
    const step=max(1,round(d*.032)), peaks=[];
    for (let y=round(.15*h); y<h-1.54*d; y+=step) {
      for (let x=round(.43*d); x<w-.43*d; x+=step) {
        const core=avg(x,y,d*.033,d*.033);
        const a=avg(x-.105*d,y,d*.036,d*.033)-core;
        const b=avg(x+.105*d,y,d*.036,d*.033)-core;
        if (min(a,b)<7) continue;
        const cheek=avg(x,y+.24*d,.16*d,.08*d);
        const contrast=cheek-core;
        if (cheek<35 || contrast<4) continue;
        const upper=avg(x,y-.14*d,.07*d,.06*d)-core;
        const white=avg(x,y+.24*d,.16*d,.08*d,true)-avg(x,y,.15*d,.04*d,true);
        const score=min(100,min(a,b))+.2*min(90,max(a,b))+.4*min(75,contrast)
          +.25*clamp(upper,-30,45)+1.2*clamp(white,-35,50);
        peaks.push({x,y,score});
      }
    }
    peaks.sort((a,b)=>b.score-a.score);
    const best=[];
    for (const p of peaks) {
      if (best.some(q=>abs(q.x-p.x)<.16*d && abs(q.y-p.y)<.11*d)) continue;
      best.push(p);
      if (best.length===48) break;
    }
    return best;
  }

  // Test the strip under the nose and the lip line separately. Narrow dark
  // lines and a change in red-green contrast both support a mouth candidate.
  function stripe(avg,x,y,d,lip) {
    const rx=(lip ? .28 : .21)*d, dy=(lip ? .145 : .115)*d, ry=.04*d;
    const value=(v,color=false)=>avg(x,v,rx,ry,color);
    let best={score:0, y:y+(lip ? 1.12 : .69)*d};
    for(let v=y+(lip ? .88 : .49)*d;v<=y+(lip ? 1.37 : .88)*d;v++) {
      const mid=value(v), a=value(v-dy)-mid, b=value(v+dy)-mid;
      const tint=lip?value(v,true)-(value(v-dy,true)+value(v+dy,true))/2:0;
      const score=.65*min(a,b)+.35*max(a,b)+.65*max(0,tint);
      if(score>best.score) best={score,y:v};
    }
    return best;
  }

  function locate(avg,w,h) {
    let best=null;
    for(let scale=max(16,min(w,h)*.115);scale<=min(.42*w,.46*h);scale*=1.18) {
      const peaks=eyes(avg,w,h,scale);
      for (const left of peaks) for (const right of peaks) {
        const d=right.x-left.x;
        if (d<.90*scale || d>1.10*scale || abs(right.y-left.y)>.10*d) continue;
        const x=(left.x+right.x)/2, y=(left.y+right.y)/2;
        if (x<d || x>w-d || y+1.58*d>h || y>.64*h) continue;
        const nose=stripe(avg,x,y,d,false), mouth=stripe(avg,x,y,d,true);
        if (nose.score<6 || mouth.score<10 || mouth.y-nose.y<.24*d || mouth.y+.45*d>=h) continue;
        const eye=min(left.score,right.score)+.4*max(left.score,right.score);
        const score=eye+min(50,nose.score)+min(60,mouth.score)
          -55*abs(x/w-.5)-30*abs(y/h-.46)-30*abs((mouth.y-y)/d-1.12);
        if(score>120 && (!best || score>best.score)) best={x,y,d,left,right,mouth,nose,score};
      }
    }
    return best;
  }

  // Reject clipped, heavily textured or striped patches at either cheek.
  function usable(avg,{x,y,d}) {
    for (const side of [-1,1]) {
      const u=x+side*.61*d, v=y+.48*d;
      const mean=avg(u,v,.22*d,.26*d);
      if (mean<35 || mean>235) return false;
      let deviation=0, detail=0;
      for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) {
        const a=u+i*.05*d, b=v+j*.06*d, local=avg(a,b,.5,.5);
        deviation+=abs(local-mean);
        detail+=abs(local-avg(a,b,1.5,1.5));
      }
      if (deviation/81>32 || detail/81>11) return false;
    }
    return true;
  }

  function refine(avg,{x,y,d,left,right,mouth,nose}) {
    const p={le:[left.x,left.y], re:[right.x,right.y]};
    // Strong edges close to the guide take precedence. Weak edges leave the
    // handle in its default position, especially near ears, hair and clothing.
    function edge(center,range,read) {
      let result=center, best=9;
      for(let v=center-range*d;v<=center+range*d;v++) {
        const score=abs(read(v-.04*d)-read(v+.04*d))-70*abs(v-center)/d;
        if (score>best) {result=v;best=score;}
      }
      return .7*result+.3*center;
    }
    const chin=edge(mouth.y+.70*d,.22,v=>avg(x,v,.17*d,.035*d));
    p.chin=[x,chin];
    const jaw=(chin+mouth.y)/2;
    // Balance eye spacing against the eye-to-mouth distance, so a wide or
    // narrow pair of eyes does not scale all horizontal measurements equally.
    const span=.55*d+.45*(mouth.y-y)/1.12;
    for (const side of [-1,1]) {
      const key=side<0?'l':'r';
      const contour=(u,v,range)=>[edge(x+side*u*span,range,t=>avg(t,v,.035*d,.07*d)),v];
      p[key+'c']=contour(1.14,y+.4*d,.14);
      p[key+'j']=contour(.76,jaw,.18);
      p[key+'n']=contour(.30,nose.y-.055*d,.055);
      p[key+'m']=contour(.40,mouth.y,.11);
    }
    return p;
  }

  function estimate(imageData) {
    const {width,height}=imageData;
    const fallback=()=>({points:template(width,height),automatic:false});
    const scale=min(1,280/max(width,height));
    const w=round(width*scale), h=round(height*scale);
    if(min(w,h)<48) return fallback();
    const avg=sample(imageData,w,h);
    const face=locate(avg,w,h);
    if(!face || !usable(avg,face)) return fallback();
    const points=refine(avg,face);
    for(const point of Object.values(points)) {
      point[0]=clamp(point[0]*width/w,0,width-1);
      point[1]=clamp(point[1]*height/h,0,height-1);
    }
    return {points,automatic:true};
  }

  window.ForgePhotoEstimate=Object.freeze({estimate,template});
})();
