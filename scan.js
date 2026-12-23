/* Local scan viewer. Only two orthographic views go to the guide editor.
   The model is never used as an identity template or written to storage. */
window.ForgeScan=(()=>{
  'use strict';
  const limit=(x,a,b)=>Math.max(a,Math.min(x,b));
  const standard=()=>({yaw:0,pitch:0,roll:0,zoom:1,panX:0,panY:0,sideX:0});
  // Both projections share a vertical axis and pixel scale. Use the
  // protruding nose to centre the guides, not the brightness of the scan.
  // If the scan is sparse or cropped the usual 2D guides remain available.
  function matchViews(z,side){
    const w=side.width;
    const sideData=side.getContext('2d').getImageData(0,0,w,w);
    const result=ForgeProfileFit.estimate(sideData,1);
    if(!result.automatic||!z)return;
    const {eye,nose,mouth,bottom}=result.points;
    const y=Math.round(nose[1]),end=Math.round(bottom[1]),d=end-eye[1];
    if(d<.21*w||d>.64*w)return;
    let x=-1,tip=-Infinity;
    const x0=Math.round(w/2),reach=Math.round(.36*d);
    for(let i=x0-reach;i<=x0+reach;i++){
      const depth=z[y*w+i];
      if(depth>tip){x=i;tip=depth}
    }
    if(!Number.isFinite(tip)||x<.68*d||x>w-.68*d)return;
    // Find the sides of the face before either ear or the neck. Require
    // contiguous surface samples at both cheek and jaw heights.
    const out={chin:[x,end]};
    for(const sign of [-1,1]){
      const prefix=sign<0?'l':'r';
      for(const [key,row,drop,min,max] of [
        ['c',eye[1]+.21*d,.78,.46,.84],['j',(end+mouth[1]+.07*d)/2,.64,.23,.66]
      ]){
        const j=Math.round(row),start=Math.round(min*d);
        let radius=start,hits=0;
        for(let i=0;i<=max*d;i++){
          const depth=z[j*w+x+sign*i];
          if(depth>=tip-drop*d){
            hits++;radius=i;
          }else if(i-radius>.022*d)break;
        }
        if(hits<.86*radius||radius<start||radius>=max*d-1)return;
        out[prefix+key]=[x+sign*radius,j];
      }
      const half=out[prefix+'c'][0]-x;
      out[prefix+'e']=[x+half*.437,eye[1]];
      out[prefix+'n']=[x+half*.222,y+.064*d];
      out[prefix+'m']=[x+half*.306,mouth[1]+.065*d];
    }
    return out;
  }
  function open({dialog,modal,t,proceed},saved){
    const api=window.ForgeScanMesh;
    const $=s=>modal.querySelector(s);
    const choose=t('スキャンを選ぶ','Choose scan');
    const controls=[
      ['yaw',t('左右','Turn'),-180,180,1],
      ['pitch',t('上下','Tilt'),-180,180,1],
      ['roll',t('傾き','Roll'),-180,180,1],
      ['zoom',t('大きさ','Size'),.3,5,.01],
      ['panX',t('正面の左右位置','Move front ↔'),-1.6,1.6,.01],
      ['panY',t('縦位置','Move Y'),-1.6,1.6,.01],
      ['sideX',t('横顔の左右位置','Move profile ↔'),-1.6,1.6,.01]
    ];
    dialog(t('3Dスキャンから作る','Start from a 3D scan'),`
      <div class="scanTool">
        <section id="scanIntro">
          <svg width="104" height="92" viewBox="0 0 100 90" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 23V8H24 M76 8H91V23 M91 67V82H76 M24 82H9V67"/>
            <path d="M19 21L50 8L81 21L78 53L66 72L50 81L34 72L22 53Z" fill="var(--paper)"/>
            <path d="M19 21L35 38L50 8L65 38L81 21M22 53L35 38H65L78 53M35 38L34 72L50 53L66 72L65 38L50 53L35 38M50 53V81" stroke-width="1.1"/>
          </svg>
          <h3>${t('頭部の3Dデータを1つ','Choose a 3D head')}</h3>
          <p>${t('顔の形を読み込み、正面と横顔から編集用の原型を作ります。色や背景の画像、外部の素材は読み込みません。','Align the head and use its front and side views to fit an editable portrait. Only geometry is used. Textures and external assets are ignored.')}</p>
        </section>
        <div class="importPrivacy" id="scanPrivacy">
          <p class="fine">${t('自分のデータか、使用許可のあるファイルを選んでください。元のスキャンは送信も保存もしません。','Use your own scan or one you have permission to use. The app never uploads or saves the original scan.')}</p>
          <p class="fine" data-import-policy role="status"></p>
        </div>
        <input type="file" id="scanFile" accept=".obj,.ply,.stl" hidden>
        <div class="scanSelect">
          <button class="primary" id="scanChoose" aria-describedby="scanPrivacy">${choose}</button>
          <button id="scanSample">${t('架空の頭部で試す','Try a sample head')}</button>
          <small>OBJ · PLY · STL　≤ 20 MB</small>
        </div>
        <p class="fine" id="scanLimits">${t('三角形50万枚・頂点30万点まで。OBJとPLYは点群にも対応します。','Up to 500,000 triangles and 300,000 vertices. OBJ and PLY can also contain point clouds.')}</p>
        <p id="scanState" role="status"></p>
        <p id="scanError" role="alert" hidden></p>
        <div id="scanAlign" hidden>
          <div>
            <div class="scanView">
              <canvas id="scanCanvas" width="640" height="640" tabindex="0" role="group" aria-label="${t('スキャンの向き。ドラッグか矢印キーで回転。Shiftを押しながら矢印で移動','Drag or use arrows to rotate. Shift and arrows to move.')}"></canvas>
              <svg viewBox="0 0 100 100" id="scanGrid" fill="none" stroke="#ffe1a2" stroke-width=".28" aria-hidden="true">
                <path d="M50 4V96M7 46H93" stroke-dasharray="1.4 1.6"/>
                <path d="M12 19V9H22M78 9H88V19M88 81V91H78M22 91H12V81" stroke-width=".6"/>
              </svg>
            </div>
            <div class="scanMode"><button id="scanMove" aria-pressed="false">${t('位置を動かす','Pan')}</button>
              <button id="scanDots" aria-pressed="false">${t('点群','Points')}</button>
              <button id="scanLines" aria-pressed="true">${t('補助線','Guides')}</button>
              <button id="scanReset">${t('リセット','Reset')}</button></div>
            <p id="scanHow" class="fine"></p>
          </div>
          <div class="scanPanel">
            <h3>${t('顔を正面に向ける','Face straight ahead')}</h3>
            <p>${t('ドラッグで回転。両目を水平にし、鼻を縦線へ。あごが枠に収まるように合わせます。','Drag to rotate. Level both eyes and center the nose on the vertical line. Keep the chin in frame.')}</p>
            <div class="scanQuick">
              <button id="scanTurn">${t('反対側へ 180°','Turn 180°')}</button>
              <button id="scanRoll">${t('右回り 90°','Roll 90°')}</button>
              <button id="scanStand">${t('起こす 90°','Tilt 90°')}</button>
            </div>
            ${controls.map(([k,label,min,max,step])=>'<label class="scanSlide">'+label+'<input id="scan-'+k+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output aria-hidden="true"></output></label>').join('')}
            <div class="scanPair"><canvas id="scanSide" width="240" height="240" aria-hidden="true"></canvas>
              <div><strong id="profileStatus" role="status"></strong>
                <p class="fine" id="profileShiftHelp">${t('［横顔の左右位置］は横顔だけを左右に動かします。鼻先を枠に収め、［上下］で目線を水平にします。','Move profile shifts only the side view left or right. Keep the nose in frame. Use Tilt to level the gaze.')}</p></div>
            </div>
            <button class="primary" id="scanContinue">${t('正面と横顔に目印を置く','Place front and profile guides')} →</button>
          </div>
        </div>
      </div>`);
    const tool=$('.scanTool'),paper=$('#scanCanvas'),side=$('#scanSide'),file=$('#scanFile');
    $('#scan-sideX').setAttribute('aria-describedby','profileShiftHelp');
    let mesh=null,view=standard(),dots=false,pan=false,drag,raf=0,epoch=0,disposed=false;
    const txt={
      limit:t('容量か頂点・三角形の数が上限を超えています。頭部だけに切り取るか、面を減らしてください。','Size or geometry limit exceeded. Crop the head or simplify the mesh.'),
      empty:t('表示できる立体がありません。','No usable geometry.'),
      invalid:t('データに不正な座標や面があります。別のファイルを選んでください。','Invalid geometry or face data. Choose another file.'),
      format:t('OBJ・PLY・STLの頭部ファイルを選んでください。','Choose a head in OBJ, PLY or STL format.')
    };
    const turn=n=>n>180?n-360:n< -180?n+360:n;
    function paint(quick=false){
      if(!mesh||disposed)return;
      api.draw(paper,mesh,{...view,points:dots,quick});
      const depth=api.draw(side,mesh,{...view,points:dots,side:90,panX:view.sideX,quick});
      // Check both lateral edges of the preview. A boundary hit need not be the nose.
      let edge=false;
      for(let x=0;x<depth.length;x+=side.width){
        if(Number.isFinite(depth[x])||Number.isFinite(depth[x+side.width-1])){edge=true;break}
      }
      const empty=!edge&&!depth.some(Number.isFinite);
      const status=$('#profileStatus'),message=empty?t('横顔が見えません','Profile out of view'):
        edge?t('横顔が枠の端に接しています','Profile touches the edge'):t('横顔も確認','Check profile');
      if(status.textContent!==message)status.textContent=message;
      side.classList.toggle('atEdge',edge||empty);
    }
    function update(quick=false){
      for(const [k,,min,max] of controls){
        view[k]=limit(view[k],min,max);
        const input=$('#scan-'+k);
        input.value=view[k];
        const readout=Math.round(view[k]*(max===180?1:100))+(max===180?'°':'%');
        input.nextElementSibling.textContent=readout;
        input.setAttribute('aria-valuetext',readout);
      }
      $('#scanDots').setAttribute('aria-pressed',dots);
      $('#scanMove').setAttribute('aria-pressed',pan);
      cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>paint(quick));
    }
    function instructions(){
      $('#scanHow').textContent=pan?t('ドラッグして位置を調整。もう一度［位置を動かす］で回転に戻ります。','Drag to move the head. Press Pan again to rotate.'):
        t('ドラッグか矢印キーで回転。Shift＋矢印で位置を調整。','Drag or use arrow keys to rotate. Shift + arrows to move.');
    }
    function fitted(m,v=standard()){
      mesh=m;view=v;dots=!m.tri.length;pan=false;
      $('#scanIntro').hidden=$('#scanLimits').hidden=$('#scanPrivacy').hidden=true;
      $('#scanChoose').removeAttribute('aria-describedby');
      $('#scanAlign').hidden=false;
      $('#scanDots').disabled=dots;
      $('#scanChoose').textContent=t('選び直す','Change scan');
      $('#scanState').textContent=[m.format||t('架空の見本','Sample'),(m.xyz.length/3).toLocaleString()+t(' 頂点',' vertices'),m.tri.length?(m.tri.length/3).toLocaleString()+t(' 面',' triangles'):t('点群','Point cloud')].join('  ·  ');
      instructions();update();modal.scrollTop=0;
    }
    async function load(f){
      const id=++epoch;
      $('#scanError').hidden=true;
      $('#scanContinue').disabled=true;
      $('#scanState').textContent=t('形を読み込んでいます…','Reading geometry…');
      try{
        if(f&&f.size>api.limits.bytes)throw Error('limit');
        const buf=f&&await f.arrayBuffer();
        if(id!==epoch||disposed||!modal.open)return;
        fitted(buf?api.parse(buf):Forge3D.exampleHead());
      }catch(e){
        if(id!==epoch||disposed)return;
        $('#scanState').textContent=mesh?t('前の立体を表示しています。','Keeping the previous head.'):'';
        $('#scanError').textContent=txt[e.message]||txt.format;
        $('#scanError').hidden=false;modal.scrollTop=0;
      }finally{if(!disposed&&id===epoch)$('#scanContinue').disabled=false}
    }
    $('#scanChoose').onclick=()=>file.click();
    file.onchange=()=>{const f=file.files[0];file.value='';if(f)load(f)};
    $('#scanSample').onclick=()=>load(null);
    tool.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'};
    tool.ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)load(f)};
    for(const [k] of controls){
      const el=$('#scan-'+k);
      el.oninput=()=>{view[k]=+el.value;update(true)};
      el.onchange=()=>update();
    }
    $('#scanTurn').onclick=()=>{view.yaw=turn(view.yaw+180);update()};
    $('#scanRoll').onclick=()=>{view.roll=turn(view.roll+90);update()};
    $('#scanStand').onclick=()=>{view.pitch=turn(view.pitch+90);update()};
    $('#scanReset').onclick=()=>{view=standard();pan=false;dots=!mesh.tri.length;instructions();update()};
    $('#scanMove').onclick=()=>{pan=!pan;instructions();update()};
    $('#scanDots').onclick=()=>{dots=!dots;update()};
    $('#scanLines').onclick=e=>{
      const grid=$('#scanGrid');
      grid.toggleAttribute('hidden');e.currentTarget.setAttribute('aria-pressed',!grid.hasAttribute('hidden'));
    };
    paper.onpointerdown=e=>{
      if(!mesh||!e.isPrimary||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...view},move:pan||e.shiftKey};
      paper.setPointerCapture(e.pointerId);
    };
    function adjust(v,x,y,move){
      if(move){view.panX=v.panX+x;view.panY=v.panY+y}
      else{view.yaw=turn(v.yaw+Math.round(x*215));view.pitch=turn(v.pitch+Math.round(y*215))}
    }
    paper.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      adjust(drag.start,(e.clientX-drag.x)/paper.clientWidth,(e.clientY-drag.y)/paper.clientHeight,drag.move);
      update(true);
    };
    paper.onlostpointercapture=paper.onpointerup=paper.onpointercancel=()=>{if(drag){drag=null;update()}};
    paper.onkeydown=e=>{
      const off={ArrowDown:[0,1],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!off||!mesh)return;
      e.preventDefault();
      adjust(view,off[0]*.02,off[1]*.02,pan||e.shiftKey);update();
    };
    function leave(){
      if(modal.open)modal.close();clean();
    }
    function clean(){
      disposed=true;epoch++;cancelAnimationFrame(raf);
      window.removeEventListener('pagehide',leave);
      modal.removeEventListener('close',clean);
      mesh=drag=null;side.width=paper.width=0;tool.remove();
    }
    window.addEventListener('pagehide',leave);
    modal.addEventListener('close',clean,{once:true});
    $('#scanContinue').onclick=()=>{
      if(!mesh)return;
      let depth;
      const frame=sideAngle=>{
        const c=document.createElement('canvas');c.width=c.height=900;
        const z=api.draw(c,mesh,{...view,panX:sideAngle?view.sideX:view.panX,side:sideAngle,points:!mesh.tri.length});
        if(!sideAngle)depth=z;
        return c;
      };
      const data={front:frame(0),side:frame(90),saved:{mesh,view:{...view}}};
      data.guides=matchViews(depth,data.side);
      clean();proceed(data);
    };
    if(saved){fitted(saved.mesh,saved.view);paper.focus({preventScroll:true})}
  }
  return Object.freeze({open});
})();
