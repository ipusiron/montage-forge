// A neutral albedo sample in the rest coordinates of the hm08 skin.
// The eyelid aperture, mouth interior, nostril cavities, ears, hair and eyes
// have their own geometry and don't pick up the reference's eyes or shadows.
(() => {
'use strict';
const {max,min,abs,exp,sin}=Math;
const ramp=(a,b,t)=>{const s=min(1,max(0,(t-a)/(b-a)));return s*s*(3-2*s)};
const sq=x=>x*x, gauss=(u,v)=>exp(-u*u-v*v);
let diffuse;
const picture=new Image();
const ready=new Promise((resolve,reject)=>{
  picture.addEventListener('load',()=>{
    const source=document.createElement('canvas');
    source.width=source.height=1254;
    const ctx=source.getContext('2d');
    ctx.drawImage(picture,0,0);
    diffuse=ctx.getImageData(0,0,1254,1254).data;
    resolve();
  });
  picture.addEventListener('error',()=>reject(new Error('Skin texture unavailable')));
  picture.src=window.StudioTexture;
});
function sample(u,y,z,p,base,out){
  const a=abs(u);
  if(!diffuse||a>.711||y<6.16||y>8.105||z<.81)return;
  const eye=ramp(.263,.153,abs(a-.308))*ramp(.204,.113,abs(y-7.283));
  const bridge=gauss(u/.178,(y-6.9)/.31);
  const muzzle=ramp(.373,.217,a)*ramp(.214,.108,abs(y-6.61));
  const eyebrow=ramp(.325,.156,abs(a-.34))*ramp(.103,.055,abs(y-7.469));
  // Landmarks measured on the synthetic material. Coordinates stay attached
  // to the unmodified mesh when nose depth, lids, jaw or expression change.
  const shift=ramp(7.34,6.91,y);
  let X=629+shift*9+(474+shift*13+5*muzzle)*u;
  let Y=561+(7.284-y)*(y>7.284?485:500+32*ramp(7.03,6.611,y));
  Y+=bridge*(.021-abs(a-.098))*49;
  Y+=eyebrow*((y-7.478)*p.brows*39+p.browTilt*(a-.327)*26);
  const dy=y-7.285, outer=(a-.308)/.16;
  if(eye){
    const hood=max(.0,1-outer*outer);
    // Exclude iris pixels, leave the follicles along the eyelids.
    const inner=561+(dy>0?-34:35)*hood+max(0,-outer)*20;
    Y+=((dy>0?min(Y,inner-2):max(Y,inner+1))-Y)*eye;
  }
  if(muzzle)Y+=muzzle*(3.3*sin(38*a)*a+2.2);
  const x0=Math.floor(X), y0=Math.floor(Y), ix=(y0*1254+x0)*4;
  const dx=X-x0,vy=Y-y0;
  const du=(1-dx)*(1-vy),dv=dx*(1-vy),dw=(1-dx)*vy,dt=dx*vy;
  const R=diffuse[ix]*du+diffuse[ix+4]*dv+diffuse[ix+5016]*dw+diffuse[ix+5020]*dt;
  const G=diffuse[ix+1]*du+diffuse[ix+5]*dv+diffuse[ix+5017]*dw+diffuse[ix+5021]*dt;
  const B=diffuse[ix+2]*du+diffuse[ix+6]*dv+diffuse[ix+5018]*dw+diffuse[ix+5022]*dt;
  let w=ramp(.701,.51,a)*ramp(6.16,6.325,y)*ramp(8.083,7.896,y)*ramp(.825,1.183,z);
  w*=1-eye*gauss((a-.308)/.157,dy/.041);
  w*=1-.94*gauss((a-.098)/.061,(y-6.841)/.037);
  w*=1-.86*muzzle*gauss(a/.25,(y-6.611)/.018);
  w*=.82+.16*eyebrow;
  if(p.growth) w*=1-p.growth*(.36+.48*ramp(7.04,6.72,y)+.17*eyebrow);
  if(!p.browGrey) w*=1-.54*ramp(.46,1.36,p.maturity)*eyebrow;
  if(p.browGrey>1||p.hairColor===2||p.hairColor===3)w*=1-.72*eyebrow;
  if(p.texture===2)w*=.56;
  if(p.texture===0)w*=.79;
  // Blend the color variation relative to the reference skin rather than
  // baking in a second face tone or the illumination of the reference.
  const shade=.99+.039*gauss(u/.242,(y-7.678)/.246);
  out[0]+=w*(max(.16,R/(214*shade))-out[0]);
  out[1]+=w*(max(.115,G/(157*shade))-out[1]);
  out[2]+=w*(max(.1,B/(127*shade))-out[2]);
}
window.StudioMaterial=Object.freeze({ready,sample});
})();
