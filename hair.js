// Procedural hair for Montage Forge. Geometry and strand texture stay fixed as the camera moves.
(() => {
  'use strict';
  const {abs, sin, cos, min, max, PI, exp, hypot} = Math;
  const tau = 2*PI;
  const sat = x => min(1,max(0,x));
  const sq = x => x*x;
  const bell = x => exp(-x*x);
  const mix = (a,b,t) => a + (b-a)*t;
  function ramp(a,b,x) {
    const t = sat((x-a)/(b-a));
    return t*t*(3-2*t);
  }
  function unit(x,y,z) {
    const m = hypot(x,y,z) || 1;
    return [x/m,y/m,z/m];
  }
  function cubic(a,b,c,d,t) {
    const s = 1-t;
    return a.map((x,i) => s*s*s*x + 3*t*s*s*b[i] + 3*t*t*s*c[i] + t*t*t*d[i]);
  }
  function randomSource(seed) {
    return () => {
      seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Sample periodic noise relative to the width of a lock, independent of screen pixels.
  const fibers = new Float32Array(8192), grey = new Float32Array(8192);
  const noise = randomSource(3579);
  for (let i = 0; i < fibers.length; i++) {
    const a = i*tau/8192;
    const phase = a + .006*cos(63*a) + .003*sin(151*a);
    fibers[i] = .092*cos(phase*49) + .085*sin(a*108) + .112*sin(phase*319) +
      .073*sin(phase*578) + .053*sin(phase*965) + .118*(noise()-.5);
    grey[i] = sat(.55+.135*sin(phase*19)+.173*cos(phase*67)+.103*sin(a*244)+.155*sin(phase*594)+.31*(noise()-.5));
  }
  const colors = [
    [42,35,32,1.21], [93,56,38,1.12], [173,133,81,1.04], [133,135,136,1.01]
  ];
  // Low and high frequencies along the original strands separate locks,
  // small clusters and single silver hairs. The map never uses screen pixels.
  const frost = new Float32Array(8192);
  for(let i=0;i<frost.length;i++){
    const t=i*tau/8192;
    frost[i]=.53*(grey[i]-.55)+.105*sin(31*t+sin(t*16))+.103*sin(t*152)+.065*cos(t*541);
  }
  function whitening(style,cut,idx,x,y,z) {
    let amount;
    if(style===2) amount=.14;
    else if(style===3) amount=.5;
    else if(style===4) amount=.82;
    else if(style===5) amount=1.25;
    else if(style===6) {
      // Coarse waves follow the locks: across a short cut, downward on
      // straight sides and around the part on longer hair. Break symmetry.
      const a=Math.atan2(x*1.3,z-.55);
      const drift=.051*sin(3.4*y+z*3.2)+.019*sin(6*x-7.1*y+z*5.7);
      const across=cut===0 ? (y-.18*x+.7*x*x)*1.76+ramp(1.5,.1,z)*3.29 :
        cut===2 ? a+.11*sin(y*4+x) :
        mix(a,Math.sign(x)*Math.atan2(max(0,y-7.52),z-.55),ramp(7.42,8.32,y));
      const k=across+drift;
      const field=.44*sin(k*6+1.4)+.23*cos(k*14+z)+.12*sin(k*19+3*y)+.12*sin(8.9*x-6*y+5*z);
      amount=.345+.49*field;
    }else if(style===7){
      const fringe=abs(x)+.021*sin(14*y+8*z)-.032*x;
      const side=ramp(.47,.745,fringe)*ramp(.04,.83,z)*ramp(8.27,7.64,y)*
        (cut===3?ramp(.72,1.29,z+.18):ramp(6.32,7.26,y));
      amount=.016+.79*side;
    }else{
      // Follow the shape of the swept forelock, bangs or long part.
      let strand;
      if(cut===6||cut===8){
        // Follow the arc from the part towards the side of the face.
        const d=x+(cut===8?.12:0);
        strand=bell((y-8.102-.19*d+1.234*d*d)/.118)*ramp(.095,-.038,d);
        if(cut===8&&x<-.51)strand=max(strand,bell((x+.731-.059*sin(y*7))/.096)*ramp(7.84,7.417,y));
      }else if(cut>=4){
        strand=bell((x+.222)/.088);
      }else if(cut===0){
        const center=8.03-.251*x-.617*x*x;
        strand=bell((y-center)/.094)*ramp(-.84,-.598,x)*ramp(.348,.165,x);
      }else if(cut===2){
        const center=-.223+.185*sq(y-7.6)-.079*sin((y-7.64)*3.5);
        strand=bell((x-center)/.093)*ramp(8.66,8.47,y);
      }else{
        const center=8.05+.27*x-1.3*x*x;
        strand=bell((y-center)/.133)*ramp(-.822,-.59,x)*ramp(.089,-.058,x);
      }
      if(cut===3 && x<-.5){
        const curl=bell((x+.719-.029*sin(y*6))/.124)*ramp(7.59,7.242,y)*ramp(.81,1.178,z);
        strand=max(strand,curl);
      }
      amount=.011+.918*strand*ramp(.78,1.21,z);
    }
    // Soft transitions keep adjacent dark hairs visible inside the patch.
    return (style===8?.638:1)*ramp(.138,.862,amount+1.18*frost[idx]);
  }
  function silverAt(p,idx,x,y){
    const temple=ramp(.1,.84,p.grey)*ramp(.42,.73,abs(x))*ramp(8.36,7.61,y);
    return min(1,p.grey*grey[idx]+.19*temple);
  }
  function shade(u,v,light,spec,grain,p,x,y,z) {
    const color = colors[p.hairColor] || colors[0];
    const idx=u & 8191, strand = fibers[idx];
    // Greying happens in groups of strands. Keep dark roots visible through
    // the silver; blonder hair changes in hue even when its value is similar.
    const style=p.hairGrey||0;
    const silver=style===0?silverAt(p,idx,x,y):style===1?0:whitening(style,p.hair,idx,x,y,z);
    const l = (.21 + .79*light)*v*(1+.752*strand+grain*.039);
    const sheen = (1.7+spec*1.075)*(.69+1.01*strand)*v*color[3];
    if(style>=2){
      const shine=silver*(.11-.04*strand);
      return [6+mix(color[0],207,silver)*l+sheen+shine*37,
              6+mix(color[1],207,silver)*l+sheen+shine*43,
              7+mix(color[2],206,silver)*l+sheen+shine*61];
    }
    return [6+mix(color[0],196,silver)*l+sheen,6+mix(color[1],195,silver)*l+sheen,
            7+mix(color[2],189,silver)*l+sheen];
  }

  // Geometry depends only on the haircut. Reuse the same strands when a facial
  // control or hair colour changes, even if the head's vertex count changes.
  const cuts = new Map();
  // Radial sections of the undecorated head, measured at 0.1 height steps
  // from the nape up. Ignore the ear and fade into the actual skin below.
  const scalpRings = [
    [900,910,880,820,650,630,760,700,628],
    [930,920,900,820,650,659,763,706,641],
    [960,930,920,820,690,688,767,720,664],
    [990,930,925,850,749,718,782,739,690],
    [980,935,960,879,792,752,802,770,727],
    [978,940,976,913,837,788,824,809,776],
    [993,937,982,928,876,828,852,853,832],
    [960,940,973,936,899,875,883,894,877],
    [940,940,975,934,914,909,915,929,910],
    [925,929,977,924,922,937,942,944,918],
    [944,937,969,922,930,952,955,954,924],
    [954,945,962,930,939,964,961,958,923],
    [948,939,951,936,948,965,961,954,919],
    [923,919,933,935,942,947,955,944,906],
    [891,893,908,921,925,927,944,921,889],
    [847,850,867,889,898,904,925,882,846],
    [789,793,821,846,844,852,860,836,804],
    [721,723,757,783,778,779,805,745,724],
    [628,630,667,694,689,696,699,658,636],
    [484,487,531,556,560,590,534,492,494],
    [238,232,265,321,263,255,284,274,271],
    [0,0,0,0,0,0,0,0,0]
  ];
  function radius(a,y) {
    const u=min(7.9999,abs(a)*8/PI), i=u|0;
    const v=min(20.9999,max(0,(y-6.461)*10)),j=v|0;
    const lo=scalpRings[j],hi=scalpRings[j+1];
    return .001*mix(mix(lo[i],lo[i+1],u-i),mix(hi[i],hi[i+1],u-i),v-j);
  }
  function line(a){
    const w=abs(a);
    return 7.922+.012*sin(8*a)+.007*sin(19*a)+.008*cos(33*a)
      +.053*bell((w-.59)/.24)-.276*ramp(.57,.955,w)-.148*ramp(.86,1.15,w)
      -.288*ramp(1.021,1.299,w)+.231*ramp(1.352,1.635,w)
      -.249*ramp(1.677,2.02,w)-.551*ramp(1.946,2.497,w)-.056*ramp(2.251,3.02,w);
  }
  function margin(a){
    return .102+.119*ramp(.601,1.17,abs(a))+.081*ramp(1.31,2.5,abs(a));
  }
  function rootPoint(a,y,h){
    const r=radius(a,y);
    return [(.79*r+h)*sin(a),y,.555+(1.025*r+h)*cos(a)];
  }
  function crown(a,t,extra=0){
    const foot=line(a)+margin(a);
    const y=mix(foot,8.561,sin(t*PI*.5));
    const w=abs(a), fill=ramp(0,.39,t);
    const volume=(.046+.053*ramp(7.53,8.2,y)+.013*sin(4*a)*sin(PI*t))*fill;
    const h=-.017+.021*ramp(.05,.34,t)+volume*(1-.45*ramp(1.41,2.85,w))+extra;
    const [x,,z]=rootPoint(a,y,h*ramp(1,.78,t));
    return [x,y+.086*ramp(7.79,8.47,y)*fill,z];
  }
  function crop(surface,HAIR){
    surface(128,25,HAIR,(theta,t)=>{
      const a=theta>PI?theta-tau:theta;
      const fall=sat(1-25*t), v=max(0,(25*t-1)/24);
      const [x,y,z]=crown(a,v,-.051*fall);
      const flow=a-.165*y+.095*sin(3*y+3*a);
      return [x,y+.043*fall,z,flow*8192/tau,.68+.095*cos(11*a)+.12*fall,.74];
    });
    if(!cuts.has(0))cuts.set(0,{groom:shortCut()});
  }
  function roots(p,x,y,z,age,light,pore,rgb){
    const a=Math.atan2(x/.79,(z-.555)/1.025),w=abs(a);
    const distance=y-line(a)-age*ramp(1.04,1.43,z)*(.11+.074*bell((abs(x)-.413)/.19));
    if(distance<-.20)return;
    // Grazing light and short stubble in the fade. Keep the actual ear uncovered.
    if(abs(x)>.748 && z>.255&&z<.635&&y<7.421)return;
    const side=ramp(.64,1.26,w);
    const density=ramp(-.055-.053*side,margin(a)+.066*side,distance+.038*pore);
    const white=p.hairGrey<2?(p.hairGrey===1?0:.5*p.grey):whitening(p.hairGrey,p.hair,(1436*a)&8191,x,y,z);
    const tone=colors[p.hairColor],ink=(.173+.39*light)*(1+.41*pore);
    // The buzz cut is stubble on the actual deformed scalp, so there is no
    // separate shell that could float above the skin or intersect the ears.
    let cover=density;
    if(p.hair===4){
      const seed=Math.round(x*173)*479+Math.round(y*182)*1391+Math.round(z*179)*853;
      cover*=sat(.79+.211*pore+.39*fibers[seed&8191]);
    }
    for(let i=0;i<3;i++)rgb[i]+=cover*(mix(tone[i],179,white)*ink+6-rgb[i]);
    return cover;
  }
  // Keep follicles in head coordinates. A strand has a stable pigment, a
  // direction at each station and an independent, tapering subpixel width.
  function groomer(seed){
    const rand=randomSource(seed), j=r=>(2*rand()-1)*r;
    const points=[], strands=[];
    function add(path,n,diameter,tone,rough=.143,base=1){
      const first=points.length/4;
      const phase=rand()*tau,wave=rand()*.0026;
      for(let k=0;k<=n;k++){
        const t=k/n,[x,y,z]=path(t);
        const w=diameter*(.7+.30*sin(t*PI))*mix(base,1,ramp(0,.55,t))*(1-.98*ramp(.66,1,t));
        const jitter=wave*sin(10*t+phase);
        points.push(x+jitter,y+.67*jitter,z-jitter,w);
      }
      strands.push(first,n,tone,j(rough),rand()*8192|0);
    }
    // Several hairs grow along each curved guide. Neighbours share the sweep
    // but not the exact end point, twist, brightness, or distance from the scalp.
    function cluster(path,n,width,number,diameter,tone,frizz=.03,base=1){
      const guide=[];
      for(let k=0;k<=n;k++){
        const [x,y,z]=path(k/n);
        const normal=unit(x*1.52,max(-.25,y-7.48),z-.55);
        guide.push({p:[x,y,z],normal});
      }
      for(let k=0;k<=n;k++){
        const {normal:[x,y,z]}=guide[k],l=guide[max(0,k-1)].p,r=guide[min(n,k+1)].p;
        const u=r[0]-l[0],v=r[1]-l[1],w=r[2]-l[2];
        guide[k].side=unit(v*z-w*y,w*x-u*z,u*y-v*x);
      }
      const roll=j(.42);
      for(let h=0;h<number;h++){
        const u=j(.98),offset=width*u,lean=j(.55),a=rand()*tau,b=j(1.1);
        const fly=.63*rand()+.42*(1-u*u)+(rand()<.041?.93:0);
        const lift=frizz*fly;
        const shade=tone*(1+j(.37))*(1-.18*u*u);
        const w=diameter*(.68+.64*rand())*(1-.42*ramp(.82,1.55,fly));
        add(t=>{
          const k=Math.round(t*n), {p,normal,side}=guide[k];
          const tip=ramp(.6,1,t);
          const q=offset+width*(.168*sin(6.1*t+a)+lean*t*t+.45*b*tip);
          const up=lift*sin(t*PI)*(.87+.34*sin(7*t+a))+q*roll+.004*b;
          // Stagger the stations along each lock. At the silhouette, the
          // turns no longer coincide and the fine tips separate gradually.
          const travel=b*(.42*sin(t*PI)+.87*tip);
          const forward=travel>0 && k<n;
          const near=guide[forward ? k+1 : max(0,k-1)].p;
          const step=forward?travel:-travel;
          return p.map((c,i)=>c+normal[i]*up+side[i]*q+step*(near[i]-c));
        },n,w,shade,.13,base);
      }
    }
    return {add,cluster,rand,j,finish:()=>({points:new Float32Array(points),strands:new Float32Array(strands)})};
  }
  function growSides({cluster,rand,j},fade=false){
    // Follow the skull behind the ears. A taper exposes more skin at the nape.
    for(const side of [-1,1]){
      for(let i=0;i<1810;i++){
        const a=side*mix(.77,PI,(i+rand())/1810);
        const f=rand(), taper=.014+f*.32;
        const y=line(a)+taper-.073+j(.063);
        const length=.066+rand()*.078+f*.163;
        const dir=side*(.014+rand()*.083+f*.077);
        const h=.002+rand()*.015;
        // Shorter and finer at the ear and nape. Stagger the sweep in small
        // groups and let the scalp show through between the tapered ends.
        const tip=fade ? 1-ramp(.01,.42,f) : 0;
        const bend=fade ? .033*sin(15*a+3*f)+.013*cos(26*a-2*f) : 0;
        cluster(t=>rootPoint(a+dir*t+bend*t*(2-t),y+t*length+.026*tip,
          h*(.61+1.68*t)+.009*sin(t*PI)-.009*ramp(.31,0,t)),
          3,.009+rand()*.012,4,.00185*(1-.57*tip),.98+j(.25),.007,.025);
      }
    }
  }
  function shortCut(){
    const fibres=groomer(73843);
    const {add,cluster,rand,j,finish}=fibres;
    growSides(fibres,true);

    // Longer locks curve out from the crown and flatten at the temples.
    // The offset part and the irregular sweep avoid mirror symmetry.
    for(const side of [-1,1]){
      for(let i=0;i<422;i++){
        const u=(i+rand())/422,a=side*mix(.66,PI,u);
        const start=.017+rand()*.152;
        const end=.61+rand()*.325;
        const wave=j(.081), drift=side*(.164+.194*rand())*(1-ramp(1.89,3.14,abs(a)));
        const loft=.017+rand()*.052+.028*ramp(.69,1.31,abs(a))*ramp(2.29,1.54,abs(a));
        const b=rand()*tau;
        cluster(t=>{
          const v=mix(start,end,t), angle=a+drift*t+.089*sin(5*t+b)*sin(PI*t)+wave+.128*sin(a*4-2*t)*t;
          const [x,y,z]=crown(angle,min(1,v));
          const lift=loft*sin(PI*t)*(.86+.19*cos(6*t+b))+.005-.045*ramp(.24,0,t);
          const [nx,ny,nz]=unit(x*1.5,max(-.18,y-7.52),z-.55);
          return [x+nx*lift,y+ny*lift,z+nz*lift];
        },11,.015+rand()*.034,10,.0039,.94+j(.199),.018,.12);
      }
    }
    // Fine roots across the forehead turn into a swept, off-centre quiff.
    for(let i=0;i<426;i++){
      const a=mix(-.919,.851,(i+rand())/426), side=a>.504+j(.024)?1:-1;
      const part=ramp(.71,.446,a),wave=.38*bell((a-.283)/.718);
      const startY=line(a)+j(.028)-.007+rand()*.086;
      const [x,y,z]=rootPoint(a,startY,-.023);
      const sweep=side<0?min(.63+x,.593+.282*part+j(.135)):min(.628-x,.389+j(.086));
      const rise=.413+wave+.078*ramp(-1.08,-.44,a)+j(.108)-.209*ramp(.31,.622,a)-.097*ramp(.46,.685,abs(a));
      const k=.045+j(.08), turn=j(.084);
      const P=[x,y,z], A=[x+side*.13+turn,y+rise*.58,z+.058+j(.077)];
      const B=[x+side*.613*sweep,y+1.207*rise,z-.315+j(.157)];
      const T=[x+side*sweep*.988,y+rise*.095+j(.117),z-.809+j(.166)];
      cluster(t=>{
        const pt=cubic(P,A,B,T,t);
        pt[0]+=k*sin(t*PI)*cos(t*4.57)-.097*sin(t*PI)*ramp(.62,.32,a)*ramp(-.63,-.226,a);
        return pt;
      },18,.017+rand()*.022,10,.0031,.994+j(.229),.028,.06);
    }
    // A broken part carries the front sweep into the crown, with a few
    // wisps escaping before the ends settle just above the ear.
    for(let i=0;i<210;i++){
      const f=(i+rand())/210,h=rand()*.082;
      const from=[.323+j(.061),8.056+.359*f+j(.081),1.342-.512*f+j(.064)];
      const b=[.098-.187*f+j(.121),8.691+.105*f+h,1.56-.815*f+j(.057)];
      const c=[-.733+j(.088),8.745+h-.204*f,1.364-.786*f+j(.067)];
      const end=[-.697+j(.04),7.711+.202*f+j(.101),.477-.193*f+j(.124)];
      const phase=rand()*tau, bend=j(.052);
      cluster(t=>{
        const q=cubic(from,b,c,end,t);
        q[1]+=bend*sin(7*t+phase)*sin(t*PI);
        return q;
      },21,.011+rand()*.021,8,.0032,.979+j(.184),.024,.21);
    }
    // Continue the direction of the part down to the short side.
    for(let i=0;i<158;i++){
      const f=(i+rand())/158;
      const from=[.249+j(.069),8.053+.329*f+j(.07),1.302-.54*f+j(.06)];
      const b=[.466+j(.07),8.471+.146*f+j(.093),1.399-.735*f+j(.067)];
      const c=[.72+j(.042),8.269+j(.1),.978-.89*f+j(.091)];
      const end=[.67+j(.026),7.646+.287*f+j(.097),.621-.24*f+j(.095)];
      cluster(t=>cubic(from,b,c,end,t),17,.013+rand()*.024,8,.00302,.94+j(.193),.019,.182);
    }
    // Secondary wisps bend across the parted mass; swirls track the head
    // rather than the screen, including when the crown is viewed from above.
    for(let i=0;i<185;i++){
      const f=rand(),h=rand();
      const a=.32-.806*f+j(.053);
      const [x,y,z]=rootPoint(a,line(a)+j(.044)+.021,-.013);
      const b=[x-.014+j(.141),8.597-.112*f+.129*h,1.635-.137*f+j(.077)];
      const c=[-.556-.201*f+j(.069),8.785-.289*f+.068*h,1.236-.294*f+j(.113)];
      const end=[-.67+j(.06),7.741+j(.226),.491+j(.17)];
      const freq=rand()*6, bend=j(.079);
      cluster(t=>{
        const q=cubic([x,y,z],b,c,end,t);
        q[0]+=bend*sin(9*t+freq)*sin(t*PI);
        q[1]+=.05*sin(6*t+freq)*sin(t*PI);
        return q;
      },20,.008+rand()*.026,6,.0026,1+j(.26),.027,.09);
    }
    for(let i=0;i<52;i++){
      const a=rand(), f=a*.516, z=j(.061);
      const start=[.203+j(.092)-f,8.142+j(.112),1.282+z];
      const lift=[.217+j(.139)-f*.6,8.748-.2*f+j(.12),1.595+z-.23*f];
      const curl=[-.654+j(.112),8.372-.21*f+j(.187),1.477-.445*f+z];
      const end=[-.72+j(.076),7.746-.091*f+j(.143),.769+z*2];
      const shift=rand()*tau;
      cluster(t=>{
        const v=cubic(start,lift,curl,end,t);
        v[1]+=.047*sin(8*t+shift)*sin(PI*t);
        return v;
      },21,.018+rand()*.036,9,.00291,.997+j(.22),.021,.46);
    }
    // A few finer ends curl back towards the brow.
    for(let i=0;i<22;i++){
      const f=rand();
      const start=[.169+j(.09),8.299+j(.093),1.274+j(.069)];
      const lift=[-.046+j(.069),8.822-.386*f+j(.099),1.58+j(.064)];
      const curl=[-.618-.071*f+j(.089),8.367-.218*f+j(.15),1.486+j(.041)];
      const end=[-.607+.149*f+j(.066),7.787+.134*f+j(.154),1.074+.197*f+j(.061)];
      cluster(t=>cubic(start,lift,curl,end,t),24,.011+rand()*.033,7,.00236,1.08+j(.207),.018,.65);
    }
    for(let i=0;i<71;i++){
      const a=rand(),f=.23+a*.262;
      const wave=j(.068);
      const path=[[f,8.053+j(.071),1.265+j(.084)],
        [.18+j(.09),8.37+j(.079),1.369+j(.091)],
        [-.132+j(.068),8.57+j(.052),1.145+j(.191)],
        [-.55+j(.097),8.384+j(.107),.897+j(.118)],
        [-.806+j(.065),7.822+j(.118),.518+j(.143)]];
      cluster(t=>{
        const q=spline(path,t);
        q[2]+=wave*sin(t*PI*3);
        return q;
      },19,.009+rand()*.02,7,.00296,.965+j(.246),.015,.041);
    }
    // Fine, isolated hairs on the transition to bare skin.
    for(let i=0;i<1672;i++){
      const a=mix(-1.225,1.225,rand()),h=.042+rand()*.154, from=line(a)+j(.052)-.019;
      const drift=(a>.52?1:-1)*(.072+j(.052))+.022*cos(15*a);
      add(t=>rootPoint(a+drift*t*(.55+.45*t),from+(h+.051)*t,
        -.013+.019*sin(t*PI)+.014*t),5,.0008+rand()*.0008,.93+j(.22),.11,.07);
    }
    return finish();
  }
  // Project the filaments through the same camera and depth test as the face.
  // The roll-off is across each hair, not across a solid ribbon of polygons.
  function comb(data,model,view){
    const {p}=model, cut=cuts.get(p.hair);
    if(!cut?.groom)return;
    const {N,depth,img,material}=data, pixels=img.data;
    const {HAIR}=view;
    const {cx,cy,scale,sy,ca,st,ct,lx,ly,lz,shine,key,fill,kicker,quick}=view;
    const {points,strands}=cut.groom;
    // Hair follows skull and age. Reuse deformed curves while the camera
    // rotates or the light changes. The key does not depend on hair colour.
    const fit=p.skull*128+p.ageYears;
    const stride=quick?13:N<300?7:N<500?2:1;
    const layout=quick && cut.fit!==fit ? (cut.preview??={}) : cut;
    if(layout.fit!==fit){
      const v=layout.placed??=points.slice();
      // While scrubbing, move only the sampled strands. The final frame
      // always uses the complete groom and its separate position buffer.
      for(let f=0;f<strands.length;f+=layout===cut?5:5*stride){
        const end=4*(strands[f]+strands[f+1]);
        for(let i=4*strands[f];i<=end;i+=4){
          const xyz=model.deform(points[i],points[i+1],points[i+2],HAIR);
          v[i]=xyz[0];v[i+1]=xyz[1];v[i+2]=xyz[2];
        }
      }
      layout.fit=fit;
    }
    const verts=layout.placed;
    const tone=colors[p.hairColor], style=p.hairGrey;
    const partedFront=p.hair===6||p.hair===8;
    const pigmentAt=p.hair===2?.884:p.hair===3?.552:partedFront?.41:p.hair===7?.573:0;
    const half=1/Math.sqrt(2+2*lz);
    const weight=stride===1?1:Math.sqrt(stride)*1.09;
    const buffer=data.filaments||(data.filaments=new Float32Array(N*N));
    buffer.fill(-100);
    // Reuse the two stroke buffers that the finish would allocate anyway.
    // A double angle is indifferent to whether a strand points up or down.
    const {flow}=view;
    const axis=flow && (flow.axis=new Float32Array(N*N));
    const bias=flow && (flow.bias=new Float32Array(N*N));
    let R,G,B,tx,ty;
    // Two adjacent pixels share the coverage of a fine strand. Keep the
    // depth of the opaque surface separate until all strands have been drawn.
    function pixel(k,z,density){
      if(density<=.012||z<depth[k]-.006||z<buffer[k]-.014)return;
      const i=4*k;
      const a=pixels[i+3]/255;
      const alpha=min(.96,density), opacity=a+alpha*(1-a);
      const f=alpha/opacity;
      pixels[i]+=(R-pixels[i])*f;
      pixels[i+1]+=(G-pixels[i+1])*f;
      pixels[i+2]+=(B-pixels[i+2])*f;
      pixels[i+3]=255*opacity;
      if(alpha>.16)buffer[k]=max(buffer[k],z);
      if(flow){
        axis[k]+=(tx-axis[k])*f;
        bias[k]+=(ty-bias[k])*f;
      }
    }
    for(let f=0;f<strands.length;f+=stride*5){
      let i=strands[f]*4, n=strands[f+1];
      const toneVar=strands[f+2], tilt=strands[f+3], idx=strands[f+4];
      const x=verts[i], y=verts[i+1]-7.21,z=verts[i+2]-.58;
      let X=ca*x+sy*z, Y=ct*y-st*(ca*z-sy*x), Z=st*y+ct*(ca*z-sy*x);
      // Identify locks over the brow and at each temple by their path. Their
      // roots can all lie on the same part even when the tips are far apart.
      const pigment=i+4*Math.round(n*pigmentAt);
      let silver;
      if(style<2)silver=style===1?0:silverAt(p,idx,verts[pigment],verts[pigment+1]);
      else if(style===8&&p.hair!==0){
        // On waves the short forelock crosses the longer locks at the part.
        // Follow its inner arc, keeping the underlying waves dark at the root.
        const threshold=p.hair===3?-.651:p.hair===8?-.368:p.hair===6?-.521:-.213;
        const streak=bell((verts[pigment]-threshold)/(p.hair===3?.067:.083))*ramp(1.04,1.298,verts[pigment+2]);
        silver=ramp(.16,.901,.931*streak+1.41*frost[idx])*(.55+.338*grey[idx]);
      }else silver=whitening(style,p.hair,idx,verts[pigment],verts[pigment+1],verts[pigment+2]);
      const cr=mix(tone[0],184,silver),cg=mix(tone[1],185,silver),cb=mix(tone[2],189,silver);
      const width=scale*weight;
      let priorR,priorG,priorB;
      for(let k=1;k<=n;k++){
        i+=4;
        const x=verts[i],y=verts[i+1]-7.21,z=verts[i+2]-.58,side=ca*z-sy*x;
        const X1=ca*x+sy*z,Y1=ct*y-st*side,Z1=st*y+ct*side;
        const dx=X1-X, dy=Y1-Y,dz=Z1-Z;
        const u=cx+X*scale,v=cy-Y*scale,dep=Z;
        X=X1;Y=Y1;Z=Z1;

        // Skip fully off-screen segments and a small region behind the skull.
        if((u<0&&cx+X*scale<0)||(u>=N&&cx+X*scale>=N)||
           (v<0&&cy-Y*scale<0)||(v>=N&&cy-Y*scale>=N))continue;
        if(max(dep,Z)<-.38 && abs(X)<.46 && Y>.09 && Y<.86)continue;
        const nx=X*1.56,ny=Y-.28*ct,nz=Z-.28*st;
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.0001);
        const facing=sat((nx*lx+ny*ly+nz*lz)*norm+.12);
        const rim=sat((nx*(lx<0?.88:-.88)+ny*.33-nz*.29)*norm);
        const inv=1/Math.sqrt(dx*dx+dy*dy+dz*dz+.00000001);
        // Broad, anisotropic glints follow the strand tangent.
        const tangent=(dx*lx+dy*ly+dz*lz)*inv;
        const h=(tangent+dz*inv)*half+tilt;
        const lobe=sq(sq(sq(sat(1-h*h*1.29))));
        const lum=toneVar*(.8+.2*ramp(0,.29,k/n))*(.111+fill+key*(.161+.63*facing)*(.997-.457*sq(tangent)));
        const sparkle=shine*sq(toneVar)*(.29+.71*facing)*(8.1*lobe+13.2*sq(sq(lobe)));
        const edge=(.8+kicker)*rim*rim*toneVar;
        const r=4+cr*lum+sparkle+24*edge;
        const g=4+cg*lum+sparkle+28*edge;
        const blue=6+cb*lum+sparkle+33*edge;
        const r0=priorR??r,g0=priorG??g,b0=priorB??blue;
        priorR=r;priorG=g;priorB=blue;
        const major=abs(dx)>abs(dy);
        const delta=scale*(major?dx:-dy);
        if(abs(delta)<.001)continue;
        const from=major?u:v,to=from+delta;
        const across=major?v:u, step=(major?-dy:dx)*scale/delta;
        const low=max(0,Math.ceil(min(from,to))),high=min(N-1,Math.ceil(max(from,to))-1);
        const thick=width*(1+.36*step*step);
        if(flow){
          const norm=1/(dx*dx+dy*dy);
          tx=(dx*dx-dy*dy)*norm;
          ty=-2*dx*dy*norm;
        }
        for(let a=low;a<=high;a++){
          const cross=across+(a-from)*step;
          if(cross<0||cross>=N-1)continue;
          const b=cross|0,t=(a-from)/delta;
          const w=min(1.23,thick*mix(verts[i-1],verts[i+3],t));
          const d=dep+t*dz,base=major?b*N+a:a*N+b;
          R=mix(r0,r,t);G=mix(g0,g,t);B=mix(b0,blue,t);
          pixel(base,d,w*(1-(cross-b)));pixel(base+(major?N:1),d,w*(cross-b));
        }
      }
    }
    for(let i=0;i<buffer.length;i++){
      if(buffer[i]===-100)continue;
      depth[i]=max(depth[i],buffer[i]);material[i]=HAIR;
    }
  }
  // Locks that turn from the crown to the cheek need a smooth join; each
  // strand passes through its guide stations without a hard corner.
  function spline(points,t){
    const f=t*(points.length-1),i=min(points.length-2,f|0);
    const a=points[max(i-1,0)],b=points[i],c=points[i+1],d=points[min(i+2,points.length-1)];
    // Ease abrupt turns over the temples and crown. Retain the ends of
    // each path so neither the root nor the hem moves away from its anchor.
    const u=f-i, blend=u*u*(3-2*u);
    const left=i ? .101*(1-blend) : 0, right=i+2<points.length ? .101*blend : 0;
    return b.map((x,k)=>x+.5*u*(c[k]-a[k]+u*(2*a[k]-5*x+4*c[k]-d[k]+u*(3*(x-c[k])+d[k]-a[k])))
      + left*(a[k]+c[k]-2*x)+right*(x+d[k]-2*c[k]));
  }
  function flowing({cluster,j,rand},lock){
    for(const side of [-1,1]){
      for(let i=0;i<162;i++){
        const f=(i+rand())/162,a=mix(.811,3.136,f);
        const h=j(.094),volume=.065+rand()*.094,phase=rand()*tau;
        const bottom=6.013+.198*bell((f-.115)/.186)+h*1.41+j(.129);

        const root=mix(.399,2.33,f);
        const start=[.077+j(.041),7.577+.969*sin(root)+h*.36,.533+.948*cos(root)];
        const at=(ang,r,y)=>[side*.814*r*sin(ang),y,.545+1.046*r*cos(ang)];
        const x=side*sin(a),z=cos(a);
        const bridge=[.051+x*.419,7.799+sin(root)*.728+h,.574+mix(cos(root),z,.43)*1.048];
        const wave=j(.114);
        const path=[start,bridge,
          [x*.771,7.831+.202*sin(a)+h,.545+.994*z+.123*ramp(.54,0,f)],
          at(a+.045*ramp(.54,0,f),1+volume,7.552+h),
          at(a-.016+wave,1.032+volume,7.006+h),
          at(a+.056+wave,1.035+volume,bottom+.323),
          at(a+.022+j(.133),.905+volume+j(.063),bottom)];
        const turn=.029+rand()*.034;
        if(i%2===1)lock(t=>spline(path,t),.052+rand()*.043,.017,1+j(.149),24,3);
        cluster(t=>{
          const v=spline(path,t),swirl=turn*sin(t*10+phase)*sin(t*PI);
          v[1]+=.029*sin(29*f+side)*sin(PI*t);
          v[0]+=swirl;v[2]-=.084*t*t+swirl*.84;
          return v;
        },26,.021+rand()*.035,15,.004,.981+j(.196),.031,.3);
      }
      // A few loose, long arcs trace the sides in silhouette.
      for(let i=0;i<33;i++){
        const f=rand(),h=j(.078);
        const path=[[.086+j(.041),8.18+j(.071),1.14+j(.145)],
          [side*.286,8.317+h,1.364-.144*f],
          [side*.596,7.998+h,1.448-.28*f],
          [side*(.559+.156*f),7.524+h,1.386-.16*f],
          [side*(.549+.216*f),7.03+h,1.276-.18*f],
          [side*(.711+.127*f),6.576+h,1.119-.121*f],
          [side*(.629+.166*f),6.268+j(.184),1.205-.162*f]];
        const wave=j(.054);
        cluster(t=>{
          const q=spline(path,t);
          q[0]+=wave*sin(t*PI*3);
          return q;
        },26,.006+rand()*.015,4,.00197,.97+j(.25),.026,.11);
      }
      // Shorter growth follows the natural hairline into the longer strands.
      for(let i=0;i<117;i++){
        const a=side*(i+rand())*.0089;
        const [x,y,z]=rootPoint(a,7.929+j(.045)-.217*ramp(.44,1.04,abs(a)),-.027);
        const lift=[x+.192*side,8.124+j(.105),z+.089+j(.039)];
        const curl=[side*(.713+j(.084)),7.947+j(.113),1.469+j(.062)];
        const end=[side*(.629+j(.07)),7.28+j(.158),1.087+j(.113)];
        cluster(t=>cubic([x,y,z],lift,curl,end,t),17,.01+rand()*.029,8,.00281,1+j(.19),.014,.06);
      }
      // Looser face-framing sections and a fine layer over the part.
      for(let i=0;i<55;i++){
        const f=rand(),loft=j(.047), length=j(.199);
        const path=[[.068+j(.038),8.013+j(.064),1.356+j(.036)],
         [.072+side*.268,8.164+loft,1.454-.082*f],[side*.579,7.863+loft,1.333+.08*f],
         [side*(.729-.134*f),7.43+loft,1.201+.12*f],
         [side*(.827-.183*f),6.912+loft,1.024+.18*f],
         [side*(.78-.11*f),6.543+length,1.088+.141*f],
         [side*(.693-.163*f+j(.103)),6.214+length,1.148+j(.169)]];
        const phase=rand()*tau,bend=j(.059);
        cluster(t=>{
          const v=spline(path,t);
          v[0]+=bend*sin(9*t+phase)*sin(PI*t);
          return v;
        },26,.016+rand()*.044,19,.00313,1+j(.21),.033,.12);
      }
    }
  }
  function bangs({cluster,j,rand}){
    for(let i=0;i<192;i++){
      const f=(i+rand())/192,a=mix(-1.05,1.045,f);
      const side=a<-.18?-1:1, front=ramp(1.047,.69,abs(a));
      const y=mix(line(a)+.113,7.652+.106*bell((a+.164)/.171)+.052*sin(a*13),front)+j(.069);
      const x=.776*sin(a), z=.555+1.032*cos(a),curve=j(.059);
      const path=[[.1+j(.117),8.514,.583+j(.166)],
        [.658*x+.138,8.476+j(.064),.619+.53*(z-.555)],
        [.77*x+.07+curve,8.206+j(.092),.582+.918*(z-.555)],
        [x+.057*side+curve,7.947+j(.051),z+.05+curve],
        [x+j(.046),y,z+.01+j(.054)]];
      cluster(t=>spline(path,t),18,.014+rand()*.033,17,.0034,.987+j(.181),.023);
    }
  }
  // 4–11 use the same head-space guides, strand shading and depth test as
  // short hair and bangs. The fitted shell fills the spaces between locks.
  function fitted(a,t,cut){
    if(cut===10)return ponyCap(a,t);
    const [x,y,z]=crown(a,t);
    if(cut!==9)return [x,y,z];
    const inflate=.098*sin(PI*t);
    return [x+inflate*sin(a),y+.079*ramp(.1,.9,t),z+inflate*cos(a)];
  }
  function ponyWidth(b){
    return 1.016+.091*bell((b-.61)/.258)-.084*ramp(.14,-.42,b);
  }
  function ponyCap(a,t){
    // A matching dark layer just below the pulled hair keeps the sky from
    // showing through the quiff. Tuck the perimeter under the scalp.
    const root=line(a)+.064;
    const y=mix(root,8.686,sin(t*PI*.5));
    const b=(y-7.49)/(y>7.49?1.196:1.352);
    const r=Math.sqrt(max(0,1-b*b));
    const front=ramp(1.2,.42,abs(a));
    const under=r*(ponyWidth(b)-.011-.054*front*bell((t-.156)/.123));
    const tuck=ramp(.017,mix(.295,.185,front),t);
    const [x,,z]=rootPoint(a,y,-.029);
    return [mix(x,.79*under*sin(a),tuck),y,mix(z,.555+1.025*under*cos(a),tuck)];
  }
  // Follow arcs over the head from the roots to the tie. A straight
  // segment would disappear into the skull, while sampling the hairline
  // again on the way up would repeat its notches across the temple.
  function ponytailSweep(g,lock){
    growSides(g,true);
    const {j,rand,cluster}=g;
    // The crown is rounder than the nape. Use one smooth profile for the
    // sweep and blend from the head's actual root positions near the edges.
    for(let i=0;i<488;i++){
      const a=(i+rand())/488*tau-PI;
      const front=ramp(1.2,.42,abs(a));
      const y=mix(line(a),.5*(line(a-.19)+line(a+.19)),.43*front)+j(.041)+.014;
      const start=rootPoint(a,y,-.003+j(.011));
      const h=(y-7.49)/(y>7.49?1.205:1.352);
      const r=Math.sqrt(max(0,1-h*h));
      const u=[sin(a)*r,h,cos(a)*r];
      const v=unit(.079*sin(a)+j(.02),.55+.063*cos(a)+j(.026),-.87);
      const radius0=ponyWidth(h), blending=.211+j(.017)-.025*front;
      const arc=Math.acos(max(-1,min(1,u[0]*v[0]+u[1]*v[1]+u[2]*v[2])));
      const inv=1/max(1e-6,sin(arc));
      const ripple=.009*sin(a*17)+.005*cos(a*28)+j(.01);
      const bend=.023*sin(a*2)+j(.017),phase=rand()*tau;
      const guide=t=>{
        const s=sin((1-t)*arc)*inv,e=sin(t*arc)*inv;
        const x=u[0]*s+v[0]*e,b=u[1]*s+v[1]*e,z=u[2]*s+v[2]*e;
        const wave=sin(PI*t);
        const lift=wave*(ripple+.005*sin(7*t+phase));
        const height=b*(b>0?1.205:1.352);
        const exposed=ramp(0,blending,t);
        const radius=ponyWidth(b)+lift-.102*ramp(.74,1,t)-.094*front*exposed*(1-exposed);
        return [
          x*(.79*radius)+wave*bend+(1-exposed)*(start[0]-u[0]*.79*radius0),
          7.49+height+b*lift+wave*.014*cos(a),
          .555+z*(1.025*radius)+(1-exposed)*(start[2]-.555-u[2]*1.025*radius0)
        ];
      };
      const rows=14+Math.round(4*arc);
      if(i%4===0){
        const edge=.065+j(.031);
        lock(t=>guide(mix(edge,1,t)),.019+rand()*.011,.008,.962+j(.086),rows,3);
      }
      cluster(guide,rows,.023+rand()*.013,12,.0031,.963+j(.139),.014,.055);
      if(front>.01){
        // Finer roots soften the hairline before the thicker locks emerge.
        cluster(t=>guide(t*.264),6,.026,6,.0021,.946,.013,.14);
      }
    }
  }
  function swept(g,lock,tied){
    growSides(g);
    const {j,cluster,rand}=g;
    // Comb the locks from the brow over the crown, then pull them into a
    // common tie, or let them fall back for a full swept-back forelock.
    for(let i=0;i<154;i++){
      const s=(i+rand())/77-1,x=s*.778,a=s*1.24;
      const start=rootPoint(a,line(a)+j(.045)+.015*sin(23*a),-.012);
      const v=s*s,lift=(tied?-.031:.113)*(1-v)+j(.034);
      const path=[start,
        [x*.99,8.219-.57*v+lift,1.416-.502*v+lift*.58],
        [x*1.04,8.544-.627*v+lift,1.174-.272*v],
        [x*1.05+.029,8.638-.649*v+lift*.72,.639-.099*v],
        [x*.967,8.505-.552*v+lift*.31,.117+.076*v],
        tied?[x*.23,8.216-.171*v,-.359]:[x*.81,8.137-.361*v,-.351+.188*v],
        tied?[x*.137,8.121,-.456]:[x*.704,7.543+j(.13),-.498+.263*v]];
      const drift=j(.038)+.028*sin(13*s);
      const guide=t=>{
        const q=spline(path,t);
        q[0]+=(drift+.066*(1-v)*sin(4*t))*sin(t*PI)+.022*sin(6*s+9*t)*ramp(.36,0,t);
        return q;
      };
      if(i%2===0)lock(t=>guide(mix(.064,1,t)),.034+rand()*.025,.014,.99+j(.12),21,3);
      cluster(guide,24,.024,15,.0032,.95+j(.21),.018,.22);
    }
    for(const side of [-1,1]){
      for(let i=0;i<130;i++){
        const a=side*mix(.809,PI,(i+rand())/130);
        const end=.68+rand()*.3,splay=j(.046);
        const guide=t=>{
          const v=mix(.001,end,t);
          const angle=a+side*(tied?.99:.47)*sin(t*1.76)*(1-ramp(2.05,3.14,abs(a)));
          const q=crown(angle,v,.036*sin(t*PI)+splay);
          if(!tied)return q;
          // Converging arcs from the nape run under the tie.
          const w=ramp(.15,1,t);
          return [mix(q[0],side*.063,w),mix(q[1],8.104,w),
            mix(q[2],-.376,w)-.128*sin(PI*w)];
        };
        if(!(i%5))lock(guide,.05,.011,.89+j(.115),14,3);
        cluster(guide,17,.024,11,.003,.94+j(.26),.018,.15);
      }
    }
  }
  function ringlets(g,lock){
    growSides(g);
    const {rand,cluster,j}=g;
    // A spiral in the tangent plane of each follicle. Vary the curl radius,
    // handedness and turn count to keep the tips from forming regular rows.
    for(let i=0;i<424;i++){
      const a=(rand()-.5)*tau, fringe=ramp(1.28,.73,abs(a));
      const v=1-Math.sqrt(rand()),q=fitted(a,v,9);
      const n=unit(q[0]*1.54,max(.01,q[1]-7.49),q[2]-.55);
      const b=[cos(a),0,-sin(a)],h=[-n[1]*sin(a),n[0]*sin(a)+n[2]*cos(a),-n[1]*cos(a)];
      const radius=.057+rand()*.069,turn=(rand()<.5?-1:1)*tau*(.91+rand()*.64),phase=rand()*tau;
      const puff=.097+rand()*.11,fall=.069+rand()*.12+fringe*.173*ramp(.33,0,v);
      const guide=t=>{
        const r=radius*(.43+.57*sin(t*2.19)),angle=phase+turn*t;
        const out=puff*sin(2.56*t)+.039*cos(1.6*angle),d=r*cos(angle),u=r*sin(angle)-fall*t;
        return q.map((c,k)=>c+n[k]*out+b[k]*d+h[k]*u);
      };
      if(i%3)lock(guide,radius*.57,.021,.9+j(.18),18,3);
      cluster(guide,22,.035,12,.0037,1+j(.18),.039,.3);
    }
  }
  function tiedHair(g,lock,surface,HAIR,bun){
    // The base of both shapes is set inside the back of the fitted shell.
    // The silhouettes come from closed cross-sections along the tie axis.
    function ring(a,t){
      if(bun){
        const r=sin(PI*t),turn=a+1.32*t;
        return [.366*r*sin(turn),8.426-.36*cos(PI*t),-.169+.38*r*cos(turn)];
      }
      const r=(.085+.196*ramp(0,.37,t))*(1-.85*ramp(.49,1,t));
      return [.615*t*t+.095*sin(6.4*t)+r*sin(a),
        8.111+.313*sin(PI*t*1.35)-1.724*t*t-.052*cos(a),
        -.379-.466*ramp(0,.65,t)+.255*ramp(.65,1,t)+.522*r*cos(a)];
    }
    surface(56,24,HAIR,(a,u)=>[...ring(a,bun?u:1-u),a*8192/tau,.72,.82]);
    if(!g)return;
    const {j,rand,cluster}=g;
    for(let i=0;i<149;i++){
      const a=(i+rand())*tau/149,phase=rand()*tau,vol=.019+rand()*.052,end=j(.109);
      const guide=t=>{
        const angle=a+sin(6*t+phase)*.204+(bun?1.115:.514)*t;
        const q=ring(angle,t);
        const offset=vol*sin(t*PI),curl=sin(7*t+phase)*end;
        q[0]+=offset*sin(angle)+(bun?.12:.95)*curl*t;
        q[1]+=bun?.042*sq(t)*sin(a):end*t;
        q[2]+=offset*cos(angle)+(bun?.023:.11)*sin(7*t+phase)*t;
        return q;
      };
      if(i%2===0)lock(guide,.047,.012,1+j(.131),21,3);
      cluster(guide,24,.025,11,.0032,1+j(.19),.024,.28);
    }
  }

  // Fans of locks leave the part at successive points along the skull.
  // Keep the forehead open under the part, even when a long wave falls forward.
  function curtain(side,f,t,cut,fly=0){
    const bob=cut===7,waves=cut===8;
    const a=mix(bob?.812:waves?.837:.95,PI,f);
    const part=waves?-.122:0;
    const r=mix(.373,2.575,f);
    const start=[part,7.595+.978*sin(r),.539+.934*cos(r)];
    const point=(b,R,y)=>[side*sin(b)*.817*R,y,.546+1.049*R*cos(b)];
    const height=bob?6.252+.318*f:waves?5.83+.127*cos(f*9):7.211-.292*f;
    const tuft=waves?.14:0;
    const turn=a+.062*ramp(.54,0,f);
    const path=[start,
      [part*.74+side*.428*sin(a),7.791+.788*sin(r)+.082*sin(a),.55+mix(cos(r),cos(a),.39)*1.061],
      [side*.778*sin(a),7.912+.19*sin(a)+.115*sin(r),.546+1.013*cos(a)+.122*ramp(.59,0,f)],
      point(turn,1.114+tuft*.24,7.675),
      point(a+fly,1.132+tuft*.63,mix(7.675,height,.46)),
      point(a+.068+fly,1.119+tuft*.57,mix(7.675,height,.78)),
      point(a+.038+fly,(bob?1.008:waves?1.134:1.027),height)];
    const q=spline(path,t);
    if(cut===6){
      const taper=ramp(.49,1,t)*ramp(.02,.49,f);
      q[0]*=1-.19*taper;
      q[2]+=.259*taper-.035*sin(t*PI);
    }
    if(waves){
      const curl=t*16+2*sin(6*f)+1.3*side;
      q[0]+=side*.134*sin(curl)*ramp(.242,.767,t);
      q[2]+=.137*cos(curl)*ramp(.31,.86,t);
    }
    return q;
  }
  function parted(g,lock,surface,HAIR,cut){
    const wavy=cut===8, bob=cut===7;
    // Roll the inner edges back towards the temples. The remaining
    // silhouette comes from the separately lit tips, not the lining.
    surface(112,20,HAIR,(u,v)=>{
      const side=u>PI?-1:1,w=min(u,tau-u)/PI,inner=ramp(.106,.011,w);
      const f=max(0,(w-.069)/.931);
      const hem=ramp(.255,0,f);
      const q=curtain(side,f,(1-v)*(.872-(cut===6?.235:.089)*hem+.019*sin(41*f)),cut);
      q[0]*=.943*(1-inner);
      q[1]+=inner*.116-.043*v;
      q[2]=mix(.549,q[2],.935*(1-inner))-.292*hem*ramp(.54,0,v);
      return [...q,u*8192/tau,.654,.73];
    });
    if(!g)return;
    const {j,rand,cluster}=g;
    for(const side of [-1,1]){
      for(let i=0;i<140;i++){
        const f=(i+rand())/140,phase=rand()*tau;
        const lift=.014+rand()*.064,tip=j(bob?.049:wavy?.152:.096);
        const drift=j(wavy?.166:.073)+.035*sin(26*f+side);
        const guide=t=>{
          const q=curtain(side,f,t,cut,drift);
          const offset=lift*sin(PI*t)+.024*sin(t*12+phase)*t;
          q[0]+=offset*side*sin(PI*f+.616);
          q[1]+=lift*sin(t*PI*1.41)+tip*t*t+.025*sin(31*f+side)*sin(PI*t);
          q[2]+=offset*cos(f*PI+.44);
          return q;
        };
        if(i%2===0||f<.172)lock(guide,.047+rand()*.048,.019,1+j(.14),24,3);
        cluster(guide,27,.039,14,.0032,1+j(.2),.023,.18);
      }
      // A short curtain sweeps away from the part. Only the bob has
      // a continuous, blunt fringe across the brow.
      for(let i=0;i<85;i++){
        const f=(i+rand())/85,lift=j(.055),end=j(.048);
        const a=f*.99+.043*sin(14*f+side);
        const path=bob?[
          [j(.033),8.502,.572+j(.16)],
          [side*.346*sin(a),8.497+lift,.95+.128*cos(a)],
          [side*.629*sin(a),8.219+lift,.618+.85*cos(a)],
          [side*.793*sin(a),7.846+lift,.567+1.03*cos(a)],
          [side*.785*sin(a+.058*sin(8*f)+end*.63),7.64-.115*f+end+.018*sin(21*f),.563+1.018*cos(a)]]:
          [[(wavy?-.107:0)+j(.022),8.02+f*.35,1.341-.27*f],
          [side*(.178+.186*f),8.229+lift+.127*f,1.463-.192*f],
          [side*(.445+.184*f),7.962+.112*f+lift,1.41-.105*f],
          [side*(.621+.135*f),7.672+.122*f,1.192-.157*f],
          [side*(.692+.131*f)+end,(wavy?7.074:7.303)+.18*f+end,.946-.174*f]];
        const guide=t=>{
          const q=spline(path,t);
          if(!bob){
            q[0]+=lift*(1-t)*.76;
            q[1]+=.041*sin(21*f+side)*sin(t*PI)-.085*(1-f)*ramp(.6,1,t);
          }
          return q;
        };
        if(i%3===0)lock(t=>guide(bob?t*.909:mix(.064,.963,t)),.041,.014,1+j(.135),16,3);
        cluster(guide,17,bob?.029:.023,11,.0029,.96+j(.216),.023,.19);
      }
    }
  }

  function build(p,{surface,vertex,face,HAIR,count}) {
    if (p.hair === 0) return crop(surface,HAIR);
    if (p.hair === 1 || p.hair === 4) return;
    const fringe = p.hair === 2, long = p.hair === 3;
    const rand = randomSource(912783+2341*p.hair);
    const jitter = k => (rand()*2-1)*k;
    const part = long ? .109 : -.127;
    const fringeLine = a => 7.678+.091*bell((a+.157)/.177)+.022*cos(7*a)-.041*sin(a*4.17)+.017*sin(21*a);
    const hairline = a => {
      const w = abs(a);
      return 8.041 - .189*ramp(.19,.794,w) - 1.663*ramp(1.04,1.24,w)
        + .016*sin(10*a) + .019*cos(5*a);
    };
    // Undercoat closes the nape and the gaps between locks. The front edge rolls
    // into the forehead. Short cuts recede behind each ear.
    surface(112,20,HAIR,(u,t) => {
      const a = u > PI ? u-tau : u, w = abs(a);
      const fold = sat(1-t*20), v = max(0,(t*20-1)/19);
      if(p.hair>=4){
        const [x,y,z]=fitted(a,v,p.hair);
        return [x-.044*fold*sin(a),y+.017*fold,z-.044*fold*cos(a),a*8192/tau,
          .668+.079*cos(13*a),.76];
      }
      if(fringe){
        const [x,y,z]=crown(a,v,-.037*fold);
        return [x,y,z,a*8192/tau,.676,.75];
      }
      const foot=hairline(a);
      let y = foot+(8.49-foot)*sin(v*PI*.5);
      const top = ramp(7.65,8.49,y);
      const r = max(0,1-sq(max(0,y-7.54)/.95))**.4;
      const angle = a + .085*sin(3*a+2*y) + .185*top;
      const taper = (.051+.037*bell((y-7.17)/.28)+.008*cos(y*5))*ramp(.38,1.04,w)-.083*ramp(1.07,0,w);
      const radius = r * (1 + taper + .004*cos(31*angle) - fold*.155);
      const x = .791*radius*sin(a);
      const z = .555 + 1.023*radius*cos(a) - .081*ramp(7.6,6.1,y);
      y += .058*top+.023*fold;
      const split = bell((x-part*.81)/.019)*ramp(7.9,8.07,y)*ramp(.24,.65,z);
      return [x,y,z,angle*8192/tau,.70*(1-.38*fold)+.29*split,1-.33*fold];
    });

    function emit({attributes,quads}) {
      const offset = count(), a = attributes, q = quads;
      for (let i = 0; i < a.length; i += 5) {
        vertex(a[i],a[i+1],a[i+2],HAIR,a[i+3],a[i+4]);
      }
      for (let i = 0; i < q.length; i += 4) {
        face(offset+q[i],offset+q[i+1],offset+q[i+2],offset+q[i+3]);
      }
    }
    // Build the additional closed surfaces on each mesh rebuild. Only the
    // ribbons and individual strands live in the reusable groom cache.
    const saved=cuts.get(p.hair);
    const other=saved?null:groomer(912665+p.hair*548);
    const attributes = [], quads = [];
    if(p.hair>=6&&p.hair<=8)parted(other,lock,surface,HAIR,p.hair);
    if(p.hair>=10)tiedHair(other,lock,surface,HAIR,p.hair===11);
    if(saved)return emit(saved);
    // A ribbon follows the guide tangent. Its cross section is domed, tapers to
    // a point and twists a little, so that neighbouring locks catch different light.
    function lock(guide,width,lift,brightness=1,rows=13,cols=4) {
      const begin = attributes.length/5, seed = rand()*8192, phase = rand()*tau;
      const twist = jitter(.42), curl = jitter(.16);
      const tip = (long?.642:.606)+jitter(.112);
      let prev = guide(0), curr = prev;
      for (let i = 0; i <= rows; i++) {
        const t = i/rows;
        const next = guide(min(1,t+1/rows));
        const [x,y,z] = curr;
        const [tx,ty,tz] = unit(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]);
        const [nx,ny,nz] = unit(x*1.54,max(-.17,y-7.54),z-.55);
        const [bx,by,bz] = unit(ty*nz-tz*ny,tz*nx-tx*nz,tx*ny-ty*nx);
        const sweep = twist*sin(PI*t+phase);
        const taper = (.048+.952*ramp(0,.235,t))*(1-.994*ramp(tip,1,t));
        const shade = brightness*(.63+.37*ramp(0,.22,t))*(1+.164*bell((t-.51-.1*sin(phase))/.134));
        const arch = lift*(.62+.38*sin(PI*t));
        for (let j = 0; j <= cols; j++) {
          const a = 2*j/cols-1;
          const offset = width*(taper*a+curl*sin(7*t)*ramp(1,.73,t));
          const depth = arch*(1-a*a)*taper + sweep*offset;
          const u = seed + (a+.038*sin(4*t+phase)*a)*width*1760;
          attributes.push(x+offset*bx+depth*nx,y+offset*by+depth*ny,z+offset*bz+depth*nz,
            u,shade*(1-.217*a*a*taper));
          if (i && j) {
            const k = begin+(i-1)*(cols+1)+j-1;
            quads.push(k,k+1,k+cols+2,k+cols+1);
          }
        }
        prev = curr;
        curr = next;
      }
      // Dress both the bangs and longer locks with individual strands.
      const number=long?13:width>.025?25:6;
      const outer=(t)=>{
        const q=guide(t);
        const [nx,ny,nz]=unit(q[0]*1.54,max(-.157,q[1]-7.54),q[2]-.55);
        const distance=(lift+.006)*ramp(0,.16,t)+.009*sin(t*PI);
        return [q[0]+nx*distance,q[1]+ny*distance,q[2]+nz*distance];
      };
      other.cluster(outer,rows,width*.996,number,.0035,.955+jitter(.135),long?.039:.025,.19);
    }
    if(fringe){
      growSides(other);

      for (let i = 0; i < 133; i++) {
        const a = (i+rand())/133*tau-PI, w = abs(a);
        const front = ramp(1.326,.766,w);
        const spread = a-part;
        const side = spread < 0 ? -1 : 1;
        const start = 8.577+jitter(.023);
        const end = mix(line(a)+.236+jitter(.083),fringeLine(a)+.037+jitter(.071),front);
        const turn = (-.318*side+.107)*front+jitter(.062);
        const rootX = .05*sin(a)+jitter(.037);
        const lift = .026+rand()*.052;
        const tip = .047+rand()*.033;
        const guide = t => {
          const y = mix(start,end,t*t*(1.682-.682*t));
          const rot = a + turn*sin(PI*t) + .273*(1-t);
          const shape = max(0,1-sq(max(0,y-7.54)/1.048))**.42;
          const r = shape*(1+lift*sin(PI*t)-tip*ramp(.846,1,t)-.313*ramp(7.33,6.667,y));
          const at=[.807*r*sin(rot)+rootX*sq(1-t),y,.545+1.051*r*cos(rot)-.09*sq(1-t)];
          const fade=ramp(.89,1.39,w);
          if(!fade)return at;
          const fit=crown(rot,1-t*.924,.057*sin(t*PI)-.053*ramp(.618,1,t));
          return at.map((c,i)=>mix(c,fit[i],fade));
        };
        lock(guide,.028+rand()*.034,.017,.975+jitter(.143),16);
      }
      // A second, lighter sweep keeps the hairline soft across the forehead.
      for (let i = 0; i < 93; i++) {
        const a = mix(-.744,.713,(i+rand())/93);
        const from = [.043+jitter(.053),8.493,.663];
        const lift = [.63*sin(a+.164),8.462+jitter(.058),1.398+jitter(.043)];
        const near = [.654*sin(a+.139),7.854,.598+1.098*cos(a)];
        const to = [.729*sin(a+.022*cos(8*a)),fringeLine(a)+.026+jitter(.089),.571+.982*cos(a)];
        lock(t => cubic(from,lift,near,to,t),.003+rand()*.014,.009,.945+jitter(.161),15);
      }
    }
    if(long)flowing(other,lock);
    else if(fringe)bangs(other);
    else if(p.hair===9)ringlets(other,lock);
    else if(p.hair===10)ponytailSweep(other,lock);
    else if(p.hair===5||p.hair===11)swept(other,lock,p.hair===11);
    const cut = {groom:other.finish(),attributes:new Float32Array(attributes),quads:new Uint32Array(quads)};
    cuts.set(p.hair,cut);
    emit(cut);
  }
  window.ForgeHair = Object.freeze({build,shade,comb,roots});
})();
