// Tinted layers in the skin's rest coordinates. They follow the mesh through
// facial edits and head turns. The studio and the two finishes share this pass.
(() => {
  'use strict';
  const {abs, exp, min, max, sin} = Math;
  const sq = x => x*x;
  const smooth = (a,b,x) => {
    const t = min(1,max(0,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  // Channel gains and a small amount of diffuse pigment. Preserve local
  // contrast and skin grain, even in low light or on a dark complexion.
  const lips = [null,
    [1.038,.922,1.026, 23,9,19], [1.062,.71,.65, 19,6,4],
    [1.01,.30,.40, 21,1,4], [.72,.32,.63, 23,2,11]
  ];
  const cheeks = [null,
    [1.08,.79,.70, 22,6,2], [1.06,.65,.86, 25,2,10],
    [.88,.66,.52, 24,8,1]
  ];
  const shadows = [null,
    [.57,.43,.39, 12,6,3], [.75,.42,.66, 22,5,14],
    [.27,.32,.45, 3,6,14]
  ];
  function tint(rgb, pigment, weight, light) {
    const scatter=weight*(.19+.81*light);
    rgb[0]+=weight*rgb[0]*(pigment[0]-1)+scatter*pigment[3];
    rgb[1]+=weight*rgb[1]*(pigment[1]-1)+scatter*pigment[4];
    rgb[2]+=weight*rgb[2]*(pigment[2]-1)+scatter*pigment[5];
  }

  // rgb is the caller's scratch buffer. No per-pixel arrays or screen offsets.
  function apply(p,u,y,z,lip,hair,light,pore,rgb) {
    const x=abs(u);
    if (p.lipTint && lip>0) {
      const seam=6.61+.002*Math.cos(x*44);
      const color=smooth(.01,.92,lip)*((p.lipTint===1?.59:.83)+.074*pore)*(1-.81*hair);
      tint(rgb,lips[p.lipTint],color,light);
      // Narrow, broken reflections along the moist lower lip.
      const gloss=light*color*(14+8*sin(u*291+sin(u*119))+9*pore)*
        exp(-sq((y-seam+.04-.30*x*x)/.009)-sq(x/.148));
      rgb[0]+=gloss; rgb[1]+=.94*gloss; rgb[2]+=.87*gloss;
      return;
    }
    if (p.blusher && y>6.77 && y<7.26 && x>.12 && x<.76) {
      const bronze=p.blusher===3;
      const dx=x-(bronze?.51:.435), dy=y-(bronze?6.966:7.022);
      const falloff=exp(-sq(dx/.185)-sq((dy-.35*dx)/.111));
      const coverage=falloff*smooth(.91,1.20,z)*smooth(.12,.23,x)*
        smooth(7.26,7.18,y)*smooth(6.77,6.85,y)*(1-hair)*(.39+.06*pore);
      tint(rgb,cheeks[p.blusher],coverage,light);
    }
    if (!(p.eyeLine || p.eyeShadow) || y<7.15 || y>7.52 || x<.105 || x>.587) return;
    // Fit the upper lash rim in the original head, then soften the pigment
    // into the crease and taper at both corners. Keep it off the brow hairs.
    const d=sq(x-.324);
    const rim=7.331-1.28*d-112*d*d;
    const outer=smooth(.30,.445,x);
    if (p.eyeShadow) {
      const smoky=p.eyeShadow===3;
      const lid=y-max(7.291,rim);
      const cloud=exp(-sq((lid-.047-.021*outer)/.073)-sq((x-.373)/.152));
      const lashShade=exp(-sq((lid-.018)/.037)-sq((x-.386)/.136));
      const under=exp(-sq((y-7.225-.71*sq(x-.31))/.027)-sq((x-.394)/.102));
      const pigment=min(1,(.73*cloud+.38*lashShade)*smooth(-.006,.018,lid)+
        (smoky?.51:.22)*under);
      const weight=pigment*smooth(.105,.196,x)*smooth(.587,.489,x)*
        smooth(7.508,7.409,y)*(1-.78*hair)*(.78+.103*pore);
      tint(rgb,shadows[p.eyeShadow],weight,light);
    }
    if (p.eyeLine && x>.185 && x<.535) {
      const wing=p.eyeLine===3;
      const tail=wing?smooth(.401,.458,x):0;
      const center=rim+tail*(7.305+.56*(x-.431)-rim);
      const width=(p.eyeLine===1?.009:.019)*(.51+.65*outer)*
        (wing?1-.93*smooth(.423,.516,x):1);
      const edge=abs(y-center-.57*width);
      const ink=smooth(width+.006,width*.45,edge)*smooth(.185,.258,x)*
        (wing?smooth(.52,.49,x):smooth(.448,.424,x))*(.90+.09*pore);
      rgb[0]+=ink*(14+13*light-rgb[0]);
      rgb[1]+=ink*(10+9*light-rgb[1]);
      rgb[2]+=ink*(11+9*light-rgb[2]);
    }
  }
  window.ForgeCosmetics={apply};
})();
