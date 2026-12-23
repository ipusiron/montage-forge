// Tooth numbers run left to right on a front-facing portrait, then the lower arch.
// One model supplies the examination crop, the normal pose and all camera angles.
window.ForgeDentition=(()=>{
  'use strict';
  const {cos,sin,abs,min,max,sign}=Math;
  const ramp=(a,b,n)=>{const t=max(0,min(1,(n-a)/(b-a)));return t*t*(3-2*t)};
  function prepare(p,input){
    p.opening=Number.isInteger(input.mouthOpen)&&input.mouthOpen>=0 ?
      min(100,input.mouthOpen) : p.teeth?35:p.expression===3?25:0;
    p.crowns=Array.from({length:12},(_,i)=>input.dental?.[i]||0);
    if(p.teeth>=2&&p.teeth<=5)p.crowns[2+p.teeth%2]=Math.floor(p.teeth/2);
    p.jawDrop=.030*ramp(34,100,p.opening);
  }
  function build(p,surface,ENAMEL,upturn,grin,scowl){
    if(!p.opening)return;
    const width=1+.059*p.mouth+.063*grin-.034*scowl;
    const power=v=>sign(v)*abs(v)**.425;
    for(const side of [-1,1])for(const top of [true,false]){
      let edge=top&&p.teeth===6?.015:.0008;
      for(let j=0;j<3;j++){
        const index=(top?0:6)+(side<0?2-j:3+j);
        const entry=p.crowns[index], kind=entry%10, alignment=Math.floor(entry/10);
        const span=top?[.084,.068,.060][j]:[.065,.068,.067][j];
        const center=edge+span*.5;
        edge+=span+.001;
        if(kind===2)continue;
        const fang=alignment===4, tipped=alignment===3;
        const offset=alignment===1?.012:alignment===2?-.026:fang?.015:0;
        surface(24,15,ENAMEL,(a,t)=>{
          const h=min(1,max(0,(t*15-1)/13));
          const q=t===0||t===1?0:.83+.17*ramp(0,.14,h)-.14*ramp(.65,1,h);
          const dx=power(cos(a))*q, dz=power(sin(a))*q;
          const X=side*(center+dx*span*.5+(tipped?.018*(.66-h):0));
          const chip=kind===1?.037*ramp(.32,-.87,dx)*(1-h)**2:0;
          const arc=.007*dx*dx+(j===2?.012*abs(dx):0)+(tipped?.009*dx:0);
          const profile=(fang?.013-.027*ramp(.92,0,abs(dx))*(1-h):0)+chip+arc;
          const Y=top?.113*h-.015+(j===1?.007:0)+profile:-.131*h-.039-profile-p.jawDrop;
          // Curve the lower crowns behind the jaw as they approach the gum.
          // Otherwise a broad open mouth can expose the root through the skin.
          const inset=top?0:.011+(.077+.046*ramp(.08,.2,abs(X)))*ramp(.43,1,h);
          const Z=1.466-1.82*X*X+.024*dz-inset+offset+(tipped?.009*dx:0);
          return [X*width-.0055*p.asym,6.61+Y-.019*p.height+
            .004*upturn*ramp(0,.247,abs(X))-.004*p.asym*X/.245,Z,X,(top?1:-1)*(kind*2+h+.01),
            1-.41*abs(dx)**6-.075*j-.18*h];
        },top===(side>0));
      }
    }
  }
  return Object.freeze({prepare,build});
})();
