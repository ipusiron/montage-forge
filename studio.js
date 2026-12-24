/* Photographic bench — all images are rendered locally. */
(()=>{
'use strict';
// Reopen the working face with its preview in view.
if('scrollRestoration' in window.history)window.history.scrollRestoration='manual';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const M=window.ForgeModel, stage=$('#main'), modal=$('#dialog');
const lang=new URLSearchParams(location.search).get('lang');
let local;
try { local=window.localStorage } catch {}
const shelf=M.library(local);
const drafts=window.ForgeDraft(M,local);
const pref=k=>{try{return local?.getItem('montage-forge.'+k)}catch{}};
function remember(k,v){try{local?.setItem('montage-forge.'+k,v)}catch{}}
let en=(['ja','en'].includes(lang)?lang:pref('lang')||(navigator.language.startsWith('ja')?'ja':'en'))==='en';
let audible=pref('sound')==='on', motion=pref('motion')!=='off';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const t=(ja,us)=>en?us:ja;
const names=()=>[t('3D作業台','Studio'),t('証言を調べる','Witnesses'),t('記憶に挑戦','Memory'),t('人物帳','Album')];
const labels={
  mesh:'M12 2 22 7V17L12 22 2 17V7L12 2ZM2 7 12 12 22 7M12 12V22M12 2 2 17M12 2 22 17',
  image:'M3 4H21V20H3ZM3 16l5-5 4 4 3-3 6 6M15 8a1.5 1.5 0 1 1 -3 0 1.5 1.5 0 0 1 3 0',
  box:'M4 7 12 3l8 4v10l-8 4-8-4ZM4 7l8 4 8-4m-8 4v10',
  files:'M4 4h13v13H4ZM8 8h5m-5 4h3m9-5v13H7',
  clock:'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9ZM12 7v5l4 2',
  album:'M5 3h14v18H5ZM8 3v18m4-13h4m-4 3h3',
  check:'m4 12 5 5L20 6',undo:'M9 5 3 11l6 6M4 11h10q6 0 6 6v2',
  redo:'m15 5 6 6-6 6m5-6H10q-6 0-6 6v2',
  dice:'M4 4h16v16H4ZM8 8h.5M16 8h.5M12 12h.5M8 16h.5m7.5 0h.5',
  light:'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0-4v1m0 18v1M2 12h1m18 0h1M5 5l1 1m12 12 1 1m0-14-1 1M6 18l-1 1',
  zoom:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM7 10h6m-3-3v6m6 3 5 5',
  flat:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM7 10h6m3 6 5 5',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  save:'M4 4h11l5 5v11H4ZM8 4v6h7V4m-7 16v-6h8v6',
  split:'M3 5h7v14H3ZM14 5h7v14h-7Z',
  reset:'M5 5v6h6M5 11a8 8 0 1 1 3 8',
  speaker:'M3 9v6h4l5 4V5L7 9Zm13-1q4 4 0 8m3-11q7 7 0 14',
  silent:'M3 9v6h4l5 4V5L7 9Zm13 1 5 5m0-5-5 5',
  info:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm-3 6a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  up:'M12 20V4m-6 6 6-6 6 6',down:'M12 4v16m-6-6 6 6 6-6',
  target:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M9 12h6m-3-3v6'
};
const icon=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+labels[k]+'"/></svg>';
const ib=(id,k,title)=>'<button class="icoBtn" id="'+id+'" title="'+title+'" aria-label="'+title+'">'+icon(k)+'</button>';
let soundCtx;
function sound(){
  if(!audible || document.hidden) return;
  try{
    soundCtx??=new AudioContext();
    if(soundCtx.state!=='running'){soundCtx.resume().catch(()=>{});return}
    const o=soundCtx.createOscillator(),g=soundCtx.createGain(),s=soundCtx.currentTime;
    o.type='triangle';o.frequency.setValueAtTime(950,s);o.frequency.exponentialRampToValueAtTime(175,s+.044);
    g.gain.setValueAtTime(.065,s);g.gain.exponentialRampToValueAtTime(.0001,s+.057);
    o.connect(g).connect(soundCtx.destination);o.start(s);o.stop(s+.06)
  }catch{}
}
let noticeTimer;
function notify(msg){
  clearTimeout(noticeTimer);
  const n=$('#notice');n.textContent=msg;
  document.addEventListener('pointerdown',()=>n.textContent='',{once:true});
  document.addEventListener('keydown',()=>n.textContent='',{once:true});
  noticeTimer=setTimeout(()=>n.textContent='',2600);
}
const listen=(selector,fn)=>$(selector).addEventListener('click',fn);
const extraLabels={
  ageYears:['年齢の目安','Age'],templeColor:['つるの色','Arm color'],
  mouthOpen:['口の開き','Mouth opening'],dental:['歯の個別設定','Individual teeth'],spots:['自由に置いた印','Placed marks']
};
const title=k=>(extraLabels[k]||M.fields[k])[+en];
function toothName(i){
  const index=i%6<3?3-i%6:i%6-2;
  return (i<6?t('上','Upper '):t('下','Lower '))+(i%6<3?t('右','right '):t('左','left '))+
    t(['','1（中切歯）','2（側切歯）','3（犬歯）'][index],['','central incisor','lateral incisor','canine'][index]);
}
function toothSetting(n){
  const terms=t(['通常','欠け','欠損','変色','金歯','銀歯'],['intact','chip','missing','stained','gold','silver']);
  const shifted=t(['','前','奥','斜め','八重歯'],['','forward','back','tilted','overlap']);
  return [terms[n%10],shifted[Math.floor(n/10)]].filter(Boolean).join(' ');
}
function desc(k,v){
  if(k==='spots')return String(v?.length||0)+t('個',v?.length===1?' mark':' marks');
  if(k==='ageYears')return v+t('歳',' yrs');
  if(k==='templeColor')return StudioTemples.finishes[v]?.[+en]||v;
  if(k==='mouthOpen')return v<0?t('自動','Auto'):v+'%';
  if(k==='dental'){
    return v.map((n,i)=>{
      if(!n)return '';
      const id=toothName(i);
      return id+' '+toothSetting(n);
    }).filter(Boolean).join(' / ')||t('標準','Default');
  }
  return M.fields[k].length===4?M.fields[k][2+(+en)][v]:String(v>0?'+'+v:v);
}
function readParams(p){
  const keys=M.keys.map(k=>k==='age'?'ageYears':k).filter(k=>k!=='toothColor'||p.teeth||p.mouthOpen>0||p.dental?.some(Boolean));
  if(p.glasses)keys.push('templeColor');
  if(p.mouthOpen>=0)keys.push('mouthOpen');
  if(p.dental?.some(Boolean))keys.push('dental');
  if(p.spots?.length)keys.push('spots');
  return keys.map(k=>title(k)+' '+desc(k,M.value(p,k))).join(en?', ':'、');
}
let extraUI,dentalUI,examining=true;
let tab=location.hash==='#witnesses'?1:0,group=0,design=drafts.initial.current||M.design(),hint='',reference=null,refLabel='',raf=0;
let undo=[],redo=[],editStart=null;
let releasePhoto=null,photoBoundary=null;
function clearPhoto(){
  releasePhoto?.();
  releasePhoto=photoBoundary=null;
}
window.addEventListener('pagehide',clearPhoto);
const view={pick:true,yaw:18,pitch:0,zoom:1,light:0,scene:0,fit:.917};
const W=window.ForgeWorkshop;
let unmountGuide,sculpt=null,preview=null,refreshSamples=null,showMask=false,mode=0,pinned=null;
const scenes=()=>t(['スタジオ','屋外','室内','曇天','夜間'],['Studio','Outdoor','Indoor','Overcast','Night']);
function pin(d,name,note,label=''){
  pinned=d?{d:M.copy(d),name,note}:null;
  reference=pinned?.d.params||null;refLabel=label;mode=0;
}
function applyChanges(patch,phase){
  if(phase==='cancel'){
    if(editStart){design=editStart;editStart=null;syncFields();showSource();buttons();schedule()}
    return;
  }
  if(phase==='start'||phase==='once'){finishEdit();editStart=M.copy(design)}
  Object.assign(design.params,patch);
  if(!design.params.spots?.length)delete design.params.spots;
  const last=Object.keys(patch).pop();
  if(last)hint=last;
  if(phase==='end'||phase==='once'){
    finishEdit();syncFields();refreshSamples?.();showSource();
    if(phase==='once')buttons();
  }else if(last)syncFields();
  schedule();
}
function syncExtras(){
  extraUI?.sync();dentalUI?.sync();
  const p=design.params;
  for(const [key,off] of [['hairGrey',p.hair===1],['beardGrey',!p.beard],['toothColor',!p.teeth&&!(p.mouthOpen>0)&&!p.dental?.some(Boolean)]]){
    const box=$('#field-'+key);if(!box)continue;
    for(const btn of box.querySelectorAll('button'))btn.disabled=off;
    box.querySelector('small').hidden=!off;
  }
  const resetEyes=$('#resetEyes');
  if(resetEyes)resetEyes.disabled=!p.apertureRight&&!p.apertureLeft;
  const clear=$('#noMakeup');
  if(clear)clear.disabled=!M.regions.makeup.some(k=>p[k]);
}
function featureLabel(k){
  if(design.inputKind!=='history'||(k!=='nose'&&k!=='chin'))return title(k);
  return title(k)+(design.params[k]===design.base[k]?t('（奥行きは仮）',' (depth assumed)'):t('（調整済み）',' (edited)'));
}
function syncFields(){
  syncExtras();
  for(const b of $$('[data-field]')){
    const k=b.dataset.field,value=design.params[k];
    if(b.matches('input')){b.value=value;$('#out-'+k).textContent=desc(k,value);if(k==='nose'||k==='chin')$('#label-'+k).textContent=featureLabel(k)}
    else if(b.hasAttribute('data-opt'))b.setAttribute('aria-pressed',Number(b.dataset.opt)===value);
  }
}
function swapDesign(){
  if(!pinned)return;
  finishEdit();dismissSwitch();changedDraft();clearPhoto();
  const next=pinned,prevMode=mode;
  pin(design,draftName,draftNote,draftName);mode=prevMode;
  design=next.d;draftName=next.name;draftNote=next.note;
  [undo,pinned.undo]=[next.undo||[],undo];[redo,pinned.redo]=[next.redo||[],redo];
  hint='';controls();draw();sound();
}
function compareControls(){
  const bar=$('#compareModes'),g=$('#glass'),peek=$('#peek');
  const slide=$('#cut');
  const position=()=>g.style.setProperty('--cut',slide.value+'%');
  const release=()=>{g.classList.remove('peeking');peek.setAttribute('aria-pressed','false')};
  const hold=()=>{if(mode===1&&reference){g.classList.add('peeking');peek.setAttribute('aria-pressed','true')}};
  peek.onpointerdown=e=>{if(e.isPrimary){peek.setPointerCapture(e.pointerId);hold()}};
  peek.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();hold()}};
  peek.onkeyup=peek.onblur=peek.onlostpointercapture=peek.onpointerup=peek.onpointercancel=release;
  peek.onclick=e=>{if(!e.detail)g.classList.contains('peeking')?release():hold()};
  slide.oninput=position;position();
  $('#swap').onclick=swapDesign;
  $$('[data-view-mode]').forEach((b,i)=>b.onclick=()=>{release();mode=i;draw()});
  bar.hidden=!reference;
}
function updateCompare(){
  const g=$('#glass');
  const action=reference?t('Bを人物帳に保存','Save B to album'):t('人物帳に保存','Save to album');
  if($('#quickSave').title!==action){
    $('#quickSave').title=action;$('#quickSave').setAttribute('aria-label',action);
    $('#store').innerHTML=icon('save')+action;
    $('#png').innerHTML=icon('export')+(reference?t('Bを画像で保存','Save B as PNG'):t('画像で保存','Save PNG'));
  }
  $('#compareModes').hidden=$('#toEdit').hidden=!reference;
  $('#sculptHost').hidden=!!reference;
  $('#cutRow').hidden=!reference||mode!==2;
  $('#peek').hidden=!reference||mode!==1;
  $('#compareTip').hidden=mode===1&&group!==7;
  $('#compareTip').textContent=mode===2?t('Aは固定案、Bは編集中。境目を動かせます。','A is pinned, B is your edit. Drag the slider.'):t('左が固定案、右が編集中。','Pinned left, current right.');
  if(reference&&group===7){
    const note=t('口元の拡大はBです。','Mouth detail shows B.');
    $('#compareTip').textContent=mode===1?note:$('#compareTip').textContent+' '+note;
  }
  $$('[data-view-mode]').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
  g.classList.toggle('dual',!!reference&&mode===0);
  g.classList.toggle('overlap',!!reference&&mode!==0);
  g.classList.toggle('cutaway',!!reference&&mode===2);
  if(!reference||mode!==1)g.classList.remove('peeking');
}
function ratingDialog(openBoard=false,focusPart){
  finishEdit();
  const commit=(d,yaw)=>{
    const varied=M.changed(design.params,d.params).length;
    if(JSON.stringify(d)!==JSON.stringify(design))push(design,!!varied);
    if(varied&&!reference)pin(design,draftName,draftNote,draftName);
    if(varied&&Number.isFinite(yaw))Object.assign(view,{yaw,pitch:0,zoom:1});
    design=d;showMask=!varied&&W.rated(d);hint='';controls();draw();
    if(varied){
      notify(t('選んだ案がBです。Aと見比べてから04へ。','Your choice is B. Compare it with A, then go to 04.'));
      $('.editor').dispatchEvent(new Event('variantpicked'));
    }
  };
  const edit=d=>{
    W.confidence({$,dialog,modal,design:d,t,commit,board});
    if(focusPart){
      const field=$('[data-rate="'+focusPart+'"]');
      field?.focus();field?.scrollIntoView({block:'center'});focusPart=null;
    }
  };
  const board=d=>{
    // Ratings take effect when opening the board. A candidate needs an explicit choice.
    if(JSON.stringify(design.confidence)!==JSON.stringify(d.confidence))commit(M.copy(d));
    ForgeProofs.gallery({$,dialog,modal,d,t,edit,title,desc,commit,saveCandidates,slots:()=>M.limit-shelf.list().length});
  };
  const d=M.copy(design);
  if(openBoard && M.variants(d).total)board(d);else edit(d);
}
function ratingNotes(d){
  const confidence={...d.confidence};
  if(d.source==='memory'&&d.answers)for(const k of M.recallKeys){
    if((d.answers[k]==='forgot'&&confidence[k]===3)||(d.answers[k]==='unseen'&&confidence[k]===4))delete confidence[k];
  }
  return W.labels({...d,confidence},t);
}
// One visible row per changed tooth, shared by the dialog and exported sheet.
function comparisonRows(left,right){
  const tooth=(p,i,n)=>{
    const label=toothSetting(n);
    if(p.teeth>=2&&p.teeth<=5&&i===2+p.teeth%2&&n!==Math.floor(p.teeth/2)){
      return label+t('（例を優先 → ',' (preset → ')+(p.teeth<4?t('欠け','chip'):t('欠損','missing'))+t('）',')');
    }
    return label;
  };
  return M.changed(left,right).flatMap(k=>{
    const a=M.value(left,k),b=M.value(right,k);
    if(k==='spots'){
      const names=t(['ほくろ','傷','そばかす','あざ','ピアス','しわ','しみ','ニキビ'],['Mole','Scar','Freckles','Birthmark','Piercing','Wrinkle','Dark spot','Pimple']);
      const colors=t(['茶','黒','赤茶','金','銀'],['brown','black','russet','gold','silver']);
      const label=s=>s?[s.path?t('傷（線）','Drawn scar'):names[s.type],colors[s.color],
        (s.path?t('太さ','width '):t('大きさ','size '))+s.size,t('濃さ','strength ')+s.strength,
        s.type!==0&&!s.path?s.angle+'°':''].filter(Boolean).join(' '):t('なし','None');
      return Array.from({length:Math.max(a?.length||0,b?.length||0)},(_,i)=>i).flatMap(i=>{
        const before=a?.[i],after=b?.[i];
        if(JSON.stringify(before)===JSON.stringify(after))return [];
        const moved=before&&after&&['x','y','z','path'].some(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));
        return [{key:k,label:t('印 ','Mark ')+(i+1)+(moved?t('・位置や形を変更',' · moved or reshaped'):''),a:label(before),b:label(after)}];
      });
    }
    if(k==='dental')return a.flatMap((n,i)=>n===b[i]?[]:[
      {key:k,label:toothName(i),a:tooth(left,i,n),b:tooth(right,i,b[i])}
    ]);
    return [{key:k,label:title(k),a:desc(k,a),b:desc(k,b)}];
  });
}
function comparisonNotes(){
  if(!reference)return '';
  const notes=d=>[d.source==='studio'&&!d.inputKind?'':sourceNote(d),...ratingNotes(d)].filter(Boolean);
  const a=notes(pinned.d),b=notes(design),common=a.filter(s=>b.includes(s));
  const line=(label,list)=>list.length?label+'　'+list.join(' / '):'';
  return [line(t('共通','Both'),common),line('A',a.filter(s=>!common.includes(s))),
    line('B',b.filter(s=>!common.includes(s)))].filter(Boolean).join('\n');
}
function syncRatings(){
  const count=Object.keys(design.confidence||{}).length;
  const pool=M.variants(design);
  $('#ratingCount').textContent=count?t('確信度 '+count+'部位','Rated '+count+'/'+W.parts.length):t('記憶の確かさ','Rate features');
  $('#rate').ariaLabel=t('どこまで覚えている？　記憶の確信度を設定済み ','How much do you remember? Rated ')+count+'/'+W.parts.length;
  const origin=$('#fromMemory');
  origin.hidden=design.source!=='memory'||!design.answers;
  if(!origin.hidden)origin.textContent=t('ここは作業台の全'+W.parts.length+'部位です。4問のうち、保留した部位だけに最初から印がつきます。回答時の自信は採点用です。','The studio covers '+W.parts.length+' features. Only open answers from the four questions start with a rating here. Confidence in your answers stays with the results.');
  const output=$('#ratingTags');
  const labels=W.labels(design,t);
  output.replaceChildren();
  for(const key of Object.keys(M.regions)){
    const level=design.confidence?.[key];if(level==null)continue;
    const badge=document.createElement('button');badge.dataset.level=level;
    badge.textContent=labels.shift();
    badge.onclick=()=>ratingDialog(false,key);
    output.append(badge);
  }
  $('#ratingGuide').textContent=pool.total?
    t('変える部位　','Varying · ')+Object.values(M.regions).flatMap((fields,i)=>fields.some(k=>pool.keys.includes(k))?[t(...W.parts[i])]:[]).join(t('、',', ')):
    t('目の形に迷ったら、「目」を「自信がない」にして候補を並べます。','Unsure about the eyes? Set Eyes to Unsure, then compare variants.');
  $('#editRecall').textContent=pool.total?t('部位を選び直す','Change features'):t('あいまいな部位を選ぶ','Choose uncertain features');
  $('#browse').hidden=!pool.total;
  $('#browse').textContent=t('候補を並べる','Compare variants');
  $('#mask').hidden=!W.rated(design);
  $('#mask').setAttribute('aria-pressed',showMask&&W.rated(design));
  $('#mask').textContent=showMask?t('色分けを消す','Hide tint'):t('曖昧さを表示','Show uncertainty');
}
let draftName='',draftNote='';
function shell(){
  document.documentElement.lang=en?'en':'ja';
  const sub=t('3D人物モンタージュ工房','3D Portrait Workshop');
  document.title='Montage Forge — '+t('同じ証言から違う顔ができる理由を3Dで探る','Explore why the same clues can lead to different faces in 3D');
  $('#subtitle').textContent=sub;
  $('#skip').textContent=t('本文へ','Skip to content');
  $('#utility').innerHTML='<button id="audio" aria-pressed="'+audible+'">'+icon(audible?'speaker':'silent')+'<span>'+t('音 ','Sound ')+(audible?'ON':'OFF')+'</span>'+'</button>'+
    '<button id="help">'+icon('info')+'<span>'+t('使い方','Help')+'</span>'+'</button>'+
    '<button id="lang" aria-label="'+t('Switch to English','日本語に切り替える')+'">'+t('EN','日本語')+'</button>';
  $('#audio').title=$('#audio').textContent;
  $('#help').title=$('#help').textContent;
  listen('#lang',()=>{en=!en;remember('lang',en?'en':'ja');shell();render();$('#lang').focus()});
  listen('#audio',()=>{audible=!audible;remember('sound',audible?'on':'off');sound();shell();$('#audio').focus({preventScroll:true})});
  listen('#help',help);
  $('nav').ariaLabel=t('機能','Tools');
  refreshNav();
  $('#credits').innerHTML='<span>Montage Forge &nbsp; · &nbsp; IPUSIRON</span><span>'+t('架空の人物で学ぶ教材','Fictional portraits for learning')+'</span><a href="https://hackinglab.online/'+t('','?lang=en')+'" target="_blank" rel="noopener noreferrer">Hacking Lab Online ↗</a><a href="https://github.com/ipusiron/montage-forge" target="_blank" rel="noopener noreferrer">GitHub · Montage Forge ↗</a>';
}
function refreshNav(){
  $('#sections').innerHTML=names().map((v,i)=>'<button data-page="'+i+'" '+(tab===i?'aria-current="page"':'')+'>'+icon(['box','files','clock','album'][i])+v+(i===3?' <span class="badge">'+shelf.list().length+'</span>':'')+'</button>').join('');
  $$('[data-page]').forEach(b=>b.onclick=()=>{if(tab!==+b.dataset.page) go(+b.dataset.page)});
}
function go(i){
  $('#notice').textContent='';tab=i;refreshNav();render();window.scrollTo(0,0);stage.focus({preventScroll:true});
  if(tab===1 && $('.cf-actions')?.getBoundingClientRect().bottom>innerHeight){
    const top=$('.cf-mast').getBoundingClientRect().top;
    if(top>0)window.scrollTo(0,Math.max(0,top-10));
  }
}
function dialog(header,html){
  modal.innerHTML='<div class="dialogHead"><h2 id="dialogTitle">'+header+'</h2><button id="close" aria-label="'+t('閉じる','Close')+'">×</button></div><div class="dialogBody">'+html+'</div>';
  listen('#close',()=>modal.close());
  showImportPolicy();
  if(!modal.open)modal.showModal();
}
function draftControls(){
  return (
    '<section class="draftSettings"><h3>'+t('下書きの自動保存','Draft autosave')+'</h3>'+
    '<p id="draftState" role="status"></p>'+
    '<p>'+t('オンのときは編集中の顔と直前の顔をこのブラウザーに残します。元写真、スキャン、名前、メモは残しません。オフにすると保存した下書きだけを消します。今の画面と人物帳の内容は変わりません。','When autosave is on, this browser keeps the current and previous faces. Source photos, scans, names and notes are excluded. Turning autosave off deletes only these drafts. The open faces and album stay intact.')+'</p>'+
    '<button id="draftToggle"></button></section>');
}
function bindDraftControls(){
  draftInfo();
  listen('#draftToggle',()=>{
    drafts.toggle(design,previousFace?.d);
    resumed=false;draftInfo();
  });
}
function showDraftControls(){
  dialog(t('このブラウザーの保存設定','Storage on this browser'),draftControls());
  bindDraftControls();
}
function help(){
  const chapters=[
    [t('01　原型を選ぶ','01　Start with a face'),
     t('顔を変えた直後は［元に戻す］を押せます。その後も01の［直前の顔に戻す］を押せば、今の顔と入れ替わります。何手か戻るには［元に戻す］の矢印を使います。スマホでは04の右にあります。','After changing faces, choose Undo. Later, use Restore previous face in step 01 to swap back. Use the Undo arrow for more steps. On phones it sits beside step 04.'),
     t('性別と人種・ルーツで原型の候補を変えます。肌の色は別に選べます。作例は個人の例で、集団の特徴を示すものではありません。条件は記憶練習にも使います。','Gender and heritage change the starting faces. You can choose any skin tone. These fictional sketches are individual examples. The filters also apply to the memory exercise.'),
     t('［写真］では正面に横顔を追加できます。［3Dスキャン］では頭部の向きを合わせ、正面と横顔に目印を置きます。［歴史上の人物］で国内外の肖像を選べます。一覧にない人も、利用できる正面写真から3Dの原型を作れます。元の資料は保存しません。作った顔を自動保存するかどうかは、この画面の［下書きの自動保存］で変えられます。','Use Photo for a front view and an optional profile. In 3D scan, orient the head and mark both views. Browse historical portraits from Japan and abroad. For someone outside the collection, use a front view you have permission to use to build a 3D model. Imported files are not stored. Set Draft autosave below to control whether the face you make stays in this browser.')],
    [t('02　部位を変える','02　Edit a feature'),
     t('顔をドラッグするか、矢印キーで回します。顔の上を押すと、その部位の調整欄が開きます。［造形］では目や輪郭の点を動かせます。','Drag or use the arrow keys to rotate. Tap the face to find a control. Drag handles in Sculpt to adjust the eyes or contour.'),
     t('［輪郭・肌］の年齢は見た目の目安です。［しわ・しみ］で肌の変化、［目・眉］で左右の目の開きや眉の白髪、［髪・ひげ］で白髪や無精ひげ、［化粧］で口紅や目元を調整します。','Age in Face is an artistic guide. Use Skin details for wrinkles, Eyes for eyelids and grey brows, Hair for greying hair or stubble, and Makeup for lips, cheeks and eyes.'),
     t('［歯］では上下12本の状態を選べます。確認用の拡大図だけ口を開けても、保存する顔には影響しません。','In Teeth, edit 12 teeth individually. Opening the mouth for inspection does not change the saved pose.'),
     t('［印を描く］でほくろを置いたり、傷をなぞったりできます。大きさや濃さを変え、ドラッグして位置を直せます。［ランダム生成］で頬に印を置き、［再生成］で直前の分を入れ替えます。［＋追加］なら今の印を残します。','In Marks, tap to place a mole or draw a scar. Drag to move it, resize it or adjust its intensity. Randomize adds marks to visible cheeks. Reroll replaces the last group. + Add keeps it.')],
    [t('03　記憶から候補を作る','03　Compare variants'),
     t('［あいまいな部位を選ぶ］で記憶の確かさを選び、［候補を並べる］を押します。選んだ案はBに入ります。今の顔でよければ比較せずに04へ進めます。','Choose uncertain features, set your ratings and compare variants. Your choice becomes B. If you like the current face, go straight to 04.'),
     t('［今の顔をAに固定］を押し、Bのあごだけを変えます。並べる・長押し・重ねるの3通りで比較できます。造形や印に戻るには［比較を終える］を押します。','Pin as A, then change only the chin on B. Compare side by side, hold to peek or drag a split. End comparison to use Sculpt or Marks again.')],
    [t('04　仕上げと保存','04　Finish and save'),
     t('［鉛筆画・写実調］で画風を選べます。［3方向 × 3画風の一覧を作る］なら、正面・斜め・真横を3D、鉛筆画、写実調で見比べて1枚のPNGに保存できます。左右の横顔を比べるには［5方向］を使います。［特徴データ（CSV）］で設定値の表を保存できます。','Open Pencil / realistic and choose Make a 3-angle × 3-style sheet to save nine views in one PNG. To compare left and right profiles, select 5 views. Feature values (CSV) exports a table of settings.')],
    [names()[1],
     t('相馬駅の忘れ物係になって、紺の手帳を探す人の似顔絵を作ります。横顔を見比べて話に合う案をすべて選びます。迷ったら［目印とヒントを表示］を使えます。次に右耳の記録を仕上げ、翌朝の窓口で手帳の中身を確かめます。','At Sōma Station’s Lost & Found, pick every profile that fits the accounts. Turn on Show guides and hints if needed. Complete the right ear note and compare the next morning’s visitor’s reply with the notebook.'),
     t('［03 証言を重ねる］では、16案に証言を1つずつ加え、自分の想像との違いを確かめます。','In 03, apply each clue to 16 sketches and test your own assumptions.'),
     t('舞台となる「相馬駅」は、作者IPUSIRONの生まれ故郷にちなんで名付けました。ゲームに登場する駅の構内や人物、出来事はすべて創作です。','IPUSIRON named Sōma Station after his hometown. The station layout, characters and events in this story are fictional.')],
    [names()[2],t('髪型・眼鏡・ひげ・ほおの4つを覚えてください。答えを選んだら、次へ進む前に自信の有無を記録できます。最後に、自信があったのに間違えた特徴がないか見てみましょう。自信が未指定の回答と保留は、自信別の正答率に含めません。','Study the hair, glasses, facial hair and cheeks. After each choice you can rate your confidence before moving on. Did you feel sure about a detail you missed? Unrated and open answers do not count towards accuracy by confidence.')],
    [names()[3],t('保存した案はこのブラウザーに残ります。別の端末で編集を続けるにはJSONを保存し、移動先の人物帳で開きます。名前やメモは架空の設定にしてください。','Saved portraits stay in this browser. To move a portrait, export its JSON and open it in the other album. Use fictional details only.')]
  ];
  const guide=chapters.map(([name,...rows])=>'<details><summary>'+name+'</summary>'+rows.map(text=>'<p>'+text+'</p>').join('')+'</details>').join('');
  dialog(t('工房の使い方','Using the workshop'),
    '<p class="notice">'+t('最初は顔を横に回して、鼻先と眼鏡を見比べてみましょう。駅の証言に合う顔は、1つだけでしょうか？','Start by turning the head. Compare the nose with the glasses. Could more than one face fit the station witnesses’ clues?')+'</p>'+
    '<div class="workshopHelp">'+guide+'</div>'+
    draftControls()+
    '<p class="fine">'+t('架空の人物を使う教材です。人物の身元や性格は判定できません。','This workshop uses fictional faces. It cannot determine identity or personality.')+'</p>'+
    '<label class="motion"><input id="motion" type="checkbox" '+(motion?'checked':'')+'>'+t('切り替えの動き','Animate transitions')+'</label>'+
    (reduced.matches?'<small>'+t('端末の「動きを減らす」を優先します。','Your device requests reduced motion.')+'</small>':'')+
    '<p class="fine">3D · MakeHuman hm08 · CC0</p>');
  bindDraftControls();
  $('#motion').onchange=e=>{motion=e.target.checked;remember('motion',motion?'on':'off');document.body.classList.toggle('still',!motion)};
}
function resetView(){Object.assign(view,{yaw:0,pitch:0,zoom:1,light:0})}
function bring(d,r,yaw=0){
  finishEdit();
  push(design,true);
  design=M.copy(d);
  draftName=r?.name||'';draftNote=r?.note||'';
  group=0;hint='';pin(null);showMask=false;resetView();view.yaw=yaw;go(0)
}
function render(){
  dismissSwitch();clearPhoto();
  cancelAnimationFrame(raf);raf=0;clearTimeout(moveTimer);inDrag=false;
  unmountGuide?.();unmountGuide=null;sculpt?.leave();sculpt=null;preview=null;refreshSamples=null;
  window.ForgeRecall?.leave?.();
  stage.innerHTML='<div id="page"></div>';
  stage.setAttribute('aria-label',names()[tab]);
  const page=$('#page');
  const api={en,t,title,desc,sound,openRatings(){
      go(0);$('#rate').focus({preventScroll:true});ratingDialog();
    },practiceFace:()=>memoryShuffle(filters),
    filterSummary:()=>filters.gender||filters.collection||filters.tone>=0?filterLabels().join(' · '):'',
    get motion(){return motion&&!reduced.matches},toStudio(p,facts,answers,yaw,observed){
    const source=tab===1&&facts?.nose?'case':tab===2?'memory':'studio';
    const d=M.design(p,source,answers,observed);
    if(source==='case'&&facts.ear!==undefined)d.earReport=facts.ear;
    bring(d,null,yaw);
    if(source==='memory'){
      const target=$(M.variants(d).total?'#toRecall':'#toFeatures');
      target.click();
    }
    notify(t('作業台に移しました。前の案は「元に戻す」で戻せます。','In the studio. Undo to recover the previous draft.'))
  }};
  if(!tab)studio(page);
  if(tab===1)window.ForgeCases.mount(page,api);
  if(tab===2)window.ForgeRecall.mount(page,api);
  if(tab===3)album(page);
}
// Keep undo/redo in memory. The separate recovery slot stores only two faces.
let previousFace=drafts.initial.previous?{d:drafts.initial.previous,name:'',note:''}:null;
let resumed=!!drafts.initial.current,writeQueued=false,switchTimer,switchEntry;
function draftText(){
  const mode=drafts.status();
  return t(...({
    ready:['下書きの自動保存はオンです。','Draft autosave is on.'],
    saved:resumed?['前回の下書きを復元しました。','Restored your last draft.']:
      ['このブラウザーに下書きを保存しました。','Draft saved in this browser.'],
    off:['自動保存はオフです。','Autosave is off.'],
    blocked:['このブラウザーでは自動保存できません。JSONで保存してください。','Storage unavailable. Export your work as JSON.'],
    damaged:['下書きを読み込めません。自動保存を停止しました。','Unreadable draft. Autosave has paused.'],
    stale:['別のタブで下書きが変わりました。上書きを防ぐため自動保存を停止しました。今の顔はJSONで保存できます。','Draft changed in another tab. Autosave paused. Export this face as JSON.'],
    failed:['下書きを保存できませんでした。JSONで保存してください。','Draft could not be saved. Export your work as JSON.']
  })[mode]);
}
// Keep the notice accurate even if another tab changes the draft while fitting.
function showImportPolicy(){
  for(const note of modal.querySelectorAll('[data-import-policy]')){
    const mode=drafts.status();
    let message=draftText();
    if(mode==='ready'||mode==='saved'){
      message=t('作業台に移した顔と直前の顔が、このブラウザーに自動保存されます。','This browser autosaves the face you bring into the studio and the previous face.');

    }else if(mode==='off'){
      message=t('自動保存はオフです。残すときは作業台で保存するか、［使い方］でオンに戻せます。','Autosave is off. Save the face in the studio or turn autosave back on in Help.');
    }
    if(note.textContent!==message)note.textContent=message;
    let options=note.parentNode.querySelector('.importDraftOptions');
    if(!options){
      options=document.createElement('details');
      options.className='importDraftOptions';
      options.innerHTML='<summary>'+t('共有端末で自動保存を止める','Using a shared device?')+'</summary>'+
        '<p>'+t('このブラウザーの下書き2件（編集中とその直前）を消します。画面上の顔と人物帳は残ります。','This removes saved drafts of the current and previous faces. The open faces and album stay intact.')+'</p>'+
        '<button type="button">'+t('下書きを消してオフにする','Delete drafts and turn off autosave')+'</button>';
      options.querySelector('button').onclick=()=>{
        if(!['ready','saved'].includes(drafts.status())){draftInfo();return}
        drafts.toggle(design,previousFace?.d);
        resumed=false;draftInfo();
        note.tabIndex=-1;note.focus();
      };
      note.after(options);
    }
    let enable=note.parentNode.querySelector('.importEnable');
    if(!enable){
      enable=document.createElement('button');
      enable.className='importEnable';enable.type='button';
      enable.textContent=t('自動保存をオンに戻す','Turn autosave back on');
      enable.onclick=()=>{
        if(drafts.status()!=='off'){draftInfo();return}
        drafts.toggle(design,previousFace?.d);
        resumed=false;draftInfo();
        note.tabIndex=-1;note.focus();
      };
      options.after(enable);
    }
    enable.hidden=mode!=='off';
    options.hidden=!['ready','saved'].includes(mode);
    if(options.hidden)options.open=false;
  }
}
function draftInfo(){
  showImportPolicy();
  const mode=drafts.status(),issue=!['ready','saved','off'].includes(mode);
  for(const el of $$('#draftStatus,#draftState,#draftWarning')){
    if(el.id==='draftWarning')el.hidden=!issue;
    if(el.textContent!==draftText())el.textContent=draftText();
  }
  const state=$('#autosaveMode');
  if(state){
    const label=issue?t('自動保存 停止中','Autosave paused'):mode==='off'?t('自動保存 OFF','Autosave off'):t('自動保存 ON','Autosave on');
    if(state.textContent!==label)state.textContent=label;
  }
  const toggle=$('#draftToggle');
  if(toggle){
    toggle.disabled=mode==='blocked'||mode==='stale';
    toggle.textContent=!drafts.isEnabled()?t('自動保存をオンにする','Turn on autosave'):
      t('自動保存をオフにして下書きを消す','Turn off autosave and delete drafts');
  }
}
function showPrevious(){
  const button=$('#restorePrevious');
  if(!button)return;
  button.hidden=!previousFace;
  if(previousFace)Forge3D.draw(button.querySelector('canvas'),previousFace.d.params,{yaw:12});
}
function flushDraft(){
  if(!writeQueued)return;
  writeQueued=false;
  drafts.save(design,previousFace?.d);
  draftInfo();
}
function changedDraft(){
  resumed=false;
  if(!writeQueued){writeQueued=true;queueMicrotask(flushDraft)}
}
window.addEventListener('storage',event=>{
  if(event.key===drafts.key||event.key===null){drafts.check();draftInfo()}
});
window.addEventListener('pagehide',flushDraft);
function dismissSwitch(){
  clearTimeout(switchTimer);
  if(!switchEntry)return;
  switchEntry=null;
  const button=$('#undoSwitch');
  if(button){button.hidden=true;$('#startHint').hidden=false;$('#switchLive').textContent=''}
}
function offerUndo(item){
  if(!item)return;
  const button=$('#undoSwitch');
  switchEntry=item;
  $('#startHint').hidden=true;
  button.hidden=false;
  function expire(){
    if(document.activeElement===button||matchMedia('(hover:hover)').matches&&button.matches(':hover')){
      switchTimer=setTimeout(expire,1000);return;
    }
    dismissSwitch();
  }
  switchTimer=setTimeout(expire,7000);
}
function restorePrevious(){
  if(!previousFace)return;
  finishEdit();
  const saved=previousFace;
  if(undo[undo.length-1]===saved){
    history(undo,redo);
  }else{
    clearPhoto();push(design,true);
    design=M.copy(saved.d);draftName=saved.name;draftNote=saved.note;
    hint='';showMask=false;controls();draw();sound();
  }
  notify(t('直前の顔に戻しました。','Previous face restored.'));
}
function push(old,switched=false){
  dismissSwitch();
  const item={d:M.copy(old),name:draftName,note:draftNote,switched};
  undo.push(item);
  if(switched){previousFace=item;showPrevious()}
  changedDraft();
  if(undo.length>70)undo.shift();
  redo=[];
  return item;
}
function finishEdit(){
  if(editStart&&M.changed(editStart.params,design.params).length){push(editStart);sound();refreshSamples?.()}
  if(editStart)schedule();
  editStart=null;
  if($('#undo'))buttons();
}
function history(from,to){
  finishEdit();
  if(!from.length)return;
  dismissSwitch();
  const last=from.pop();
  const item={d:design,name:draftName,note:draftNote,switched:last.switched};
  to.push(item);
  if(last.switched){previousFace=item;showPrevious();showMask=false}
  changedDraft();
  if(releasePhoto&&(last.switched||last===photoBoundary||last.d.source!==design.source||M.changed(last.d.base,design.base).length))clearPhoto();
  design=last.d;draftName=last.name;draftNote=last.note;hint='';
  if(!last.switched){
    const diff=M.changed(item.d.params,design.params);
    if(diff.length===1&&diff[0]!=='dental'){
      const k=diff[0],value=desc(k,M.value(design.params,k));
      const text=k==='spots'?t('印を更新しました','Marks updated'):title(k)+' '+value;
      notify((from===undo?t('元に戻す　','Undo · '):t('やり直す　','Redo · '))+text);
    }
  }
  controls();draw();sound();
}
// These settings only choose the next drawing. They are not properties of the saved person.
const filters={gender:0,collection:0,tone:-1};
const shuffle=M.generator(),memoryShuffle=M.generator();
let startPage=0,candidates=M.presets;
function filterLabels(){
  return [M.genders[filters.gender][+en],M.collections[filters.collection][+en],
    filters.tone<0?t('原型の色','As drawn'):desc('tone',filters.tone)];
}
function startControls(){
  const select=(id,label,items)=>'<label>'+label+'<select id="filter-'+id+'" data-choice="'+id+'">'+
    items.map(([i,v])=>'<option value="'+i+'"'+(filters[id]===i?' selected':'')+'>'+v+'</option>').join('')+'</select></label>';
  const names=group=>group.map((item,i)=>[i,item[+en]]);
  return select('gender',t('性別','Gender'),names(M.genders))+
    select('collection',t('人種・ルーツ','Heritage'),names(M.collections))+
    select('tone',t('肌の色','Skin tone'),[[-1,t('原型の色','As drawn')],...M.shadeOrder.map(i=>[i,desc('tone',i)])]);
}
// Keep the chosen portrait and the way forward together on short screens.
function starterChosen(message){
  $('#startHint').textContent=message;
  if(switchEntry)$('#switchLive').textContent=message+t('［元に戻す］で直前の顔に戻れます。',' Select Undo to restore the previous face.');
  if(innerWidth>=880)return;
  const next=$('#editThisFace').getBoundingClientRect();
  const extra=next.bottom+6-innerHeight;
  if(extra>0&&$('.presets').getBoundingClientRect().top-extra>=benchGap())window.scrollBy(0,extra);
}
function redrawStarters(){
  candidates=M.startingFaces(filters).slice(startPage*4,startPage*4+4);
  const count=startPage?'5–8':'1–4';
  $('#startPage').textContent=count+' / 8';
  $('#otherFaces').textContent=startPage?t('前の4人','Previous 4'):t('次の4人','Next 4');
  $$('[data-preset]').forEach((b,i)=>{
    const p=candidates[i],n=startPage*4+i+1;
    b.lastElementChild.textContent='0'+n;
    b.setAttribute('aria-label',t('原型 ','Face ')+n+t('、',', ')+['skull','hair','tone'].map(k=>desc(k,p[k])).join(t('、',', ')));
    Forge3D.draw(b.firstElementChild,p,{yaw:12});
    b.title=readParams(p);
    b.onclick=()=>{offerUndo(setDesign(p));starterChosen(t('原型0'+n+'を選びました。','Face 0'+n+' selected.'))};
  });
  buttons();
}
function wireStarters(){
  $$('[data-choice]').forEach(b=>b.onchange=()=>{
    filters[b.dataset.choice]=Number(b.value);
    startPage=0;redrawStarters();
    $('#startHint').textContent=t('原型を押すと顔が変わります。','Pick a face to apply the filters.');
  });
  function choosePortrait(){
    finishEdit();settle();
    ForgeHeritage.open({dialog,modal,t,edit:preset=>fitPortrait(null,preset)});
  }
  listen('#fromHistory',choosePortrait);
  function fitPortrait(scan,preset){
    const back=saved=>ForgeScan.open({dialog,modal,t,proceed:fitPortrait},saved);
    ForgePhoto.open({dialog,modal,t,scan,back,preset,choosePortrait,retain:design.source!=='studio'||Object.keys(design.confidence||{}).length>0,comparing:!!reference,current:M.clean(design.params),apply(p,ref,kind,inherit){
      group=0;resetView();setDesign(p,kind,inherit);
      if(ref){
        photoBoundary=undo[undo.length-1];
        releasePhoto=ForgePhoto.pin({modal,dialog,t,ref,current:()=>design.params,clearPhoto,yaw:()=>view.yaw,adjust:patch=>{applyChanges(patch,'once');return undo.length},stepBack:()=>history(undo,redo),stepForward:()=>history(redo,undo)});
      }
      // Focus the first editable region after the reference modal releases focus.
      const parts=$('#toFeatures');
      requestAnimationFrame(()=>{
        if(parts.isConnected&&!modal.open)parts.click();
      });
      notify(t('原型を作りました。部位を押して調整できます。','Draft ready. Select a feature to refine it.'));
    }});
  }
  listen('#fromPhoto',()=>{finishEdit();settle();fitPortrait()});
  listen('#fromScan',()=>{
    finishEdit();settle();ForgeScan.open({dialog,modal,t,proceed:fitPortrait});
  });
  listen('#otherFaces',()=>{startPage=1-startPage;redrawStarters()});
  listen('#mix',()=>{
    offerUndo(setDesign(shuffle(filters)));
    starterChosen(t('おまかせで作りました。肌の色　','Shuffled · Skin tone · ')+desc('tone',design.params.tone));
  });
  redrawStarters();
}
function buttons(){
  const help=t('今の顔のままでも進めます。','You can keep this face, too.');
  if($('#startHint').textContent!==help)$('#startHint').textContent=help;
  $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;
  $$('[data-preset]').forEach((b,i)=>b.setAttribute('aria-pressed',!M.changed(candidates[i],design.params).length));
}
function setDesign(p,inputKind,inherit=false){
  finishEdit();
  const next=inherit?{...M.copy(design),params:M.clean(p)}:M.design(p);
  if(inputKind)next.inputKind=inputKind;
  if(!inputKind&&!draftName&&!draftNote&&JSON.stringify(next)===JSON.stringify(design)){
    draw();return null;
  }
  clearPhoto();
  const old=push(design,true);
  design=next;
  if(!inherit){draftName='';draftNote=''}
  hint='';showMask=false;
  controls();draw();sound();
  return old;
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const nameForSource=s=>s==='case'?t('証言から作った案','Witness draft'):s==='memory'?t('記憶から作った案','Memory draft'):t('自由制作','Free design');
// Reserve space for every bar that remains on screen while the editor scrolls.
function benchGap(){
  const bar=innerWidth<880?$('.console'):null,jump=$('.benchRail');
  const height=el=>el&&getComputedStyle(el).position==='sticky'?el.offsetHeight:0;
  return height(bar)+height(jump)+8;
}
// A touch on a range track can fire input before the browser knows whether
// the finger is scrolling the page. Keep that first value out of the model
// (including its undo/redo stacks) until a horizontal drag or tap is clear.
function guardRangeScroll(host){
  let pending,cancelled;
  host.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return;
    pending=cancelled=null;
    if(e.pointerType==='touch'&&e.target.matches('input[type=range]')){
      pending={el:e.target,id:e.pointerId,x:e.clientX,y:e.clientY,value:e.target.value};
    }
  },true);
  host.addEventListener('input',e=>{
    if(e.target===pending?.el){
      pending.input=true;
      e.stopPropagation();
    }else cancelled=null;
  },true);
  host.addEventListener('change',e=>{
    if(e.target===pending?.el){
      pending.change=true;
      e.stopPropagation();
    }else if(e.target===cancelled){
      // A cancelled native drag can still send a change after touchend.
      e.stopPropagation();
      cancelled=null;
    }
  },true);
  function release(e){
    if(pending?.id!==e.pointerId)return;
    const {el,value,input,change}=pending;
    pending=null;
    if(e.type==='pointercancel'){
      el.value=value;
      cancelled=el;
      return;
    }
    if(input)el.dispatchEvent(new Event('input',{bubbles:true}));
    if(change)el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  host.addEventListener('pointermove',e=>{
    if(pending?.id===e.pointerId && Math.abs(e.clientX-pending.x)>Math.max(7,Math.abs(e.clientY-pending.y)))release(e);
  },true);
  host.addEventListener('pointerup',release,true);
  host.addEventListener('pointercancel',release,true);
}
function studio(page){
  page.className='bench';
  page.innerHTML=`
    <div class="firstChoice"><button class="primary" id="beginFace" aria-controls="startSection">${t('01　原型を選ぶ ↓','01　Pick a face ↓')}</button><button id="memoryStart" aria-haspopup="dialog">${t('曖昧な部位を変える','Vary features')}</button></div>
    <section class="console" aria-label="${t('立体模型','3D model')}">
      <div class="strip"><button class="mode" id="rate" aria-haspopup="dialog"><strong id="modelName"></strong><span id="ratingCount"></span></button><button id="autosaveMode" type="button" aria-haspopup="dialog"></button><button id="fiveViews" aria-haspopup="dialog" title="${t('写真を選んで角度を変更','Select a view or save a sheet')}"><span id="angle"></span><span>${t('5方向','5 views')}</span></button>
        ${ib('light','light',t('光を切り替える','Change lighting'))}${ib('zoom','zoom',t('拡大','Zoom in'))}${ib('recenter','target',t('正面・等倍に戻す','Reset view'))}
      </div>
      <button id="wholeFace">${t('顔全体に戻す','Show full face')}</button>
      <div class="ground" id="ground">
        <div class="meter" aria-hidden="true"></div>
        <div class="glass" id="glass" tabindex="0" role="group" aria-label="${t('顔の回転。矢印キーで向きを変えます','Rotate the head with arrow keys')}">
          <figure hidden id="pinned"><canvas id="baseline" width="500" height="500" role="img"></canvas><figcaption></figcaption></figure>
          <figure id="working"><canvas id="portrait" width="760" height="760" role="img"></canvas><figcaption hidden>${t('編集中','Current')}</figcaption></figure>
        </div>
        <span id="accountEdits" hidden></span>
        <span class="technical" id="lightName"></span><span class="technical right" id="magnify"></span>
      </div>
      <div class="views" id="viewButtons">${[0,45,90,180].map((n,i)=>'<button data-angle="'+n+'">'+t(['正面','斜め','真横','後ろ'],['Front','¾ view','Profile','Back'])[i]+'</button>').join('')}${ib('tiltUp','up',t('上を向ける','Tilt up'))}${ib('tiltDown','down',t('下を向ける','Tilt down'))}</div>
      <div id="sculptHost"></div>
      <div id="compareModes" hidden>
       <div class="modeRow">${t(['並べる','長押し','重ねる'],['Side by side','Hold','Split']).map((s,i)=>'<button data-view-mode="'+i+'">'+s+'</button>').join('')}<button id="swap">${t('入れ替え','Swap')}</button></div>
       <p id="compareTip"></p><button id="peek" aria-pressed="false" hidden>${t('押している間、固定した顔を見る','Hold to see the pinned face')}</button>
       <label id="cutRow" hidden>A<input type="range" id="cut" min="0" max="100" value="50" aria-label="${t('固定した顔を見せる割合','Pinned face share')}">B</label>
      </div>
      <div class="compare"><span aria-live="polite">${t('ドラッグで回転。部位を押して編集','Drag to rotate. Tap to edit.')}</span><canvas id="mouthInset" width="540" height="270" aria-hidden="true" hidden></canvas><button id="listDiff" hidden></button><button id="moreSpace" aria-pressed="false" aria-controls="viewButtons sculptHost">${t('広く編集','More room')}</button><button id="compare"></button></div>
    </section>
    <section class="editor" aria-labelledby="editorLabel">
      <div class="benchRail"><nav class="benchJump" aria-label="${t('顔の編集。どの工程にも移動できます','Edit face. Jump to any step')}">
       ${[
         ['toStart','startSection',t('原型を選ぶ','Pick face')],
         ['toFeatures','partsSection',t('部位を調整','Edit face')],
         ['toRecall','recallSection',t('候補を比較','Compare')],
         ['toOutput','outputSection',t('仕上げ','Finish')]
       ].map(([id,target,label],i)=>`<button id="${id}" aria-controls="${target}"><span>0${i+1}${i===2?t(' 任意',' Optional'):''}</span>${label}</button>`).join('')}
      </nav></div>
      <div class="flexHead"><h2 id="editorLabel">${t('顔の編集','Edit face')}</h2>
       <button id="finish" aria-haspopup="dialog"><span id="finishAction"></span>${icon('arrow')}</button>
       ${ib('quickSave','save',t('人物帳に保存','Save to album'))}${ib('undo','undo',t('元に戻す','Undo'))}${ib('redo','redo',t('やり直す','Redo'))}${ib('reset','reset',t('初期の顔に戻す','Reset portrait'))}
      </div>
      <div id="sculptPanel"></div>
      <p id="styleGuide">
        <span>${t('編集中は顔の特徴を少しデフォルメしています。','The face is slightly stylized while you edit.')}</span>
        <span>${t('［04 仕上げ］で<strong>写実調</strong>や鉛筆画を選べます。','In 04 Finish, choose <strong>Realistic</strong> or Pencil.')}</span>
        <span class="shortGuide">${t('編集中はデフォルメ。04で<strong>写実調</strong>を選べます。','Stylized preview. Try <strong>Realistic</strong> in step 04.')}</span>
      </p>
      <div id="source"></div>
      <p id="purpose" class="fine">${t('架空の顔で記憶のあいまいさを体験します。本人確認には使えません。','Explore the limits of memory with fictional faces. Not for identification.')}</p>
      <div class="starter" id="startSection">
       <div class="caption"><h3 class="benchTitle"><span>01</span>${t('原型を選ぶ','Choose a starting face')}</h3><small id="startPage" aria-live="polite"></small><button id="otherFaces"></button></div>
       <div class="startControls">${startControls()}</div>
       <div class="presets">${[0,1,2,3].map(i=>'<button data-preset="'+i+'"><canvas aria-hidden="true" width="140" height="140"></canvas><small></small></button>').join('')}<button id="mix">${icon('dice')}${t('おまかせ','Shuffle')}</button></div>
       <div class="stepAction">
        <small id="startHint" role="status"></small>
        <span id="switchLive" role="status" aria-atomic="true"></span>
         <button id="undoSwitch" hidden><small>${t('顔を変更しました','Face changed')}</small><strong>${icon('undo')}${t('元に戻す','Undo')}</strong></button>
        <button id="editThisFace" class="primary" aria-controls="partsSection">${t('02　この顔を調整','02　Edit this face')}${icon('arrow')}</button>
       </div>
       <div id="photoEntry" role="group" aria-label="${t('資料から作る','Start from a reference')}"><button id="fromPhoto" aria-haspopup="dialog">${icon('image')}${t('写真','Photo')}</button><button id="fromScan" aria-haspopup="dialog">${icon('mesh')}${t('3Dスキャン','3D scan')}</button>
        <button id="fromHistory" aria-label="${t('歴史上の人物の肖像から作る','Portraits of historical figures')}" aria-haspopup="dialog"><span>${icon('image')}${t('歴史上の人物','Portraits')}</span></button></div>
        <button id="restorePrevious" hidden><canvas width="124" height="124" aria-hidden="true"></canvas><span>${t('直前の顔に戻す','Restore previous face')}<small>${t('今の顔と入れ替えます','Swap with the current face')}</small></span>${icon('undo')}</button>
        <p id="draftWarning" role="status" hidden></p>
      </div>
      <p id="toEdit" class="fine" hidden>${t('「比較を終える」で造形と印に戻れます。','End comparison to use Sculpt and Marks again.')}</p>
      <p id="evidence" class="fine" hidden></p>
      <h3 id="partsSection" class="benchTitle"><span>02</span>${t('気になる部位だけ調整','Edit only what you want')}</h3>
      <div class="featureTabs">${[0,6,1,4,2,7,3,5].map(i=>'<button data-group="'+i+'">'+M.groups[i][+en]+'</button>').join('')}</div>
      <div id="controls"></div>
      <div class="stepAction afterParts">
       <button id="skipRecall" aria-controls="outputSection">${t('比較せず04へ','Skip to 04')}</button>
       <button id="compareOptions" class="primary" aria-controls="recallSection">${t('03　候補を比べる','03　Compare variants')}${icon('arrow')}</button>
      </div>
      <h3 id="recallSection" class="benchTitle"><span>03</span>${t('あいまいな部位を比べる','Compare uncertain features')}<small>${t('任意','Optional')}</small></h3>
      <section class="recallCard" aria-labelledby="editRecall">
       <p id="ratingGuide" class="fine"></p>
       <div class="recallLine">
        <button id="editRecall" aria-haspopup="dialog" aria-describedby="ratingGuide"></button>
        <button id="browse" class="primary" aria-haspopup="dialog"></button>
       </div>
       <p class="fine" id="fromMemory" hidden></p><div id="ratingTags"></div>
      </section>
      <div class="stepAction afterRecall">
       <small id="choiceNote"></small>
       <button id="finishThisFace" class="primary" aria-controls="outputSection"><span></span>${icon('arrow')}</button>
      </div>
      <h3 id="outputSection" class="benchTitle"><span>04</span>${t('仕上げと保存','Finish and save')}</h3>
      <p class="fine outputGuide">${t('人物帳なら再編集できます。画像は4方向を1枚にまとめます。','Save to the album to edit later, or save a four-view PNG.')}</p>
      <div class="optionsBar">
       <label>${t('照明','Light')} <select id="scene">${scenes().map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')}</select></label>
       <button id="mask" hidden></button>
      </div>
      <button id="savedAlbum" hidden>${t('人物帳を開く →','Open album →')}</button>
      <div class="saveRow"><button id="finishNearSave" aria-haspopup="dialog"></button><button id="featureExport" aria-haspopup="dialog">${icon('export')}${t('特徴データ（CSV）','Feature values (CSV)')}</button><button class="primary" id="store">${icon('save')}${t('人物帳に保存','Save to album')}</button><button id="png">${icon('export')}${t('画像で保存','Save PNG')}</button></div>
      <p id="draftStatus" class="fine"></p>
      <button id="guide" class="caseLink">${t('駅の忘れ物係に挑戦　同じ証言から、何通りの顔ができる？','Start at Lost & Found · How many faces fit the same clues?')}${icon('arrow')}</button>
    </section>
`;
  $('#quickSave').insertAdjacentText('beforeend',t('保存','Save'));
  guardRangeScroll($('#controls'));
  wireStarters();
  listen('#restorePrevious',restorePrevious);
  listen('#autosaveMode',showDraftControls);
  listen('#undoSwitch',()=>{
    if(switchEntry&&undo[undo.length-1]===switchEntry){
      history(undo,redo);
      $('#editThisFace').focus({preventScroll:true});
      $('#startHint').textContent=t('元の顔に戻しました。','Face restored.');
    }
  });
  const backLabel=document.createElement('small');
  backLabel.textContent=t('戻す','Undo');
  $('#undo').append(backLabel);
  const jump=$('.benchRail');
  const topGap=benchGap;
  const preview=$('.console');
  const styleGuide=$('#styleGuide'),firstChoice=$('.firstChoice'),sourceBox=$('#source');
  function fitSteps(){
    if(!jump.isConnected)return;
    const compact=innerWidth<880;
    // Move the same undo control into the sticky row, without a second tab stop.
    const back=$('#undo');
    if(compact !== (back.parentElement===jump)){
      const focused=document.activeElement===back;
      if(compact)jump.append(back);
      else $('#quickSave').after(back);
      if(focused)back.focus({preventScroll:true});
    }
    // On phones, explain the preview before the face, outside the sticky controls.
    const anchor=compact?firstChoice:sourceBox;
    if(styleGuide.parentNode!==anchor.parentNode)anchor.before(styleGuide);
    const top=compact && getComputedStyle(preview).position==='sticky'?preview.offsetHeight:0;
    // Leave room for a full editing group, also when a zoomed mouth or A/B view opens.
    const pin=compact && innerHeight-top-jump.offsetHeight>=210;
    jump.classList.toggle('pinSteps',pin);
    jump.style.setProperty('--preview-bottom',top+'px');
  }
  listen('#moreSpace',()=>{
    const button=$('#moreSpace'),editor=$('.editor');
    const pinned=getComputedStyle(preview).position==='sticky'&&preview.getBoundingClientRect().top<=1;
    const offset=()=>editor.getBoundingClientRect().top-benchGap();
    const before=offset();
    const expand=button.getAttribute('aria-pressed')!=='true';
    button.setAttribute('aria-pressed',String(expand));
    button.textContent=expand?t('道具を表示','Show tools'):t('広く編集','More room');
    fitSteps();
    if(pinned){
      // Keep the same feature just below the toolbar in both layouts.
      window.scrollBy({top:offset()-before,behavior:'instant'});
    }
  });
  const sizes=new ResizeObserver(fitSteps);
  sizes.observe(preview);sizes.observe(jump);
  window.addEventListener('resize',fitSteps);
  fitSteps();
  // All four stations are always available. Jumping never changes the draft.
  const steps=[...jump.querySelectorAll('.benchJump button')];
  const anchors=steps.map(b=>document.getElementById(b.getAttribute('aria-controls')));
  // At the bottom, steps 03 and 04 may fit together. Remember which one
  // was requested, including on touch browsers that don't focus a tapped button.
  let endStep,reviewingPair=false;
  const updateStep=()=>{
    if(!jump.isConnected)return;
    const y=topGap()+40;
    let index=0;
    anchors.forEach((a,i)=>{if(a.getBoundingClientRect().top<=y)index=i});
    const panel=$('#sculptPanel');
    if(!panel.hidden && panel.getBoundingClientRect().bottom>=y && panel.getBoundingClientRect().top<=y+120)index=1;
    if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-1){
      index=endStep===2 && $('#editRecall').getBoundingClientRect().bottom>topGap()?2:3;
    }else endStep=undefined;
    // Short screens can't pin the A/B preview. While viewing the selected pair
    // there, keep 03 active rather than reporting a return to the starting faces.
    if(reviewingPair){
      if(reference&&preview.getBoundingClientRect().bottom>0&&getComputedStyle(preview).position!=='sticky')index=2;
      else reviewingPair=false;
    }
    if(steps[index].hasAttribute('aria-current'))return;
    $('.editor').dataset.step=index+1;
    steps.forEach((b,i)=>{
      if(i===index)b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    });
  };
  let stepFrame;
  const queueStep=()=>{if(!stepFrame)stepFrame=requestAnimationFrame(()=>{stepFrame=0;updateStep()})};
  const trackEnd=e=>{
    if(e.target.closest('.recallCard,.afterRecall'))endStep=2;
    if(e.target.closest('.optionsBar,.saveRow'))endStep=3;
    queueStep();
  };
  $('.editor').addEventListener('focusin',trackEnd);
  $('.editor').addEventListener('pointerdown',trackEnd);
  window.addEventListener('scroll',queueStep,{passive:true});
  window.addEventListener('resize',queueStep);
  function visit(i,focus){
    reviewingPair=false;
    endStep=i;
    const el=focus||$(['#otherFaces','.featureTabs [aria-pressed=true]','#editRecall','#finishNearSave'][i]);
    el.focus({preventScroll:true});
    const top=anchors[i].getBoundingClientRect().top-topGap();
    // A short screen may fit the heading but clip its first action.
    window.scrollBy(0,Math.max(top,el.getBoundingClientRect().bottom-innerHeight+6));
    updateStep();
  }
  // Reflow after a selection can otherwise leave the last slider of 02 in view.
  $('.editor').addEventListener('variantpicked',()=>requestAnimationFrame(()=>{
    if(!jump.isConnected||modal.open||!reference)return;
    const next=$('#finishThisFace');
    fitSteps();
    if(getComputedStyle(preview).position!=='sticky'){
      reviewingPair=true;
      $('#compare').focus({preventScroll:true});
      preview.scrollIntoView({block:'start'});
      updateStep();
    }else{
      visit(2,next);
      const extra=next.getBoundingClientRect().bottom-innerHeight;
      if(extra>0)window.scrollBy(0,extra+10);
    }
  }));
  // Inline actions and shortcuts share targets, focus and scroll offsets.
  $('.bench').querySelectorAll('button[aria-controls]').forEach(button=>{
    const i=anchors.findIndex(a=>a.id===button.getAttribute('aria-controls'));
    if(i>=0)button.onclick=()=>visit(i);
  });
  queueStep();
  // A native focus move can stop behind the sticky preview, especially when
  // the keyboard moves up a row on the tooth chart. Scroll only if occluded.
  $('.editor').addEventListener('focusin',e=>{
    const el=e.target;
    if(jump.contains(el)||!el.matches(':focus-visible'))return;
    requestAnimationFrame(()=>{
      if(document.activeElement!==el||!el.isConnected)return;
      const gap=topGap(),r=el.getBoundingClientRect();
      if(r.top<gap)window.scrollBy(0,r.top-gap);
    });
  });
  $$('[data-group]').forEach(b=>b.onclick=()=>{group=+b.dataset.group;hint='';controls();draw();sound();
    const top=$('.featureTabs').getBoundingClientRect().top;
    const gap=topGap();
    if(top<gap||top>Math.max(innerHeight-380,gap+36))window.scrollBy(0,top-gap)});

  listen('#reset',()=>{resetView();setDesign(M.presets[0])});
  listen('#undo',()=>history(undo,redo));listen('#redo',()=>history(redo,undo));
  listen('#featureExport',()=>{finishEdit();openFeatures({draft:design,pin:pinned?.d})});
  listen('#quickSave',()=>{
    $('.editor .flexHead').after($('#savedAlbum'));savePortrait();
  });
  listen('#store',()=>{
    $('.saveRow').before($('#savedAlbum'));savePortrait();
  });listen('#png',()=>printPortrait(design));
  unmountGuide=()=>{
    sizes.disconnect();
    window.removeEventListener('resize',fitSteps);
    window.removeEventListener('scroll',queueStep);
    window.removeEventListener('resize',queueStep);
    cancelAnimationFrame(stepFrame);
  };
  listen('#guide',()=>go(1));listen('#savedAlbum',()=>go(3));
  listen('#listDiff',()=>{
    const changes=comparisonRows(reference,design.params);
    const rows=changes.map(r=>'<tr><th scope="row">'+r.label+'</th><td>'+r.a+'</td><td>'+r.b+'</td></tr>').join('');
    dialog(changes.length?t('2案の違い','Differences')+' · '+changes.length:t('形は同じです','Same settings'),
      (comparisonNotes()?'<p class="evidence">'+comparisonNotes()+'</p>':'')+
      (changes.some(r=>r.key==='dental')?'<p class="fine">'+t('歯は本人の左右で、中央から外へ1・2・3と数えます。','Left and right are the subject’s own sides.')+'</p>':'')+'<table class="differences"><thead><tr><th>'+t('部位','Feature')+'</th><th>'+t('A・固定','A · Pinned')+'</th><th>'+t('B・編集','B · Draft')+'</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      (changes.length?'<button id="spotStart">'+t('この2案で見分けに挑戦','Can you tell these two apart?')+'</button>':'')+
      '<p>'+t('設定値を比べています。眼鏡を外したときのつるの色など、画面に表れない違いも含みます。','This includes stored settings, even the arm color when glasses are off.')+'</p>'+compareButton());
    const detail=StudioSpot.detailFor(changes.map(r=>r.key),t);
    if(detail){
      const pair=document.createElement('div');
      pair.className='benchDetails';
      const label=document.createElement('p');
      label.className='fine';label.textContent=detail.label;
      [reference,design.params].forEach((params,i)=>{
        const figure=document.createElement('figure'),tile=document.createElement('canvas');
        const caption=document.createElement('figcaption');
        caption.textContent=i?t('B・編集','B · Draft'):t('A・固定','A · Pinned');
        tile.setAttribute('aria-hidden','true');
        ForgeWorkshop.inspect(tile,params,detail.id);
        figure.append(tile,caption);pair.append(figure);
      });
      modal.querySelector('.differences').before(label,pair);
    }
    if(changes.length)listen('#spotStart',()=>StudioSpot.open({t,$,dialog,modal,left:reference,right:design.params,rows:changes,back:()=>$('#listDiff').click()}));
    listen('#pairImage',printComparison);
  });
  listen('#compare',()=>{
    pin(reference?null:design,draftName,draftNote,draftName);
    draw();sound();
  });
  for(const selector of ['#rate','#editRecall'])listen(selector,()=>ratingDialog());
  for(const selector of ['#browse','#memoryStart'])listen(selector,()=>ratingDialog(true));
  const openFinish=()=>{
    finishEdit();
    const note=[sourceNote(design)];
    const ratings=ratingNotes(design);
    if(ratings.length)note.push(t('今の確信度　','Current ratings · ')+ratings.join(' / '));
    ForgeProofs.finish({$,dialog,modal,t,note,params:M.clean(design.params),view:{...view},paired:!!reference,download});
  };
  listen('#finish',openFinish);listen('#finishNearSave',openFinish);
  listen('#mask',()=>{showMask=!showMask;syncRatings();draw()});
  $('#scene').value=view.scene;
  $('#scene').onchange=e=>{view.scene=+e.target.value;draw()};
  compareControls();
  wireView();
  sculpt=window.ForgeSculpt.mount({host:$('#sculptHost'),glass:$('#glass'),canvas:$('#portrait'),panel:$('#sculptPanel'),
    benchGap,getDesign:()=>design,getView:()=>({...view,compare:!!reference}),t,change:applyChanges,notify,schedule});
  controls();draw();showPrevious();draftInfo();
  if(resumed)$('#startHint').textContent=draftText();
}
function controls(){
  $('.console').classList.remove('dentalFocus');
  extraUI=dentalUI=null;syncRatings();preview=null;$('#savedAlbum').hidden=!design.family;
  $$('[data-group]').forEach(b=>b.setAttribute('aria-pressed',group===+b.dataset.group));
  $('#controls').innerHTML=M.groups[group][2].filter(k=>k!=='age').map(k=>{
    const f=M.fields[k],v=design.params[k];
    const num=f.length===6;
    const ends=num?'<span class="ends"><span>'+f[en?4:2]+'</span><span>'+f[en?5:3]+'</span></span>':'';
    return '<div id="field-'+k+'" class="part'+(k===hint?' picked':'')+'">'+
      '<div class="caption"><span id="label-'+k+'">'+featureLabel(k)+'</span>'+ends+
      (num?'<output for="val-'+k+'" id="out-'+k+'">'+desc(k,v)+'</output>':'')+'</div>'+
      (num?`<div class="adjust"><button data-shift="-1" data-field="${k}" aria-label="${title(k)} ${f[en?4:2]}">−</button><input type="range" aria-labelledby="label-${k}" id="val-${k}" data-field="${k}" min="-4" max="4" value="${v}"><button data-shift="1" data-field="${k}" aria-label="${title(k)} ${f[en?5:3]}">＋</button></div>`:
      '<div role="group" aria-labelledby="label-'+k+'" class="opts">'+(k==='tone'?M.shadeOrder:f[2].map((_,i)=>i)).map(i=>`<button data-field="${k}" data-opt="${i}" aria-pressed="${i===v}">${k==='tone'?'<span class="sw sw'+i+'"></span>':['lipTint','blusher','eyeShadow','hairColor','hairGrey','browGrey','beardGrey','toothColor'].includes(k)?'<span class="sw paint" aria-hidden="true"></span>':''}${f[en?3:2][i]}</button>`).join('')+'</div>')+
      (k==='hairGrey'?'<small>'+t('髪型を選ぶと、白髪の混じり方も選べます。','Choose a hairstyle to show grey hair.')+'</small>':'')+
      (k==='beardGrey'?'<small>'+t('ひげの種類を選ぶと、白髪の混じり方も選べます。','Choose facial hair first to adjust its grey strands.')+'</small>':'')+
      (k==='toothColor'?'<small>'+t('口を開けるか、歯の状態を選ぶと色を変えられます。','Show the front teeth above to change their color.')+'</small>':'')+
      (k==='expression'&&design.params.teeth?'<small>'+t('［歯］で口の開きを調整できます。','Change the mouth opening in Teeth.')+'</small>':'')+
      (k==='mark'?'<small>'+t('正面では画面の左が本人の右です。','In front view, screen left is the model’s right.')+'</small>':'')+'</div>';
  }).join('');
  $$('[data-field]').forEach(b=>{
    const k=b.dataset.field;
    if(b.matches('input')){
      b.oninput=()=>{editStart??=M.copy(design);set(k,+b.value)};
      b.onchange=b.onblur=finishEdit;
    }else b.onclick=()=>{
      const v=b.hasAttribute('data-opt')?Number(b.dataset.opt):clamp(design.params[k]+Number(b.dataset.shift),-4,4);
      if(v===design.params[k]&&!(k==='teeth'&&design.params.mouthOpen>=0))return;
      push(design);design=M.copy(design);set(k,v);refreshSamples?.();sound();
    }
  });
  if(group===0||group===4)extraUI=ForgeExtras.mount({host:$('#controls'),group,t,historic:design.inputKind==='history',get:()=>design.params,change:applyChanges,rotate});
  if(group===4){
    const action=document.createElement('button');
    action.id='freeMarks';
    action.setAttribute('aria-controls','sculptPanel');
    action.textContent=t('ほくろ・傷を顔に直接描く','Draw moles and scars on the face');
    action.onclick=e=>sculpt.openMarks(e.detail===0,action.dataset.convert==='yes');
    $('#label-mark').textContent=t('頬の印（定位置）','Preset cheek mark');
    $('#field-mark').append(action);
  }
  if(group===5){
    const row=document.createElement('div');
    row.className='makeupActions';
    row.innerHTML='<p class="fine">'+t('顔の形はそのまま、化粧だけを変えます。','Try cosmetics without changing the shape of the face.')+'</p><button id="noMakeup">'+t('化粧を落とす','Remove makeup')+'</button>';
    $('#controls').prepend(row);
    $('#noMakeup').onclick=()=>{applyChanges({lipTint:0,blusher:0,eyeLine:0,eyeShadow:0},'once');sound()};
  }
  if(group===7){
    const row=document.createElement('div');
    row.className='toothView';
    row.innerHTML=`<div class="mouthViews" role="group" aria-label="${t('拡大図の見え方','Close-up view')}">
      <button id="inspectTeeth">${t('確認用に開く','Inspect teeth')}</button>
      <button id="dentalFocus" aria-controls="ground">${t('歯だけ表示','Teeth only')}</button>
      <button id="normalMouth">${t('ふだんの口元','As posed')}</button></div>
      <figure><canvas id="mouthDetail" width="540" height="270" aria-hidden="true"></canvas>
        <figcaption><span>${t('本人の右','Their right')}</span><strong id="viewName"></strong><span>${t('本人の左','Their left')}</span></figcaption>
      </figure><p class="fine" id="mouthNote"></p>`;
    $('#controls').prepend(row);
    const panel=document.createElement('div');
    row.after(panel);
    dentalUI=DentalPanel.mount({host:panel,t,get:()=>design.params,change:(patch,phase)=>{
      if('mouthOpen' in patch)examining=false;
      if(patch.dental)examining=true;
      applyChanges(patch,phase);
    }});
    const bar=$('.console');
    const panTo=(target,focus)=>{
      focus.focus({preventScroll:true});
      window.scrollBy(0,target.getBoundingClientRect().top-benchGap());
    };
    $('#dentalFocus').onclick=()=>{
      examining=true;draw();
      bar.classList.add('dentalFocus');
      panTo(panel,$('#wholeFace'));
    };
    $('#wholeFace').onclick=()=>{
      bar.classList.remove('dentalFocus');
      panTo(row,$('#dentalFocus'));
    };
    $('#inspectTeeth').onclick=()=>{examining=true;schedule()};
    $('#normalMouth').onclick=()=>{examining=false;schedule()};
    $('#label-teeth').textContent=t('上の前歯の例','Upper incisor presets');
    const help=document.createElement('p');help.className='fine';
    help.textContent=t('「指定なし」は1本ずつの設定を使います。例を押すと口の開きが自動に戻り、欠けや欠損はその歯の設定に優先します。','Choose “No preset” to use your individual edits. Selecting a preset resets opening to Auto. Chips and missing teeth override that incisor’s setting.');
    $('#field-teeth').prepend(help);
  }
  if(group===6){
    const note=document.createElement('p');note.className='fine';
    note.textContent=t('しわやたるみは年齢と別に調整できます。しみやニキビを一つずつ置くには、顔の下の［印を描く］を選びます。','Set wrinkles and sagging independently of age. Use Marks to place individual spots or pimples.');
    $('#controls').prepend(note);
  }
  if(group===1){
    const row=document.createElement('div');row.className='eyeOffsets';
    row.innerHTML='<p class="fine">'+t('両目の開きに、片目ずつ調整を加えます。正面で向かって左が本人の右目です。','Fine-tune each side relative to Both eyes. Their right eye is on your left in front view.')+'</p><button id="resetEyes">'+t('左右の調整を戻す','Reset offsets')+'</button>';
    $('#field-aperture').after(row);
    $('#resetEyes').onclick=()=>applyChanges({apertureRight:0,apertureLeft:0},'once');
  }
  if(group===3){
    const note=document.createElement('p');note.className='fine';
    note.textContent=t('髪型は12種類。結んだ髪は［真横］や［後ろ］で見比べられます。眉の白髪は［目・眉］で調整します。','Choose from 12 styles. Turn the face to see a ponytail or bun. Set grey brows in Eyes.');
    $('#controls').prepend(note);
  }
  syncExtras();
  refreshSamples=W.catalog($('#controls'),group,()=>design.params,p=>{preview=p;schedule()},applyChanges,t);
  buttons();showSource();
}
// Keep the close-up in front view while the main head turns. Rebuild only
// when the draft or the live sample changes, never on a camera drag alone.
function drawMouthDetail(p){
  const box=$('#mouthDetail');
  if(!box)return;
  const stamp=JSON.stringify([p,examining]);
  if(stamp===box.dataset.stamp)return;
  $('#inspectTeeth').setAttribute('aria-pressed',examining);
  $('#normalMouth').setAttribute('aria-pressed',!examining);
  $('#viewName').textContent=examining?t('確認用','Inspect'):t('ふだん','As posed');
  $('#mouthNote').textContent=examining?
    t('拡大図だけ口を開けています。保存する顔は「口の開き」で調整できます。','Only the close-up opens wide. The slider controls the saved face.'):
    t('保存する顔と同じ開きです。歯を編集すると拡大図だけ開きます。','Same opening as the saved face. Editing a tooth opens just this detail.');
  const source=document.createElement('canvas');
  source.width=source.height=box.width;
  Forge3D.draw(source,examining?{...p,mouthOpen:100}:p,{dentalDetail:true,finish:dentalUI?.locate});
  box.getContext('2d').drawImage(source,0,(source.height-box.height)/2,box.width,box.height,0,0,box.width,box.height);
  $('#mouthInset').getContext('2d').drawImage(box,0,0);
  dentalUI?.mark(examining);
  box.dataset.stamp=stamp;
}
function set(k,v){
  design.params[k]=v;
  if(k==='teeth'){design.params.mouthOpen=-1;examining=false}
  if($('#out-'+k)){
    $('#out-'+k).textContent=desc(k,v);$('#val-'+k).value=v;
    if(k==='nose'||k==='chin')$('#label-'+k).textContent=featureLabel(k);
  }else $$('button[data-field="'+k+'"]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.opt)===v));
  if(['hair','beard','teeth','glasses','apertureRight','apertureLeft',...M.regions.makeup].includes(k))syncExtras();
  hint=k;showSource();buttons();schedule()
}
function sourceNote(d){
  if(!d.inputKind)return originNote(d);
  const start=M.inputLabel(d,t)+t('を参考にした案。',' used as a guide.');
  return d.source==='studio'?start+t(' 形は目印からの近似で、手動で変更できます。',' Shape is approximate and editable.'):start+' '+originNote(d);
}
function editedClues(d){
  return ['hair','glasses','nose'].filter(k=>M.provenance(d,k)==='edited');
}
function originNote(d){
  if(d.source==='memory'){
    if(!d.answers)return t('以前の記録のため、保留した部位は不明です。','Earlier record. Unanswered features unknown.');
    const unknown=M.recallKeys.filter(k=>typeof d.answers[k]==='string');
    const labels=unknown.map(k=>title(k)+' · '+(d.answers[k]==='forgot'?t('覚えていない','Forgot'):t('見なかった','Didn’t look')));
    const notes=[];
    if(d.observed){
      const missed=M.recallKeys.filter(k=>Number.isInteger(d.answers[k])&&d.observed[k]!==d.answers[k]);
      const matches=M.recallKeys.length-unknown.length-missed.length;
      notes.push(t('最初の回答（4項目）　'+matches+'一致・'+missed.length+'違い・'+unknown.length+'保留。',
        'Initial answers (4 features) · '+matches+' matched, '+missed.length+' different, '+unknown.length+' open.'));
      for(const k of missed)notes.push(title(k)+t('　お題は',' · Original ')+desc(k,d.observed[k])+t('、回答は',' / answered ')+desc(k,d.answers[k]));

    }else notes.push(t('以前の記録です。お題との一致は不明です。','Earlier record. Match status unknown.'));
    if(labels.length)notes.push(t('保留した部位は仮置きです。','Stand-ins · ')+labels.join(' / '));
    const edited=M.recallKeys.filter(k=>M.provenance(d,k)==='edited');
    if(edited.length)notes.push(t('回答後に変更　','Edited after recall · ')+edited.map(title).join(' / '));
    if(M.changed(d.base,d.params).some(k=>!M.recallKeys.includes(k)))
      notes.push(t('課題の4項目以外にも編集があります。','Other edits fall outside the four questions.'));
    return notes.map(s=>/[.。]$/.test(s)?s:s+t('。','.')).join(t('　',' '));
  }
  if(d.source==='case'){
    const edited=editedClues(d);
    const changed=edited.length?t('証言の案から変更　','Edited from the witness draft · ')+edited.map(title).join(' / ')+t('。','.'):t('顔の3項目は元のまま。','Three witness settings unchanged.');
    const ear=d.earReport===undefined?'':t('　席2の証言（右耳）　',' Seat 2 · Right ear · ')+({
      unknown:t('耳飾りは未確認。席1からは柱の陰で、席2の人が話したのは眼鏡のつるだけです。','Earring unconfirmed. A pillar blocked the view from seat 1. Seat 2 mentioned only the glasses arm.'),
      no:t('耳飾りなし。','No earring.'),
      yes:t('小さな金色の輪あり。','Small gold hoop.')
    })[d.earReport]+t('耳飾りは模型に反映しません。',' Earrings are not drawn.');
    return t('証言は短髪・丸眼鏡・ふちより前に出た鼻先。','Witness account · Short hair, round glasses, nose projecting beyond the rim. ')+changed+t('　あごなど、証言にない形は仮置きです。',' Other features, including the chin, were filled in.')+ear;
  }
  return t('モンタージュには、作り手が補った部分も含まれています。','This composite includes details supplied by the artist.');
}
function showSource(){
  const flag=$('#accountEdits');
  const changed=design.source==='case'?editedClues(design):[];
  flag.hidden=!changed.length;
  flag.textContent=changed.length?t('証言の案から変更　','Edited from account · ')+changed.map(title).join(' / '):'';
  $('#styleGuide').hidden=design.source!=='studio';
  const box=$('#source');box.hidden=design.source==='studio'&&!design.inputKind;
  $('#purpose').hidden=$('#guide').hidden=!box.hidden;$('.firstChoice').hidden=!box.hidden;
  if(box.hidden)return;
  if(design.source!=='case'){
    box.textContent=sourceNote(design);
    return;
  }
  const state=k=>M.provenance(design,k)==='edited'?
    desc(k,design.base[k])+' → '+desc(k,design.params[k])+t('（変更済み）',' (edited)'):desc(k,design.base[k])+t('（元のまま）',' (original)');
  const facts=['hair','glasses','nose'];
  const open=box.querySelector('details')?.open;
  const rim=design.params.glasses===5 ? t('ふちなし眼鏡では、ふちと鼻先の位置は比べられません。','With rimless glasses you cannot check the nose against a rim.') : design.params.glasses ? '' : t('眼鏡がないので、ふちと鼻先の位置は比べられません。','Without glasses, you cannot check the nose against a rim.');
  box.innerHTML='<div>'+sourceNote(design)+'</div>'+(rim?'<p>'+rim+'</p>':'')+
    '<details'+(open?' open':'')+'><summary>'+t('証言に関わる設定値を確認','Review witness settings')+'</summary>'+
    '<p>'+facts.map(k=>title(k)+' · '+state(k)).join(' ／ ')+'</p></details>'+
    '<button id="resumeCase">'+(design.earReport===undefined?t('証言に戻る · 02 窓口へ →','Back to accounts · 02 Counter →'):t('証言に戻る · 03 証言を重ねる →','Back to accounts · 03 Combine clues →'))+'</button>';
  $('#resumeCase').onclick=()=>{
    const dest=design.earReport===undefined?'tab1':'tab2';
    go(1);$('[data-case="'+dest+'"]').click();
  };
}
let coords=[], pickSurface, moveTimer, inDrag=false;
const draftFrame=document.createElement('canvas');
// No need to rasterize the same 3D pose when switching panels. Never reuse
// a canvas that carried uncertainty marks or was a quick drag preview.
const frames=new WeakMap();
function renderPortrait(c,params){
  if(!inDrag&&!editStart){
    const key=JSON.stringify([c.width,params,view]);
    const last=frames.get(c);
    if(!showMask&&last?.key===key)return last.result;
    const result=Forge3D.draw(c,params,view);
    if(showMask)frames.delete(c);
    else frames.set(c,{key,result});
    return result;
  }
  frames.delete(c);
  const width=reference?186:276;
  if(draftFrame.width!==width)draftFrame.width=draftFrame.height=width;
  const result=Forge3D.draw(draftFrame,params,{...view,quick:true});
  const ctx=c.getContext('2d');
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(draftFrame,0,0,c.width,c.height);
  const ratio=c.width/width;
  // Paired landmarks also occur in points, so scale shared coordinates just once.
  for(const pt of new Set([...Object.values(result.points),...Object.values(result.pairs).flat()])){
    pt[0]*=ratio;pt[1]*=ratio;
  }
  if(result.skinAt){
    const low=result.skinAt;result.skinAt=(x,y)=>low(x/ratio,y/ratio);
  }
  for(const pt of [...(result.spotPoints||[]),result.cheekMark,...(result.spotPaths||[]).flat()]){
    if(pt){pt[0]*=ratio;pt[1]*=ratio}
  }
  return result;
}
function settle(){
  clearTimeout(moveTimer);
  if(inDrag){inDrag=false;schedule()}
}
function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
function updateHint(){
  const message=$('.compare span');
  const list=$('#listDiff'), visible=reference && (M.changed(reference,design.params).length||comparisonNotes());
  list.hidden=!visible;
  message.hidden=!!visible;
  if(reference){
    const diffs=comparisonRows(reference,design.params);
    list.textContent=diffs.length?t('違い・見分け','Changes & quiz')+' ('+diffs.length+')':t('根拠を見る','View notes');
    message.textContent=diffs.length?t('違い ','Changes · ')+diffs.length+'　'+diffs.slice(0,2).map(r=>r.label).join(en?', ':'・')+(diffs.length>2?'…':''):t('編集中の顔を変えてみよう','Change the current face');
    message.title=diffs.map(r=>r.label).join(' / ');
  }else{
    message.title='';
    message.textContent=hint?title(hint)+'　'+desc(hint,M.value(design.params,hint)):t('ドラッグで回転。部位を押して編集','Drag to rotate. Tap to edit.');
  }
}
function draw(){
  releasePhoto?.syncView?.();
  if(raf)cancelAnimationFrame(raf);raf=0;
  if(!$('#portrait'))return;
  $('#modelName').textContent=preview?t('試着中','Preview'):(design.source==='studio'&&design.inputKind?t('資料から制作','From reference'):nameForSource(design.source));updateHint();
  $('#magnify').textContent='×'+view.zoom.toFixed(1);
  $('#angle').textContent=view.yaw+'° / '+view.pitch+'°';
  $('#ground').dataset.scene=view.scene;
  $('#lightName').textContent=(view.scene?scenes()[view.scene]+' · ':'')+t(['光源 左','標準光','光源 右'],['Left light','Default light','Right light'])[view.light+1];
  $('#light').title=$('#light').ariaLabel=$('#lightName').textContent+' · '+t('光を切り替える','Change light');
  const z=$('#zoom'),big=view.zoom>1;
  z.title=z.ariaLabel=big?t('等倍に戻す','Original size'):t('拡大','Zoom in');z.innerHTML=icon(big?'flat':'zoom');
  $('#pinned').hidden=$('#working figcaption').hidden=!reference;
  updateCompare();
  $('#glass').classList.toggle('detail',big);
  $('#compare').innerHTML=icon('split')+(reference?t('比較を終える','End comparison')+'<small>'+t('造形・印に戻る','Back to Sculpt & Marks')+'</small>':t('今の顔をAに固定','Pin as A'));
  $('#compare').setAttribute('aria-pressed',!!reference);
  if(reference){
    $('#pinned figcaption').textContent='A · '+(refLabel||t('固定した案','Pinned'));
    $('#working figcaption').textContent='B · '+t('編集中','Current');
    const baseResult=renderPortrait($('#baseline'),reference);
    if(showMask&&W.rated(pinned.d))W.mask($('#baseline'),baseResult,pinned.d,view);
    $('#baseline').ariaLabel=readParams(reference)+' '+W.labels(pinned.d,t).join(' / ');
  }
  const c=$('#portrait');
  const resolution=reference?500:(innerWidth<640?500:760);
  if(c.width!==resolution)c.width=c.height=resolution;
  const result=renderPortrait(c,preview||design.params);
  $('#mouthInset').hidden=group!==7;
  if(group===7)drawMouthDetail(preview||design.params);
  const {points,pairs,pick}=result;
  const masked=showMask&&W.rated(design)&&!preview;
  const notes=comparisonNotes();
  const evidence=$('#evidence');
  if(evidence.textContent!==notes)evidence.textContent=notes;
  evidence.hidden=!notes;
  const finishLabel=reference?t('Bの画風','Style B'):t('画風を選ぶ','Styles');
  if($('#finishAction').textContent!==finishLabel)$('#finishAction').textContent=finishLabel;
  const nextLabel=reference?t('04　Bを仕上げる','04　Finish B'):t('04　この顔を仕上げる','04　Finish this face');
  const next=$('#finishThisFace span');
  if(next.textContent!==nextLabel){
    next.textContent=nextLabel;
    $('#toOutput').lastChild.textContent=reference?t('Bの仕上げ','Finish B'):t('仕上げ','Finish');
    $('#choiceNote').textContent=reference?t('編集中の顔はBです。','B is the face you’re editing.'):t('比較せずに進めます。','You can skip comparison.');
  }
  const shortcut=$('#finishNearSave');
  const shortcutText=reference?t('Bの鉛筆画・写実調','Pencil / realistic B'):t('鉛筆画・写実調','Pencil / realistic');
  if(shortcut.textContent!==shortcutText)shortcut.textContent=shortcutText;
  if(masked)W.mask(c,result,design,view);
  $('#mask').hidden=!W.rated(design)&&!(reference&&W.rated(pinned.d));
  $('#mask').setAttribute('aria-pressed',String(showMask&&!$('#mask').hidden));
  const free=$('#freeMarks');
  if(free){
    const preset=design.params.mark;
    const canConvert=!!(preset&&result.cheekMark&&(design.params.spots?.length||0)<12);
    free.disabled=!!reference;
    free.dataset.convert=canConvert?'yes':'no';
    const label=!canConvert?t('ほくろ・傷を顔に直接描く','Draw moles and scars on the face'):
      preset===3?t('この傷の位置・大きさを編集','Move or resize this scar'):t('このほくろの位置・大きさを編集','Move or resize this mole');
    if(free.textContent!==label)free.textContent=label;
  }
  sculpt?.sync(result);
  pickSurface=pick;
  points.ear=view.yaw>0?points.earR:points.earL;pairs.ear=[points.earL,points.earR];
  coords=Object.entries(points).flatMap(([k,v])=>(Math.abs(view.yaw)<60 && pairs[k]?pairs[k]:[v]).map(pt=>[k,pt]));
  c.ariaLabel=(M.inputLabel(design,t)||nameForSource(design.source))+' · '+readParams(design.params);
  if(masked)c.ariaLabel+=' · '+W.labels(design,t).join(' / ');
  $$('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(view.yaw)===Number(b.dataset.angle)&&view.pitch===0));
}
function rotate(y,p=0){
  view.yaw=Math.round(((y+180)%360+360)%360-180);if(view.yaw===-180)view.yaw=180;
  view.pitch=clamp(Math.round(p),-30,30);
  schedule()
}
function chooseAt(x,y){
  const c=$('#portrait'),r=c.getBoundingClientRect();
  if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
  const surface=pickSurface?.((x-r.left)/r.width,(y-r.top)/r.height);
  if(surface==='outside')return;
  if(!surface&&Math.abs(view.yaw)>100){notify(t('顔を正面に戻してから部位を選んでください。','Turn toward the front to select a feature.'));return}
  const X=(x-r.left)*c.width/r.width,Y=(y-r.top)*c.height/r.height;
  const choices=coords.filter(([k])=>M.keys.includes(k) && !['beard','tone'].includes(k) && (k!=='glasses'||design.params.glasses) && (k!=='mark'||design.params.mark));
  const distance=([k,[a,b]])=>Math.hypot(a-X,b-Y);
  const item=choices.sort((a,b)=>distance(a)-distance(b))[0];
  if(!surface && (!item || distance(item)>c.width*.23))return;
  hint=surface||item[0];group=M.groups.findIndex(g=>g[2].includes(hint));controls();sound();
  const field=group===7?$('.toothView'):$('#field-'+hint);
  if(!field)return;
  const gap=benchGap()+2;
  const box=field.getBoundingClientRect();
  if(box.top<gap||box.bottom>innerHeight-16)window.scrollBy(0,box.top-gap);
  updateHint();
}
function wireView(){
  listen('#fiveViews',fiveViews);
  $$('[data-angle]').forEach(b=>b.onclick=()=>{rotate(+b.dataset.angle);sound()});
  listen('#light',()=>{view.light=view.light===0?-1:view.light===-1?1:0;schedule();sound()});
  listen('#zoom',()=>{view.zoom=view.zoom===1?1.4:1;schedule()});
  listen('#recenter',()=>{resetView();schedule()});
  listen('#tiltUp',()=>rotate(view.yaw,view.pitch-10));
  listen('#tiltDown',()=>rotate(view.yaw,view.pitch+10));
  const g=$('#glass');let drag,tap;
  g.onpointerdown=e=>{
    tap=null;
    if(!e.isPrimary||e.button!==0||e.target.closest('button,[data-sculpt]'))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,moved:false};
    g.setPointerCapture(e.pointerId)
  };
  g.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;inDrag=true;
    clearTimeout(moveTimer);moveTimer=setTimeout(settle,140);
    rotate(drag.yaw+dx*240/g.clientWidth,drag.pitch+(e.pointerType==='touch'?0:dy*.4))
  };
  g.onpointerup=e=>{
    if(drag&&drag.id===e.pointerId&&!drag.moved)tap={x:e.clientX,y:e.clientY};
    drag=null;settle();
  };
  // A touch synthesizes click after pointerup. Scrolling earlier can put
  // another button under the finger and send that click to the wrong tool.
  g.onclick=e=>{
    const pick=tap;
    tap=null;
    if(pick&&!e.target.closest('button,[data-sculpt]'))chooseAt(pick.x,pick.y);
  };
  g.onpointercancel=g.onlostpointercapture=()=>{drag=null;settle()};
  g.onkeydown=e=>{
    if(e.target!==g)return;
    const k=e.key;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(k))return;
    e.preventDefault();
    if(k==='Home') resetView();
    rotate(view.yaw+(k==='ArrowLeft'?-10:k==='ArrowRight'?10:0),view.pitch+(k==='ArrowUp'?-5:k==='ArrowDown'?5:0))
  };
}
function listWarning(code){
  return ({
    stale:t('別のタブで人物帳が変わりました。作業中の顔はJSONで控えてから再読み込みしてください。','The album changed in another tab. Export this draft as JSON before reloading.'),
    damaged:t('以前の人物帳を読み取れません。この画面の保存は一時的です。JSONで控えてください。','Could not read the existing album. Saves are temporary. Export JSON to keep a copy.'),
    blocked:t('端末に保存できません。このページを閉じる前にJSONで控えてください。','Storage is unavailable. Export JSON before closing this page.'),
    denied:t('削除できませんでした。元の記録を残しました。','Deletion failed. The original is intact.'),
    quota:t('端末への保存に失敗しました。JSONで控えてください。','Storage failed. Export JSON instead.'),
    full:t('人物帳は24件までです。JSONで控えるか、不要な案を削除してください。','The album holds 24 entries. Export JSON or remove an entry.'),
    temporary:t('この画面だけに一時保存しました。','Saved for this page only.'),
    ok:t('人物帳に保存しました。','Saved to the album.')
  })[code]||t('処理できませんでした。','Action failed.');
}
function download(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function openFeatures(opts){
  ForgeFeatures.open({t,dialog,$,download,title,desc,toothName,toothSetting,levelName:W.levelName},opts);
}
function writeJSON(r){download(new Blob([JSON.stringify(M.serialize(r),null,2)],{type:'application/json'}),'montage-forge.json')}
const compareButton=()=>'<button class="primary" id="pairImage">'+t('2案を1枚の画像にする','Make a comparison sheet')+'</button>';
function printLines(d,max){
  const rows=[];
  for(const text of [sourceNote(d),ratingNotes(d).join(' / ')]){
    let line='';
    for(const part of text.match(/[a-zA-Z0-9’]+[.,!?)]*\s*|.[。、！？）]*/gu)||[]){
      if(line.length+part.length>max){rows.push(line.trim());line=''}
      line+=part;
    }
    if(line.trim())rows.push(line.trim());
  }
  return rows;
}
function printComparison(){
  if(!reference)return;
  const diffs=comparisonRows(reference,design.params);
  const notes=[pinned.d,design].flatMap((d,i)=>printLines(d,en?104:63).map(s=>(i?'B  ·  ':'A  ·  ')+s));
  const c=document.createElement('canvas'),w=c.width=1660,h=c.height=1170+Math.ceil(diffs.length/2)*44+notes.length*35;
  const ctx=c.getContext('2d');
  const font=(px,bold=true)=>ctx.font=(bold?'bold ':'')+px+'px sans-serif';
  ctx.fillStyle='#f7f1df';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#123735';ctx.fillRect(0,0,w,96);
  ctx.fillStyle='#f7f1df';ctx.font='bold 50px Georgia';ctx.fillText('Montage Forge',44,65);
  ctx.textAlign='right';font(29);ctx.fillText(t('架空の人物　2案の比較','Fictional portraits · Comparison'),w-44,60);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=848;
  ctx.imageSmoothingQuality='high';
  for(const [i,params] of [reference,design.params].entries()){
    const baseX=36+i*800;
    ctx.fillStyle='#123735';font(29);ctx.textAlign='left';
    ctx.fillText(i?t('B　編集中','B   Current draft'):t('A　固定した案','A   Pinned portrait'),baseX,151);
    for(const [j,yaw] of [0,90].entries()){
      const x=baseX+386*j,y=172;
      ctx.fillStyle='#d2d4c8';ctx.fillRect(x,y,380,380);
      Forge3D.draw(canvas,params,{yaw});ctx.drawImage(canvas,x,y,380,380);
    }
    const yaw=view.yaw,pitch=view.pitch;
    const viewY=566;
    ctx.fillStyle='#d2d4c8';ctx.fillRect(baseX,viewY,766,390);
    Forge3D.draw(canvas,params,{yaw,pitch,light:view.light,scene:view.scene});ctx.drawImage(canvas,baseX+188,viewY,390,390);
    ctx.fillStyle='#123735';font(22);ctx.fillText(yaw+'° / '+pitch+'°',baseX+18,viewY+40);
  }
  ctx.textAlign='left';ctx.fillStyle='#123735';font(28);
  ctx.fillText(t('設定の違い　A → B','Changed settings    A → B')+'    ('+diffs.length+')',38,1011);
  font(24,false);
  diffs.forEach((r,i)=>ctx.fillText(r.label+'    '+r.a+' → '+r.b,38+800*(i%2),1057+44*Math.floor(i/2),764));
  font(23,false);
  notes.forEach((line,i)=>ctx.fillText(line,38,h-102-(notes.length-1-i)*35,w-76));
  font(22);ctx.fillText(t('作り手が補った特徴を含みます。設定の違いは、人物が同じかどうかを表しません。','Some features were filled in. These differences cannot establish identity.'),38,h-56);
  font(19,false);ctx.fillText('Montage Forge   /   IPUSIRON   ·   MakeHuman hm08   CC0',38,h-21);
  presentImage(c,t('2案の比較','Comparison sheet'),diffs.map(r=>r.label).join(' / '),'montage-forge-comparison.png');
}
function fiveViews(){
  const d=M.copy(design), horizontal=[-90,-45,0,45,90];
  const title=t('5方向で見比べる','Five views')+(reference?t(' · 編集中のB',' · Current portrait B'):'');
  dialog(title,`<div class="contactStrip">${horizontal.map(n=>`<button data-yaw="${n}" aria-pressed="${view.yaw===n&&!view.pitch}"><canvas width="210" height="210" aria-hidden="true"></canvas>${n}°</button>`).join('')}</div>
    <p>${t('写真を押すと、その角度で作業台に戻ります。後ろ姿を残すには、作業台で［後ろ］を選んでから、ここで［今の角度の画像を作る］を押します。','Choose a view to edit at that angle. For a rear portrait, choose Back in the studio and then Use current angle here.')}</p>
    <button class="primary" id="sheetFive">${t('5方向の画像を作る','Make a five-view sheet')}</button>
    <button id="sheetOne">${t('今の角度の画像を作る','Use current angle')}</button>`);
  const shots=$$('.contactStrip button');
  const preview=(canvas,yaw,asIs=false)=>Forge3D.draw(canvas,d.params,{yaw,pitch:asIs?view.pitch:0,light:view.light,scene:view.scene,fit:.90});
  for(const [i,b] of shots.entries()){
    b.onclick=()=>{modal.close();rotate(horizontal[i]);sound()};
    preview(b.firstElementChild,horizontal[i]);
  }
  function sheet(one){
    const ctx=document.createElement('canvas').getContext('2d');
    const edge=one?1000:490, width=ctx.canvas.width=(edge+16)*(one?1:5)+44;
    const notes=printLines(d,one?(en?76:45):(en?160:106));
    const height=ctx.canvas.height=edge+178+(notes.length-1)*30;
    ctx.fillStyle='#17181a';ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#efbc7c';ctx.font='bold 36px Georgia';ctx.fillText('Montage Forge',30,56);
    ctx.textAlign='right';ctx.font='bold 23px sans-serif';
    ctx.fillText(t('架空の人物','Fictional portrait'),width-30,56);
    ctx.textAlign='left';
    (one?[view.yaw]:horizontal).forEach((n,i)=>{
      const frame=document.createElement('canvas');frame.width=frame.height=edge;
      preview(frame,n,one);
      const x=30+i*(edge+16);
      ctx.fillStyle='#383c40';ctx.fillRect(x,85,edge,edge);ctx.drawImage(frame,x,85);
      ctx.fillStyle='#f7efd9';ctx.fillText(n+'°'+(one?' / '+view.pitch+'°':''),x,edge+128);
    });
    ctx.font='19px sans-serif';notes.forEach((s,i)=>ctx.fillText(s,30,edge+161+i*30,width-60));
    presentImage(ctx.canvas,one?t('今の角度','Current angle'):title,sourceNote(d),one?'montage-forge-angle.png':'montage-forge-five.png');
  }
  listen('#sheetFive',()=>sheet(false));listen('#sheetOne',()=>sheet(true));
}
function printPortrait(d){
  const lines=printLines(d,en?92:54),extra=(lines.length-1)*36;
  const c=document.createElement('canvas'),w=c.width=1500,h=c.height=1490+extra,ctx=c.getContext('2d');
  ctx.fillStyle='#f7f1df';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#123735';ctx.fillRect(0,0,w,102);
  ctx.fillStyle='#f7f1df';ctx.font='bold 55px Georgia';ctx.fillText('Montage Forge',44,68);
  ctx.textAlign='right';ctx.font='bold 28px sans-serif';ctx.fillText((M.inputLabel(d,t)||nameForSource(d.source))+'   /   '+t('架空の人物','Fictional portrait'),w-45,62);
  const model=document.createElement('canvas');model.width=model.height=860;ctx.imageSmoothingQuality='high';
  [0,45,-90,90].forEach((yaw,i)=>{
    const x=40+(i%2)*720,y=130+Math.floor(i/2)*614;
    ctx.fillStyle='#d2d4c8';ctx.fillRect(x,y,700,594);
    Forge3D.draw(model,d.params,{yaw,fit:.917});ctx.drawImage(model,x+53,y,594,594);
    ctx.fillStyle='#123735';ctx.font='bold 21px monospace';ctx.fillText('0'+(i+1)+' / '+yaw+'°',x+678,y+44);
  });
  ctx.textAlign='left';ctx.font='bold 24px sans-serif';
  lines.forEach((s,i)=>ctx.fillText(s,43,1393+i*36,w-86));
  ctx.fillText('Montage Forge    /    IPUSIRON     ·     3D base   MakeHuman hm08   CC0',43,h-30);
  presentImage(c,t('正面・斜め・左右の横顔','Front, three-quarter and both profiles'),sourceNote(d),'montage-forge.png',!!reference&&d===design);
}
function presentImage(c,caption,detail,filename,pair=false){
  const destination=stage.firstElementChild;
  const fromModal=modal.open;
  c.toBlob(b=>{
    if(!destination?.isConnected || (fromModal&&!modal.open))return;
    if(!b){notify(t('画像を作成できません。','Could not create the image.'));return}
    dialog(caption,'<img class="proof" alt="'+t('正面と横顔の記録','Front and profile portraits')+'"><p>'+t('保存できないときは、画像を右クリックするか長押しして保存してください。','If the download fails, right-click or touch and hold the image to save it.')+'</p><button id="saveImage" class="primary">'+t('PNGを保存','Download PNG')+'</button> '+(pair?compareButton():''));
    $('.proof').alt=caption+' · '+detail;
    if(pair)listen('#pairImage',printComparison);
    if(fromModal)$('#saveImage').focus();
    const url=URL.createObjectURL(b);
    $('.proof').src=url;modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
    listen('#saveImage',()=>download(b,filename));
  });
}
const {album,savePortrait,saveCandidates}=window.ForgeAlbum.create({M,t,$,modal,shelf,dialog,listen,listWarning,readParams,title,desc,comparisonRows,
  nameForSource,sourceNote,render,refreshNav,go,notify,sound,printPortrait,writeJSON,openFeatures,bring,names,
  compareRecord:(r,name)=>{
    pin(r,r.name,r.note,name);resetView();go(0);
    notify(t('左が人物帳、右が編集中の案です。','Album on the left, draft on the right.'));
  },
  get:()=>({design,draftName,draftNote,comparing:!!reference}),saved:r=>{
    draftName=r.name;draftNote=r.note;
    // Favorites also update the current draft while the album replaces the studio.
    const link=$('#savedAlbum');
    if(link)link.hidden=false;
    for(const k of ['family','revision','tags','favorite'])design[k]=r[k];
  }});
document.body.classList.toggle('still',!motion);
StudioMaterial.ready.catch(()=>{}).then(()=>{shell();render()});
})();
