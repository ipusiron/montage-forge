/* Compare model settings within one finite sheet. A clue can allow several
   values. Only the intersection of separate clues survives. No face matching. */
(function(factory){
  'use strict';
  if(typeof module==='object' && module.exports)module.exports=factory();
  else window.ForgeClues=factory();
})(function(){
  'use strict';
  // Alternate each trait’s position. A number always belongs to the same sketch.
  function station(){
    return Array.from({length:16},(_,i)=>({
      hair:(i&4)?7:0, glasses:(i&1)?2:1, nose:(i&8)?4:0, chin:(i&2)?4:-4
    }));
  }
  // Ignore stored values for controls that do not apply to a sketch.
  function settings(p){
    const out={...p};
    if(p.hair===1)out.hairGrey=null;
    if(!p.beard)out.beardGrey=null;
    if(!p.teeth&&!(p.mouthOpen>0)&&!p.dental?.some(Boolean))out.toothColor=null;
    return out;
  }
  function evaluate(faces,notes){
    const reasons=faces.map(p=>notes.flatMap((n,i)=>
      !n.paused && !n.values.includes(p[n.key])?[i]:[]));
    const matches=[], heard=[], counts=notes.map(()=>0);
    reasons.forEach((list,i)=>{
      if(!list.length)matches.push(i);
      if(list.every(j=>notes[j].guess))heard.push(i);
      if(list.length===1)counts[list[0]]++;
    });
    // counts[j] gives exactly how many sketches return if j alone is removed.
    return {matches,heard,counts,reasons};
  }
  function split(faces,indices,key){
    const groups=new Map();
    for(const i of indices){
      const v=faces[i][key];
      groups.set(v,(groups.get(v)||0)+1);
    }
    return [...groups].sort(([a],[b])=>(a??Infinity)-(b??Infinity));
  }
  // Given one precise answer, minimize the size of the largest remaining group.
  function question(faces,indices,keys){
    let best=null;
    for(const key of keys){
      const groups=split(faces,indices,key);
      if(groups.length<=1)continue;
      const worst=Math.max(...groups.map(([,count])=>count));
      if(!best||worst<best.worst)best={key,groups,worst};
    }
    return best;
  }
  return {station,settings,evaluate,split,question};
});
