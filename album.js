/* Saved portraits, local version history and JSON transfer. */
window.ForgeAlbum=(()=>{
'use strict';
const normalize=s=>s.normalize('NFKC').trim().toLowerCase();
const succeeded=status=>['ok','temporary'].includes(status);
const sameVersion=(a,b)=>a.family && a.family===b.family && a.revision===b.revision;

function create({M,t,$,modal,shelf,dialog,listen,listWarning,readParams,title,desc,comparisonRows,nameForSource,sourceNote,
  refreshNav,go,notify,sound,printPortrait,writeJSON,openFeatures,bring,names,compareRecord,get,saved}){
  // Never reuse a just-deleted revision while Undo could still point to it.
  const lastRevision=new Map();
  const version=n=>t('第'+n+'版','v'+n);
  const label=(r,i,total)=>r.name||t('案 ','Portrait ')+(total-i);
  const nameOf=(r,i,total)=>label(r,i,total)+' · '+version(r.revision);
  function candidateLabel(r){
    if(!r.candidateRef)return '';
    const {batch,index}=r.candidateRef;
    const source=batch?t('抽選','Batch ')+batch:t('総当たり','All combinations');
    const number=BigInt(index).toLocaleString('en-US').padStart(2,'0');
    return source+t(' · 案',' · No. ')+number;
  }
  function freshFamily(items){
    let id;
    do {
      id=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(36)).join('-');
    } while(items.some(r=>r.family===id));
    return id;
  }
  const albumNames=items=>new Set(items.map((r,i)=>normalize(label(r,i,items.length))));
  function suggest(usedNames){
    const serials=[...usedNames].map(s=>Number(/^(?:案|portrait) (\d{1,5})$/.exec(s)?.[1]||0));
    let serial=Math.max(0,...serials),suggestion;
    do { suggestion=t('案 ','Portrait ')+String(++serial).padStart(2,'0') }
    while(usedNames.has(normalize(suggestion)));
    return suggestion;
  }
  function saveCandidates(design,choices){
    const items=shelf.list(),used=albumNames(items),batch=[];
    if(items.length+choices.length>M.limit)return {error:listWarning('full')};
    // Keep the source, evidence and ratings. Never overwrite a portrait or attach
    // the new faces as revisions of the one the player happened to start from.
    for(const {p,candidateRef} of choices){
      const name=suggest(used);
      used.add(normalize(name));
      const entry={...design,params:p,candidateRef,family:freshFamily([...items,...batch]),revision:1,favorite:true};
      batch.push(M.record(entry,name,get().draftNote));
    }
    const result=shelf.addBatch(batch);
    if(!succeeded(result))return {error:listWarning(result)};
    refreshNav();sound();
    return {names:batch.map(r=>r.name),temporary:result==='temporary'};
  }
  function savePortrait(){
    const {design,draftName,draftNote,comparing}=get(),items=shelf.list();
    const input=M.inputLabel(design,t);
    // An ambiguous or missing target can only be saved independently.
    const matches=items.filter(r=>sameVersion(r,design));
    const current=matches.length===1?matches[0]:null,index=items.indexOf(current);
    const next=current?1+Math.max(lastRevision.get(current.family)||0,
      ...items.filter(r=>r.family===current.family).map(r=>r.revision)):1;
    const canRevise=current && next<=1000000;
    const usedNames=albumNames(items);
    const suggestion=suggest(usedNames);

    dialog(comparing?t('Bを人物帳に保存','Save B to album'):t('人物帳に保存','Save to album'),`
      <div id="storeNote" class="warn" role="status"></div>
      <div class="albumSave">
        ${input?`<p class="fine">${t('原型の作成に使用　','Fitted from · ')}${input}${t('。元のファイルや目印は保存しません。','. Source files and landmarks are not saved.')}</p>`:''}
        ${comparing?`<p class="fine">${t('保存するのは編集中のBです。Aを保存するには、比較の「入れ替え」を押します。','Saving the current portrait B. To save A, choose Swap before saving.')}</p>`:''}
        <p class="fine" id="saveLocation">${shelf.issue()?t('このページ内での一時保存です。','Saving here keeps the portrait only for this session.'):t('このブラウザーの人物帳に保存します。','Choose a save option below to keep the portrait in this browser’s album.')} ${t('案の名前はそのまま使えます。名前やメモは架空のものにしてください。','Keep or edit the suggested name. Use fictional details only.')}</p>
        ${design.candidateRef?'<p class="fine" id="draftOrigin"></p>':''}
        <label>${t('案の名前','Portrait name')}<input id="entryName" maxlength="36" autocomplete="off"></label>
        <label>${t('創作メモ','Story notes')}<input id="entryNote" maxlength="180" autocomplete="off" placeholder="${t('例　紺のコート、左利きの時計職人','e.g. A left-handed watchmaker in a navy coat')}"></label>
        <label>${t('タグ（カンマ区切り）','Tags (comma-separated)')}<input id="entryTags" maxlength="60" autocomplete="off" placeholder="${t('例　時計職人, 横顔','e.g. watchmaker, profile')}"></label>
        <label class="albumCheck"><input id="entryFavorite" type="checkbox">${t('お気に入りにする','Add to favorites')}</label>
        ${current?`<p class="albumFrom"></p>`:''}
        <div class="albumSaveActions">
          ${canRevise?`<button class="primary" id="saveRevision">${t('別版を保存','Save new version')} · ${version(next)}</button>`:''}
          <button id="commit" aria-describedby="newName saveLocation" class="${canRevise?'':'primary'}">${t('新規保存','Save as new portrait')}</button>
          ${current?`<button id="replacePortrait" class="remove">${t(version(current.revision)+'を上書き…','Overwrite '+version(current.revision)+'…')}</button>`:''}
        </div>
        <p class="fine" id="newName"></p>
        <div class="albumTransfer">
          <button id="json">${t('顔データを保存（JSON）','Export portrait (JSON)')}</button>
          <p class="fine">${t('JSONには名前・メモ・タグ・お気に入りも含まれます。','The JSON also includes the name, notes, tags and favorite status.')}</p>
        </div>
      </div>
      <div class="albumConfirm" hidden>
        <h3>${t('この版を上書きしますか？','Overwrite this version?')}</h3>
        <p id="replaceName"></p>
        <p>${t('この版の以前の内容は人物帳に残りません。ほかの版は変わりません。','The previous contents of this version will be lost. Other versions stay intact.')}</p>
        <div class="actions">
          <button id="cancelReplace">${t('キャンセル','Cancel')}</button>
          <button class="remove" id="confirmReplace">${t('上書きする','Overwrite')}</button>
        </div>
      </div>`);
    if(design.candidateRef)$('#draftOrigin').textContent=t('選んだ候補　','Based on · ')+candidateLabel(design)+
      t('。人物帳では別の名前を付けられます。',' · You can choose a separate album name.');
    const name=$('#entryName'),warning=$('#storeNote');
    const initialName=draftName.trim();
    name.value=initialName||suggestion;
    name.placeholder=suggestion;
    $('#entryNote').value=draftNote;
    $('#entryTags').value=design.tags||'';
    $('#entryFavorite').checked=current?.favorite??design.favorite??false;
    if(current)$('.albumFrom').textContent=t('編集中　','Editing · ')+nameOf(current,index,items.length);
    function newName(){
      const value=name.value.trim();
      if(!value)return suggestion;
      if(!usedNames.has(normalize(value)))return value;
      if(/^(案|portrait) \d+$/.test(normalize(value)))return suggestion;
      let i=2,candidate;
      do {
        const suffix=' ('+i+')';i++;
        candidate=value.slice(0,36-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
      } while(usedNames.has(normalize(candidate)));
      return candidate;
    }
    function previewName(){
      $('#newName').textContent=t('新規保存時の名前　','New portrait name · ')+newName();
    }
    name.addEventListener('input',previewName);
    previewName();
    function report(msg){
      warning.textContent=msg;
      if(msg)warning.scrollIntoView({block:'nearest'});
    }
    const initialWarning=shelf.issue()|| (items.length>=M.limit?'full':'');
    if(initialWarning)warning.textContent=listWarning(initialWarning);
    function make(mode){
      const value=mode==='new'?newName():name.value.trim()||suggestion;
      const family=mode==='new'?freshFamily(items):current?.family;
      const revision=mode==='revision'?next:mode==='new'?1:current?.revision||1;
      const metadata={family,revision,tags:$('#entryTags').value.trim(),favorite:$('#entryFavorite').checked};
      try { return M.parse(M.record({...design,...metadata},value,$('#entryNote').value)) }
      catch {
        report(t('名前・メモ・タグの長さと制御文字を確認してください。','Check the length and control characters in the name, notes and tags.'));
        return null;
      }
    }
    function store(mode){
      const r=make(mode);
      if(!r)return;
      const result=mode==='replace'?shelf.replace(index,r):shelf.add(r);
      if(!succeeded(result)){report(listWarning(result));return}
      saved(r);
      modal.close();refreshNav();notify(listWarning(result));sound();
    }
    listen('#json',()=>{const r=make('json');if(r)writeJSON(r)});
    listen('#commit',()=>store('new'));
    if(canRevise)listen('#saveRevision',()=>store('revision'));
    if(current){
      listen('#replacePortrait',()=>{
        const r=make('replace');if(!r)return;
        $('#replaceName').textContent=nameOf(current,index,items.length)+' → '+r.name;
        $('.albumSave').hidden=true;$('.albumConfirm').hidden=false;
        warning.textContent=shelf.issue()?listWarning(shelf.issue()):'';
        $('#cancelReplace').focus();modal.scrollTop=0;
      });
      listen('#cancelReplace',()=>{
        $('.albumConfirm').hidden=true;$('.albumSave').hidden=false;
        if(!warning.textContent&&initialWarning)warning.textContent=listWarning(initialWarning);
        $('#replacePortrait').focus();
      });
      listen('#confirmReplace',()=>store('replace'));
    }
    modal.scrollTop=0;
    const initialFocus=current||initialName ? name : $('#commit');
    initialFocus.focus();
  }

  function album(root){
    const items=shelf.list();
    root.className='albumView';
    root.innerHTML=`<div class="flexHead"><h2>${names()[3]}　<small id="albumCount">${items.length} / ${M.limit}</small></h2>
      <button id="albumSpot" aria-haspopup="dialog">${t('2案を見分ける','Spot the match')}</button>
      <button id="loadFile">${t('顔データを開く（JSON）','Open portrait (JSON)')}</button><input type="file" id="file" accept=".json,application/json" hidden></div>
      <p class="fine">${shelf.issue()?t('このページを閉じる前にJSONで控えてください。','Export JSON before closing this page.'):t('このブラウザーに保存します。各版を1件と数えます。別の端末へはJSONで移せます。','Stored in this browser. Each version uses one slot. Transfer a portrait via JSON.')}</p>
      <div id="alert" class="warn" role="status"></div>
      ${items.length?`
      <div class="albumFilters">
        <label>${t('名前・メモ・タグで検索','Search names, notes and tags')}
          <input type="search" id="albumSearch" maxlength="180" autocomplete="off"></label>
        <label class="albumCheck"><input type="checkbox" id="onlyFavorites">${t('お気に入りのみ','Favorites only')}</label>
        <button id="clearFilters">${t('全件表示','Show all')}</button>
      </div>
      <div class="albumOutput"><p id="albumResults" role="status" tabindex="-1"></p>
        <button id="albumExport" aria-haspopup="dialog">${t('特徴データ（CSV）','Feature values (CSV)')}</button>
      </div>
      <div class="albumGrid"></div>`:`
      <div class="empty"><img src="mark.svg" width="76" height="76" alt=""><h3>${t('1枚目の顔を作ってみよう','Make your first portrait')}</h3>
      <p>${t('作業台で「人物帳に保存」を押すと、ここに並びます。','Choose Save to album in the studio to keep a portrait here.')}</p>
      <button class="primary" id="backStudio">${t('作業台へ','Go to studio')}</button></div>`}`;
    let readId=0;
    const alert=$('#alert');
    function status(message=''){
      alert.textContent=[message,shelf.issue()?listWarning(shelf.issue()):''].filter(Boolean).join(' ');
      if(message)alert.scrollIntoView({block:'nearest'});
    }
    status();
    listen('#loadFile',()=>$('#file').click());
    $('#file').onchange=async e=>{
      const f=e.target.files[0];if(!f)return;
      e.target.value='';
      const ticket=++readId;
      try{
        if(f.size>256*1024)throw Error();
        const r=M.parse(JSON.parse(await f.text()));
        if(!alert.isConnected||ticket!==readId)return;
        // A file is a new draft, even when its IDs happen to match a saved portrait.
        bring({...r,family:undefined,revision:1},r);
        notify(t('JSONを開きました。新規保存で人物帳に追加できます。','Imported as a draft. Save as a new portrait to keep it.'));
      }catch{
        if(alert.isConnected&&ticket===readId)status(t('Montage Forgeの顔データ（JSON）を選んでください。元の案は変更していません。','Choose a valid Montage Forge JSON file. No portraits were changed.'));
      }
    };
    $('#albumSpot').hidden=items.length<2;
    // Practice with two saved records without overwriting the open studio draft.
    function choosePair(a=1,b=0){
      dialog(t('見分ける2案を選ぶ','Choose two portraits'),`
        <div class="albumPair">
          <label>A<select id="leftChoice"></select></label>
          <label>B<select id="rightChoice"></select></label>
          <div class="proofPair"><canvas width="280" height="280" aria-hidden="true"></canvas><canvas width="280" height="280" aria-hidden="true"></canvas></div>
          <p class="fine" id="pairNote" role="status"></p>
          <button class="primary" id="spotStart">${t('この2案で見分けに挑戦','Can you tell these two apart?')}</button>
        </div>`);
      const choices=[$('#leftChoice'),$('#rightChoice')],tiles=modal.querySelectorAll('.albumPair canvas');
      let rows;
      function draw(){
        const [left,right]=choices.map(el=>items[el.selectedIndex].params);
        rows=comparisonRows(left,right);
        const detail=StudioSpot.detailFor(rows.map(r=>r.key),t);
        [left,right].forEach((p,i)=>{
          const tile=tiles[i];
          if(detail)ForgeWorkshop.inspect(tile,p,detail.id);
          else{
            tile.width=tile.height=280;
            Forge3D.draw(tile,p,{yaw:0,fit:.93});
          }
        });
        $('#spotStart').disabled=!rows.length;
        $('#pairNote').textContent=rows.length?
          (detail?detail.label+' · ':'')+t('違う設定　','Changes · ')+rows.slice(0,4).map(r=>r.label).join(t('、',', '))+(rows.length>4?'…':''):
          t('同じ設定です。別の案を選んでください。','Same settings. Choose another portrait.');
      }
      choices.forEach((el,j)=>{
        items.forEach((r,i)=>el.add(new Option([nameOf(r,i,items.length),candidateLabel(r)].filter(Boolean).join(' / '),String(i))));
        el.selectedIndex=j?b:a;el.onchange=draw;
      });
      draw();
      $('#spotStart').onclick=()=>{
        const [i,j]=choices.map(el=>el.selectedIndex);
        StudioSpot.open({t,$,dialog,modal,left:items[i].params,right:items[j].params,rows,album:true,back:()=>choosePair(i,j)});
      };
      modal.scrollTop=0;choices[0].focus({preventScroll:true});
    }
    listen('#albumSpot',()=>choosePair());
    if(!items.length){listen('#backStudio',()=>go(0));return}

    const grid=$('.albumGrid'),search=$('#albumSearch'),favorites=$('#onlyFavorites'),results=$('#albumResults');
    const cards=new Map();
    let historyFamily=null;
    const related=r=>items.filter(v=>v.family===r.family);
    function clear(){
      search.value='';favorites.checked=false;historyFamily=null;
    }
    function filter(){
      const terms=normalize(search.value).split(/\s+/);
      const pool=historyFamily?items.filter(r=>r.family===historyFamily).sort((a,b)=>b.revision-a.revision):items;
      const matches=pool.filter(r=>(!favorites.checked||r.favorite)&&terms.every(s=>cards.get(r).text.includes(s)));
      const count=matches.length?t(matches.length+'件を表示',matches.length+' shown'):t('条件に合う案がありません。','No portraits match.');
      results.textContent=(historyFamily?t('版の履歴　','Version history · ')+label(pool[0],items.indexOf(pool[0]),items.length)+'　/　':'')+count;
      grid.replaceChildren(...matches.map(r=>cards.get(r).item));
      $('#albumExport').disabled=!matches.length;
      $('#albumExport').onclick=()=>openFeatures({album:matches});
    }
    search.addEventListener('input',filter);
    favorites.addEventListener('change',filter);
    listen('#clearFilters',()=>{clear();filter();search.focus()});

    function card(r,i){
      const item=document.createElement('article');
      const name=label(r,i,items.length),fullName=nameOf(r,i,items.length);
      const input=M.inputLabel(r,t);
      const origin=r.source!=='studio'?sourceNote(r):input?t('原型の作成に使用　','Fitted from · ')+input:'';
      const spots=r.params.spots?.length;
      item.innerHTML=`<div class="plate"><canvas width="228" height="228" role="img"></canvas><button class="flipProfile"><canvas width="228" height="228" aria-hidden="true"></canvas><span></span></button></div>
        <div class="entry">
          <div class="albumHeading"><div><small>${nameForSource(r.source)} · <strong>${version(r.revision)}</strong></small><h3></h3></div>
            <button class="albumStar" aria-label="${t('お気に入り','Favorite')}"></button></div>
          <div class="albumTags"></div><p class="albumMemo"></p>
          ${origin?'<p class="origin"></p>':''}
          <button class="albumHistory"></button>
          <div class="entryActions">
            <button class="primary">${t('開く','Open')}</button><button>${t('作業中の顔と比較','Compare to draft')}</button>
            <button>${t('画像（PNG）','Image PNG')}</button><button aria-describedby="jsonNote${i}">${t('顔データ（JSON）','Portrait JSON')}</button>
            <button aria-describedby="practiceNote${i}">${t('この顔で記憶に挑戦','Practice from memory')}</button>
            <button class="remove">${t('削除','Delete')}</button>
          </div>
          <p id="jsonNote${i}" class="fine">${t('JSONには案の名前・メモ・タグ・お気に入りも入ります。','JSON includes the name, notes, tags and favorite status.')}</p>
          <p id="practiceNote${i}" class="fine">${t('記憶の4問は髪・眼鏡・ひげ・頬の印です。','Memory asks about hair, glasses, facial hair and cheek marks. ')}${spots?t('自由に置いた印は、4択の「頬の印」と区別するため練習中は非表示です。','Memory practice hides custom marks to keep them separate from the four cheek mark choices.'):''}</p>
        </div>`;
      item.querySelector('h3').textContent=name;
      item.querySelector('.albumMemo').textContent=r.note;
      if(r.candidateRef){
        const source=document.createElement('p');
        source.className='albumRef fine';
        source.textContent=t('選んだとき　','Selected from · ')+candidateLabel(r);
        item.querySelector('.albumHeading').after(source);
      }
      const ratings=ForgeWorkshop.labels(r,t);
      if(ratings.length){
        const summary=document.createElement('p');summary.className='albumRatings fine';
        summary.textContent=t('確信度　','Confidence · ')+ratings.join(' / ');
        item.querySelector('.albumMemo').after(summary);
        // Describe the candidate even when the visible pose hides the feature.
        const keys=Object.entries(M.regions).flatMap(([region,fields])=>r.confidence[region]>=2?fields:[]);
        const changed=M.changed(r.base,r.params).filter(k=>keys.includes(k)||k==='ageYears'&&keys.includes('age'));
        if(changed.length){
          const delta=document.createElement('p');delta.className='albumDelta fine';
          const labels=changed.map(k=>title(k)+' '+desc(k,M.value(r.base,k))+' → '+desc(k,M.value(r.params,k)));
          delta.textContent=t('編集開始時の原型 → 保存した顔　','Starting face → saved portrait · ')+labels.slice(0,3).join(' / ')+
            (labels.length>3?t(' ほか'+(labels.length-3)+'件',' +'+(labels.length-3)+' more'):'');
          delta.title=labels.join(' / ');
          summary.after(delta);
          const detail=StudioSpot.detailFor(changed,t);
          if(detail){
            const box=document.createElement('details'),title=document.createElement('summary');
            box.className='albumZoom';
            title.textContent=t('拡大　','Zoom · ')+detail.label;
            box.append(title);delta.after(box);
            box.ontoggle=()=>{
              if(!box.open||box.querySelector('canvas'))return;
              const tile=document.createElement('canvas');
              tile.setAttribute('aria-hidden','true');
              ForgeWorkshop.inspect(tile,r.params,detail.id);
              box.append(tile);
            };
          }
        }
      }
      if(origin)item.querySelector('.origin').textContent=origin;
      for(const tag of r.tags.split(/[,，、]/).map(s=>s.trim()).filter(Boolean)){
        const chip=document.createElement('span');chip.textContent=tag;
        item.querySelector('.albumTags').append(chip);
      }
      item.querySelector('canvas').setAttribute('aria-label',readParams(r.params));
      Forge3D.draw(item.querySelector('canvas'),r.params,{yaw:0});
      const profile=item.querySelector('.flipProfile');
      let side=(r.params.spots?.at(-1)?.x??(r.params.mark>=2?1:-1))>0?-90:90;
      function drawSide(){
        Forge3D.draw(profile.querySelector('canvas'),r.params,{yaw:side});
        const label=side>0?t('右側','Right'):t('左側','Left');
        profile.querySelector('span').textContent=label+' ⇄';
        profile.title=profile.ariaLabel=label+t('を表示中。反対側を見る',' profile. Show other side');
      }
      drawSide();profile.onclick=()=>{side*=-1;drawSide()};

      const history=item.querySelector('.albumHistory'),star=item.querySelector('.albumStar');
      star.setAttribute('aria-label',t('お気に入り　','Favorite · ')+fullName);
      function showStar(){
        star.setAttribute('aria-pressed',String(r.favorite));
        star.textContent=r.favorite?'★':'☆';
      }
      showStar();
      star.onclick=()=>{
        const next={...r,favorite:!r.favorite};
        const result=shelf.replace(items.indexOf(r),next);
        if(!succeeded(result)){status(listWarning(result));return}
        r.favorite=next.favorite;
        if(sameVersion(r,get().design))saved(r);
        status();showStar();
        if(favorites.checked&&!r.favorite){
          filter();favorites.focus();
        }
        notify(r.favorite?t('お気に入りに追加しました。','Added to favorites.'):t('お気に入りから外しました。','Removed from favorites.'));
      };
      history.onclick=()=>{
        clear();historyFamily=r.family;filter();results.focus();
      };
      const [open,compare,png,json,practice,del]=item.querySelectorAll('.entryActions button');
      open.onclick=()=>bring(r,r);
      compare.onclick=()=>compareRecord(r,fullName);
      png.onclick=()=>printPortrait(r);
      json.onclick=()=>writeJSON(r);
      practice.onclick=()=>{
        const p=M.copy(r.params);delete p.spots;
        go(2);ForgeRecall.practice(p);
      };
      del.onclick=()=>{
        dialog(t('この版を削除しますか？','Delete this version?'),`<p id="removeName"></p>
          <div class="actions"><button id="cancel">${t('キャンセル','Cancel')}</button><button id="delete" class="remove">${t('削除する','Delete')}</button></div>`);
        $('#removeName').textContent=fullName;
        listen('#cancel',()=>modal.close());
        listen('#delete',()=>{
          const pos=items.indexOf(r),result=shelf.remove(pos);modal.close();
          if(!succeeded(result)){status(listWarning(result));return}
          lastRevision.set(r.family,Math.max(r.revision,lastRevision.get(r.family)||0));
          items.splice(pos,1);cards.delete(r);refreshNav();
          if(!items.length){album(root);$('#loadFile').focus()}
          else {
            if(historyFamily&&!related(r).length)clear();
            status();updateCounts();filter();results.focus();
          }
          notify(t('1件削除しました。','Deleted one portrait.'));
        });
        $('#cancel').focus();
      };
      return {item,history,text:normalize([name,r.note,r.tags,candidateLabel(r),input].join(' '))};
    }
    function updateCounts(){
      $('#albumSpot').hidden=items.length<2;
      $('#albumCount').textContent=items.length+' / '+M.limit;
      for(const [r,{history}] of cards){
        const count=related(r).length;
        history.hidden=count<2;
        history.textContent=t('版の履歴（'+count+'件）','Version history ('+count+')');
      }
    }
    items.forEach((r,i)=>cards.set(r,card(r,i)));
    updateCounts();filter();
  }
  return {album,savePortrait,saveCandidates};
}
return {create};
})();
