/* A/B recognition practice. The two source portraits stay untouched. */
(()=>{
'use strict';
// Compare a pair at thumbnail scale. A few off-by-one pixels can result from shading.
function distinguishable(images){
  const samples=images.map(c=>{
    const tile=document.createElement('canvas');
    tile.width=192;tile.height=Math.round(192*c.height/c.width);
    const ctx=tile.getContext('2d');
    ctx.drawImage(c,0,0,tile.width,tile.height);
    return ctx.getImageData(0,0,tile.width,tile.height).data;
  });
  const [a,b]=samples;
  let count=0;
  for(let i=0;i<a.length;i+=4){
    if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>=8 && ++count>=4)return true;
  }
  return false;
}
function closeUps(t){
  return [
    {id:'eyes',label:t('目元・眼鏡なし','Eyes without glasses'),keys:[...ForgeModel.groups[1][2],'eyeLine','eyeShadow']},
    {id:'teeth',label:t('歯・口を開けて表示','Teeth with mouth open'),keys:['teeth','toothColor','dental']},
    {id:'ear',label:t('右耳・髪と眼鏡なし','Right ear · no hair or glasses'),keys:['ear']}
  ];
}
// Use the same view in saved portraits, comparison and the matching exercise.
function detailFor(keys,t){
  return keys.length?closeUps(t).find(v=>keys.every(key=>v.keys.includes(key))):null;
}
function open({t,$,dialog,modal,left,right,rows,back,album=false}){
  const views=[
    {id:'face',label:t('顔全体・正面','Front'),yaw:0},
    {id:'right',label:t('横顔・右耳側（+90°）','Right profile (+90°)'),yaw:90},
    {id:'left',label:t('横顔・左耳側（−90°）','Left profile (−90°)'),yaw:-90}
  ];
  const details=closeUps(t);
  views.push(...details.filter(v=>rows.some(r=>v.keys.includes(r.key))));
  dialog(t('2案を見分ける','Spot the match'),`<div class="spot"></div>
    <button id="spotBack">${album?t('2案を選び直す','Choose portraits'):t('違いの一覧に戻る','Back to changes')}</button>`);
  const panel=$('.spot');
  const sides=t(['左','右'],['Left','Right']);
  const name=i=>i===0?'A':'B';
  // Start with a close-up only if it covers every change in this pair.
  let view=views.find(v=>v.keys&&rows.every(r=>v.keys.includes(r.key)))||views[0];
  let images,timed=true,timer,target,order;
  function stop(){
    clearInterval(timer);
    document.removeEventListener('visibilitychange',interrupt);
    window.removeEventListener('pagehide',interrupt);
  }
  function interrupt(){
    stop();
    if(modal.open&&panel.isConnected)setup(t('観察を中断しました。もう一度始められます。','Observation interrupted. Start again when ready.'));
  }
  modal.addEventListener('close',stop,{once:true});
  $('#spotBack').onclick=()=>{
    stop();
    modal.removeEventListener('close',stop);
    back();
    const previous=$('#spotStart');
    previous?.focus({preventScroll:true});
    previous?.scrollIntoView({block:'center'});
  };
  function step(title,html){
    panel.innerHTML=`<h3 id="spotStep" tabindex="-1">${title}</h3>`+html;
    modal.scrollTop=0;
    $('#spotStep').focus({preventScroll:true});
  }
  function setup(message){
    step(message||t('1枚を覚えて見つけよう','Find the portrait from memory'),
      `<p>${t('1枚を覚えて、左右に並んだ2枚から選びます。並び順は毎回ランダムです。','Study one portrait, then pick it from a pair. The order is random each time.')}</p>
       <label for="spotView">${t('見比べる部分','View')}</label>
       <select id="spotView">${views.map(v=>`<option value="${v.id}">${v.label}</option>`).join('')}</select>
       <button class="primary" id="spotTimed">${t('5秒間見る','Study for 5 seconds')}</button>
       <button id="spotFree">${t('時間を決めずに見る','Study at my own pace')}</button>`);
    const select=$('#spotView');
    select.value=view.id;
    select.onchange=()=>{view=views[select.selectedIndex]};
    $('#spotTimed').onclick=()=>start(true);
    $('#spotFree').onclick=()=>start(false);
  }
  function start(limit){
    timed=limit;
    images=[left,right].map(p=>{
      const c=document.createElement('canvas');
      c.setAttribute('aria-hidden','true');
      if(view.keys)ForgeWorkshop.inspect(c,p,view.id);
      else{
        c.width=c.height=440;
        Forge3D.draw(c,p,{yaw:view.yaw,fit:.93});
      }
      return c;
    });
    if(!distinguishable(images)){
      setup(t('この表示では差が小さすぎます。別の表示か設定を試してください。','Too little visual difference here. Try another view or edit a feature.'));
      return;
    }
    study();
  }
  function describe(i){
    const relevant=rows.filter(r=>!view.keys||view.keys.includes(r.key));
    return relevant.map(r=>r.label+' '+(i===0?r.a:r.b)).join(t('、',', '));
  }
  function study(){
    target=Math.random()<.5?0:1;
    order=Math.random()<.5?[0,1]:[1,0];
    step(t('この1枚を覚えよう','Remember this portrait'),
      `<div class="spotSample" role="img"></div>
       <p class="spotNote">${view.label} <span role="timer" id="spotTime"></span></p>
       <button class="primary" id="spotNext">${t('覚えたので選ぶ','Ready to choose')}</button>`);
    $('.spotSample').append(images[target]);
    $('.spotSample').setAttribute('aria-label',describe(target));
    $('#spotNext').onclick=choose;
    if(!timed)return;
    document.addEventListener('visibilitychange',interrupt);
    window.addEventListener('pagehide',interrupt);
    const until=performance.now()+5000;
    function tick(){
      if(!modal.open||!panel.isConnected){stop();return}
      const seconds=Math.ceil((until-performance.now())/1000);
      if(seconds<=0)choose();
      else $('#spotTime').textContent=t(`　残り${seconds}秒`,` · ${seconds}s left`);
    }
    timer=setInterval(tick,200);
    tick();
  }
  function choose(){
    stop();
    step(t('さっき見たのはどっち？','Which portrait did you see?'),
      `<div class="spotPair"></div><button id="spotUnsure">${t('見分けられない','I can’t tell')}</button>`);
    $('#spotUnsure').onclick=()=>result();
    order.forEach((i,pos)=>{
      const button=document.createElement('button');
      button.dataset.spotPick=pos;
      button.append(images[i],sides[pos]);
      button.setAttribute('aria-label',sides[pos]+' · '+describe(i));
      button.onclick=()=>result(pos);
      $('.spotPair').append(button);
    });
  }
  function result(pick){
    const match=order.indexOf(target);
    const verdict=pick===undefined?t('見分けられない','Unsure'):
      pick===match?t('正解！','Correct!'):t('もう一方でした','It was the other one');
    step(verdict+t(`　お題は${sides[match]}の${name(target)}です。`,` · You saw ${name(target)} (${sides[match].toLowerCase()}).`),
      `<div class="spotPair"></div>
       <div class="spotActions"><button class="primary" id="spotAgain">${t('もう一度','Try again')}</button>
         <button id="spotOptions">${t('条件を変える','Change settings')}</button></div>
       <p class="spotNote">${view.label} · ${album?t('人物帳から選んだAとBです。表示に表れない設定もあります。','A and B are from the album. Some changes may be hidden in this view.'):t('Aは固定、Bは編集中です。この角度では見えない設定もあります。','A is pinned. B is the draft. Some changes may be hidden in this view.')}</p>
       <table class="differences"><thead><tr><th>${t('設定','Setting')}</th><th scope="col">${name(order[0])}</th><th scope="col">${name(order[1])}</th></tr></thead><tbody></tbody></table>`);
    order.forEach((i,pos)=>{
      const card=document.createElement('figure'),caption=document.createElement('figcaption');
      card.classList.toggle('spotMatch',i===target);
      caption.textContent=name(i)+(i===target?t(' · お題',' · Target'):'')+(pick===pos?t(' · 選択',' · Pick'):'');
      card.append(images[i],caption);
      $('.spotPair').append(card);
    });
    const body=panel.querySelector('tbody');
    for(const r of rows){
      const tr=body.insertRow();
      const th=document.createElement('th');
      th.scope='row';th.textContent=r.label;tr.append(th);
      // Keep each setting under the portrait on the same side.
      for(const i of order)tr.insertCell().textContent=i===0?r.a:r.b;
    }
    $('#spotAgain').onclick=study;
    $('#spotOptions').onclick=()=>setup();
  }
  setup();
}
window.StudioSpot={open,detailFor};
})();
