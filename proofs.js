/* A contact sheet of variations, then a separate local rendering of the chosen draft. */
window.ForgeProofs=(()=>{
  'use strict';
  const M=window.ForgeModel;
  const format=n=>n.toLocaleString('en-US');
  const directions=t=>[[0,t('正面','Front')],[35,t('斜め','¾ view')],[90,t('右側面','Right profile')],[-90,t('左側面','Left profile')]];
  const selectOptions=entries=>entries.map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');
  function top(modal){
    modal.scrollTop=0;
    const title=modal.querySelector('#dialogTitle');
    title.tabIndex=-1;title.focus({preventScroll:true});
  }
  function gallery({$,dialog,modal,d,t,edit,title,desc,commit,saveCandidates,slots}){
    const pool=M.variants(d);
    if(!pool.total)return edit(d);
    const variable=Object.values(M.regions).flatMap((fields,i)=>fields.some(k=>pool.keys.includes(k))?[t(...ForgeWorkshop.parts[i])]:[]);
    const name=t('案','No. ');
    const sizes=[24,48,72];
    let all=false, size=24, start=0n, yaw=0, items=[], chosen, active, batch=0, film=0;
    const kept=new Map(),stored=new Map();
    const hasEyes=M.regions.eyes.some(k=>pool.keys.includes(k)),hasTeeth=pool.keys.includes('teeth');
    const hasEar=pool.keys.includes('ear');
    const crops=[['face',t('顔全体','Faces')]];
    if(hasEyes)crops.push(['eyes',t('目元','Eyes')]);
    if(hasTeeth)crops.push(['teeth',t('歯','Teeth')]);
    if(hasEar)crops.push(['ear',t('耳','Ear')]);
    const eyesOnly=hasEyes&&pool.keys.every(k=>M.regions.eyes.includes(k));
    let crop=hasEar&&pool.keys.length===1?'ear':eyesOnly?'eyes':'face';
    dialog(t('記憶から候補を並べる','Compare from memory'),
      '<div id="proofBoard">'+
      '<div class="proofIntro"><div><strong>'+t('変える部位　','Varying · ')+variable.join(t('、',', '))+'</strong>'+
      '<p class="fine">'+t('他の設定は固定。元の顔を除く組み合わせは','Other settings stay fixed. Excluding the original, there are ')+
      '<b>'+format(pool.total)+'</b>'+t('通りです。別の設定でも同じ見た目になることがあります。',' combinations. Some settings look alike.')+'</p>'+
      (hasTeeth?'<p class="fine">'+t('歯で変えるのは上の前歯の例と歯の色です。1本ずつの設定は保ち、例がある歯は例を優先します。','For teeth, only the upper incisor preset and tooth color vary. Individual edits stay fixed. The preset takes priority on its tooth.')+'</p>':'')+
      ForgeWorkshop.explainCount(pool,t)+
      '</div><button id="reviseRating">'+t('確信度を見直す','Edit ratings')+'</button></div>'+
      '<div class="proofBar">'+
        '<div class="proofSwitch"><button id="randomSet">'+t('ランダム','Random')+'</button><button id="allSet">'+t('総当たり','All combinations')+'</button></div>'+
        '<label>'+t('表示数','Per page')+'<select id="proofSize">'+selectOptions(sizes.map(v=>[v,v]))+'</select></label>'+
        '<label>'+t('向き','Angle')+'<select id="proofYaw">'+selectOptions(directions(t))+'</select></label>'+
        '<button id="drawAgain">'+t('もう一度抽選','Shuffle again')+'</button>'+
      '<div id="pageTurn" hidden><button id="pageBack">'+t('前へ','Previous')+'</button>'+
        '<form id="jump"><label>'+t('案番号','Go to #')+'<input id="jumpNo" inputmode="numeric" type="text" maxlength="50" autocomplete="off"></label><button>'+t('移動','Go')+'</button></form>'+
        '<button id="pageNext">'+t('次へ','Next')+'</button></div></div>'+
      '<p id="jumpError" role="alert"></p>'+
      '<div class="proofLayout"><section id="proofSheet" aria-labelledby="batchLabel">'+
        '<div class="proofCaption"><b id="batchLabel" role="status"></b><span>'+t('枠は比較中の案','Frame = preview')+'</span>'+
          (crops.length>1?'<div class="proofSwitch" role="group" aria-label="'+t('一覧の表示','Grid view')+'">'+
            crops.map(([id,text])=>'<button data-crop="'+id+'" aria-pressed="'+(id===crop)+'">'+text+'</button>').join('')+'</div>':'')+'</div>'+
        '<p class="fine" id="cropNote"></p>'+
        '<div class="ln-entries"><button id="lineupOpen">'+t('このページで証言を重ねる','Test clues on this page')+'</button>'+
          '<button id="lineupStars" hidden>'+t('★だけで試す','Test stars only')+'</button></div>'+
        '<div id="proofGrid"></div></section>'+
        '<aside id="proofLoupe"><button id="toSheet">'+t('← 一覧に戻る','← Back to grid')+'</button>'+
        '<div class="proofCaption"><strong id="chosenNo"></strong><select id="detailYaw" aria-label="'+t('比較する向き','Viewing angle')+'">'+selectOptions(directions(t))+'</select></div>'+
        '<div class="proofPair"><figure><canvas width="420" height="420" aria-hidden="true"></canvas><figcaption>'+t('作業台の顔','Studio draft')+'</figcaption></figure>'+
        '<figure><canvas width="420" height="420" aria-hidden="true"></canvas><figcaption>'+t('選んだ案','Selection')+'</figcaption></figure></div>'+
        '<div class="proofActions"><button id="keepProof"></button><button id="useProof" class="primary">'+t('この案を作業台へ','Use in studio')+'</button></div>'+
        '<div id="proofStep"><button id="prevProof">'+t('← 前の案','← Previous')+'</button><button id="showKept" aria-controls="keptGrid" disabled></button><button id="nextProof">'+t('次の案 →','Next →')+'</button></div>'+
        '<label id="refLine" hidden>'+t('比較元','Compare with')+'<select id="proofReference"></select></label>'+
        '<div id="proofChanges" aria-live="polite"></div>'+
        '<div id="pairEyes" hidden></div><div id="pairTeeth" hidden></div><div id="pairEar" hidden></div>'+
        '<p class="fine">'+t('★は6案までの一時選択です。残すには人物帳に保存してください。','Stars are temporary. Save up to six in the album to keep them.')+'</p></aside></div>'+
      '<section class="shortList" hidden><div class="proofCaption"><strong id="keepCount"></strong>'+
        '<button id="storeKept" aria-describedby="slotsLeft"></button></div>'+
        '<p id="keptNote" class="fine"></p><div id="keptGrid"></div><p id="slotsLeft" class="fine"></p><p id="storeResult" role="status"></p></section>'+
      '</div>');
    top(modal);
    const board=$('#proofBoard'), grid=$('#proofGrid'), loupe=$('#proofLoupe');
    ForgeWorkshop.revealCount($('#proofBoard .countHelp'));
    grid.dataset.crop=crop;
    $('#cropNote').textContent=ForgeWorkshop.inspectNote(crop,t);
    const pages=$('#pageTurn'), input=$('#jumpNo');
    const current=()=>modal.open&&board.isConnected;
    const key=p=>pool.keys.map(k=>p[k]).join(',');
    const refMenu=$('#proofReference');
    const info=(p,base=d.params)=>M.changed(base,p).map(k=>title(k)+' '+desc(k,M.value(base,k))+' → '+desc(k,M.value(p,k)));
    const small=matchMedia('(max-width:879px)');
    function makeTile(item,fromShelf=false){
      const b=document.createElement('button');
      b.type='button';
      const tag=fromShelf?'★ '+name+item.number:item.number;
      b.innerHTML='<canvas width="220" height="220" aria-hidden="true"></canvas><span>'+tag+'</span>';
      b.setAttribute('aria-label',(fromShelf?t('残した案 ','Kept '):'')+item.origin+name+item.number+' · '+info(item.p).join(', '));
      if(fromShelf)b.title=item.origin+name+item.number;
      b.dataset.key=key(item.p);
      b.onclick=()=>select(item,b,true);
      return b;
    }
    // Close-ups affect the contact sheet only. Never write an inspection pose to the album.
    // Sheet entries are immutable. Reuse the reference and star thumbnails
    // when switching candidates. A new page releases the old unstarred entries.
    const details=new WeakMap(),full=new WeakMap();
    function closeUp(target,p,part){
      let cache=details.get(p);
      if(!cache){cache={};details.set(p,cache)}
      if(!cache[part]){
        cache[part]=document.createElement('canvas');
        ForgeWorkshop.inspect(cache[part],p,part);
      }
      const copy=cache[part];
      target.width=copy.width;target.height=copy.height;
      target.getContext('2d').drawImage(copy,0,0);
    }
    const thumbnail=(button,p)=>{
      const tile=button.firstElementChild;
      if(crop!=='face')closeUp(tile,p,crop);
      else{
        tile.width=tile.height=220;
        const cached=full.get(p);
        if(cached?.yaw===yaw)tile.getContext('2d').drawImage(cached.image,0,0);
        else{
          Forge3D.draw(tile,p,{yaw,fit:.92,quick:true});
          const image=document.createElement('canvas');image.width=image.height=220;
          image.getContext('2d').drawImage(tile,0,0);
          full.set(p,{yaw,image});
        }
      }
      delete button.dataset.loading;
    };
    const pending=()=>[...kept.keys()].filter(k=>!stored.has(k));
    const store=$('#storeKept'),status=$('#storeResult'),short=$('#proofBoard .shortList');
    // Keep the saved choices directly under a short grid on wide screens.
    // On phones the grid is hidden during inspection, so keep them outside it.
    function placeShortlist(){
      const focus=document.activeElement;
      const restore=short.contains(focus);
      (small.matches?board:$('#proofSheet')).append(short);
      if(restore)focus.focus({preventScroll:true});
    }
    placeShortlist();
    small.addEventListener('change',placeShortlist);
    function availability(){
      short.hidden=!kept.size;
      $('#lineupStars').hidden=kept.size<2;
      const n=pending().length,room=slots();
      const jump=$('#showKept');
      jump.disabled=!kept.size;
      jump.textContent=n?t('★'+n+'案の保存へ','Save ★ '+n+' ↓'):kept.size?t('★ 保存済み ↓','★ Saved ↓'):t('★の保存へ','Save ★ ↓');
      jump.setAttribute('aria-label',n?t('★を付けた'+n+'案を確認して保存','Review and save '+n+' starred portraits'):jump.textContent);
      jump.onclick=()=>{
        short.scrollIntoView({block:small.matches?'start':'nearest'});
        (store.disabled?$('#keptGrid button'):store).focus({preventScroll:true});
      };
      store.disabled=!n||n>room;
      store.textContent=n?t('★の'+n+'案を人物帳に保存','Save '+n+' starred to album'):t('人物帳に追加済み','Added to album');
      $('#slotsLeft').textContent=n>room?
        t('あと'+room+'件です。保存する★を減らしてください。','Only '+room+' slots left. Unstar some selections to save the rest.'):
        t('空き '+room+'件。新しい案としてお気に入りに追加します。','Free slots · '+room+'. Saves as new favorites.');
    }
    store.onclick=()=>{
      const ids=pending();
      if(!ids.length)return;
      const result=saveCandidates(d,ids.map(id=>kept.get(id)));
      if(result.error){status.textContent=result.error;return}
      ids.forEach((id,i)=>stored.set(id,result.names[i]));
      keepList();selectionStatus();
      status.textContent=(result.temporary?t('このページだけの一時保存です。閉じる前にJSONで控えてください。','Temporary album only. Export JSON before closing. '):
        t('人物帳に保存しました。','Saved to album. '))+result.names.join(t('、',', '));
      status.tabIndex=-1;status.focus({preventScroll:true});
      status.scrollIntoView({block:'nearest'});
    };
    function keepList(){
      const saved=$('#keptGrid'), previous=refMenu.value;
      saved.replaceChildren();
      $('#keptNote').textContent=ForgeWorkshop.inspectNote(crop,t);
      $('#refLine').hidden=!kept.size;
      refMenu.replaceChildren(new Option(t('作業台の顔','Studio draft'),''));
      $('#keepCount').textContent=t('残した案　','Kept · ')+kept.size+'/6';
      for(const item of kept.values()){
        const tile=makeTile(item,true);
        const savedAs=stored.get(key(item.p));
        if(savedAs){
          tile.lastElementChild.textContent+=' → '+savedAs;
          tile.setAttribute('aria-label',tile.getAttribute('aria-label')+t('、保存名 ','. Saved as ')+savedAs);
        }
        saved.append(tile);thumbnail(tile,item.p);
        refMenu.add(new Option('★ '+item.origin+name+item.number,key(item.p)));
      }
      availability();
      if(kept.has(previous))refMenu.value=previous;
      for(const btn of grid.children)btn.classList.toggle('isKept',kept.has(btn.dataset.key));
    }
    function selectionStatus(){
      const saved=kept.has(key(chosen.p)),btn=$('#keepProof');
      btn.disabled=!saved&&kept.size>=6;
      btn.textContent=saved?t('★ 外す','★ Remove'):btn.disabled?t('6案まで','Limit: 6'):t('☆ 一時選択','☆ Keep');
      if(!btn.disabled)btn.textContent+=' '+kept.size+'/6';
      btn.setAttribute('aria-pressed',saved);
      for(const b of board.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',b.dataset.key===key(chosen.p));
    }
    function prioritizeCrop(){
      // Keep the inspected feature near the two full faces, even on a short screen.
      const box={eyes:'pairEyes',ear:'pairEar',teeth:'pairTeeth'}[crop];
      if(box){if($('#proofStep').nextElementSibling!==$('#'+box))$('#proofStep').after($('#'+box))}
      else if($('#proofStep').nextElementSibling?.id?.startsWith('pair'))$('#proofChanges').after($('#pairEyes'),$('#pairTeeth'),$('#pairEar'));
    }
    function select(item,focus,inspect){
      chosen=item;
      if(focus)active=focus;
      const pair=loupe.querySelectorAll(':scope > .proofPair figure canvas');
      const ref=kept.get(refMenu.value), base=ref?.p||d.params;
      pair[1].nextElementSibling.textContent=item.origin+name+item.number;
      pair[0].nextElementSibling.textContent=ref?'★ '+ref.origin+name+ref.number:t('作業台の顔','Studio draft');
      for(const [i,p] of [base,item.p].entries()){
        const c=pair[i];
        if(c.params===p&&c.yaw===yaw)continue;
        Forge3D.draw(c,p,{yaw,fit:.92});c.params=p;c.yaw=yaw;
      }
      for(const [part,box,show] of [
        ['eyes',$('#pairEyes'),hasEyes],['teeth',$('#pairTeeth'),hasTeeth],['ear',$('#pairEar'),hasEar]
      ]){
        const note=ForgeWorkshop.inspectNote(part,t);
        box.hidden=!show;
        if(!show||box.base===base&&box.item===item.p)continue;
        box.base=base;box.item=item.p;
        const row=document.createElement('div');
        row.className='proofPair';
        box.replaceChildren(row,note);
        for(const [i,p] of [base,item.p].entries()){
          const detail=document.createElement('canvas');
          detail.setAttribute('aria-hidden','true');
          const figure=document.createElement('figure'),label=document.createElement('figcaption');
          label.textContent=i?item.origin+name+item.number:ref?'★ '+ref.origin+name+ref.number:t('作業台の顔','Studio draft');
          closeUp(detail,p,part);
          figure.append(detail,label);row.append(figure);
        }
      }
      prioritizeCrop();
      const pos=items.indexOf(item);
      $('#prevProof').disabled=pos<=0;
      $('#nextProof').disabled=pos<0||pos===items.length-1;
      const no=(kept.has(key(item.p))?'★ ':'')+item.origin+name+item.number;
      $('#chosenNo').textContent=no;
      const changes=info(item.p,base);
      let note='';
      if(hasTeeth&&item.p.teeth!==base.teeth&&item.p.teeth<2&&base.teeth<2){
        note=item.p.mouthOpen>=0?t('口の開きを手動で指定したため「指定なし」と「少し開く」の差は見えません。','Manual opening overrides the difference between “No preset” and “Slight opening”.'):
          t('「少し開く」の差は顔全体で確認してください。歯の拡大図はどちらも全開です。','Check the full faces for the difference in opening. Both close-ups open wide.');
      }
      $('#proofChanges').textContent=changes.length?[...changes,note].filter(Boolean).join('　/　'):t('左右は同じ案です。比較元か右の案を変えてください。','Same settings on both sides. Choose another reference or selection.');
      selectionStatus();
      if(inspect){
        board.classList.add('inspecting');
        if(small.matches){
          modal.scrollTop=0;$('#toSheet').focus({preventScroll:true});
        }else{
          loupe.scrollTop=0;
          if(focus?.closest('#keptGrid'))loupe.scrollIntoView({block:'start'});
        }
      }
    }
    function back(){
      board.classList.remove('inspecting');
      const button=active?.isConnected?active:grid.querySelector('[aria-pressed=true]')||grid.firstElementChild;
      button.focus({preventScroll:true});
      button.scrollIntoView({block:'center'});
    }
    for(const [id,delta] of [['#prevProof',-1],['#nextProof',1]]){
      $(id).onclick=()=>{
        const i=items.indexOf(chosen)+delta;
        if(!items[i])return;
        select(items[i],grid.children[i],false);
        if($(id).disabled)$(delta<0?'#nextProof':'#prevProof').focus({preventScroll:true});
      };
    }
    for(const btn of board.querySelectorAll('[data-crop]'))btn.onclick=()=>{
      if(btn.dataset.crop===crop)return;
      crop=grid.dataset.crop=btn.dataset.crop;
      for(const b of board.querySelectorAll('[data-crop]'))b.setAttribute('aria-pressed',b===btn);
      $('#cropNote').textContent=ForgeWorkshop.inspectNote(crop,t);
      prioritizeCrop();
      keepList();
      paint();
    };
    refMenu.onchange=()=>select(chosen);
    $('#toSheet').onclick=back;
    // Use a separate view inside this dialog. The sheet, stars and chosen draft
    // stay mounted, even for a random batch. A clue never edits a saved design.
    let leaveLineup=null;
    function experiment(stars){
      const sample=stars?[...kept.values()]:items.slice();
      if(sample.length<2)return;
      const opener=$(stars?'#lineupStars':'#lineupOpen');
      const scroll=modal.scrollTop, host=document.createElement('div');
      const caption=stars?t('★を付けた案だけが対象です。','Only starred sketches are included.'):
        t('このページの'+sample.length+'案で試します。','Test just the '+sample.length+' sketches on this page.');
      const restore=()=>{
        leaveLineup=null;host.remove();board.hidden=false;
        modal.scrollTop=scroll;opener.focus({preventScroll:true});
      };
      board.hidden=true;board.after(host);leaveLineup=restore;
      ForgeLineup.mount(host,{t,title,desc},undefined,{
        items:sample,stars,keys:pool.keys,caption:caption+t('条件はこの画面を離れると消えます。',' Clues clear when you leave this view.'),
        back:restore,inspect(item){
          restore();const i=items.indexOf(item);
          const tile=i>=0?grid.children[i]:[...$('#keptGrid').children].find(b=>b.dataset.key===key(item.p));
          select(item,tile,true);
          if(!small.matches){$('#keepProof').focus({preventScroll:true});loupe.scrollIntoView({block:'nearest'})}
        }
      });
      modal.scrollTop=0;host.querySelector('h2').focus({preventScroll:true});
    }
    $('#lineupOpen').onclick=()=>experiment(false);
    $('#lineupStars').onclick=()=>experiment(true);
    // Protect only unsaved stars. Return to the exact selection on cancellation.
    const closeButton=$('#close');
    let resume;
    function leave(action,discardLabel){
      const count=pending().length;
      if(!count){action();return}
      const focus=document.activeElement,scroll=modal.scrollTop;
      const question=document.createElement('section');
      question.className='proofExit';
      question.innerHTML='<h3 id="unsavedHeading" tabindex="-1">'+
        t('★の'+count+'案が未保存です','Unsaved stars · '+count)+'</h3><p>'+
        t('このまま進むと一時選択が消えます。人物帳に保存した案は残ります。','Continuing clears these temporary choices. Saved portraits stay in the album.')+
        '</p><button id="reviewStars" class="primary">'+t('★を確認して保存へ','Review stars to save')+'</button>'+
        '<button id="cancelExit">'+t('選び続ける','Keep choosing')+'</button>'+
        '<button id="discardStars">'+discardLabel+'</button>';
      board.hidden=true;board.after(question);
      resume=()=>{
        resume=null;
        question.remove();board.hidden=false;
        modal.scrollTop=scroll;
        if(focus?.isConnected)focus.focus({preventScroll:true});
      };
      $('#cancelExit').onclick=resume;
      $('#reviewStars').onclick=()=>{resume();$('#showKept').click()};
      $('#discardStars').onclick=()=>{resume();action()};
      $('#unsavedHeading').focus();modal.scrollTop=0;
    }
    function close(){
      if(leaveLineup)leaveLineup();
      else if(resume)resume();
      else leave(()=>modal.close(),t('保存せずに閉じる','Close without saving'));
    }
    const guard=e=>{e.stopImmediatePropagation();close()};
    const cancel=e=>{
      if(!current())return;
      e.preventDefault();
      if(!leaveLineup&&!resume&&small.matches&&board.classList.contains('inspecting'))back();
      else close();
    };
    closeButton.addEventListener('click',guard,true);
    modal.addEventListener('cancel',cancel);
    function dispose(){
      small.removeEventListener('change',placeShortlist);
      cancelAnimationFrame(film);
      closeButton.removeEventListener('click',guard,true);
      modal.removeEventListener('cancel',cancel);
      modal.removeEventListener('close',dispose);
    }
    modal.addEventListener('close',dispose);
    $('#reviseRating').onclick=()=>leave(()=>{dispose();edit(d)},t('保存せずに確信度を見直す','Edit ratings without saving'));
    $('#useProof').onclick=()=>leave(()=>{
      dispose();modal.close();commit({...d,params:M.clean(chosen.p),candidateRef:{...chosen.candidateRef}},yaw);
    },t('保存せずにこの案を作業台へ','Use selection without saving stars'));
    $('#keepProof').onclick=()=>{
      const id=key(chosen.p);
      if(kept.has(id))kept.delete(id);
      else if(kept.size<6)kept.set(id,chosen);
      status.textContent='';
      keepList();select(chosen);
    };
    function paint(){
      cancelAnimationFrame(film);
      let i=0;
      grid.setAttribute('aria-busy','true');
      for(const b of grid.children){
        b.dataset.loading=t('描画中','Drawing');
        b.firstElementChild.width=220;
      }
      const run=()=>{
        if(!current())return;
        const deadline=performance.now()+13;
        do{thumbnail(grid.children[i],items[i].p);i++}while(i<items.length&&performance.now()<deadline);
        if(i<items.length)film=requestAnimationFrame(run);
        else grid.setAttribute('aria-busy','false');
      };
      film=requestAnimationFrame(run);
    }
    function changeView(e){
      yaw=+e.target.value;
      $('#proofYaw').value=$('#detailYaw').value=yaw;
      select(chosen);keepList();selectionStatus();
      if(crop==='face')paint();
    }
    $('#detailYaw').onchange=$('#proofYaw').onchange=changeView;
    function show(index=0n){
      board.classList.remove('inspecting');
      $('#jumpError').textContent='';
      const len=BigInt(size);
      start=all?index/len*len:0n;
      const stop=start+len>pool.total?pool.total:start+len;
      const offset=Number(index-start);
      const params=all?Array.from({length:Number(stop-start)},(_,i)=>pool.at(start+BigInt(i))):pool.sample(size);
      if(!all)batch++;
      items=params.map((p,i)=>({p,candidateRef:{batch:all?0:batch,index:String(start+BigInt(i+1))},number:format(start+BigInt(i+1)).padStart(2,'0'),origin:all?'':t('抽選','Batch ')+batch+' · '}));
      $('#randomSet').setAttribute('aria-pressed',!all);
      $('#allSet').setAttribute('aria-pressed',all);
      $('#drawAgain').hidden=all;
      pages.hidden=!all||pool.total<=len;
      $('#pageBack').disabled=!start;
      $('#pageNext').disabled=stop===pool.total;
      input.value=String(index+1n);
      $('#batchLabel').textContent=all? t('総当たり　','All · ')+format(start+1n)+'–'+format(stop):
        t('抽選 ','Batch ')+batch+' · '+items.length+t('案',' variants');
      $('#lineupOpen').hidden=items.length<2;
      grid.replaceChildren(...items.map(item=>makeTile(item)));
      keepList();
      select(items[offset],grid.children[offset]);
      paint();
      modal.scrollTop=0;
    }
    $('#randomSet').onclick=()=>{if(all){all=false;show()}};
    $('#allSet').onclick=()=>{if(!all){all=true;show()}};
    $('#drawAgain').onclick=()=>show();
    $('#proofSize').onchange=e=>{size=+e.target.value;show(start)};
    $('#pageBack').onclick=()=>show(start-BigInt(size));
    $('#pageNext').onclick=()=>show(start+BigInt(size));
    $('#jump').onsubmit=e=>{
      e.preventDefault();
      const raw=input.value.trim().replaceAll(',','');
      const n=/^[0-9]+$/.test(raw)?BigInt(raw):0n;
      if(n<1n||n>pool.total){
        $('#jumpError').textContent=t('案番号は1〜','Enter a number from 1 to ')+format(pool.total)+t('です。','.');
        input.focus();return;
      }
      show(n-1n);
      active.focus({preventScroll:true});active.scrollIntoView({block:'center'});
    };
    show();
  }
  // The preview and the downloadable PNG use the same render. Never alter the draft.
  function finish({$,dialog,modal,t,note,params,view,paired,download}){
    const styles=[['pencil',t('鉛筆画','Pencil')],['photo',t('写実調','Realistic')]];
    const angles=[['current',t('作業台の向き','Studio angle')],...directions(t)];
    const sheetStyles=[['3d','3D'],...styles];
    const sideName=left=>left?t('左側面','Left profile'):t('右側面','Right profile');
    dialog(paired?t('編集中のBを仕上げる','Finish draft B'):t('似顔絵を仕上げる','Finish the portrait'),
      '<section id="portraitFinish"><div id="finishSingles"><div class="finishBar">'+
      '<label>'+t('向き','Angle')+'<select id="finishAngle">'+selectOptions(angles)+'</select></label>'+
      '<button id="finishOriginal" aria-pressed="false">'+(paired?t('Bの3Dと比べる','Compare to B in 3D'):t('元の3Dと比べる','Compare to 3D'))+'</button>'+
      '<button id="makeFinishSheet" aria-controls="finishSheet">'+t('3方向 × 3画風の一覧を作る','Make a 3-angle × 3-style sheet')+'</button></div>'+
      '<p class="fine" id="anglesHint"></p><div class="finishFrames"><figure id="finishBase" hidden><figcaption>'+(paired?t('Bの3D','B in 3D'):t('元の3D','Original 3D'))+'</figcaption>'+
      '<canvas width="560" height="560" aria-hidden="true"></canvas></figure>'+
      styles.map(([key,label])=>'<figure><figcaption>'+label+'</figcaption><div class="finishPrint">'+
        '<img hidden alt="'+label+t('で描いた架空の人物',' rendering of a fictional portrait')+'"><span>'+t('描画中…','Drawing…')+'</span></div>'+
        '<button class="primary" data-save-finish="'+key+'" disabled>'+t(label+'を保存','Save '+label.toLowerCase())+' · PNG</button></figure>').join('')+
      '</div><p class="fine" id="finishProgress" role="status"></p></div>'+
      '<div id="finishSheet" hidden><div class="sheetActions">'+
        '<button id="backFromSheet"></button><button id="saveFinishSheet" class="primary" disabled>'+t('一覧を保存','Save sheet')+' · PNG</button>'+
        '<button id="sheetZoom" disabled aria-controls="sheetViewport" aria-pressed="false">'+t('拡大','Zoom in')+'</button><p id="sheetProgress" role="status" aria-atomic="true"></p></div>'+
        '<div class="sheetPrint" id="sheetViewport" role="region" aria-label="'+t('3方向の一覧','Three-angle sheet')+'"><canvas aria-hidden="true"></canvas><img hidden alt=""></div>'+
        '<p class="fine" id="sheetLayout"></p></div><p class="fine" id="finishCredit"></p>'+
      '<p class="fine">'+t('作業台の顔を端末内で描き直したイラストです。保存できないときは画像を右クリックするか長押ししてください。','Illustrations rendered locally from your 3D draft. If downloading fails, right-click or touch and hold the image to save it.')+'</p></section>');
    top(modal);
    const root=$('#portraitFinish'),base=$('#finishBase'),angle=$('#finishAngle'),message=$('#finishProgress');
    const buttons=[...root.querySelectorAll('[data-save-finish]')];
    const credit=t('架空の似顔絵','Fictional composite');
    const disclosure=credit+' · '+note.join(' / ');
    $('#finishCredit').textContent=t('画像に入る注記　','Included in PNG · ')+disclosure;
    function annotate(c){
      const ctx=c.getContext('2d');
      const rows=ForgeFinish.noteLines(ctx,note,1130);
      const top=1200-62-rows.length*33;
      // Long provenance notes must not cover the chin or an edited mouth.
      if(top<1040){
        const copy=document.createElement('canvas');copy.width=copy.height=1200;
        copy.getContext('2d').drawImage(c,0,0);
        const size=Math.floor(top/.90);
        ctx.fillStyle='#191a1c';ctx.fillRect(0,0,1200,1200);
        ctx.drawImage(copy,(1200-size)/2,0,size,size);
      }
      ctx.fillStyle='rgba(15,16,19,.93)';ctx.fillRect(0,top,1200,1200-top);
      ctx.fillStyle='#f3c687';ctx.font='bold 26px sans-serif';ctx.fillText('Montage Forge   /   '+credit,32,top+36);
      ctx.fillStyle='#f7f2ed';ctx.font='26px sans-serif';
      rows.forEach((s,i)=>ctx.fillText(s,32,top+70+i*33,1136));
    }
    const urls=[],blobs=[];
    let revision=0;
    const alive=id=>id===revision&&modal.open&&root.isConnected;
    const waitPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
    const camera=()=>({yaw:angle.value==='current'?view.yaw:+angle.value,pitch:angle.value==='current'?view.pitch:0,light:view.light,scene:view.scene,fit:.89});
    function reset(){
      revision++;
      for(const url of urls)URL.revokeObjectURL(url);
      urls.length=0;blobs.length=0;
    }
    function original(){
      if(!base.hidden)Forge3D.draw(base.querySelector('canvas'),params,camera());
    }
    async function paint(){
      reset();
      const id=revision;
      const side=sideName(camera().yaw<0);
      $('#anglesHint').textContent=t('［向き］で左側面か右側面を選ぶと、一覧の斜めと真横も切り替わります。今の一覧は正面・斜め35°・'+side+'です。','Choose either profile under Angle to switch both the angled and profile columns. This sheet shows the front, a 35° angle and the '+side.toLowerCase()+'.');
      original();
      for(const b of buttons){
        const f=b.closest('figure'),img=f.querySelector('img');
        img.hidden=true;img.removeAttribute('src');b.disabled=true;
        const hint=f.querySelector('span');hint.hidden=false;hint.textContent=t('描画中…','Drawing…');
      }
      let ok=0;
      for(const [i,b] of buttons.entries()){
        const f=b.closest('figure'),img=f.querySelector('img'),hint=f.querySelector('span');
        message.textContent=t('仕上げ中　','Rendering · ')+(i+1)+' / 2';
        await waitPaint();
        if(!alive(id))return;
        try{
          const c=document.createElement('canvas');
          c.width=c.height=1200;
          ForgeFinish.draw(c,params,camera(),b.dataset.saveFinish);
          annotate(c);
          img.alt=f.querySelector("figcaption").textContent+" · "+disclosure;
          const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
          if(!alive(id))return;
          if(!blob)throw Error('Encoding failed');
          urls[i]=URL.createObjectURL(blob);blobs[i]=blob;
          img.src=urls[i];img.hidden=false;hint.hidden=true;b.disabled=false;ok++;
        }catch{
          hint.textContent=t('描画できませんでした。向きを変えてお試しください。','Could not render. Try another angle.');
        }
      }
      if(alive(id))message.textContent=ok===2?t('完成　各1,200 × 1,200 px','Ready · 1,200 × 1,200 px each'):t('一部の画像を作れませんでした。','Some images could not be rendered.');
    }
    buttons.forEach((btn,i)=>btn.onclick=()=>{
      if(blobs[i])download(blobs[i],'montage-forge-'+btn.dataset.saveFinish+'.png');
    });
    $('#finishOriginal').onclick=e=>{
      base.hidden=!base.hidden;
      e.currentTarget.setAttribute('aria-pressed',!base.hidden);
      original();
    };
    const singles=$('#finishSingles'),panel=$('#finishSheet'),make=$('#makeFinishSheet');
    const back=$('#backFromSheet'),save=$('#saveFinishSheet'),progress=$('#sheetProgress');
    const preview=panel.querySelector('img'),canvas=panel.querySelector('canvas');
    const zoom=$('#sheetZoom'),viewport=$('#sheetViewport');
    function zoomSheet(wide){
      viewport.classList.toggle('largeSheet',wide);
      zoom.setAttribute('aria-pressed',String(wide));
      zoom.textContent=wide?t('全体に戻す','Fit sheet'):t('拡大','Zoom in');
      if(wide)viewport.tabIndex=0;else viewport.removeAttribute('tabindex');
      viewport.scrollTop=viewport.scrollLeft=0;
    }
    zoom.onclick=()=>zoomSheet(!viewport.classList.contains('largeSheet'));
    let sheetBlob,sheetURL;
    function releaseSheet(){
      if(sheetURL)URL.revokeObjectURL(sheetURL);
      sheetBlob=sheetURL=null;
      zoom.disabled=true;zoomSheet(false);
      preview.hidden=true;preview.removeAttribute('src');
      canvas.hidden=true;canvas.width=canvas.height=0;
      save.disabled=true;
    }
    function showSheet(show){
      panel.hidden=!show;singles.hidden=show;
      modal.scrollTop=0;
      (show?back:make).focus({preventScroll:true});
    }
    back.onclick=()=>{
      revision++;
      releaseSheet();
      showSheet(false);
      if(buttons.some(b=>b.disabled))paint();
    };
    save.onclick=()=>{
      if(sheetBlob)download(sheetBlob,'montage-forge-styles.png');
    };
    make.onclick=async()=>{
      if(!panel.hidden)return;
      // Suspend unfinished single prints. Keep completed previews for Back.
      const id=++revision;
      back.textContent=t('作成を中止','Cancel sheet');
      showSheet(true);
      try{
        const left=camera().yaw<0, sign=left?-1:1;
        const sheetAngles=[[0,t('正面','Front')],[sign*35,t('斜め','Angled')],[sign*90,sideName(left)]];
        const layout=t('左から正面・斜め・'+sideName(left)+'。上から3D・鉛筆画・写実調です。',
          'Columns show front, angled and '+sideName(left).toLowerCase()+' views. Rows show 3D, pencil and realistic styles.');
        $('#sheetLayout').textContent=layout;
        const render=ForgeFinish.sheet(canvas,params,camera(),{angles:sheetAngles,styles:sheetStyles,note,credit});
        canvas.hidden=false;
        for(const row of sheetStyles.keys())for(const col of sheetAngles.keys()){
          progress.textContent=t('作成中　','Rendering · ')+(row*3+col+1)+' / 9';
          await waitPaint();
          if(!alive(id))return;
          render(row,col);
        }
        progress.textContent=t('PNGに変換中…','Encoding PNG…');
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!alive(id))return;
        if(!blob)throw Error('Encoding failed');
        sheetURL=URL.createObjectURL(blob);
        preview.alt=layout+' '+disclosure;
        preview.src=sheetURL;
        await preview.decode();
        if(!alive(id))return;
        preview.hidden=false;
        canvas.hidden=true;canvas.width=canvas.height=0;
        sheetBlob=blob;
        zoom.disabled=false;
        save.disabled=false;
        progress.textContent=t('完成　','Ready · ')+format(preview.naturalWidth)+' × '+format(preview.naturalHeight)+' px';
      }catch{
        if(!alive(id))return;
        releaseSheet();
        progress.textContent=t('一覧を作れませんでした。個別の画像に戻ってもう一度お試しください。','Could not create the sheet. Return to single images and try again.');
      }
      back.textContent=t('← 個別の画像に戻る','← Single images');
    };
    modal.addEventListener('close',()=>{reset();releaseSheet()},{once:true});
    angle.onchange=paint;
    paint();
  }
  return {gallery,finish};
})();
