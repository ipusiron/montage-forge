/* The same fixed-sheet experiment with the station story or a batch of drafts.
   Temporary evidence and guesses belong to the experiment, never to the album. */
window.ForgeLineup=(()=>{
  'use strict';
  const C=window.ForgeClues;
  const fresh=()=>({notes:[],yaw:0,done:false,step:0,all:false});
  const number=i=>String(i+1).padStart(2,'0');
  const stationKeys=['hair','glasses','nose','chin'];
  function mount(host,api,state=fresh(),source=null){
    const {t,title}=api;
    const desc=(k,v)=>v===null?t('該当なし','Not applicable'):api.desc(k,v);
    const story=!source, faces=story?C.station():source.items.map(item=>item.p);
    const settings=faces.map(C.settings);
    const keys=story?stationKeys:source.keys.filter(k=>new Set(settings.map(p=>p[k])).size>1);
    const label=i=>story?number(i):(source.stars?source.items[i].origin:'')+source.items[i].number;
    const tag=i=>story?t('案','No. ')+label(i):t('案 ','Sketch ')+label(i);
    const nText=n=>t(n+'案',n+(n===1?' sketch':' sketches'));
    const $=s=>host.querySelector(s);
    const field=(k,v)=>{
      if(k==='aperture' && v!==0)return t('両目を','Both eyes · ')+
        (v<0?t('細める','narrower'):t('開く','wider'))+' ('+desc(k,v)+')';
      return title(k)+' '+desc(k,v);
    };
    const say=s=>{$('.ln-live').textContent=s};
    const askFocus=node=>{
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'nearest'});
    };
    const list=indices=>indices.map(tag).join(t('、',', '));
    const notes=[
      ['hair',0,t('窓口係','Clerk'),t('髪は短かったです。','They had short hair.')],
      ['glasses',1,t('窓口係','Clerk'),t('眼鏡のふちは丸い形でした。','The frames were round.')],
      ['nose',4,t('ベンチの人','On the bench'),t('横から見ると、鼻先が眼鏡のふちよりずっと前に出ていました。','In profile the nose extended well past the rims.')]
    ];
    let result=C.evaluate(settings,state.notes);
    const history=[];
    const board=document.createElement('div');
    board.className='ln-board'+(story?' ln-case':' ln-custom');
    host.replaceChildren(board);
    board.innerHTML=`
      <div class="ln-head">
        <div><h2 class="cf-title" tabindex="-1">${story?t('証言で、どこまで絞れる？','How far do the accounts take us?'):t('自分の案で証言を試す','Test clues on your sketches')}</h2>
        <p>${story?t('手帳を探していた人の似顔絵が16案。どの案が残るか予想して、証言を1つずつ押そう。','Here are 16 sketches of the passenger. Predict which will remain, then add one statement at a time.'):source.caption}</p></div>
        ${story?'':`<button id="lnReturn">${t('← 候補に戻る','← Back to sheet')}</button>`}
      </div>
      <div class="ln-body">
        <div class="ln-tools">
          <div class="ln-meter">
            <div class="ln-score"></div>
            <div class="ln-bars" aria-hidden="true">${faces.map(()=>'<i></i>').join('')}</div>
            <p class="ln-live" role="status" aria-atomic="true"></p>
            ${story?'<p class="ln-practice"></p>':''}
          </div>
          ${story?'':`<button class="ln-jump"></button>`}<div class="ln-input"></div>
          <div class="ln-challenge"></div>
        </div>
        <div class="ln-visual">
          <div class="ln-view">
            ${story?'':`<button class="ln-top">${t('条件へ ↑','Clues ↑')}</button><button class="ln-compare" hidden></button>`}
            <button data-ln-angle="0">${t('正面','Front')}</button>
            <button data-ln-angle="90">${t('横顔','Profile')}</button>
            <button class="ln-switch"></button>
          </div>
          <div class="ln-contact" role="group" aria-label="${t('案ごとの判定理由','Reasons for each sketch')}"></div>
          <div class="ln-duo" hidden></div>
          <p class="ln-info"></p>
        </div>
      </div>`;
    const grid=$('.ln-contact'),duo=$('.ln-duo'),info=$('.ln-info');
    const tileNodes=faces.map((p,i)=>{
      const btn=document.createElement('button');
      btn.className='ln-tile';
      btn.dataset.loading=t('描画中','Drawing');
      btn.innerHTML='<canvas width="224" height="224" aria-hidden="true"></canvas><span></span>';
      btn.onclick=()=>{
        highlight(i);
        info.scrollIntoView({block:'nearest'});
      };
      grid.append(btn);
      return btn;
    });
    let chosen=-1, drawFrame=0, pairFrame=0, turn=state.yaw;
    function highlight(i){
      chosen=i;
      if($('#lnInspect'))$('#lnInspect').hidden=i<0;
      tileNodes.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      if(i<0){
        info.textContent=t('✓ は残る案、× は外れた案。顔を押すと理由が分かります。','✓ fits, × ruled out. Select a face to check why.');
        return;
      }
      const why=result.reasons[i];
      const condition=why.map(j=>reasonText(state.notes[j])).join(t('、',', '));
      const message=why.length?t('「'+condition+'」と合いません。','Does not fit “'+condition+'”.'):
        !state.notes.some(n=>!n.paused)?t('まだ条件を使っていません。','No active clues yet.'):t('今使っている条件にすべて合います。','Fits every active condition.');
      info.textContent=tag(i)+'　'+message+' '+keys.map(k=>field(k,settings[i][k])).join(' / ');
    }
    function reasonText(n){
      return title(n.key)+' '+n.values.map(v=>desc(n.key,v)).join(t(' または ',' or '));
    }
    function paint(){
      cancelAnimationFrame(drawFrame);
      const queue=tileNodes.filter(btn=>!btn.hidden&&btn.dataset.angle!==String(state.yaw));
      for(const btn of queue)btn.classList.add('ln-wait');
      grid.setAttribute('aria-busy',String(!!queue.length&&!grid.hidden));
      for(const btn of tileNodes)if(btn.dataset.angle===String(state.yaw))btn.classList.remove('ln-wait');
      if(grid.hidden||!queue.length)return;
      const run=()=>{
        if(!board.isConnected||grid.hidden||(!story&&!board.closest('dialog[open]')))return;
        const stop=performance.now()+13;
        do{
          const btn=queue.shift(),p=faces[tileNodes.indexOf(btn)];
          Forge3D.draw(btn.firstElementChild,p,{yaw:state.yaw,fit:.94,quick:true});
          btn.dataset.angle=state.yaw;
          btn.classList.remove('ln-wait');
        }while(queue.length&&performance.now()<stop);
        if(queue.length)drawFrame=requestAnimationFrame(run);
        else grid.setAttribute('aria-busy','false');
      };
      drawFrame=requestAnimationFrame(run);
    }
    function view(){
      const both=story&&state.step>0&&state.notes.filter(n=>!n.guess).length===3;
      const compare=!story&&result.matches.length===2;
      const pair=(both&&!state.all)||(compare&&state.compare);
      if(!story){
        const link=$('.ln-compare');
        link.hidden=!compare;
        link.textContent=pair?t('一覧に戻す','Grid'):t('2案を回す','Turn both');
        link.setAttribute('aria-pressed',!!pair);
        $('.ln-jump').textContent=t('一覧で確かめる ↓','See sketches ↓')+'　'+nText(result.matches.length);
        if($('#lnInspect'))$('#lnInspect').hidden=!!pair||chosen<0;
      }
      grid.hidden=pair;duo.hidden=!pair;
      // An omitted filter must never toggle the large four-portrait layout.
      grid.classList.toggle('ln-four',story&&!!state.only&&result.matches.length===4);
      const toggle=$('.ln-switch');
      toggle.hidden=!both&&(compare||result.matches.length===faces.length||!result.matches.length);
      toggle.textContent=both?(pair?t('16案に戻す','Show 16'):t('2案を拡大','Compare two')):
        state.only?t('全案を表示','Show all'):t('合う案だけ','Only fits');
      for(const b of board.querySelectorAll('[data-ln-angle]'))b.setAttribute('aria-pressed',Number(b.dataset.lnAngle)===(pair?turn:state.yaw));
      tileNodes.forEach((b,i)=>{
        const yes=result.reasons[i].length===0;
        b.hidden=!!(state.only&&!yes&&!toggle.hidden&&!both);
        b.dataset.match=yes?'yes':'no';
        b.lastElementChild.textContent=(yes?'✓ ':'× ')+label(i);
        const reason=yes?t('残る','Fits'):result.reasons[i].map(j=>t('外れた条件 ','Excluded by ')+reasonText(state.notes[j])).join(' / ');
        b.setAttribute('aria-label',tag(i)+' · '+reason+' · '+keys.map(k=>field(k,settings[i][k])).join(', '));
      });
      if(!pair)highlight(tileNodes[chosen]?.hidden?-1:chosen);
      else pairView();
      paint();
    }
    function pairView(){
      cancelAnimationFrame(pairFrame);
      const indices=story?result.heard:result.matches;
      const caption=i=>!story||!state.done?'':(' · '+(faces[i].chin<0?t('あごが奥','Receding chin'):t('あごが前','Projecting chin')));
      const details=i=>story?keys.map(k=>field(k,settings[i][k])).join(' / '):keys.filter(k=>settings[indices[0]][k]!==settings[indices[1]][k]).map(k=>field(k,settings[i][k])).join(' / ');
      duo.innerHTML=`<div class="ln-pair">${indices.map(i=>`<figure>
        <canvas width="360" height="360" role="img" aria-label="${tag(i)+' '+details(i)}"></canvas>
        <figcaption>${tag(i)}${caption(i)}
        ${story&&result.matches.length===1&&result.matches.includes(i)?`<span class="ln-guess-label">${t('仮置き','Guess')}</span>`:''}</figcaption></figure>`).join('')}</div>
        <label>${t('一緒に回す','Turn both')}<input type="range" min="-100" max="100" value="${turn}"><span>${turn}°</span></label>`;
      const range=$('.ln-pair + label input'),pair=$('.ln-pair');
      const draw=()=>{
        if(duo.hidden||!pair.isConnected)return;
        pair.querySelectorAll('canvas').forEach((canvas,j)=>Forge3D.draw(canvas,faces[indices[j]],{yaw:turn,fit:.96}));
      };
      const rotate=angle=>{
        turn=Math.max(-100,Math.min(100,Math.round(angle)));
        range.value=turn;range.nextElementSibling.textContent=turn+'°';
        for(const b of board.querySelectorAll('[data-ln-angle]'))b.setAttribute('aria-pressed',+b.dataset.lnAngle===turn);
        cancelAnimationFrame(pairFrame);pairFrame=requestAnimationFrame(draw);
      };
      range.oninput=()=>rotate(+range.value);
      let start;
      pair.onpointerdown=e=>{
        if(e.button||!e.isPrimary)return;
        start={x:e.clientX,turn};pair.setPointerCapture(e.pointerId);
      };
      pair.onpointermove=e=>{if(start&&pair.hasPointerCapture(e.pointerId))rotate(start.turn+(e.clientX-start.x)*.75)};
      pair.onlostpointercapture=()=>{start=null};
      info.textContent=story?t(state.done?'2案とも、証言にあった3か所は同じです。':'顔を左右に回して、違うところを探そう。',state.done?'Both share all three details in the accounts.':'Turn the faces to spot the difference.'):
        t('違う設定　','Different settings · ')+keys.filter(k=>settings[indices[0]][k]!==settings[indices[1]][k]).map(title).join(' / ');
      draw();
    }
    for(const b of board.querySelectorAll('[data-ln-angle]'))b.onclick=()=>{
      turn=state.yaw=+b.dataset.lnAngle;view();
    };
    $('.ln-switch').onclick=()=>{
      if(story&&state.step)state.all=!state.all;
      else state.only=!state.only;
      view();
    };
    function meter(last,action=''){
      result=C.evaluate(settings,state.notes);
      const left=result.matches.length, guesses=state.notes.some(n=>n.guess&&!n.paused);
      if(story)$('.ln-practice').textContent=result.heard.length===faces.length?
        t('練習用の16案です。最初の証言で何案が残るでしょうか。','How many of the 16 practice sketches will remain after one clue?'):
        t('この練習では、4か所を各2通りで組み合わせました。別の部位の証言を加えるたびに半分ずつ残ります。','These sketches cover every combination of four features with two options each. A clue about a new feature halves this set.');
      const scoreLabel=story?t('証言だけで','Accounts alone'):state.notes.some(n=>!n.paused&&!n.guess)
        ?t('証言だけで','Clues alone'):t('証言を加える前','Before clues');
      $('.ln-score').innerHTML=`<strong>${scoreLabel}　${nText(result.heard.length)}</strong>
      ${guesses?`<strong>${t('仮置き込み','With guesses')}　${nText(left)}</strong>`:'<small>'+t('全','of ')+nText(faces.length)+'</small>'}`;
      [...$('.ln-bars').children].forEach((bar,i)=>bar.className=i<left?'ln-now':i<result.heard.length?'ln-possible':'');
      if(last){
        const returned=result.matches.filter(i=>!last.includes(i));
        const n=last.length;
        const msg=story&&guesses?t('仮置きに合うのは1案。証言にはどちらも合います。','One sketch fits your guess. Both fit the accounts.'):
          returned.length&&returned.length<=4?t(list(returned)+'が戻りました。',list(returned)+' back.'):
          returned.length?t(nText(returned.length)+'が戻りました。',nText(returned.length)+' back.'):
          left===n?t('残る案は同じです。','No change.'):t(nText(n-left)+'が外れました。',nText(n-left)+' ruled out.');
        const change=story&&guesses&&n===1&&left===1&&last[0]!==result.matches[0]
          ?tag(last[0])+' → '+tag(result.matches[0]):n+' → '+nText(left);
        say(action+' '+change+'　'+msg);
      }else say(t('条件を外せば、同じ番号の案が戻ります。','Remove a clue to bring back the same numbers.'));
      view();
    }
    if(story)station();else{
      $('.ln-compare').onclick=()=>{state.compare=!state.compare;turn=state.yaw;view()};
      $('.ln-jump').onclick=()=>askFocus($('[data-ln-angle]'));
      $('.ln-top').onclick=()=>askFocus($('.ln-head h2'));
      custom();
    }
    function station(){
      const controls=$('.ln-input'), challenge=$('.ln-challenge');
      controls.innerHTML=notes.map(([k,,who,line])=>`<button data-clue="${k}"><b>${who}</b><span>${line}</span><small></small></button>`).join('');
      function refresh(){
        for(const b of controls.children){
          const j=state.notes.findIndex(n=>n.key===b.dataset.clue);
          b.setAttribute('aria-pressed',j>=0);
          b.querySelector('small').textContent=j<0?t('＋ 加える','+ Add'):t('− 外す','− Remove');
        }
        const n=state.notes.length;
        if(!state.step){
          challenge.innerHTML=`<p class="ln-guide">${n===0?t('まず「髪は短かったです」を押して、残る数を見よう。','Start with “They had short hair.” Check how many remain.'):
            t('あと'+(3-n)+'つ。どれを先に使ってもかまいません。','Add the remaining '+(3-n)+' in any order.')}</p>`;
          return;
        }
        const stage=state.step,decide=stage===1;
        const [a,b]=result.heard;
        const choice=(code,label)=>`<button data-${decide?'answer':'ask'}="${code}">${label}</button>`;
        if(stage<3){
          challenge.innerHTML=`<h3 tabindex="-1">${decide?t('証言だけで1案に決められる？','Can the accounts settle it?'):t('もう一度聞けるなら、何を確かめる？','Which detail could separate them?')}</h3>
            <p>${decide?t('2案で違うところはどこ？　そのことを話した人はいたかな？','What differs between the two? Did anyone mention it?'):t('正解。どちらも話に合います。自分なら何と聞くか考えてから、2案を分ける質問を選ぼう。','Both fit. Think of a question in your own words, then choose one that could tell the sketches apart.')}</p>
            <div class="ln-options">${decide?choice('first',tag(a))+choice('second',tag(b))+choice('both',t('どちらも残す','Keep both')):
            choice('glasses',t('眼鏡はどんな形でしたか？','What shape were the frames?'))+choice('chin',t('横から見たあごの形は？','How did the chin look in profile?'))}</div>
            <p class="ln-hint" role="status"></p>`;
          for(const btn of challenge.querySelectorAll('[data-answer],[data-ask]'))btn.onclick=()=>{
            if(btn.dataset.answer==='both'||btn.dataset.ask==='chin'){
              state.step++;
              if(state.step===3)view();
              api.sound();refresh();askFocus(challenge.querySelector('h3'));challenge.scrollIntoView({block:'nearest'});
            }else{
              $('.ln-hint').textContent=decide?
                t('選んだ案も合っています。もう一方を外せる言葉はありましたか？','That sketch fits. Which words would rule out the other?'):
                t('ふちは両方とも丸いので、聞き直しても2案のままです。','Both frames are round. The answer still leaves two.');
              $('.ln-hint').scrollIntoView({block:'nearest'});
            }
          };
          return;
        }
        const guess=state.notes.find(n=>n.guess);
        challenge.innerHTML=`<h3 tabindex="-1">${t('あごの位置なら、2案を分けられます','Chin depth separates the two')}</h3>
          <p>${t('でも、あごの話は出ていません。試しに、想像であごの位置を決めてみよう。これが「仮置き」です。','Neither witness mentioned the chin. Try choosing a position yourself. That’s a guess.')}</p>
          <div class="ln-options">${[-4,4].map(v=>`<button data-assume="${v}" aria-pressed="${guess?.values[0]===v}">${v<0?t('奥と仮置き','Guess receding'):t('前と仮置き','Guess projecting')}</button>`).join('')}</div>
          <p class="ln-guide">${guess?`<strong class="ln-tally">${t('証言だけで','Accounts alone')} ${nText(result.heard.length)} · ${t('仮置き込み','With guesses')} ${nText(result.matches.length)}</strong>`+
            t('あなたが決めたのはあごの位置です。証言は増えていません。もう一度押して仮置きを外すと、2案に戻ります。','Your guess filled in the chin. Neither witness said anything new. Press again to bring both sketches back.'):
          t('どちらかを押すと、何案残るかな？','How many sketches will remain when you try either guess?')}</p>
          ${state.done?`${guess&&result.matches.length===1?`<button class="primary" id="lnTake">${tag(result.matches[0])}${t('を作業台へ（あごは仮置き）',' · Edit with guessed chin')}</button>`:''}
          <button id="lnMine">${t('作業台の顔で確信度を選ぶ →','Rate my studio sketch →')}</button>
          ${api.hasSketchD?`<button id="lnSendD">${t('01の案Dを作業台へ','Open D from 01 in studio')}</button>
          <p class="fine">${t('案Dのあごは、01で自分で決めた形です。ここでの仮置きは引き継ぎません。','D keeps the chin you shaped in 01. Your guess here won’t change D.')}</p>`:''}
          <p class="fine">${t('作業台では、覚えていない部分だけを変えて比べられます。','Compare alternatives for the parts you cannot recall.')}</p>`:''}`;
        if($('#lnTake'))$('#lnTake').onclick=()=>api.sendGuess(faces[result.matches[0]].chin,state.yaw);
        if(state.done)$('#lnMine').onclick=api.openRatings;
        if($('#lnSendD'))$('#lnSendD').onclick=api.sendD;
        for(const b of challenge.querySelectorAll('[data-assume]'))b.onclick=()=>{
          const value=Number(b.dataset.assume), last=result.matches;
          state.notes=state.notes.filter(n=>!n.guess);
          if(guess?.values[0]!==value)state.notes.push({key:'chin',values:[value],guess:true});
          if(!state.done){state.done=true;api.completed()}
          api.sound();meter(last,t('あごの仮置き','Chin guess'));refresh();
          const selected=challenge.querySelector('[data-assume="'+value+'"]');
          selected.focus({preventScroll:true});
          const guide=$('.ln-guide'),take=$('#lnTake');
          const fit=take&&take.getBoundingClientRect().bottom-selected.getBoundingClientRect().top<innerHeight-20;
          (fit?take:guide).scrollIntoView({block:'nearest'});
        };
      }
      for(const b of controls.children)b.onclick=()=>{
        const k=b.dataset.clue, on=b.getAttribute('aria-pressed')==='true';
        const last=result.matches, hadGuess=state.notes.some(n=>n.guess);
        state.notes=state.notes.filter(n=>!n.guess&&n.key!==k);
        if(!on)state.notes.push({key:k,values:[notes.find(row=>row[0]===k)[1]]});
        state.step=state.notes.length===3?(state.done?3:1):0;
        state.all=false;state.only=false;
        turn=state.yaw=state.step||(k==='nose'&&!on)?90:0;
        chosen=-1;api.sound();
        meter(last,title(k)+(on?t('を保留',' off'):t('を追加',' on'))+(hadGuess?t('・仮置きも解除',' · guess cleared'):''));
        refresh();
        if(state.step){
          askFocus(challenge.querySelector('h3'));
          challenge.scrollIntoView({block:'nearest'});
        }
      };
      meter();refresh();
    }

    function custom(){
      const form=$('.ln-input'),review=$('.ln-challenge');
      const {items,back,inspect}=source;
      $('#lnReturn').onclick=back;
      if(!keys.length){
        meter();
        form.textContent=t('案の設定に違いがありません。','There are no different settings to compare.');
        return;
      }
      form.innerHTML=`<label>${t('確かめる特徴','Feature')}<select id="lnField">${keys.map(k=>`<option value="${k}">${title(k)}</option>`).join('')}</select></label>
        <p class="fine">${t('当てはまる値を選びます。複数選ぶと、どれか1つに合えば残ります。数字は今残っている案の内訳です。','Select one or more values. Any selected value will do. Counts refer to the remaining sketches.')}</p>
        <div class="ln-values"></div>
        <label class="ln-kind"><input type="checkbox" id="lnGuess">${t('自分の仮置きとして加える','Add as my guess')}</label>
        <div class="ln-options"><button class="primary" id="lnApply"></button><button id="lnUndo">${t('1手戻す','Undo')}</button></div>`;
      const select=$('#lnField'),apply=$('#lnApply'),guess=$('#lnGuess');
      const all=faces.map((_,i)=>i);
      const picked=new Set();
      function preview(){
        const n=result.matches.filter(i=>picked.has(settings[i][select.value])).length;
        const heading=guess.checked?t('仮置き','Guess'):t('証言','Clue');
        apply.disabled=!picked.size;
        apply.textContent=t(heading+'を追加',guess.checked?'Add guess':'Add clue')+(picked.size?' → '+nText(n):'');
      }
      function values(){
        picked.clear();
        const key=select.value;
        const counts=new Map(C.split(settings,result.matches,key));
        const options=$('.ln-values');
        options.innerHTML=C.split(settings,all,key).map(([v])=>`<button data-value="${v}" aria-pressed="false">${desc(key,v)} <small>${nText(counts.get(v)||0)}</small></button>`).join('');
        for(const b of options.children)b.onclick=()=>{
          const value=b.dataset.value==='null'?null:+b.dataset.value;
          if(picked.has(value))picked.delete(value);else picked.add(value);
          b.setAttribute('aria-pressed',picked.has(value));preview();
        };
        preview();
      }
      select.onchange=values;guess.onchange=preview;
      const undo=$('#lnUndo');
      const action=(next,verb,remember=true)=>{
        if(remember){history.push(state.notes);if(history.length>70)history.shift()}
        const last=result.matches;
        state.notes=next;
        chosen=-1;state.only=false;state.compare=false;
        meter(last,verb);refresh();
      };
      apply.onclick=()=>{
        if(!picked.size)return;
        const note={key:select.value,values:[...picked],guess:guess.checked};
        if(state.notes.some(n=>n.key===note.key&&!!n.guess===note.guess&&n.values.length===picked.size&&n.values.every(v=>picked.has(v)))){
          say(t('同じ条件をすでに使っています。','That condition is already active.'));return;
        }
        guess.checked=false;
        action([...state.notes,note],t('追加','Added'));
        askFocus(review.querySelector('h3'));
      };
      undo.onclick=()=>{
        if(!history.length)return;
        action(history.pop(),t('1手戻す','Undo'),false);
        if(undo.disabled)select.focus();
      };
      function refresh(){
        values();
        undo.disabled=!history.length;
        const q=C.question(settings,result.matches,keys);
        const count=result.matches.length;
        const next=q?t('「'+title(q.key)+'」が1つに決まれば、どの答えでも最大'+nText(q.worst)+'です。',
          'An exact answer about '+title(q.key).toLowerCase()+' leaves at most '+nText(q.worst)+'.'):'';
        const help=count===0?t('この一覧で全部に合う案はありません。条件を外すと戻る案の数を見てみよう。','No sketch on this sheet meets all conditions. Check how many each removal brings back.'):
          count===1?t('この一覧では1案です。別の案があり得ることも忘れずに。','One fits this sheet. Other sketches may still be possible.'):next;
        review.innerHTML=`<h3 tabindex="-1">${t('重ねた条件','Active conditions')} · ${state.notes.length}</h3>
          <div class="ln-tags">${state.notes.map((n,j)=>`<button data-remove="${j}">${n.guess?t('仮置き','Guess'):t('証言','Clue')} · ${reasonText(n)}<small>${t('外すと＋','Remove +')+result.counts[j]}</small></button>`).join('')}</div>
          <div class="ln-guide"><strong>${count>1?t('次に聞くなら','What to ask next'):t('この一覧の結果','On this sheet')}</strong>
          <p>${help}</p>
          ${q?`<div class="ln-breakdown">${q.groups.map(([v,n])=>`<span>${desc(q.key,v)} <b>${n}</b></span>`).join('')}</div>
            <button id="lnSuggest">${t(title(q.key)+'の内訳へ','Show '+title(q.key).toLowerCase())}</button>
            <p class="fine">${t('一番多い答えでも、残る案がなるべく少ない特徴を選びました。見分けやすさは別です。','This feature leaves the fewest sketches in the worst case. Its exact setting may be hard to see.')}</p>`:''}</div>`;
        for(const b of review.querySelectorAll('[data-remove]'))b.onclick=()=>{
          const j=+b.dataset.remove;
          action(state.notes.filter((_,i)=>i!==j),t('解除','Removed'));
          const buttons=review.querySelectorAll('[data-remove]');
          askFocus(buttons[j]||buttons[j-1]||select);
        };
        if(q)$('#lnSuggest').onclick=()=>{select.value=q.key;values();askFocus(select)};
      }
      const open=document.createElement('button');
      open.hidden=true;open.id='lnInspect';
      info.after(open);
      for(const [i,b] of tileNodes.entries()){
        b.onclick=()=>{
          highlight(i);
          open.textContent=t(tag(i)+'を比較画面で見る','Inspect '+tag(i)+' on sheet');
          open.hidden=false;open.onclick=()=>inspect(items[i]);
          info.scrollIntoView({block:'nearest'});
        };
      }
      meter();refresh();
    }
  }
  return {mount,fresh};
})();
