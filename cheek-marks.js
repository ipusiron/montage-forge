/* Sample visible cheek skin in the current view. Only rest-space marks are saved. */
(function(lib){
  if(typeof module!=='undefined'&&module.exports)module.exports=lib;
  else window.ForgeCheeks=lib;
})(function(){
  'use strict';
  const shapes={mole:[0],pair:[0,0],trio:[0,0,0],scar:[1],both:[1,0]};
  const count=key=>key==='auto'?1:shapes[key].length;
  const xyz=({x,y,z})=>[x,y,z];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const cheek=p=>p&&Math.abs(p.x)>=.285&&Math.abs(p.x)<=.557&&p.y>=6.795&&p.y<=7.055&&p.z>1.1;
  function candidates({centers,width,skinAt,yaw}){
    const pool=[],step=Math.max(2,Math.floor(width/160)),r=Math.ceil(width*.108);
    centers.forEach(([x,y],side)=>{
      const sign=side?1:-1;
      if(Math.abs(yaw)>=42&&sign*yaw>0)return;
      for(let v=Math.max(0,Math.floor(y)-r);v<Math.min(width,y+r);v+=step){
        for(let u=Math.max(0,Math.floor(x)-r);u<Math.min(width,x+r);u+=step){
          const p=skinAt(u,v);
          if(cheek(p)&&p.x*sign>0)pool.push([u,v,p]);
        }
      }
    });
    return pool;
  }
  function scar([u,v,p],{skinAt,width,zoom},rnd){
    const theta=(.38+rnd()*.93)*(rnd()<.5?-1:1),dx=Math.cos(theta),dy=Math.sin(theta);
    const span=width*zoom*(.038+.038*rnd()),steps=Math.ceil(span/2);
    const bend=(rnd()-.5)*.24,phase=rnd()*Math.PI,points=[];
    let length=0;
    for(let i=0;i<=steps;i++){
      const t=i/steps,along=span*(t-.5);
      const across=span*(Math.sin(t*Math.PI)*bend+.024*Math.sin(t*7+phase));
      const q=skinAt(u+dx*along-dy*across,v+dy*along+dx*across);
      if(!cheek(q)||q.x*p.x<0)return null;
      const next=xyz(q);
      if(i){
        const d=dist(next,points.at(-1));
        if(d>.045)return null;
        length+=d;
      }
      points.push(next);
    }
    if(length<.075||length>.34)return null;
    const [x,y,z]=points[Math.floor(points.length/2)];
    return {type:1,x,y,z,path:points,size:3+Math.floor(rnd()*3),angle:Math.round(theta*180/Math.PI),
      color:2,strength:6+Math.floor(rnd()*4)};
  }
  function mole([,,p],rnd){
    const size=rnd();
    return {type:0,...p,size:size<.15?1:size<.85?2:3,angle:0,
      color:rnd()<.74?0:1,strength:7+Math.floor(rnd()*4)};
  }
  // Keep clear of the full stroke, not just its midpoint.
  function occupied(spot){
    const radius=spot.path ? .022 : spot.type===0 ? .024+spot.size*.004 : .024+spot.size*.014;
    return {points:spot.path||[xyz(spot)],radius};
  }
  function overlaps(a,b){
    const d=a.radius+b.radius;
    return a.points.some(p=>b.points.some(q=>dist(p,q)<d));
  }
  function generate(recipe,frame,kept,previous,slots,rnd=Math.random){
    if(slots<count(recipe))return null;
    const choose=a=>a[Math.floor(rnd()*a.length)];
    if(recipe==='auto')recipe=choose(Object.keys(shapes).filter(key=>count(key)<=slots));
    const pool=candidates(frame);
    const fixed=kept.map(occupied);
    if(frame.preset)fixed.push(occupied(frame.preset));
    // Each run is atomic. A crowded or obscured cheek must not lose existing work.
    const batch=[],centers=[];
    const padding=frame.width/(frame.displayWidth||frame.width)*(frame.displayWidth<300?15:20);
    for(const type of shapes[recipe]){
      let placed=false;
      for(let tries=0;tries<180&&pool.length;tries++){
        const anchor=choose(pool);
        // Prefer separate screen targets for this roll, especially on small phones.
        // Ease this preference if only a narrow strip of skin is visible.
        if(tries<60&&centers.some(([x,y])=>Math.hypot(x-anchor[0],y-anchor[1])<padding))continue;
        const spot=type?scar(anchor,frame,rnd):mole(anchor,rnd);
        if(!spot)continue;
        const zone=occupied(spot);
        if(fixed.some(other=>overlaps(zone,other)))continue;
        if(tries<80&&previous.some(other=>dist(xyz(other),xyz(spot))<.06))continue;
        centers.push(anchor);batch.push(spot);fixed.push(zone);placed=true;break;
      }
      if(!placed)return null;
    }
    return batch;
  }
  return {count,generate};
}());
