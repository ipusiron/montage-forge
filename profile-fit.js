/* Match a side view to the nose and chin controls. Coordinates refer to
 * the original picture, with dir=1 facing screen right, -1 screen left. */
(() => {
  'use strict';
  const {abs,max,min,round}=Math;
  const keys=['eye','nose','mouth','chin','bottom'];

  function template(width,height,dir=1){
    const w=width-1,h=height-1,d=min(.38*h,.45*w);
    const at=(x,y)=>[w/2+dir*(.19*w+x*d),.45*h+y*d];
    return {eye:at(0,0),nose:at(.238,.325),mouth:at(.179,.55),
      chin:at(.089,.825),bottom:at(-.074,1)};
  }

  // Return the centre of a flat maximum in a section of the silhouette.
  function peak(edge,from,to){
    let x=-Infinity,first,last;
    for(let y=max(0,round(from));y<=min(edge.length-1,round(to));y++){
      if(edge[y]>x){x=edge[y];first=y}
      if(edge[y]===x)last=y;
    }
    return [x,(first+last)/2];
  }
  function fall(edge,from,to){
    let best=-Infinity,row;
    for(let y=max(0,round(from));y<=min(edge.length-2,round(to));y++){
      const drop=edge[y]-edge[y+1];
      if(drop>best){best=drop;row=y}
    }
    return [edge[row],row];
  }

  // Forge3D.draw at yaw=dir*90, pitch=0. Measure the visible lip and chin
  // rather than the inset sculpt handles. No picking buffer is necessary.
  function project({points:p,edge},dir=1){
    const line=Float64Array.from(edge,x=>dir*x),eye=p.eyes;
    const h=p.chin[1]-eye[1];
    const around=(key,lo,hi)=>peak(line,p[key][1]+lo*h,p[key][1]+hi*h);
    const screen=([x,y])=>[dir*(x+.5),y+.5];
    const nose=around('nose',-.09,.08),mouth=around('mouth',-.15,.065);
    const chin=around('chin',-.075,.09);
    const bottom=fall(line,chin[1],eye[1]+1.38*h);
    return {eye:[...eye],nose:screen(nose),mouth:screen(mouth),chin:screen(chin),bottom:screen(bottom)};
  }

  // Eye to lower edge, change in that length per height step, and eye
  // setback correction, in renderer units. Measured at 90° on each skull.
  const shapes=[
    [1.126,.017,0],[1.091,.022,-.003],[1.170,.011,.006],
    [1.130,.017,-.008],[1.114,.018,-.021],[1.134,.016,-.015]
  ];
  function fit(points,base,dir=1){
    if(![1,-1].includes(dir)||!Number.isInteger(base?.skull)||!shapes[base.skull]||
       !Number.isInteger(base.age)||base.age<0||base.age>4)return {};
    if(!keys.every(k=>Array.isArray(points?.[k])&&
        Number.isFinite(points[k][0])&&Number.isFinite(points[k][1])))return {};
    const [ex,ey]=points.eye;
    const [[nx,ny],[mx,my],[cx,cy],[bx,by]]=keys.slice(1).map(k=>[dir*(points[k][0]-ex),points[k][1]-ey]);
    if(!(ny>0&&ny<my&&my<cy&&cy<by&&nx>0&&my>.28*by&&my<.86*by&&
        abs(bx)<.75*by&&abs(mx)<1.2*my&&Math.hypot(nx,mx,cx,bx)<1.6*by))return {};

    const [height,delta,offset]=shapes[base.skull];
    const p={age:base.age,teeth:base.teeth,expression:base.expression};
    StudioAge.apply(p,base.ageYears);
    ForgeDentition.prepare(p,base);
    const h=height+delta*base.height-.266*p.growth+.75*(.00027*p.opening+p.jawDrop);
    const tip=.268+offset+.016*p.maturity-.065*p.growth+.0035*base.bridge;
    const lip=.201+offset+.004*base.lips-.047*p.growth;
    const jaw=.100+offset-.085*p.growth;
    // Solve for c=scale*cos(roll), s=scale*sin(roll):
    //   by*c + bx*s = h,  mx*c - my*s = mouth.
    const det=by*my+bx*mx;
    if(!(det>.3*by*my&&Number.isFinite(det)))return {};
    let best={},cost=Infinity;
    // Both controls also move the upper lip slightly. For each pair align
    // the eye and lip, using the lower edge for scale to allow an open jaw.
    for(let nose=-4;nose<=4;nose++)for(let chin=-4;chin<=4;chin++){
      const dn=nose*(nose<0?.0165:.034),dc=chin*(chin<0?.023:.0275);
      const mouth=lip+.26*dn+.075*dc;
      const c=(h*my+mouth*bx)/det, s=(h*mx-mouth*by)/det;
      const noseError=nx*c-ny*s-tip-dn;
      const chinError=cx*c-cy*s-jaw-dc;
      const error=noseError**2+chinError**2;
      if(error<cost){cost=error;best={nose,chin}}
    }
    return best;
  }

  // Work from the margin in front of the face. A continuous change in
  // colour or alpha gives a possible boundary, even for a dark silhouette.
  function outline({data,width:w,height:h},dir){
    const line=new Float64Array(h),run=max(2,round(.006*w));
    for(let y=0;y<h;y++){
      const start=4*(y*w+(dir===1?w-1:0)),a=data[start+3]/255;
      let count=0;
      for(let x=w-2,i=start-4*dir;x>=0;x--,i-=4*dir){
        const b=data[i+3]/255;
        const difference=max(255*abs(a-b),abs(a*data[start]-b*data[i]),
          abs(a*data[start+1]-b*data[i+1]),abs(a*data[start+2]-b*data[i+2]));
        count=difference>34?count+1:0;
        if(count===run){line[y]=x+run-1;break}
      }
    }
    const r=max(1,round(.003*h));
    return line.map((v,y)=>y<r||y>=h-r?v:line.slice(y-r,y+r+1).sort()[r]);
  }

  function estimate(imageData,dir=1){
    const {width:w,height:h}=imageData;
    const fallback=()=>({points:template(w,h,dir),automatic:false});
    if(min(w,h)<64||![1,-1].includes(dir)||imageData.data?.length!==4*w*h)return fallback();
    const line=outline(imageData,dir);
    let best=0,result;
    // Pair the nose peak with the break under the chin. Reject gaps,
    // clipped noses and flat or overly erratic stretches of contour.
    for(let b=round(.43*h);b<h-2;b++){
      const drop=line[b]-line[b+1];
      if(drop<.035*h)continue;
      for(let n=round(max(.23*h,b-.46*h));n<b-.10*h;n++){
        if(line[n]<line[n-1]||line[n]<=line[n+1])continue;
        const d=(b-n)/.675;
        const x=line[n],y=round(n-.325*d);
        if(y<.09*h||d>1.3*w||x<.32*d||x>w-.025*d)continue;
        if(peak(line,n-.10*d,n+.10*d)[0]>x)continue;
        const upper=x-line[round(n-.19*d)],lower=x-line[round(n+.13*d)];
        if(min(upper,lower)<.026*d||max(upper,lower)>.28*d)continue;
        const nose=peak(line,n-.06*d,n+.06*d);
        const mouth=peak(line,n+.145*d,n+.275*d);
        const chin=peak(line,b-.22*d,b-.081*d);
        const eye=[line[y]-.096*d,y];
        if(eye[0]<0||x-eye[0]<.13*d||x-eye[0]>.42*d||
           mouth[0]>x+.03*d||mouth[0]<x-.25*d||
           chin[0]<mouth[0]-.29*d||chin[0]>mouth[0]+.13*d||
           chin[0]<line[b]+.028*d||chin[0]>line[b]+.36*d||chin[0]>x+.01*d)continue;
        let jump=0;
        for(let i=y;i<b-1;i++)jump=max(jump,abs(line[i]-line[i+1]));
        if(jump>.057*d)continue;
        const score=min(.22,drop/d)+min(.07,upper/d)+min(.08,lower/d)
          -.27*abs(n/h-.59)-.23*abs((mouth[0]-chin[0])/d-.09);
        if(score>best){
          best=score;
          const at=([u,v])=>[dir===1?u:w-1-u,v];
          result={eye:at(eye),nose:at(nose),mouth:at(mouth),chin:at(chin),bottom:at([line[b],b])};
        }
      }
    }
    return best>.08?{points:result,automatic:true}:fallback();
  }
  window.ForgeProfileFit=Object.freeze({estimate,template,fit,project});
})();
