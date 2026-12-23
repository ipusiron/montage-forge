/* Local recovery for the working face and one previous face. No source files. */
(function (create) {
  if(typeof module==='object'&&module.exports)module.exports=create;
  else window.ForgeDraft=create;
})(function create(M,storage){
  'use strict';
  const key='montage-forge.draft.v1';
  const limit=128*1024;
  let snapshot=null,current=null,previous=null,enabled=true,issue='';
  // Project to the editable fields. In particular a face brought from Album may
  // carry a name, free text and a revision ID that must stay out of this slot.
  function editable(d){
    const out={params:d.params,base:d.base,source:d.source,confidence:d.confidence||{}};
    for(const k of ['inputKind','earReport','answers','observed','candidateRef']){
      if(d[k]!==undefined)out[k]=d[k];
    }
    return out;
  }
  function encode(d){
    return d?M.serialize(M.record(editable(d))):null;
  }
  function decode(raw){
    if(raw===null)return null;
    if(raw?.version!==5)throw Error('Invalid draft');
    return editable(M.parse(raw));
  }
  try{snapshot=storage.getItem(key)}catch{issue='blocked'}
  if(snapshot!==null){
    try{
      if(snapshot.length>limit)throw Error();
      const r=JSON.parse(snapshot);
      if(r.version!==1||typeof r.enabled!=='boolean')throw Error();
      if(!r.enabled)enabled=false;
      else{
        const face=decode(r.current);
        if(!face)throw Error();
        current=face;
        try{previous=decode(r.previous)}catch{previous=null}
      }
    }catch{issue='damaged'}
  }
  // Do not overwrite another tab's newer draft, even on pagehide.
  function check(){
    if(issue==='blocked'||issue==='stale')return false;
    try{
      if(storage.getItem(key)!==snapshot){issue='stale';return false}
      return true;
    }catch{issue='blocked';return false}
  }
  function write(face,last,on){
    if(!check()||(on&&issue==='damaged'))return false;
    try{
      const value=JSON.stringify(on?{version:1,enabled:true,current:encode(face),previous:encode(last)}:
        {version:1,enabled:false});
      if(value.length>limit)throw Error();
      if(value!==snapshot)storage.setItem(key,value);
      snapshot=value;
      enabled=on;issue='';
      return true;
    }catch{issue='failed';return false}
  }
  return {
    key,initial:{current,previous},check,isEnabled:()=>enabled,
    status:()=>issue||(!enabled?'off':snapshot===null?'ready':'saved'),
    save:(face,last)=>enabled&&write(face,last,true),
    toggle:(face,last)=>write(face,last,!enabled)
  };
});
