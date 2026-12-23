/* Montage Forge · temporary previews never mutate the draft. */
window.ForgeWorkshop = (function(){
  'use strict';
  const M=window.ForgeModel;
  const samples=[
    [
      ['丸顔','Round',{skull:1,jaw:-1,height:-2}],
      ['面長','Long',{skull:2,height:2,jaw:0}],
      ['逆三角','Heart',{skull:3,height:0,jaw:-2}],
      ['角張った顔','Square',{skull:4,jaw:2,height:-1}],
      ['高い頬骨','Cheekbones',{skull:5,jaw:-1,height:1}]
    ],[
      ['切れ長','Narrow',{aperture:-2,lid:1,browTilt:1}],
      ['丸い目','Round',{aperture:3,lid:0,browTilt:-1}],
      ['奥二重','Hooded',{lid:2,aperture:0}],
      ['太い眉','Thick brows',{brows:4,browTilt:0}],
      ['上がり眉','Arched',{browTilt:4,brows:1}],
      ['下がり眉','Drooping',{browTilt:-4,brows:0}],
      ['白い毛が混じる','Salt & pepper',{browGrey:3}],['まだらな眉','Patchy grey',{browGrey:6}],
      ['右目を細める','Narrower right eye',{apertureRight:-3,apertureLeft:0}],['左目を細める','Narrower left eye',{apertureRight:0,apertureLeft:-3}]
    ],[
      ['鷲鼻','Aquiline',{nose:3,bridge:4,tip:-3,noseWidth:0}],
      ['丸い鼻','Rounded',{nose:1,bridge:-2,tip:1,noseWidth:3}],
      ['小さな鼻','Small',{nose:-3,bridge:-1,tip:0,noseWidth:-3}],
      ['まっすぐ','Straight',{nose:2,bridge:0,tip:0,noseWidth:-1}],
      ['上向き','Upturned',{nose:1,bridge:-3,tip:4,noseWidth:0}],
      ['薄い唇','Thin lips',{lips:-3,mouth:1}],
      ['厚い唇','Full lips',{lips:4,mouth:0}],
      ['広い口','Wide mouth',{lips:0,mouth:4}]
    ],[
      ...M.fields.hair[2].map((label,hair)=>[hair===1?'髪なし':label,hair===1?'Bald':M.fields.hair[3][hair],{hair}]),
      ['口ひげ','Mustache',{beard:1}],['あごひげ','Beard',{beard:2}],
      ['無精ひげ','Stubble',{beard:3}],['白髪交じりのひげ','Grey stubble',{beard:4,beardGrey:3}],
      ['まだらな白髪','Patchy grey',{hair:0,hairGrey:6}],['こめかみ','Silver temples',{hair:0,hairGrey:7}]
    ],[
      ...M.fields.glasses[2].map((label,glasses)=>[label,M.fields.glasses[3][glasses],{glasses}]),
      ['右にほくろ','Right mole',{mark:1}],['左に小傷','Left scar',{mark:3}]
    ],[
      ['化粧なし','No makeup',{lipTint:0,blusher:0,eyeLine:0,eyeShadow:0}],
      ['薄化粧','Subtle',{lipTint:1,blusher:1,eyeLine:1,eyeShadow:0}],
      ['コーラル','Coral',{lipTint:2,blusher:1,eyeLine:1,eyeShadow:1}],
      ['ローズ','Rose',{lipTint:4,blusher:2,eyeLine:1,eyeShadow:2}],
      ['赤い口紅','Red lips',{lipTint:3,blusher:1,eyeLine:3,eyeShadow:1}],
      ['目元を強調','Smoky eyes',{lipTint:1,blusher:3,eyeLine:2,eyeShadow:3}]
    ],[
      ['薄いしわ','Fine lines',{wrinkles:2}],['深いしわ','Deep lines',{wrinkles:4}],
      ['軽いたるみ','Slight sagging',{sagging:2}],['強いたるみ','Heavy sagging',{sagging:4}],
      ['しみが少し','Some spots',{pigmentation:1}],['しみが多め','More spots',{pigmentation:2}],
      ['ニキビが少し','Some acne',{acne:1}],['額やあごにも','Forehead and chin',{acne:3}]
    ],[
      ...M.fields.teeth[2].map((label,teeth)=>[label,M.fields.teeth[3][teeth],{teeth,mouthOpen:-1}])
    ]
  ];
  const parts=[['輪郭','Shape'],['肌・年齢','Skin & age'],['耳','Ears'],['目','Eyes'],['眉','Brows'],['鼻','Nose'],['口','Mouth'],['髪','Hair'],['ひげ','Beard'],['眼鏡','Glasses'],['頬の印','Cheek mark'],['化粧','Makeup'],['しわ・たるみ','Wrinkles & sagging'],['しみ・ニキビ','Spots & acne'],['歯','Teeth']];
  const levels=[['はっきり覚えている','Clear'],['おそらく','Likely'],['自信がない','Unsure'],['覚えていない','Forgot'],['未観察','Unobserved']];
  function levelName(d,key,v,t){
    return v===4&&d.answers?.[key]==='unseen'?t('見なかった','Didn’t look'):t(...levels[v]);
  }
  const keys=Object.keys(M.regions);
  const rated=d=>Object.values(d.confidence||{}).some(v=>v>0);
  const labels=(d,t)=>keys.flatMap((k,i)=>d.confidence?.[k]!=null?[t(...parts[i])+' · '+levelName(d,k,d.confidence[k],t)]:[]);
  function catalog(host,group,get,preview,apply,t){
    const details=document.createElement('details');
    details.className='swatches';
    details.innerHTML='<summary>'+(group===7?t('前歯の状態を見比べる','Compare front teeth'):group===6?t('今の顔で肌の変化を見比べる','Compare skin details'):group===5?t('今の顔で化粧を見比べる','Compare makeup looks'):t('今の顔で形を見比べる','Preview styles on this face'))+'</summary><div></div>';
    host.prepend(details);
    const list=details.querySelector('div');
    let snapshot,shown,frame;
    function refresh(){
      const current=get();
      if(!details.open||snapshot===JSON.stringify(current))return;
      snapshot=JSON.stringify(current);
      cancelAnimationFrame(frame);
      const jobs=[];
      samples[group].forEach(([ja,en,patch],i)=>{
        const button=list.children[i]||document.createElement('button');
        if(!button.parentNode){
          button.innerHTML='<canvas width="188" height="188" aria-hidden="true"></canvas><span>'+t(ja,en)+'</span>';
          const peek=()=>{shown=button;preview({...get(),...patch})};
          const exit=()=>{if(shown===button){shown=null;preview(null)}};
          button.onpointerenter=e=>{if(e.pointerType==='mouse')peek()};
          button.onfocus=()=>{if(button.matches(':focus-visible'))peek()};
          button.onpointerleave=button.onblur=exit;
          button.onclick=()=>{exit();apply(patch,'once');refresh()};
          list.append(button);
        }
        button.setAttribute('aria-pressed',Object.keys(patch).every(k=>current[k]===patch[k]));
        const face={...current,...patch},c=button.firstElementChild;
        // Larger hair collections render progressively. Reuse each preview
        // when its settings (including the overridden haircut) are unchanged.
        if(group===3){
          const key=JSON.stringify(face);
          if(c.previewKey!==key)jobs.push(()=>{
            const yaw=face.hair>=10?-90:face.hair===5?-49:face.hair===6?0:-18;
            Forge3D.draw(c,face,{yaw,fit:.946});
            c.previewKey=key;
          });
          return;
        }
        const work=document.createElement('canvas');work.width=work.height=294;
        const angle=group===2&&i<5?65:[1,4,5,7].includes(group)?0:12;
        const r=Forge3D.draw(work,face,{yaw:angle});
        const pt=group===7?r.points.lips:group===6?r.points.nose:group===1?r.points.eyes:group===2?(i<5?r.points.nose:r.points.lips):group===4||group===5?r.points.nose:null;
        const width=group===7?77:group===6?208:group===1?152:group===2?140:group===4||group===5?185:294;
        const x=group===2&&i<5?Math.min(294-width,pt[0]-91):147-width/2;
        const y=pt?Math.max(0,Math.min(294-width,pt[1]-width/2)):0;
        const ctx=c.getContext('2d');ctx.clearRect(0,0,188,188);ctx.drawImage(work,x,y,width,width,0,0,188,188);
      });
      function next(){
        if(!details.open||!details.isConnected)return;
        jobs.shift()();
        if(jobs.length)frame=requestAnimationFrame(next);
      }
      if(jobs.length)frame=requestAnimationFrame(next);
    }
    details.ontoggle=()=>{
      if(!details.open){cancelAnimationFrame(frame);snapshot=null;preview(null)}
      else refresh();
    };
    return refresh;
  }

  // Fade the projected area. Draw the blur on a copy, clipped to the original silhouette.
  function mask(c,r,d,view){
    if(!rated(d))return;
    const ctx=c.getContext('2d'),w=c.width,h=c.height;
    const pts=r.points,duo=k=>Math.abs(view.yaw)<55?r.pairs[k]:[pts[k]];
    const zones={
      face:[[w/2,h*.58]],skin:[pts.tone,pts.nose],ear:[pts.earL,pts.earR],
      eyes:duo('eyes'),brows:duo('brows'),nose:[pts.nose],mouth:[pts.lips],hair:[pts.hair],
      ageing:[...duo('cheek'),...duo('brows')],blemishes:duo('cheek'),teeth:[pts.lips],
      beard:[pts.beard],glasses:duo('glasses'),mark:[pts.mark],makeup:[...duo('eyes'),pts.lips,...duo('cheek')]
    };
    const areas={face:[.34,.36],skin:[.17,.19],ear:[.065,.113],eyes:[.085,.046],brows:[.102,.041],
      ageing:[.13,.097],blemishes:[.11,.096],teeth:[.101,.046],
      nose:[.099,.099],mouth:[.127,.063],hair:[.33,.2],beard:[.174,.1],glasses:[.127,.07],mark:[.064,.062],makeup:[.104,.055]};
    const tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;
    const layer=tmp.getContext('2d');
    const filtered=document.createElement('canvas');filtered.width=w;filtered.height=h;
    const fx=filtered.getContext('2d');
    fx.filter='blur('+Math.max(3,w*.009)+'px)';fx.drawImage(c,0,0);
    for(const k of keys){
      const v=d.confidence[k];if(!v||Math.abs(view.yaw)>105&&k!=='hair')continue;
      const [a,b]=areas[k];
      layer.clearRect(0,0,w,h);
      for(const pt of zones[k]){
        if(!pt)continue;
        layer.save();layer.translate(pt[0],pt[1]);layer.scale(a*w*view.zoom,b*h*view.zoom);
        const grad=layer.createRadialGradient(0,0,.46,0,0,1);
        grad.addColorStop(0,['','#fff4','#fff','#f7c1513b','#91bfdc40'][v]);grad.addColorStop(1,'#ffffff00');
        layer.fillStyle=grad;layer.fillRect(-1,-1,2,2);layer.restore();
        if(v>=3){
          layer.save();layer.lineWidth=Math.max(2.6,w/154);
          layer.setLineDash(v===3?[w/105,w/170]:[w/260,w/180]);
          layer.beginPath();layer.ellipse(pt[0],pt[1],a*w*view.zoom*.91,b*h*view.zoom*.91,0,0,2*Math.PI);
          layer.strokeStyle='#122627a6';layer.stroke();
          layer.lineWidth*=.66;layer.strokeStyle=v===3?'#ffdb86':'#c8ebff';layer.stroke();layer.restore();
        }
      }
      if(v===2){
        layer.globalCompositeOperation='source-in';layer.drawImage(filtered,0,0);
        layer.globalCompositeOperation='source-atop';layer.fillStyle='#fff3';layer.fillRect(0,0,w,h);
        layer.globalCompositeOperation='source-over';
      }
      ctx.save();ctx.globalCompositeOperation='source-atop';ctx.drawImage(tmp,0,0);ctx.restore();
    }
  }
  // Render a separate inspection pose. Neither the draft nor its viewing angle changes.
  function inspect(target,p,part){
    const scratch=document.createElement('canvas');
    const eyes=part==='eyes',ear=part==='ear';
    scratch.width=scratch.height=ear?640:eyes?480:300;
    if(ear)Forge3D.draw(scratch,{...p,hair:1,glasses:0},{yaw:90,fit:.95,quick:true});
    else if(eyes)Forge3D.draw(scratch,{...p,glasses:0},{yaw:0,fit:.92,quick:true});
    else Forge3D.draw(scratch,{...p,mouthOpen:100},{dentalDetail:true,quick:true});
    target.width=300;target.height=eyes?140:ear?210:150;
    const rect=ear?[153,241,290,203]:eyes?[132,188,216,101]:[0,75,300,150];
    target.getContext('2d').drawImage(scratch,...rect,0,0,target.width,target.height);
  }
  function inspectNote(part,t){
    if(part==='ear')return t('右耳の拡大図だけ髪と眼鏡を隠しています。','Hair and glasses are hidden only in the right ear close-ups.');
    if(part==='eyes')return t('正面の目元。拡大図だけ眼鏡を外しています。','Front view. Glasses are hidden only in the close-ups.');
    if(part==='teeth')return t('歯を比べるため拡大図は全開です。保存する口の開きは、顔全体の図で確認できます。','Close-ups open wide to show the teeth. The full faces show the saved mouth opening.');
    return '';
  }
  function revealCount(el){
    if(!el)return;
    el.addEventListener('toggle',()=>{
      if(!el.open||!el.isConnected)return;
      const box=el.closest('dialog'), rect=el.getBoundingClientRect();
      const head=box.querySelector('.dialogHead'), actions=box.querySelector('.ratingBtns');
      const a=head.getBoundingClientRect().bottom+6;
      const b=Math.min(box.getBoundingClientRect().bottom,
        actions?.getBoundingClientRect().top??Infinity)-6;
      if(rect.top<a || rect.height>b-a)box.scrollTop+=rect.top-a;
      else if(rect.bottom>b)box.scrollTop+=rect.bottom-b;
    });
  }
  function explainCount(pool,t){
    if(!pool.total)return '';
    const number=n=>n.toLocaleString('en-US');
    // Labels are fixed studio strings. Never insert user-provided values here.
    const rows=pool.factors.map(({fields,count})=>fields.map(k=>t(M.fields[k][0],M.fields[k][1])).join(' + ')+t('　',' · ')+number(count));
    const formula=pool.factors.map(f=>number(f.count)).join(' × ')+' − 1 = '+number(pool.total);
    const linked=pool.factors.some(f=>f.fields.length>1);
    return '<details class="countHelp"><summary>'+t('この数はどう計算した？','How is this counted?')+'</summary><p>'+
      rows.join(t('、',' / '))+'</p><p><b>'+formula+'</b></p><p>'+
      t('各設定の選択肢を掛け合わせ、今の顔と同じ設定を1通り引きます。設定が違っても同じ顔に見えることがあります。',
        'Multiply the numbers of choices, then subtract the current settings. Different settings can look the same.')+
      (linked?t('「＋」の項目は組で数えます。たとえば、ひげがないときは白髪の混じり方を区別しません。',' A plus sign links settings. For example, when there is no beard, grey levels count as one choice.'):'')+
      '</p></details>';
  }
  function confidence({$,dialog,modal,design,t,commit,board}){
    const d=M.copy(design);
    dialog(t('どこまで覚えている？','How much do you remember?'),
      '<p>'+t('覚えている部位は固定します。たとえば「目」を「自信がない」にすると、目だけが違う顔を並べられます。','For example, you remember the hair but not the eyes. Set Eyes to Unsure and compare the alternatives.')+'</p>'+
      '<button id="jumpRatingNote" class="rateHelp">'+t('確信度の意味と、変わる部位を確認　↓','See rating details and affected features ↓')+'</button>'+
      '<div class="ratingGrid">'+keys.map((k,i)=>'<label>'+t(...parts[i])+'<select data-rate="'+k+'"><option value="">'+t('指定なし','Unrated')+'</option>'+levels.map((v,j)=>'<option value="'+j+'">'+levelName(d,k,j,t)+'</option>').join('')+'</select></label>').join('')+'</div>'+
      '<p class="fine">'+t('指定なしとはっきり覚えた部分は通常表示。おそらくは淡色、自信がない部分はぼかし、覚えていない部分は黄の破線、未観察の部分は水色の点線で囲みます。','Clear and unrated parts stay visible. Likely fades, unsure blurs, yellow dashes mark forgotten features and blue dots mark unseen ones.')+'</p>'+
      '<p class="fine">'+t('変えるのは「自信がない」「覚えていない」「未観察（見なかった・見えなかった）」の部分だけ。自由に置いた印と、証言に関わる3部位の現在の設定は残します。確信度は本人の感覚です。','Only Unsure, Forgot and Unobserved (including Didn’t look) vary. Placed marks and current settings of the three witness features stay fixed. Ratings are subjective.')+'</p>'+
      '<div id="ratedResult" role="status"></div><div id="ratedCount" hidden></div><div id="alternates"></div>'+
      '<div class="ratingBtns"><button id="vary">'+t('最大3案を試す','Try up to 3')+'</button><button id="rateDone">'+t('確信度を反映','Apply ratings')+'</button><button id="toBoard" class="primary">'+t('候補を並べる →','Compare variants →')+'</button></div>');
    if(d.answers&&Object.values(d.answers).includes('unseen')){
      const memo=document.createElement('p');
      memo.className='notice';memo.textContent=t('記憶の課題の「見なかった」は、目を向けなかったという回答です。物に隠れていたとは限りません。','In the memory exercise, “Didn’t look” means you did not check. It does not imply an obstruction.');
      $('.ratingGrid').before(memo);
    }
    const result=$('#ratedResult'),options=$('#alternates');
    $('#jumpRatingNote').onclick=()=>{
      result.tabIndex=-1;result.focus({preventScroll:true});
      result.scrollIntoView({block:'center'});
    };
    const status=()=>{
      const pool=M.variants(d);
      const changeable=keys.filter(k=>M.regions[k].some(field=>pool.keys.includes(field)));
      const list=changeable.map(k=>t(...parts[keys.indexOf(k)]));
      result.textContent=list.length?t('変える部分　','Will vary · ')+list.join(t('、',', ')):t('まだ変える部分がありません。','No features selected for variation.');
      if(pool.total){
        const total=document.createElement('span');
        total.textContent=t('元の顔を除いて','')+pool.total.toLocaleString('en-US')+t('通り',' combinations excluding the original');
        result.append(total);
      }
      else result.textContent=t('「自信がない」「覚えていない」「未観察」のどれかを選ぶと、候補を並べられます。','Choose Unsure, Forgot or Unobserved on a feature to compare alternatives.');
      if(d.source==='case') result.textContent+=t('　髪型・眼鏡・鼻先の出方は固定です。',' Hairstyle, glasses and nose depth are locked.');
      $('#ratedCount').hidden=!pool.total;
      $('#ratedCount').innerHTML=explainCount(pool,t);
      revealCount($('#ratedCount .countHelp'));
      const count=pool.total.toLocaleString('en-US');
      $('#toBoard').textContent=pool.total?t('確信度を反映して候補を並べる（'+count+'通り）','Apply & compare ('+count+')'):t('候補を並べる →','Compare variants →');
      $('#vary').disabled=$('#toBoard').disabled=!list.length;options.replaceChildren();
    };
    for(const k of keys){
      const sel=$('[data-rate="'+k+'"]');sel.value=d.confidence[k]??'';
      sel.onchange=()=>{if(sel.value==='')delete d.confidence[k];else d.confidence[k]=+sel.value;status()};
    }
    const apply=(p,yaw)=>{modal.close();commit({...d,params:p},yaw)};
    $('#rateDone').onclick=()=>apply(d.params);
    $('#toBoard').onclick=()=>board(d);
    modal.scrollTop=0;
    $('#dialogTitle').tabIndex=-1;$('#dialogTitle').focus({preventScroll:true});
    status();
    $('#vary').onclick=()=>{
      options.replaceChildren();
      const choices=[d.params];
      for(let i=1;i<=3;i++){
        let p,tries=0;
        do {p=M.vary(d)}while(++tries<24&&choices.some(q=>!M.changed(q,p).length));
        if(choices.some(q=>!M.changed(q,p).length))continue;
        choices.push(p);
      }
      // The detail strip uses the same scale and frame in every candidate.
      const focus=keys.find(k=>d.confidence[k]>=2&&['ear','eyes','brows','nose','mouth','mark','beard','teeth'].includes(k));
      for(const [i,p] of choices.entries()){
        const b=document.createElement('button');
        b.innerHTML='<canvas width="252" height="252" aria-hidden="true"></canvas>'+ (i?t('案 ','Option ')+i:t('元の顔','Original'));
        const main=b.firstElementChild;
        main.width=main.height=438;
        const r=Forge3D.draw(main,p,{yaw:focus?0:8});
        if(focus){
          const crop=document.createElement('canvas');crop.setAttribute('aria-hidden','true');
          if(inspectNote(focus,t))inspect(crop,p,focus);
          else{
            const near=['nose','mouth','beard'].includes(focus);
            crop.width=near?154:241;crop.height=near?94:127;
            const center=focus==='mouth'?r.points.lips:r.points[focus];
            crop.getContext('2d').drawImage(main,(main.width-crop.width)/2,
              Math.min(main.height-crop.height,center[1]-crop.height/2),crop.width,crop.height,0,0,crop.width,crop.height);
          }
          b.insertBefore(crop,main.nextSibling);
        }
        b.onclick=()=>apply(p,focus?0:8);options.append(b);
      }
      result.textContent=t('作業台で試す顔を選びます。どの案も仮説です。','Choose a face to try. All alternatives are guesses.')+
        (focus?t('　拡大　',' Detail · ')+t(...parts[keys.indexOf(focus)])+'　'+inspectNote(focus,t):'');
      options.firstChild.focus({preventScroll:true});
      // The sticky buttons are already visible. Scroll the comparison itself.
      modal.scrollTop+=result.getBoundingClientRect().top-modal.querySelector('.dialogHead').getBoundingClientRect().bottom-6;
    };
  }
  return {mask,inspect,inspectNote,confidence,labels,rated,catalog,parts,levelName,explainCount,revealCount};
}());
