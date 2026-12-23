// Artistic age controls for the same fictional head in both renderers.
// These curves are art direction, not measurements or predictions.
(() => {
  'use strict';
  const {abs, exp, min, max} = Math;
  const legacy = [28,18,40,55,75]; // v5 IDs are not chronological.
  const knots = [
    // years, maturity, childhood proportions, default greying
    [5,  -.58, 1,    0],
    [12, -.49, .59,  0],
    [18, -.38, .09,  0],
    [22, -.23, 0,    0],
    [28, 0,    0,    0],
    [40, .32,  0, .084],
    [55, .65,  0, .372],
    [75, 1,    0, .734],
    [90, 1.36, 0, 1.4]
  ];
  function group(years){
    return legacy.reduce((best,y,i)=>abs(y-years)<abs(legacy[best]-years)?i:best,0);
  }
  function apply(p,value){
    const years=Number.isInteger(value)?max(5,min(90,value)):legacy[p.age];
    const i=knots.findIndex((k,i)=>i>0 && k[0]>=years);
    const a=knots[i-1], b=knots[i], f=(years-a[0])/(b[0]-a[0]);
    const at=k=>f===1?b[k]:a[k]+f*(b[k]-a[k]);
    p.ageYears=years;
    p.maturity=at(1);
    p.growth=at(2);
    p.grey=at(3);
  }
  function ramp(a,b,n){
    const v=max(0,min(1,(n-a)/(b-a)));
    return v*v*(3-2*v);
  }
  const bell=x=>exp(-x*x);
  // Work in object space so the eye, lids, hair, frames and teeth move with
  // their attachment points, including when seen from the side.
  function young(p,X,Y,Z,x,y,z){
    const t=p.growth, u=abs(x), front=ramp(.48,1.29,z);
    const lower=(7.24-y)*ramp(7.53,7.07,y), neck=ramp(6.72,6.25,y)*ramp(5.89,6.34,y)*ramp(.97,.62,z);
    const eye=bell((y-7.285)/.185)*ramp(.02,.22,u)*ramp(.64,.43,u)*front;
    const cheek=bell((y-6.94)/.323)*bell((u-.46)/.29)*ramp(.47,1.22,z);
    const chin=ramp(6.86,6.23,y)*ramp(5.60,6.13,y)*front;
    const nose=bell((y-7.03)/.302)*bell(x/.175)*ramp(1.3,1.63,z);
    const plane=front*ramp(6.16,6.52,y);
    const center=.308+.017*p.eyes;
    X+=t*(x*(-.025*cheek-.093*chin+.052*ramp(.36,1.03,z)*bell((y-6.62)/.18)-.11*neck-.14*nose-.115*plane*bell((y-6.62)/.15))+
          Math.sign(x)*(.123*(u-center)+.004)*eye);
    Y+=t*(-.084*ramp(7.94,8.8,y)+(.194*lower-.072*bell((y-7.38)/.687))*ramp(5.58,6.11,y)*(.54+.46*front)
          +.26*eye*(y-7.285)+.011*nose);
    Z+=t*(-.009*cheek-.071*nose-.088*chin-.02*plane*bell((y-6.56)/.31)+.052*ramp(.46,1.03,z)*bell((u-.43)/.28)*bell((y-6.63)/.31)+
          .03*front*bell((y-7.87)/.31)-.016*front*bell((y-7.49)/.11));
    return [X,Y,Z];
  }
  window.StudioAge=Object.freeze({group,apply,young});
})();
