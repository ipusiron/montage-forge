// A shaped merino roll neck. Each ring runs from the front around the neck.
// The ribbing and seams use garment coordinates, so they turn with the head.
(() => {
  'use strict';
  const {sin, cos, abs, exp, PI, min, max} = Math;
  const bell = x => exp(-x*x);

  // Shoulder width, half-depth, height at side, dip in front, lift in back, ambient light.
  // The last rows return inside the neck to form the folded edge.
  const rings = [
    [2.34,1.18,3.35,.10,.02,.66],
    [2.27,1.17,4.36,.09,.02,.82],
    [2.21,1.14,5.04,.14,.04,.94],
    [2.16,1.09,5.39,.19,.05,.97],
    [2.08,1.04,5.60,.25,.06,.98],
    [1.99, .99,5.69,.29,.06,.98],
    [1.84, .94,5.77,.32,.06,.99],
    [1.60, .90,5.84,.32,.06,1.0],
    [1.34, .84,5.89,.29,.07,.98],
    [1.12, .79,5.93,.27,.08,.95],
    [ .95, .76,5.97,.25,.08,.93],
    [ .83, .73,6.02,.24,.08,.91],
    [ .75, .70,6.06,.24,.08,.88],
    [ .68, .68,6.09,.24,.08,.81],
    [ .64, .64,6.12,.25,.08,.64],
    [ .62, .63,6.14,.25,.08,.47],
    [ .664,.695,6.10,.25,.08,.72],
    [ .68, .712,6.13,.25,.08,.94],
    [ .68, .705,6.16,.25,.08,1.0],
    [ .66, .694,6.21,.25,.08,.98],
    [ .626,.67,6.27,.24,.08,.94],
    [ .598,.654,6.32,.22,.07,.98],
    [ .582,.638,6.35,.216,.07,1.0],
    [ .560,.610,6.36,.21,.07,.94],
    [ .524,.578,6.35,.21,.07,.78],
    [ .488,.546,6.32,.21,.07,.48],
    [ .32, .385,6.16,.21,.07,.35]
  ];

  function build({surface, CLOTH}) {
    const last = rings.length - 1;
    surface(144,last,CLOTH,(a,t)=>{
      const i = Math.round(t*last);
      const [w,d,h,dip,lift,ao] = rings[i];
      const f = cos(a), s = sin(a), front = max(0,f), back = max(0,-f);
      const u = min(a,2*PI-a);
      const roll = i>=16;
      const seam = .75 - .019*(i-7);
      const stitch = abs(min(u,PI-u)-seam);
      // Sleeve seams and several quiet folds where the knit meets the shoulder.
      const crease = .009*sin(5*a+.2*i) + .004*sin(8*a-.45*i);
      const tuck = bell((u-.61+(i-10)*.036)/.084) * bell((i-10)/4);
      const pleat = bell((u-1.23-(i-11)*.068)/.125) * bell((i-11)/4);
      const drape = bell((min(u,PI-u)-1.078+.048*(i-6))/.072)*bell((i-6)/3);
      const wave = roll ? .012*sin(7*a+.44*i)+.005*sin(13*a)+.019*cos(1.9*(i-17)+sin(3*a)-.8) :
        -.031*tuck-.035*pleat-.027*drape+.019*bell(stitch/.045)+.006*sin(11*a+i*.27);
      // The front meets the throat under the jaw. The nape is shallower.
      const nape = .234*back**2*min(1,max(0,(i-8)/12));
      const y = h-(dip+(roll ? .048 : 0))*front*front+(lift-.034)*back + crease +
        (roll ? .022*sin(2*a+.43*i)+.006*sin(9*a)+.011*sin(4*a+.63*i) : -.024*tuck-.021*pleat);
      const shade = ao*(1-.15*tuck-.18*pleat-.117*drape)*(1-.28*front**5*bell((i-22)/5));
      return [(w+wave)*s,y,.176+(d+wave-nape)*f,u,i,shade];
    });
  }

  function shade(u,row,light,spec,grain) {
    const collar = row>=15.5;
    const strand = u*(collar ? 97 : 178) + .28*sin(row*.59+u*8);
    const rib = .5+.5*cos(strand);
    const groove = (1-rib)**3;
    const seam = abs(min(u,PI-u)-(.75-.019*(row-7)));
    const edging = collar ? 0 : bell(seam/.027) - .82*bell((seam-.038)/.014);
    const wool = collar ? 1+.103*rib-.34*groove : 1-.085*groove+.20*edging;
    const thread = (collar ? 1.67 : 1) * sin(19*row+sin(strand)*2)*cos(strand);
    const value = (7+43*max(0,light)**1.56)*wool + .25*spec +
      (1.17*thread+grain*7.5)*min(1,light);
    return [.82*value,.933*value,1.02*value];
  }

  window.ForgeWardrobe=Object.freeze({build,shade});
})();
