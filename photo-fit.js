/* Fit the front view of the editable mesh to eleven 2D guide points.
 * The only inputs are coordinates and existing editor settings.
 */
(() => {
  'use strict';

  // Measured on the six engine.js meshes in skull order. All distances are
  // in renderer units. The test measures the boundary with skinAt to
  // exclude the ears and neck. Sculpt handles are inset from this edge.
  // Cheek width, eye line to chin, jaw width halfway from mouth to chin,
  // pupil spacing, mouth width, nose width, eye line to corners,
  // change in chin height and jaw width per step of the height control.
  const shapes = [
    [1.419,1.126,.874,.616,.450,.324,.675,.017,.010],
    [1.545,1.091,.896,.633,.488,.342,.635,.022,.005],
    [1.309,1.170,.866,.602,.430,.313,.724,.011,.015],
    [1.486,1.130,.785,.625,.401,.313,.677,.017,.012],
    [1.463,1.114,.962,.624,.510,.345,.660,.018,.006],
    [1.404,1.134,.807,.605,.410,.308,.682,.016,.012]
  ];
  const names=['le','re','lc','rc','ln','rn','lm','rm','lj','rj','chin'];
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const step=x=>clamp(Math.round(x),-4,4)||0;
  const sq=x=>x*x;

  function fit(points,base){
    if(!Number.isInteger(base?.age)||base.age<0||base.age>4)return {};
    if(!names.every(key=>{
      const p=points?.[key];
      return Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
    }))return {};

    // Express every distance in units of pupil spacing. Resolve the roll
    // once from the eye line, including for the vertical measurements.
    const [x,y]=points.le, dx=points.re[0]-x, dy=points.re[1]-y;
    const d2=dx*dx+dy*dy;
    if(!(dx>0 && d2>0 && Number.isFinite(d2)))return {};
    const along=([a,b])=>((a-x)*dx+(b-y)*dy)/d2;
    const down=([a,b])=>((b-y)*dx-(a-x)*dy)/d2;
    const span=k=>along(points['r'+k])-along(points['l'+k]);
    const row=k=>(down(points['r'+k])+down(points['l'+k]))/2;
    const cheek=span('c'), nose=span('n'), lip=span('m'), edge=span('j');
    const end=down(points.chin), corners=row('m'), lower=row('j');
    if(![cheek,nose,lip,edge,end,corners,lower].every(n=>n>0&&Number.isFinite(n)))return {};

    // The lower face narrows toward the chin. Allow for a guide a little
    // above or below its intended row on the outline.
    const jawSpan=edge+1.6*clamp(lower-(corners+end)/2,-.06,.06);

    // Compensate for existing deformations without altering their settings.
    const p={age:base.age,teeth:base.teeth,expression:base.expression};
    StudioAge.apply(p,base.ageYears);
    ForgeDentition.prepare(p,base);
    const {growth,maturity,opening,jawDrop}=p;
    const sag=base.sagging===0?clamp(maturity,0,1.38):[0,0,.52,1.11,1.38][base.sagging];
    const grin=p.expression===1?3.45:p.expression===2?-2.55:0;

    let best={}, error=Infinity;
    for(let skull=0;skull<shapes.length;skull++){
      const [w,h,j,e,m,n,t,dh,dj]=shapes[skull];
      const stretch=t/.675;
      for(let height=-4;height<=4;height++)for(let jaw=-4;jaw<=4;jaw++){
        // First-order changes around each neutral mesh. Cheek width gets
        // twice the weight of eye-to-chin length as the jaw can open.
        const width=w+.005*jaw-.004*height-.018*maturity;
        const length=h+dh*height-.256*growth+.75*(.00027*opening+jawDrop);
        const scale=(2*width/cheek+length/end)/3;
        // Invert the landmarks used by Forge3D.draw. Without a marker
        // at the lip centre, corner height is only an approximation.
        const eyes=(scale-.004*growth-e)/(.034*e/.616);
        const mouth=((lip*scale+.046*growth-.004*sag)/m-1)/.063;
        const noseWidth=((nose*scale+.017*growth+.003*sag)/n-1)/.062;
        const mouthY=t+.019*stretch*height-.178*growth+.017*sag;
        const smile=(mouthY-corners*scale)/(.013*stretch)-grin;
        const upturn=clamp(step(smile)+grin,-5.3,5.6);
        const outline=j*(1+.034*jaw+.163*sag)+dj*height+.011*upturn-.037*growth;

        // Prefer a shape that can reach both contours without piling up
        // adjustments at the ends of the sliders.
        const cost=sq((length-end*scale)/.021)+sq((outline-jawSpan*scale)/.044)
          +sq((mouthY-.013*stretch*upturn-corners*scale)/.026)
          +.10*(sq(height)+sq(jaw)+sq(eyes)+sq(mouth)+sq(noseWidth)+.4*sq(smile));
        if(cost<error){
          error=cost;
          best={skull,height,jaw,eyes:step(eyes),mouth:step(mouth),noseWidth:step(noseWidth),smile:step(smile)};
        }
      }
    }
    return best;
  }

  window.ForgePhotoFit=Object.freeze({fit});
})();
