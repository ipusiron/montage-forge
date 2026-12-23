// Studio C • a wet cornea over a pigmented iris. Local coordinates are
// relative to the moving eye. Only the studio reflections follow the view.
(() => {
  'use strict';
  const {abs, max, min, sqrt, sin, cos, atan2, exp, PI} = Math;
  const sq = x => x*x;
  const smooth = (a,b,x) => {
    const t = max(0,min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  // Periodic strands have different widths and endpoints. Use a small
  // immutable lookup table to avoid new noise each time the face moves.
  const N=2048, mask=N-1;
  const wisps=new Float32Array(N), tubes=new Float32Array(N), knots=new Float32Array(N);
  for(let i=0;i<N;i++) {
    const t=i*2*PI/N;
    const a=t+.023*sin(9*t)+.007*cos(27*t)+.002*sin(137*t);
    wisps[i]=.38*sin(179*a)+.41*cos(113*a)+.21*sin(305*a);
    tubes[i]=.39*sin(37*a)+.35*cos(73*a)+.26*sin(17*a);
    knots[i]=.38*cos(47*a)+.26*cos(11*a)+.36*sin(28*a);
  }
  const at=(arr,x)=> {
    const n=Math.floor(x);
    return arr[n&mask]+(arr[(n+1)&mask]-arr[n&mask])*(x-n);
  };
  function shade(u,y,light,spec,irisColor,lx,ly,sy) {
    const x=abs(u), r=sqrt(x*x+y*y);
    // Warm sclera under a soft upper lid. The corners and waterline
    // receive a little reflected colour from the surrounding skin.
    const corner=smooth(.064,.133,x);
    const top=smooth(-.018,.052,y+.023*corner);
    const wet=smooth(.024,.054,-y+.024*corner);
    const lumen=(139+43*light)*(1-.53*top-.32*corner-.14*wet);
    const vessel=corner*sq(sq(cos(184*y+sin(74*u+53*y)*1.8+1.16*sin(103*u-49*y))));
    let R=lumen+9*corner+3*vessel;
    let G=lumen*(.967-.116*corner)-7*vessel;
    let B=lumen*(.945-.134*corner)+5*top-5*vessel;

    if(r<.071) {
      const theta=atan2(y,u)*N/(2*PI);
      const normal=r/.0618;
      const w=theta+sin(18*normal+.8*at(tubes,theta))*2.6+5*normal*at(knots,theta);
      const strand=at(wisps,w), tube=at(tubes,w), knot=at(knots,theta);
      const border=normal-.012*tube-.009*knot;
      const iris=1-smooth(.928,1.089,border);
      const pupil=smooth(.413,.49,normal+.01*tube);
      const wreath=normal-.616-.064*knot-.036*strand;
      const ridge=exp(-sq(wreath/.041));
      const crypt=exp(-sq((wreath+.047)/.05))*smooth(-.41,.52,tube);
      const copper=(1-smooth(-.06,.10,wreath))*pupil;
      const fiber=1+.19*strand+.17*tube+.119*knot+.25*ridge-.33*crypt;
      const limb=1-.78*smooth(.735,.979,border);
      const transmitted=(.708+.129*light-.41*top-.105*wet-.108*(y+u*lx)/.06);
      const chroma=pupil*limb*fiber*transmitted;
      const floor=10+6*smooth(.47,.91,normal);
      R+=iris*(floor+chroma*(irisColor[0]+12*copper)-R);
      G+=iris*(floor-1+chroma*(irisColor[1]+4*copper)-G);
      B+=iris*(floor+1+chroma*(irisColor[2]-5*copper)-B);
    }

    // Two panes of a softbox, curved slightly by the cornea. Keep the
    // reflected light on the near side as the sitter turns in the chair.
    const cx=lx*.038-sy*.055, cy=ly*.033;
    const dx=(u-cx)/(.0103-.002*abs(sy)), dy=(y-cy)/.0085;
    const k=dx+.093*dy*dy+.19*dy;
    const frame=smooth(1.23,.56,abs(k))*smooth(1.19,.45,abs(dy))*(.46+.54*smooth(.016,.175,abs(k+.14)));
    const sky=exp(-sq((u+.029*sy)/.046)-sq((y-.015)/.018));
    const lower=exp(-sq((u+.026*sy+.005)/.032)-sq((y+.04-2.1*u*u)/.006));
    const glint=exp(-sq((u-cx-.021)/.0028)-sq((y-cy+.007)/.0038));
    const reflection=125*frame+55*exp(-.54*(dx*dx+dy*dy))+59*glint;
    const haze=18*sky+9*lower+.377*spec;
    R+=reflection+.77*haze;
    G+=reflection+.93*haze;
    B+=reflection+1.14*haze;
    return [R,G,B];
  }
  window.ForgeIris=Object.freeze({shade});
})();
