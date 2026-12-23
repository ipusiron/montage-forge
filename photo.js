/* A tracing sheet for a frontal portrait and an optional profile. Only the editable
   control values leave this dialog. The optional reference stays in the DOM. */
window.ForgePhoto=(()=>{
  'use strict';
  const M=window.ForgeModel;
  const sideKeys=['eye','nose','mouth','chin','bottom'];
  const frontKeys=['le','re','lc','rc','ln','rn','lm','rm','lj','rj','chin'];
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
  const pair=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const copy=p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[...v]]));
  const canvas=(w,h=w)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  };
  const erase=c=>{if(c){c.width=c.height=0}};
  // Reject active formats such as SVG, even with a misleading file extension.
  async function decode(file,t){
    const bad=t('画像を読めません。JPEG・PNG・WebPの写真を選んでください。','Cannot read this image. Choose a JPEG, PNG or WebP photo.');
    if(file.size>20*1024*1024)throw Error(t('20 MB以下の写真を選んでください。','Choose an image of 20 MB or less.'));
    let bytes;
    try{bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())}catch{throw Error(bad)}
    const is=(i,...seq)=>seq.every((b,j)=>bytes[i+j]===b);
    const mime=is(0,255,216,255)?'image/jpeg':is(0,137,80,78,71,13,10,26,10)?'image/png':
      is(0,82,73,70,70)&&is(8,87,69,66,80)?'image/webp':'';
    if(!mime)throw Error(bad);
    const url=URL.createObjectURL(file.slice(0,file.size,mime));
    try{return await raster(url,t)}catch{throw Error(bad)}
    finally{URL.revokeObjectURL(url)}
  }
  async function raster(source,t){
    const img=new Image();
    img.src=source;
    await img.decode();
    const w=img.naturalWidth,h=img.naturalHeight;
    if(!w||!h)throw Error(t('画像を読み込めませんでした。','Image unavailable.'));
    const scale=Math.min(1,1200/Math.max(w,h));
    const c=canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
    const g=c.getContext('2d',{willReadFrequently:true});
    g.fillStyle='#e4e3de';g.fillRect(0,0,c.width,c.height);
    g.drawImage(img,0,0,c.width,c.height);
    return c;
  }
  // Register the two pictures on the eye line. The raster is never used as
  // a model texture or an export layer.
  function aligned(photo,pts,pixels,eyes){
    const c=canvas(pixels),g=c.getContext('2d');
    const [a,b]=[...eyes].sort((p,q)=>p[0]-q[0]);
    const dx=pts.re[0]-pts.le[0],dy=pts.re[1]-pts.le[1];
    const scale=pair(a,b)/Math.max(1,Math.hypot(dx,dy));
    g.translate(a[0],a[1]);g.rotate(-Math.atan2(dy,dx));g.scale(scale,scale);
    g.drawImage(photo,-pts.le[0],-pts.le[1]);
    return c;
  }
  function alignedProfile(profile,pixels,eye,bottomY){
    const p=profile.pts,c=canvas(pixels),ctx=c.getContext('2d');
    const scale=(bottomY-eye[1])/Math.max(1,p.bottom[1]-p.eye[1]);
    ctx.translate(...eye);ctx.scale(scale,scale);
    ctx.drawImage(profile.photo,-p.eye[0],-p.eye[1]);
    return c;
  }
  function possible(p){
    const dist=pair(p.le,p.re);
    const avg=(a,b)=>(p[a][1]+p[b][1])/2;
    return dist>3&&frontKeys.every(k=>p[k].every(Number.isFinite))&&
      ['e','c','n','m','j'].every(k=>p['r'+k][0]>p['l'+k][0])&&
      avg('le','re')<avg('ln','rn')&&avg('ln','rn')<avg('lm','rm')&&avg('lm','rm')<p.chin[1]&&
      (p.rc[0]-p.lc[0])>dist;
  }
  function open({dialog,modal,t,apply,current,comparing,scan,back,retain,preset,choosePortrait}){
    const $=s=>modal.querySelector(s);
    const options=k=>M.fields[k][2].map((ja,i)=>'<option value="'+i+'">'+t(ja,M.fields[k][3][i])+'</option>').join('');
    const sideNames=t(['目の中心','鼻先','唇の先','あごの先','あごの下端'],
      ['Center of eye','Tip of nose','Front of lips','Tip of chin','Bottom of chin']);
    const names=t(['左の瞳','右の瞳','左の頬のふち','右の頬のふち','左の小鼻','右の小鼻','左の口角','右の口角','左のあごのふち','右のあごのふち','あごの下端'],
      ['Left pupil','Right pupil','Left cheek edge','Right cheek edge','Left nose edge','Right nose edge','Left mouth corner','Right mouth corner','Left jaw edge','Right jaw edge','Bottom of chin']);
    let keys=frontKeys;
    dialog(preset?preset.title:scan?t('スキャンの目印を合わせる','Fit the scan guides'):t('写真から原型を作る','Start from a photo'),`
      <div class="photoTool">
        <div id="photoIntro">
          <svg viewBox="0 0 120 92" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="11" y="5" width="72" height="80" rx="6" transform="rotate(-7 47 45)" fill="var(--wash)" stroke="var(--frame)"/>
            <rect x="34" y="8" width="74" height="79" rx="6" fill="var(--paper)"/>
            <path d="M43 76 Q46 66 59 63 M83 63 Q96 66 99 76 M52 42 C47 3 95 3 90 42 Q89 61 71 67 Q53 61 52 42Z" stroke="var(--muted)"/>
            <path d="M52 42 L62 39 L80 39 L90 42 M52 42 L62 55 H80 L90 42 M62 55 L71 66 L80 55" stroke-dasharray="3 3"/>
            <g fill="currentColor" stroke="none">${[[52,42],[62,39],[80,39],[90,42],[62,55],[80,55],[71,66]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3"/>').join('')}</g>
          </svg>
          <h3>${t('まずは正面の写真を1枚','Start with a front view')}</h3>
          <p>${t('両目とあごがはっきり見える写真がおすすめです。','Use a front view of one person with both eyes and the chin in view.')}</p>
          <p class="fine">${t('正面で顔の幅や目の間隔を、横顔を追加すると鼻先やあごの出方も調整できます。','Fit the face and eye spacing from the front. Add a profile to shape the nose and chin.')}</p>
        </div>
        <div class="importPrivacy" id="photoPrivacy">
          <p class="fine">${t('自分の写真か、使用許可のある写真を選んでください。元の写真は送信も保存もしません。','Use your own photo or one you have permission to use. The app never uploads or saves the original photo.')}</p>
          <p class="fine" data-import-policy role="status"></p>
        </div>
        <div class="photoChoose">
          <input type="file" id="photoFile" hidden accept="image/jpeg,image/png,image/webp">
          <button id="photoChoose" class="primary" aria-describedby="photoPrivacy">${t('写真を選ぶ','Choose photo')}</button>
          <button id="photoSample">${t('架空の顔で試す','Try a sample')}</button>
          <button id="photoPairSample">${t('正面と横顔で試す','Try two views')}</button>
          <span class="fine">JPEG · PNG · WebP　≤ 20 MB</span>
        </div>
        <button id="historyFromPhoto">${t('歴史人物の肖像から選ぶ','Choose a historical portrait')} →</button>
        <p id="photoError" role="alert" hidden></p>
        <div id="photoViews" hidden>
          <button id="historyBack" hidden>← ${t('別の肖像を選ぶ','Choose another portrait')}</button>
          <small id="historyCredit" hidden></small>
          <button id="photoFrontTab" aria-pressed="true">${t('① 正面','① Front')}</button>
          <button id="profileTab" aria-pressed="false" hidden>${t('② 横顔','② Profile')}</button>
          <button id="scanBack" hidden>← ${t('向きの調整','Reorient')}</button>
          <input type="file" id="profileFile" hidden accept="image/jpeg,image/png,image/webp">
          <button id="addProfile"></button>
          <button id="removeProfile" hidden>${t('横顔を外す','Remove profile')}</button>
        </div>
        <p role="status" id="photoInfo"></p>
        <div id="photoEdit" hidden>
          <section>
            <div class="photoHead"><h3 id="photoHeading"></h3>
              <select hidden id="profileDir" aria-label="${t('写真の鼻先の向き','Direction of the nose in the photo')}">
                <option value="1">${t('右向き →','Facing right →')}</option>
                <option value="-1">${t('← 左向き','← Facing left')}</option>
              </select>
              <button id="photoEyes">${t('両目から合わせる','Set both eyes')}</button>
              <button id="photoReset">${t('リセット','Reset')}</button>
            </div>
            <div id="photoBoard" role="group" aria-label="${t('目印。矢印キーで移動','Photo guides. Use arrow keys to move.')}">
              <canvas width="840" height="840" id="photoPaper" aria-hidden="true"></canvas>
            </div>
            <p id="photoHelp"></p>
            <div class="photoTools">
              <select id="photoPoint" aria-label="${t('動かす点','Active point')}"></select>
              <button id="photoUndo">${t('1手戻す','Undo')}</button>
              <button id="photoZoom" aria-pressed="false">${t('拡大','Zoom')}</button>
            </div>
            <button class="photoJump" id="photoDown"><canvas width="100" height="100" aria-hidden="true"></canvas>${t('原型を見て髪型を選ぶ ↓','View draft and choose hair ↓')}</button>
          </section>
          <section>
            <div class="photoHead"><h3>${t('3Dの原型','3D draft')}</h3>
              ${[0,45,90].map((n,i)=>'<button data-photo-yaw="'+n+'" aria-pressed="'+(!i)+'">'+t(['正面','斜め','真横'][i],['Front','¾ view','Profile'][i])+'</button>').join('')}
            </div>
            <div class="photoResult"><canvas id="photoModel" width="520" height="520" role="img" aria-label="${t('目印をもとにした顔','Draft based on the guides')}"></canvas></div>
            <div class="photoAdjust">
              <label>${t('形の基準','Base')}<select id="photoBase"><option value="plain">${t('標準','Standard')}</option><option value="draft">${t('今の案','Current')}</option></select></label>
              <label>${t('髪型','Hairstyle')}<select id="photoHair">${options('hair')}</select></label>
              <label>${t('肌の色','Skin tone')}<select id="photoTone">${options('tone')}</select></label>
            </div>
            <p class="fine" id="profileReadings"></p>
            <button class="photoJump" id="photoUp">${t('↑ 目印に戻る','↑ Back to photo guides')}</button>
            ${comparing?'<p class="fine">'+t('比較中のBを置き換えます。資料は比較を終えると表示されます。','This replaces B. End comparison to see the reference.')+'</p>':''}
          </section>
        </div>
        <div id="photoFinish" hidden>
          <p id="applyPolicy" data-import-policy="apply" class="fine" role="status"></p>
          <label class="motion"><input type="checkbox" id="photoKeep" checked>${scan?t('編集中はスキャン画像を横に表示（再読み込みで解除）','Show scan views while editing (cleared on reload)'):t('編集中は写真を横に表示（再読み込みで解除）','Show photos while editing (cleared on reload)')}</label>
          <button class="primary" id="photoApply" aria-describedby="applyPolicy">${t('この原型で編集する','Edit this draft')} →</button>
        </div>
      </div>`);
    const host=$('.photoTool'), board=$('#photoBoard'), paper=$('#photoPaper'), g=paper.getContext('2d');
    const model=$('#photoModel'),thumb=$('#photoDown canvas'), info=$('#photoInfo'),error=$('#photoError');
    let buttons=[],front=null,profile=null,onSide=false,dir=1,loading=false;
    const readout=$('#profileReadings'),views=$('#photoViews');
    const profileFile=$('#profileFile');
    const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height);
    const fresh=M.clean({tone:1});
    const example=preset?M.clean(preset.settings):null;
    if(preset){
      $('#photoBase').add(new Option(t('肖像の例','Study'),'study'),0);
      $('#historyBack').hidden=$('#historyCredit').hidden=false;
      const link=document.createElement('a');
      link.href=preset.url;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=preset.credit+' ↗';
      $('#historyCredit').append(link);
      $('#historyBack').onclick=()=>{cleanup();preset.back()};
    }
    $('#historyFromPhoto').onclick=()=>{cleanup();choosePortrait()};
    let photo,pts,original,selected='le',base=fresh,params,angle=0,seq=0;
    let history=[],drag,locating=null,automatic=false,adjusted=false,zoom=false,box,raf=0;
    const live=()=>modal.open&&host.isConnected;
    const select=k=>{
      selected=k;$('#photoPoint').value=k;
      for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.landmark===k);
    };
    function frame(){
      const w=photo.width,h=photo.height;
      const span=zoom?Math.min(Math.max(w,h)*.65,Math.max((onSide?pair(pts.eye,pts.bottom)*1.48:pair(pts.le,pts.re)*3.4),Math.max(w,h)*.19)):Math.max(w,h);
      const center=(n,i)=>n<span?n/2:clamp(pts[selected][i],span/2,n-span/2);
      box={x:center(w,0)-span/2,y:center(h,1)-span/2,span};
    }
    const project=([x,y])=>[(x-box.x)/box.span,(y-box.y)/box.span];
    const unproject=([x,y])=>[clamp(box.x+x*box.span,0,photo.width-1),clamp(box.y+y*box.span,0,photo.height-1)];
    function paint(){
      const n=paper.width,scale=n/box.span;
      g.clearRect(0,0,n,n);
      g.drawImage(photo,-box.x*scale,-box.y*scale,photo.width*scale,photo.height*scale);
      if(!locating){
        g.beginPath();
        for(const row of onSide?[sideKeys]:[['le','re'],['lc','lj','chin','rj','rc'],['ln','rn'],['lm','rm']]){
          row.forEach((k,i)=>{
            const [x,y]=project(pts[k]);
            g[i?'lineTo':'moveTo'](n*x,n*y);
          });
        }
        g.lineWidth=5;g.strokeStyle='#17222094';g.stroke();
        g.lineWidth=2.8;g.strokeStyle='#fff5cf';g.setLineDash([10,8]);g.stroke();g.setLineDash([]);
      }else if(locating.first){
        const [x,y]=project(locating.first);
        g.beginPath();g.arc(x*n,y*n,13,0,Math.PI*2);g.fillStyle='#ffc87e';g.fill();g.strokeStyle='#211509';g.stroke();
      }
      for(const b of buttons){
        const [x,y]=project(pts[b.dataset.landmark]);
        b.hidden=!!locating||x<0||x>1||y<0||y>1;
        b.style.left=(100*x)+'%';b.style.top=(100*y)+'%';
      }
      $('#photoUndo').disabled=!history.length||!!locating;
      $('#photoZoom').disabled=$('#photoPoint').disabled=!!locating;
      $('#photoZoom').setAttribute('aria-pressed',zoom);
      $('#photoZoom').textContent=zoom?t('全体','Fit'):t('拡大','Zoom');
      $('#photoEyes').textContent=locating?t('中止','Cancel'):t('両目から合わせる','Set both eyes');
    }
    function showInfo(){
      const message=preset&&!locating?preset.hint:onSide?(automatic||adjusted?
        t('横顔の5点を確認します。目の中心、鼻先、唇の先、あごの先と下端に合わせてください。','Check the five dots at the eye, nose tip, lips, front and bottom of the chin.'):
        t('横顔の目印は標準位置です。まず鼻先の向きと位置を合わせ、目・唇・あごを調整してください。','These are starting positions. Check the direction, then move the dots to the eye, nose, lips and chin.')):
        locating?(locating.first?t('次に、画面右の瞳の中心を押してください。','Now tap the center of the pupil on the right.'):
        t('写真の中で、画面左の瞳の中心を押してください。','Tap the center of the pupil on the left.')):
        (automatic||adjusted)?(profile?t('正面のずれた点を直し、［② 横顔］で鼻先とあごも確かめましょう。','Adjust misplaced dots, then check the nose and chin in ② Profile.'):
          t('目印を仮置きしました。位置がずれた点だけ動かしてください。','Check the suggested guides and adjust any misplaced dots.')):
        t('標準の配置です。［両目から合わせる］で瞳の位置を指定してください。','These are starting guides. Use Set both eyes to position them.');
      if(info.textContent!==message)info.textContent=message;
    }
    function update(){
      paint();
      const record=onSide?profile:front;
      if(scan)$('#scanBack').textContent=(adjusted||front.adjusted||profile?.adjusted)?
        t('← 目印を戻して向きの調整','← Reset guides and reorient'):t('← 向きの調整','← Reorient');
      Object.assign(record,{pts,history,adjusted,selected});
      const patch=possible(front.pts)?ForgePhotoFit.fit(front.pts,base):{};
      const draft=M.clean({...base,...patch,hair:+$('#photoHair').value,tone:+$('#photoTone').value});
      const depth=profile?ForgeProfileFit.fit(profile.pts,draft,dir):null;
      const badFront=!Number.isInteger(patch.eyes),badSide=profile&&!Number.isInteger(depth.nose);
      $('#photoApply').disabled=!!(loading||locating||badFront||badSide);
      if(locating||badFront||badSide){
        if(locating)showInfo();
        else info.textContent=badFront?t('正面の点の左右と、目・鼻・口・あごの順番を確認してください。','Check left/right and the order of eyes, nose, mouth and chin in Front.'):
          t('横顔で鼻先の向きと、目・鼻・唇・あごの点の順番を確認してください。','Check the facing direction and the order of the eye, nose, lips and chin in Profile.');
        readout.textContent=t('目印がそろうと原型を更新します。','The preview updates when the guides line up.');
        return;
      }
      showInfo();
      params={...draft,...depth};
      const signed=n=>n>0?'+'+n:n;
      const message=preset?t('写真を見て作る練習です。年齢、色、横顔の奥行きは仮の設定です。','A study based on a photo. Age, colors and profile depth are illustrative.') :
        profile?t('横顔の推定値　鼻先 '+signed(params.nose)+' ／ あご '+signed(params.chin)+'。出方は−4〜＋4の9段階で、＋ほど前に出ます。上唇の位置も考えて両方を一緒に推定するため、鼻先の点を動かすとあごの値も変わることがあります。髪型や肌の色、年齢は自分で調整します。',
        'Profile estimate · Nose '+signed(params.nose)+' / Chin '+signed(params.chin)+'. Depth runs from −4 to +4 in nine steps. Higher values project farther forward. Both estimates account for the upper lip, so moving the nose guide can also change the chin value. Choose hair, skin tone and age yourself.'):
        t('横顔を追加すると鼻先とあごの出方も調整できます。髪型や肌の色、年齢は自分で決めます。','Add a profile to shape nose and chin depth. Choose hair, skin tone and age yourself.');
      if(readout.textContent!==message)readout.textContent=message;
      const next=JSON.stringify([params,angle,dir]);
      if(next===model.pose)return;
      model.pose=next;
      if(!raf)raf=requestAnimationFrame(()=>{
        raf=0;
        if(!live()||!photo)return;
        Forge3D.draw(model,params,{yaw:angle*dir,fit:.935});
        thumb.getContext('2d').drawImage(model,0,0,thumb.width,thumb.height);
      });
    }
    function reset(){
      adjusted=false;locating=drag=null;history=[];
      pts=copy(original);
      select(keys[0]);zoom=false;frame();showInfo();update();
    }
    function remember(){
      if(history.length>=60)history.shift();
      history.push({pts:copy(pts),adjusted});adjusted=true;
    }
    function controls(){
      base=$('#photoBase').value==='draft'?current:$('#photoBase').value==='study'?example:fresh;
      $('#photoHair').value=base.hair;
      $('#photoTone').value=base.tone;
      update();
    }
    const jump=(target,focus)=>{
      $(focus).focus({preventScroll:true});
      $(target).scrollIntoView({block:'start'});
    };
    $('#photoDown').onclick=()=>jump('#photoEdit section:last-child','[data-photo-yaw][aria-pressed="true"]');
    $('#photoUp').onclick=()=>jump('#photoViews',preset?'#historyBack':onSide?'#profileTab':'#photoFrontTab');
    $('#photoBase').onchange=controls;
    $('#photoHair').onchange=$('#photoTone').onchange=update;
    const angles=Array.from(host.querySelectorAll('[data-photo-yaw]'));
    for(const b of angles)b.onclick=()=>{
      angle=+b.dataset.photoYaw;
      for(const a of angles)a.setAttribute('aria-pressed',a===b);
      update();
    };
    $('#photoPoint').onchange=e=>{
      select(e.target.value);frame();paint();
      buttons[keys.indexOf(selected)].focus({preventScroll:true});
    };
    $('#photoReset').onclick=reset;
    $('#photoUndo').onclick=()=>{
      if(!history.length)return;
      ({pts,adjusted}=history.pop());frame();update();
    };
    $('#photoZoom').onclick=()=>{zoom=!zoom;frame();paint()};
    $('#photoEyes').onclick=()=>{
      zoom=false;locating=locating?null:{};frame();showInfo();update();
    };
    function reanchor(pos){
      if(!locating.first){locating.first=pos;showInfo();paint();return}
      const a=locating.first,dx=pos[0]-a[0],dy=pos[1]-a[1];
      if(dx<Math.max(4,photo.width*.035)||Math.abs(dy)>dx*.5){
        info.textContent=t('最初の瞳より右側で、もう一方の瞳を押してください。','Tap the other pupil, to the right of the first.');
        return;
      }
      remember();
      const p=ForgePhotoEstimate.template(600,600);
      const d=pair(p.le,p.re),[x,y]=p.le;
      for(const k of keys){
        const u=(p[k][0]-x)/d,v=(p[k][1]-y)/d;
        pts[k]=[clamp(a[0]+u*dx-v*dy,0,photo.width-1),clamp(a[1]+u*dy+v*dx,0,photo.height-1)];
      }
      locating=null;select('lc');frame();update();
    }
    function makeDot(k,i){
      const b=document.createElement('button');
      b.dataset.landmark=k;
      const label=(onSide?sideNames:names)[i];
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-describedby','photoHelp');
      $('#photoPoint').add(new Option(label,k));board.append(b);
      b.onfocus=()=>{if(photo&&!locating)select(k)};
      b.onkeydown=e=>{
        const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(!step||locating)return;
        e.preventDefault();select(k);
        if(!e.repeat)remember();
        const at=project(pts[k]);
        pts[k]=unproject(at.map((v,i)=>v+step[i]*(e.shiftKey?5:1)/300));
        if(zoom&&project(pts[k]).some(v=>v<.04||v>.96))frame();
        update();
      };
      return b;
    }
    const pointer=e=>{
      const r=board.getBoundingClientRect();
      return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
    };
    board.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!photo)return;
      e.preventDefault();
      const start=pointer(e);
      if(locating){reanchor(unproject(start));return}
      const nearest=keys.map(k=>[k,pair(project(pts[k]),start)]).sort((a,b)=>a[1]-b[1])[0];
      const onPoint=nearest[1]*board.clientWidth<=18;
      if(onPoint)select(nearest[0]);
      buttons[keys.indexOf(selected)].focus({preventScroll:true});
      drag={id:e.pointerId,start,anchor:project(pts[selected]),onPoint,changed:false};
      board.setPointerCapture(e.pointerId);
    };
    function move(e,end){
      if(e.pointerId!==drag?.id)return;
      const p=pointer(e);
      if(!drag.changed&&pair(p,drag.start)*board.clientWidth<2&&(drag.onPoint||!end))return;
      if(!drag.changed){remember();drag.changed=true}
      pts[selected]=unproject(drag.onPoint?p.map((v,i)=>v-drag.start[i]+drag.anchor[i]):p);
      update();
    }
    board.onpointermove=e=>move(e,false);
    board.onpointerup=e=>{move(e,true);if(drag?.id===e.pointerId)drag=null};
    board.onlostpointercapture=board.onpointercancel=()=>{drag=null};
    function viewOf(c,side){
      if(preset){
        const p=Object.fromEntries(frontKeys.map((k,i)=>[k,preset.coords.slice(i*2,i*2+2).map(x=>x*c.width/360)]));
        return {photo:c,original:p,pts:copy(p),history:[],selected:'le',adjusted:false,automatic:false};
      }
      const result=side?ForgeProfileFit.estimate(read(c),dir):ForgePhotoEstimate.estimate(read(c));
      if(!side&&scan?.guides&&possible(scan.guides)){
        result.points=scan.guides;result.automatic=true;
      }
      return {photo:c,original:result.points,pts:copy(result.points),history:[],
        selected:side?'eye':'le',adjusted:false,automatic:result.automatic};
    }
    function activate(side){
      if(!front||(side&&!profile))return;
      if(photo){
        const previous=onSide?profile:front;
        previous.selected=selected;
      }
      onSide=side;
      ({photo,pts,original,history,selected,adjusted,automatic}=onSide?profile:front);
      locating=drag=null;zoom=false;
      keys=side?sideKeys:frontKeys;
      $('#photoPoint').replaceChildren();
      buttons.forEach(b=>b.remove());buttons=keys.map(makeDot);
      angle=side?90:0;
      angles.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.photoYaw===angle));
      $('#photoHeading').textContent=side?t('横顔の5点','5 profile dots'):t('正面の11点','11 front dots');
      $('#photoHelp').textContent=t('点をドラッグして合わせます。下の欄で点を選び、画像を押すか矢印キーで移すこともできます。','Drag a dot, tap a new position or use arrow keys. ')+
        (side?t('あごの先と下端に1点ずつ合わせます。','Place one dot at the tip of the chin and another at its bottom edge.'):
          t('ここでは画面の左右で示します。正面で画面左は本人の右です。','Guides use screen directions. In front view, screen left is the person’s right.'));
      $('#photoFrontTab').setAttribute('aria-pressed',!side);
      $('#profileTab').setAttribute('aria-pressed',side);
      $('#profileTab').hidden=$('#removeProfile').hidden=!profile;
      $('#scanBack').hidden=!scan;
      $('#photoFrontTab').hidden=!!preset;
      $('#addProfile').hidden=!!preset||!!scan&&!!profile;
      $('#addProfile').textContent=scan?t('＋ 横顔を戻す','+ Restore profile'):
        profile?t('横顔を選び直す','Replace profile'):t('＋ 横顔を追加（任意）','+ Add profile (optional)');
      $('#photoEyes').hidden=side;
      $('#profileDir').hidden=!side||!!scan;
      $('#profileDir').value=String(dir);
      select(selected);frame();update();
    }
    function install(c,other,sample){
      dir=1;front=viewOf(c,false);profile=other?viewOf(other,true):null;
      $('#historyFromPhoto').hidden=$('#photoIntro').hidden=$('#photoPrivacy').hidden=true;
      $('#photoEdit').hidden=$('#photoFinish').hidden=views.hidden=false;
      $('#photoChoose').removeAttribute('aria-describedby');
      $('#photoChoose').classList.remove('primary');
      $('#photoChoose').textContent=t('正面を選び直す','Change front');
      if(!scan&&!preset)views.insertBefore($('#photoChoose'),$('#addProfile'));
      $('.photoChoose').hidden=true;
      $('#photoBase').value=preset?'study':retain?'draft':'plain';
      base=example||(retain?current:fresh);
      $('#photoHair').value=retain||preset?base.hair:sample?4:scan?1:base.hair;
      $('#photoTone').value=base.tone;
      activate(false);modal.scrollTop=0;
    }
    const file=$('#photoFile');
    function discard(){
      cancelAnimationFrame(raf);raf=0;
      erase(front?.photo);erase(profile?.photo);
      front=profile=photo=pts=original=params=drag=locating=null;
      history=[];model.pose='';
      for(const c of [paper,model,thumb])c.getContext('2d').clearRect(0,0,c.width,c.height);
    }
    const sampleView=yaw=>{
      const c=canvas(760);
      Forge3D.draw(c,M.clean({tone:1,hair:4,nose:3,chin:-2}),{yaw,fit:.935});
      return c;
    };
    async function load(source,mode='front'){
      const n=++seq;
      error.hidden=true;error.textContent='';
      info.textContent=t('画像に目印を置いています…','Placing the guides…');
      loading=$('#photoApply').disabled=true;
      let c;
      try{
        c=source?await decode(source,t):mode==='pair'?sampleView(0):await raster(window.StudioTexture,t);
        if(n!==seq||!live()){erase(c);return}
        if(Math.min(c.width,c.height)<64){
          erase(c);
          throw Error(t('顔が大きく写った、もう少し大きな写真を選んでください。','Choose a larger photo showing the face up close.'));
        }
        loading=false;
        if(mode==='side'){
          dir=1;
          const next=viewOf(c,true);
          if(!next.automatic){
            const reverse=ForgeProfileFit.estimate(read(c),-1);
            if(reverse.automatic){
              dir=-1;next.pts=copy(reverse.points);next.original=reverse.points;next.automatic=true;
            }
          }
          erase(profile?.photo);profile=next;
          photo=null;activate(true);
          $('#profileTab').focus();
        }else{
          discard();install(c,mode==='pair'?sampleView(90):null,!source);
          if(mode==='pair')$('#photoFrontTab').focus({preventScroll:true});
        }
      }catch(err){
        if(n!==seq||!live())return;
        loading=false;
        if(front&&photo)update();else info.textContent='';
        error.textContent=err.message;error.hidden=false;
      }
    }
    $('#photoFrontTab').onclick=()=>{if(onSide)activate(false)};
    $('#profileTab').onclick=()=>{if(!onSide)activate(true)};
    $('#profileDir').onchange=e=>{
      dir=+e.target.value;
      // Keep user adjustments and history per facing direction.
      const old=profile,previous=old.reverse;
      old.selected=selected;old.reverse=null;
      profile=previous||viewOf(old.photo,true);profile.reverse=old;
      photo=null;activate(true);
    };
    $('#removeProfile').onclick=()=>{
      seq++;loading=false;
      if(!scan)erase(profile.photo);
      photo=null;
      profile=null;dir=1;activate(false);
      $('#addProfile').focus();
    };
    $('#addProfile').onclick=()=>{
      if(!scan){profileFile.click();return}
      profile=viewOf(scan.side,true);activate(true);$('#profileTab').focus();
    };
    profileFile.onchange=()=>{const f=profileFile.files[0];profileFile.value='';if(f)load(f,'side')};
    $('#photoChoose').onclick=()=>file.click();
    file.onchange=()=>{const f=file.files[0];file.value='';if(f)load(f)};
    $('#photoSample').onclick=()=>load(null);
    $('#photoPairSample').onclick=()=>load(null,'pair');
    host.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect=scan||preset?'none':'copy'};
    host.ondrop=e=>{
      e.preventDefault();
      if(!scan&&!preset&&e.dataTransfer.files.length)load(e.dataTransfer.files[0],onSide?'side':'front');
    };
    $('#photoApply').onclick=()=>{
      if(!params||!photo||$('#photoApply').disabled)return;
      const ref=$('#photoKeep').checked?{photo:front.photo,pts:front.pts,scan:!!scan,credit:preset?.credit,url:preset?.url,
        profile:profile?{photo:profile.photo,pts:profile.pts,dir}:null}:null;
      const kind=preset?'history':scan?(profile?'scanPair':'scan'):(profile?'pair':'front');
      const inherit=$('#photoBase').value==='draft';
      if(ref)front=profile=photo=null;
      modal.close();apply(params,ref,kind,inherit);
    };
    function leave(){
      if(host.isConnected&&modal.open)modal.close();
      cleanup();
    }
    function cleanup(){
      window.removeEventListener('pagehide',leave);
      modal.removeEventListener('close',cleanup);
      seq++;discard();scan=null;host.remove();
    }
    window.addEventListener('pagehide',leave);
    modal.addEventListener('close',cleanup,{once:true});
    if(preset){
      install(preset.photo,null,false);
      $('#historyBack').focus({preventScroll:true});
    }else if(scan){
      $('.photoChoose').hidden=true;
      $('#scanBack').onclick=()=>{
        // A different projection invalidates all image coordinates.
        const saved=scan.saved;
        cleanup();back(saved);
      };
      install(scan.front,scan.side,false);
      $('#photoFrontTab').focus({preventScroll:true});
    }
  }
  // Only the studio's separate reference tile retains the source, never the
  // design object, undo stack, printing canvases or saved portrait.
  function pin({modal,dialog,t,ref,current,clearPhoto,yaw,adjust,stepBack,stepForward}){
    const {photo,pts,profile}=ref;
    const ground=document.querySelector('#ground');
    const rail=document.createElement('div');rail.id='photoRef';
    rail.innerHTML=`<button id="photoCompare" aria-haspopup="dialog">
       <canvas width="300" height="300" aria-hidden="true"></canvas><span></span>${t('重ねて見る','Overlay')}</button>
       <button id="photoRemove">${ref.scan?t('資料を外す','Remove views'):t('写真を外す','Remove photo')}</button>`;
    ground.prepend(rail);
    const mini=rail.querySelector('canvas'),caption=rail.querySelector('span');
    // Preserve the source direction, including when the studio shows the opposite side.
    const useProfile=()=>!!profile&&Math.abs(Math.abs(yaw())-90)<45;
    let lastSide;
    function syncView(){
      const side=useProfile();
      if(lastSide===side)return;
      lastSide=side;
      const tile=side?alignedProfile(profile,300,[150+profile.dir*52,143],253):
        aligned(photo,pts,300,[[117,143],[183,143]]);
      const ctx=mini.getContext('2d');
      ctx.clearRect(0,0,300,300);ctx.drawImage(tile,0,0);erase(tile);
      caption.textContent=side?(profile.dir===1?t('右向き →','Facing right →'):t('← 左向き','← Facing left')):t('正面','Front');
    }
    syncView();
    let closeOverlay,opacity=50;
    rail.querySelector('#photoCompare').onclick=()=>{
      // Only these counts belong to the dialog. The studio owns the actual history.
      let backSteps=0,forwardSteps=0;
      const parts=[['nose',t('鼻先','Nose')],['chin',t('あご','Chin')]];
      const step=(key,name,delta)=>`<button data-depth="${key}" data-step="${delta}" aria-label="${name} ${delta>0?t('を1段前へ','forward one step'):t('を1段後ろへ','back one step')}">${delta>0?'+':'−'}</button>`;
      dialog(ref.scan?t('スキャンと編集中の顔','Scan and current draft'):t('写真と編集中の顔','Photo and current draft'),`
        <div class="photoOverlay">
          ${profile?'<nav class="overlayViews"><button id="overlayFront">'+t('正面','Front')+'</button><button id="overlaySide">'+t('横顔','Profile')+'</button></nav>':''}
          <p id="overlayIntro">${t('両目の位置を合わせて重ねています。つまみを動かして、輪郭や口の位置を見比べましょう。','The eyes are aligned. Move the slider to compare the outline and the position of the mouth.')}</p>
          <div><canvas id="photoFront" width="680" height="680" role="img" aria-label="${t('編集中の正面の顔','Current model from the front')}"></canvas></div>
          <label for="photoFade"><span>${t('3Dの顔','3D draft')}</span><span>${ref.scan?t('スキャン','Scan'):t('写真','Photo')} <span id="photoPercent" aria-hidden="true"></span></span></label>
          <input id="photoFade" type="range" min="0" max="100" value="${opacity}" aria-label="${t('重ねる濃さ','Reference opacity')}">
          ${profile?`<section id="profileAdjust" hidden>${parts.map(([key,name])=>
            `<div>${step(key,name,-1)}<output id="depth-${key}" aria-atomic="true"></output>${step(key,name,1)}</div>`).join('')}</section>`:''}
          <footer class="overlayActions">
            ${profile?`<button id="overlayUndo" hidden>${t('1手戻す','Undo')}</button><button id="overlayRedo" hidden>${t('やり直す','Redo')}</button>`:''}
            <button class="primary" id="photoResume">${t('調整に戻る','Back to editing')}</button>
          </footer>
        </div>`);
      const front=modal.querySelector('#photoFront'),range=modal.querySelector('#photoFade');
      if(ref.credit){
        const link=document.createElement('a');
        link.href=ref.url;link.target='_blank';link.rel='noopener noreferrer';
        link.className='fine';link.textContent=ref.credit+' ↗';
        modal.querySelector('.photoOverlay').append(link);
      }
      let original;
      const intro=modal.querySelector('#overlayIntro'),normal=intro.textContent;
      const undo=modal.querySelector('#overlayUndo'),redo=modal.querySelector('#overlayRedo');
      range.oninput=()=>{
        opacity=range.valueAsNumber;
        original.style.opacity=opacity/100;
        range.setAttribute('aria-valuetext',opacity+'%');
        modal.querySelector('#photoPercent').textContent=opacity+'%';
      };
      function overlay(side){
        if(original){original.remove();erase(original)}
        const rendered=Forge3D.draw(front,current(),{yaw:side?profile.dir*90:0,fit:.92});
        if(side){
          const target=ForgeProfileFit.project(rendered,profile.dir);
          original=alignedProfile(profile,front.width,target.eye,target.bottom[1]);
        }else original=aligned(photo,pts,front.width,rendered.pairs.eyes);
        front.setAttribute('aria-label',side?t('編集中の横顔','Current profile'):t('編集中の正面の顔','Current front view'));
        intro.textContent=side?t('目からあごの下までの高さを合わせました。＋で前へ、−で後ろへ。ここでの調整だけを戻せます。',
          'Scaled from eye to chin. Use + to move forward and − to move back. Undo applies to edits made here.'):normal;
        if(profile){
          undo.hidden=redo.hidden=modal.querySelector('#profileAdjust').hidden=!side;
          if(side){
            undo.setAttribute('aria-disabled',!backSteps);
            redo.setAttribute('aria-disabled',!forwardSteps);
            for(const [key,name] of parts){
              const value=current()[key];
              const out=modal.querySelector('#depth-'+key),text=name+' '+(value>0?'+':'')+value;
              if(out.textContent!==text)out.textContent=text;
            }
            for(const b of modal.querySelectorAll('[data-depth]')){
              b.setAttribute('aria-disabled',Math.abs(current()[b.dataset.depth]+Number(b.dataset.step))>4);
            }
          }
          modal.querySelector('#overlayFront').setAttribute('aria-pressed',!side);
          modal.querySelector('#overlaySide').setAttribute('aria-pressed',side);
        }
        original.setAttribute('aria-hidden','true');
        front.after(original);range.oninput();
      }
      if(profile){
        for(const b of modal.querySelectorAll('[data-depth]'))b.onclick=()=>{
          const key=b.dataset.depth,value=current()[key]+Number(b.dataset.step);
          if(Math.abs(value)>4)return;
          const retained=adjust({[key]:value});
          backSteps=Math.min(backSteps+1,retained);
          forwardSteps=0;
          overlay(true);
        };
        undo.onclick=()=>{
          if(!backSteps)return;
          stepBack();backSteps--;forwardSteps++;overlay(true);
        };
        redo.onclick=()=>{
          if(!forwardSteps)return;
          stepForward();forwardSteps--;backSteps++;overlay(true);
        };
        modal.querySelector('#overlayFront').onclick=()=>overlay(false);
        modal.querySelector('#overlaySide').onclick=()=>overlay(true);
      }
      overlay(useProfile());
      modal.querySelector('#photoResume').onclick=()=>modal.close();
      closeOverlay=()=>{
        erase(original);original.remove();
        if(front.isConnected&&modal.open)modal.close();
        closeOverlay=null;
      };
      modal.addEventListener('close',closeOverlay,{once:true});
    };
    function remove(){
      closeOverlay?.();erase(photo);erase(profile?.photo);erase(mini);rail.remove();
    }
    rail.querySelector('#photoRemove').onclick=()=>{
      clearPhoto();document.querySelector('#glass')?.focus({preventScroll:true});
    };
    remove.syncView=syncView;
    return remove;
  }
  return Object.freeze({open,pin});
})();
