/* Direct editing on the rendered portrait. Coordinates always belong to the
   working canvas. The controls are DOM elements and never appear in a PNG. */
(() => {
'use strict';
const limit=12;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const signed=n=>n>0?'+'+n:String(n);
const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
const glyph=path=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';

function mount({host,glass,canvas,panel,benchGap,getDesign,getView,t,change,notify,schedule}){
  const params=()=>getDesign().params;
  const spots=()=>params().spots||[];
  const tools=[
    ['rotate',t('回転','Rotate'),'M4 13a8 8 0 1 0 2-6l-3 3m0-6v6h6'],
    ['shape',t('造形','Sculpt'),'M12 2v20m-4-16 4-4 4 4M8 18l4 4 4-4M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4'],
    ['marks',t('印を描く','Marks'),'M4 16 16 4q4-4 6 2L9 19l-6 2ZM14 6l4 4M4 16l5 3']
  ];
  const names=t(['ほくろ','傷','そばかす','あざ','ピアス','しわ','しみ','ニキビ'],['Mole','Scar','Freckles','Birthmark','Piercing','Wrinkle','Dark spot','Pimple']);
  const colors=t(['茶','黒','赤茶','金','銀'],['Brown','Black','Russet','Gold','Silver']);
  const labels={jaw:t('あごの幅','Jaw width'),height:t('顔の長さ','Face length'),browTilt:t('眉の角度','Brow angle'),
    eyes:t('目の間隔','Eye spacing'),noseWidth:t('鼻の幅','Nose width'),nose:t('鼻先の出方','Nose depth'),
    chin:t('あごの出方','Chin depth'),smile:t('口角','Mouth corners')};
  const ranges=[['size',t('大きさ','Size'),1,8],['strength',t('濃さ','Strength'),1,10],['angle',t('角度','Angle'),-180,180]];
  const brushFor=type=>({type,size:[2,3,5,4,4,4,4,3][type],angle:type===1?55:0,color:[0,2,0,2,3,0,0,2][type],strength:[9,8,7,7,10,6,8,10][type]});
  let mode='rotate',result,drag,rangeEdit,handles=[],active='jaw',current=-1,brush=brushFor(0),cursor,placing=false,redraw=null;
  const focus=node=>node.focus({preventScroll:true});
  const groupName=t('顔の操作','Portrait tools');
  host.innerHTML=tools.map(([id,name,icon])=>'<button type="button" data-sculpt-mode="'+id+'">'+glyph(icon)+name+'</button>').join('');
  host.setAttribute('role','group');
  host.setAttribute('aria-label',groupName);
  const buttons=Array.from(host.children);
  const hint=document.createElement('div');
  hint.className='sf-hint';
  hint.setAttribute('role','status');
  host.parentElement.querySelector('.compare').prepend(hint);
  const layer=document.createElement('div');
  layer.dataset.sculpt='';
  layer.className='sf-layer';
  layer.innerHTML='<div class="sf-handles"></div><button type="button" id="markPad"><span></span></button>';
  glass.append(layer);
  const shapes=layer.firstElementChild,pad=layer.lastElementChild,ring=pad.firstElementChild;
  const select=s=>panel.querySelector(s);
  panel.classList.add('sf-panel');
  const recipes=[
    ['mole','ほくろ1個','1 mole'],['pair','ほくろ2個','2 moles'],['trio','ほくろ3個','3 moles'],
    ['scar','傷1本','1 scar'],['both','ほくろ＋傷','Mole + scar'],['auto','おまかせ','Surprise me']
  ];
  const kinds=ids=>ids.map(i=>'<button type="button" data-spot-type="'+i+'">'+names[i]+'</button>').join('');
  panel.innerHTML=
    '<div class="sf-shape">'+
      '<div class="sf-step"><select aria-label="'+t('調整する部位','Feature')+'"></select><button type="button" data-delta="-1">−</button><output></output><button type="button" data-delta="1">＋</button></div>'+
      '<p>'+t('顔の点や矢印をドラッグします。矢印キーでも調整できます。横顔では鼻先とあごの出方を変えられます。','Drag a dot or handle, or use the arrow keys. Switch to profile to adjust nose and chin depth.')+'</p></div>'+
    '<div class="sf-marks">'+
      '<div class="sf-kinds" role="group" aria-label="'+t('新しい印の種類','New mark type')+'">'+
        kinds([0,1])+'<button type="button" id="moreMarks" aria-controls="otherMarks" aria-expanded="false">'+t('ほか','More')+' ▾</button></div>'+
      '<div class="sf-kinds" id="otherMarks" hidden>'+kinds([2,3,4,5,6,7])+'</div>'+
      '<div class="sf-random" role="group" aria-label="'+t('頬の印をランダムに作る','Random cheek marks')+'">'+
        '<select id="markRecipe" aria-label="'+t('生成する頬の印','Cheek marks to generate')+'">'+
          recipes.map(([id,ja,en])=>'<option value="'+id+'">'+t(ja,en)+'</option>').join('')+'</select>'+
        '<button type="button" id="randomMarks" aria-describedby="randomTip">'+glyph('M4 4h16v16H4ZM8 8h.5M16 8h.5M12 12h.5M8 16h.5m7.5 0h.5')+'<span></span></button>'+
      '</div>'+
      '<div class="sf-roll-note"><span id="randomTip" role="status"></span>'+
        '<button type="button" id="addRandomMarks" hidden>'+t('＋追加','+ Add')+'</button></div>'+
      '<p id="markTip"></p>'+
      '<button type="button" id="convertCheek" hidden></button>'+
      ranges.map(([key,name,min,max])=>'<label class="sf-slider"><span>'+name+'</span><input type="range" data-spot-value="'+key+'" min="'+min+'" max="'+max+'"><output></output></label>').join('')+
      '<div class="sf-colors" role="group" aria-label="'+t('印の色','Mark color')+'">'+colors.map((c,i)=>'<button type="button" data-spot-color="'+i+'">'+c+'</button>').join('')+'</div>'+
      '<div class="sf-list"><select id="spotList" aria-label="'+t('編集する印','Mark to edit')+'"></select><button type="button" id="deleteSpot">'+t('削除','Delete')+'</button></div>'+
      '<div id="scarTools" hidden>'+
        '<button type="button" id="trimStart">'+t('始点を短く','Trim start')+'</button>'+
        '<button type="button" id="trimEnd">'+t('終点を短く','Trim end')+'</button>'+
        '<button type="button" id="redrawScar" aria-pressed="false"></button></div>'+
      '<div class="sf-footer"><small>'+t('矢印キーで移動、Enterで追加。Escで選択解除。','Arrows move, Enter adds a mark. Esc deselects.')+'</small><button id="finishMarks" type="button">'+t('編集を終える','Done')+'</button></div></div>';
  const more=select('#moreMarks'),other=select('#otherMarks');
  const recipe=select('#markRecipe'),roll=select('#randomMarks'),add=select('#addRandomMarks');
  const rollNote=select('#randomTip');
  // A small dashed outline locates the other marks from this roll on the skin.
  // It lives in the editing layer only, never in the portrait canvas or exports.
  const guides=Array.from({length:3},()=>{
    const el=document.createElement('i');
    el.hidden=true;el.setAttribute('aria-hidden','true');
    pad.append(el);
    return el;
  });
  function highlightBatch(){
    guides.forEach((el,n)=>{
      const i=batch?batch.start+n:-1;
      const pt=batch&&i!==current&&batch.all[i]&&project(i);
      el.hidden=!pt;
      if(pt){
        el.style.left=(pt[0]/canvas.width*100)+'%';
        el.style.top=(pt[1]/canvas.height*100)+'%';
      }
    });
  }
  let batch=null;
  function rollControls(){
    // An edit, undo, different portrait or leaving Marks commits the group.
    if(batch&&batch.all!==params().spots)batch=null;
    const n=window.ForgeCheeks.count(recipe.value),left=limit-spots().length;
    const available=left+(batch?batch.all.length-batch.start:0);
    roll.disabled=n>available;
    add.hidden=!batch;
    add.disabled=n>left;
    const label=batch?t('再生成','Reroll'):t('ランダム生成','Randomize');
    if(roll.lastChild.textContent!==label)roll.lastChild.textContent=label;
    let note;
    if(roll.disabled){
      note=available?t('この組み合わせには空きが足りません。数を減らしてください。','Choose fewer marks to fit the remaining space.'):
        t('印は12個までです。追加するには印を削除してください。','Limit of 12. Delete a mark to make room.');
    }else if(batch){
      const k=batch.all.length-batch.start;
      note=t('直前の'+k+'個だけを再生成。'+(add.disabled?'追加の空きなし。':'残すには［＋追加］。'),
        'Reroll replaces the last '+k+'. '+(add.disabled?'No room to add more.':'Use + Add to keep them.'));
    }else note=t('今見えている頬に、顔立ちを変えずに追加します。','Add marks to visible cheeks. The face stays the same.');
    if(rollNote.textContent!==note)rollNote.textContent=note;
    highlightBatch();
  }
  function generate(append){
    if(drag||mode!=='marks'||!result||getView().compare)return;
    finishRange();
    rollControls();
    if(append?add.disabled:roll.disabled)return;
    const all=spots(),start=append||!batch?all.length:batch.start;
    const kept=all.slice(0,start),{yaw,zoom}=getView();
    const preset=params().mark&&result.cheekMark&&skin(result.cheekMark);
    const frame={width:canvas.width,displayWidth:canvas.getBoundingClientRect().width,centers:result.pairs.cheek,skinAt:result.skinAt,yaw,zoom,
      preset:preset?{...preset,type:params().mark===3?1:0,size:params().mark===3?7:2}:null};
    const made=window.ForgeCheeks.generate(recipe.value,frame,kept,all.slice(start),limit-start);
    if(!made){
      notify(t('頬に置ける場所が足りません。正面に戻すか、数を減らしてください。','Not enough visible cheek space. Try Front or fewer marks.'));
      return;
    }
    const next=kept.concat(made);
    batch={all:next,start};
    redraw=null;
    change({spots:next},'once');
    chooseMark(start);
  }
  recipe.onchange=rollControls;
  roll.onclick=()=>generate(false);
  add.onclick=()=>generate(true);
  more.onclick=()=>{
    other.hidden=!other.hidden;
    more.setAttribute('aria-expanded',String(!other.hidden));
    more.textContent=t('ほか','More')+(other.hidden?' ▾':' ▴');
  };
  select('#finishMarks').onclick=()=>{setMode('rotate');focus(buttons[0])};
  const presetButton=select('#convertCheek');
  presetButton.onclick=()=>{if(convertCheek('once'))focus(pad)};
  const feature=select('.sf-step select'),list=select('#spotList'),remove=select('#deleteSpot');
  const msg=text=>{if(hint.textContent!==text)hint.textContent=text};
  const value=key=>params()[key]??0;
  const working=()=>spots()[current]||brush;
  const oldLabel=glass.getAttribute('aria-label');
  function mask(){
    const compare=getView().compare;
    buttons.forEach((b,i)=>{
      b.disabled=i!==0&&compare;
      b.setAttribute('aria-pressed',b.dataset.sculptMode===mode);
      b.title=b.disabled?t('比較を終えると使えます','End comparison to use this tool'):b.textContent;
    });
    layer.hidden=panel.hidden=hint.hidden=mode==='rotate';
    shapes.hidden=select('.sf-shape').hidden=mode!=='shape';
    pad.hidden=select('.sf-marks').hidden=mode!=='marks';
    glass.setAttribute('aria-label',mode==='rotate'?oldLabel:groupName);
    glass.tabIndex=mode==='marks'?-1:0;
    layer.dataset.sculpt=mode;
  }
  function setMode(next,keyboard=false){
    stopDrag();finishRange();
    if(mode!==next){batch=null;placing=false;redraw=null;pad.removeAttribute('data-move')}
    mode=getView().compare?'rotate':next;
    cursor=null;
    mask();
    refresh();
    // Reveal the editing panel even if the user had already scrolled down to the sliders.
    if(mode!=='rotate'){
      const rect=panel.getBoundingClientRect();
      // Both the step row and the portrait can be pinned.
      const top=Math.min(benchGap()+4,innerHeight-100);
      if(rect.top<top||rect.top+120>innerHeight){
        window.scrollBy({top:rect.top-top,behavior:'instant'});
      }
    }
    if(keyboard){
      if(mode==='marks')focus(pad);
      else if(mode==='shape'&&handles.length)focus(handles.find(h=>h.key===active).button);
      else focus(glass);
    }
    schedule();
  }
  buttons.forEach(b=>b.onclick=e=>setMode(b.dataset.sculptMode,e.detail===0));

  // Place the hit areas outside the features. Keep each column of three at
  // least 44 CSS pixels apart even when the rendered head is very small.
  function shapeLayout(){
    const yaw=getView().yaw,side=yaw<0?1:-1,profile=Math.abs(yaw)>=40;
    const rows=Math.abs(yaw)>105?[]:[
      ['browTilt','brows',side,-1,true],
      ['eyes','eyes',-side,-side,false],
      [profile?'nose':'noseWidth',profile?'nose':'noseWidth',profile?-side:side,profile?-side:side,false],
      ['smile','mouth',profile?side:-side,-1,true],
      ['jaw','jaw',side,side,false],
      [profile?'chin':'height','chin',-side,profile?-side:1,!profile]
    ];
    const stamp=rows.map(r=>r.join('/')).join(',');
    if(shapes.dataset.layout!==stamp){
      shapes.dataset.layout=stamp;
      shapes.replaceChildren();
      handles=rows.map(([key,anchor,column,sign,vertical])=>{
        const button=document.createElement('button');
        button.type='button';
        button.dataset.handle=key;
        button.innerHTML='<i></i><b aria-hidden="true">'+(vertical?'↕':'↔')+'</b>';
        button.addEventListener('focus',()=>pickHandle(key));
        button.onclick=()=>pickHandle(key);
        button.onkeydown=e=>{
          const delta=arrows[e.key];
          if(!delta)return;
          e.preventDefault();
          const step=delta[vertical?1:0]*sign||delta[0]-delta[1];
          shift(key,step);
        };
        shapes.append(button);
        return {key,anchor,column,sign,vertical,button};
      });
      feature.replaceChildren(...handles.map(({key})=>new Option(labels[key],key)));
      if(!handles.some(h=>h.key===active))active=handles[0]?.key||'jaw';
    }
    if(!handles.length)return;
    const outer=glass.getBoundingClientRect(),r=canvas.getBoundingClientRect();
    const offsetX=r.left-outer.left,offsetY=r.top-outer.top;
    for(const column of [-1,1]){
      const group=handles.filter(h=>h.column===column);
      let last=-22;
      group.forEach(({anchor,button},i)=>{
        const pair=result.pairs[anchor];
        const [x,y]=pair&&Math.abs(yaw)<30?pair[column===1?1:0]:result.points[anchor];
        const px=offsetX+x*r.width/canvas.width,py=offsetY+y*r.height/canvas.height;
        const bx=outer.width/2+column*Math.min(outer.width/2-25,r.width*.32*getView().zoom+18);
        const by=clamp(py,last+45,outer.height-23-45*(group.length-1-i));
        last=by;
        button.style.left=bx+'px';
        button.style.top=by+'px';
        const stem=button.firstElementChild;
        stem.style.width=Math.hypot(px-bx,py-by)+'px';
        stem.style.transform='rotate('+Math.atan2(py-by,px-bx)+'rad)';
      });
    }
  }
  function pickHandle(key){
    active=key;
    feature.value=active;
    select('.sf-step').hidden=!handles.length;
    if(!handles.length){
      msg(t('正面か横顔を選びます','Choose front or profile'));
      return;
    }
    handles.forEach(({key,button})=>{
      const text=labels[key]+' '+signed(value(key));
      button.title=text;
      button.setAttribute('aria-label',text);
      button.setAttribute('aria-pressed',key===active);
    });
    select('.sf-step output').value=signed(value(key));
    panel.querySelectorAll('[data-delta]').forEach(b=>{
      const step=Number(b.dataset.delta);
      b.disabled=value(key)*step>=4;
      b.setAttribute('aria-label',labels[key]+(step<0?t('を減らす',' decrease'):t('を増やす',' increase')));
    });
    msg(labels[key]+' '+signed(value(key))+t('　点・矢印で造形／ほかは回転',' · Drag dots to sculpt, elsewhere to rotate'));
  }
  function shift(key,delta,phase='once',base=value(key)){
    const n=clamp(base+delta,-4,4);
    if(n!==value(key))change({[key]:n},phase);
    pickHandle(key);
  }
  feature.onchange=()=>pickHandle(feature.value);
  panel.querySelectorAll('[data-delta]').forEach(b=>b.onclick=()=>shift(active,Number(b.dataset.delta)));

  // Mark coordinates live on the skin, never in screen space. Projected
  // positions are used only for picking, keyboard movement and selection.
  const project=i=>result.spotPoints?.[i];
  function updateMarks(){
    rollControls();
    const all=spots();
    if(!all[current])current=-1;
    const selected=all[current],style=working();
    const stroke=!!style.path;
    // Use the last edited style on bare skin. Never duplicate position or path data.
    if(selected){
      const {type,size,angle,color,strength}=selected;
      brush={type,size,angle,color,strength};
    }
    const preset=params().mark;
    presetButton.hidden=!preset;
    if(preset){
      presetButton.disabled=!result.cheekMark||all.length>=limit;
      presetButton.textContent=!result.cheekMark?t('固定の印が見える向きにしてください','Turn the face to reveal the preset mark'):
        preset===3?t('元からある頬の傷を編集対象にする','Select the original cheek scar'):t('元からある頬のほくろを編集対象にする','Select the original cheek mole');
    }
    if(!stroke||selected.path!==redraw)redraw=null;
    const scarTools=select('#scarTools');
    scarTools.hidden=!stroke||!!drag?.drawing;
    if(stroke){
      select('#trimStart').disabled=select('#trimEnd').disabled=style.path.length<=2||!!redraw;
      const again=select('#redrawScar');
      again.textContent=redraw?t('やめる','Cancel'):t('描き直す','Redraw');
      again.setAttribute('aria-pressed',String(!!redraw));
    }
    const otherVisible=guides.some(el=>!el.hidden);
    const tip=redraw?t('肌をなぞると、この傷だけを描き直せます。','Trace a new line on skin to replace just this scar.'):
      otherVisible&&selected&&current>=batch.start&&project(current)?
      t(names[style.type]+'を選択中。点線の丸を押すと、ほかの印を調整できます。',
        names[style.type]+' selected. Tap a dashed circle to edit another mark.'):selected?
      t(names[style.type]+'を選択中。ドラッグで移動。'+(style.type===1?'空いた肌をなぞると別の傷を描けます。':'空いた肌を押すともう1つ置けます。'),
        (stroke?'Drawn scar':names[style.type])+' selected. Drag it to move. '+(style.type===1?'Trace bare skin for another scar.':'Tap bare skin for another mark.')):
      style.type===1?t('肌をなぞって傷を描きます。クリックだけなら短い傷になります。','Drag on skin to draw a scar. Click once for a short scar.'):
      t('肌を押して追加。置いた後も大きさと位置を変えられます。','Click bare skin to add a mark. You can resize or move it later.');
    if(select('#markTip').textContent!==tip)select('#markTip').textContent=tip;
    const options=[t('新しい印','New mark')+' · '+all.length+'/'+limit,...all.map((s,i)=>(i+1)+' · '+(s.path?t('傷（線）','Drawn scar'):names[s.type]))];
    const stamp=options.join('/');
    if(list.dataset.items!==stamp){
      list.dataset.items=stamp;
      list.replaceChildren(...options.map((name,i)=>new Option(name,String(i-1))));
    }
    list.value=String(current);
    remove.disabled=!selected;
    panel.querySelectorAll('[data-spot-type]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.spotType===style.type));
    panel.querySelectorAll('[data-spot-color]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.spotColor===style.color));
    panel.querySelectorAll('[data-spot-value]').forEach(input=>{
      const k=input.dataset.spotValue;
      const row=input.parentElement;
      row.hidden=k==='angle'&&(stroke||style.type===0||(!selected&&style.type===1));
      if(k==='size')row.firstChild.textContent=stroke||(!selected&&style.type===1)?t('太さ','Width'):t('大きさ','Size');
      input.value=style[k];
      input.nextSibling.value=style[k]+(k==='angle'?'°':'');
    });
    const pos=selected?project(current):cursor;
    ring.hidden=!pos||!!drag?.drawing;
    if(pos){
      ring.style.left=(pos[0]/canvas.width*100)+'%';
      ring.style.top=(pos[1]/canvas.height*100)+'%';
    }
    ring.classList.toggle('sf-aim',!selected);
    const text=redraw?t('傷を描き直す','Redraw scar'):selected?(current+1)+' · '+names[selected.type]+(pos?t('を編集中',' · Editing'):t('は裏側・隠れています',' · Hidden')):
      names[brush.type]+' · '+(all.length>=limit?t('上限12個','Limit of 12'):style.type===1?t('肌をなぞる','Drag on skin'):t('肌を押して追加','Tap skin to add'));
    msg(text);
    pad.setAttribute('aria-label',text+' · '+t('矢印キーで移動','Arrow keys to move'));
    pad.title=text;
  }
  function chooseMark(i,add=false){
    current=i;
    placing=add;
    pad.removeAttribute('data-move');
    cursor=null;
    updateMarks();
  }
  function editSpot(patch,phase='once'){
    if(current===-1)Object.assign(brush,patch);
    else if(spots()[current])change({spots:spots().map((s,i)=>i===current?{...s,...patch}:s)},phase);
    updateMarks();
  }
  function deleteSpot(){
    if(!spots()[current])return;
    const next=spots().filter((_,i)=>i!==current);
    current=-1;
    change({spots:next},'once');
    updateMarks();
    notify(t('印を削除しました','Mark removed'));
  }
  remove.onclick=()=>{deleteSpot();focus(list)};
  list.onchange=()=>chooseMark(Number(list.value),list.value==='-1');
  panel.querySelectorAll('[data-spot-type]').forEach(b=>b.onclick=e=>{
    const type=Number(b.dataset.spotType);
    if(type===0||type===1)recipe.value=type?'scar':'mole';
    if(type!==brush.type)brush=brushFor(type);
    chooseMark(-1,true);
    if(e.detail===0){focus(pad);aim()}
  });
  panel.querySelectorAll('[data-spot-color]').forEach(b=>b.onclick=()=>editSpot({color:Number(b.dataset.spotColor)}));
  function finishRange(){
    if(!rangeEdit)return;
    rangeEdit=false;
    change({},'end');
  }
  panel.querySelectorAll('[data-spot-value]').forEach(input=>{
    input.oninput=()=>{
      if(!rangeEdit&&current>=0){rangeEdit=true;change({},'start')}
      editSpot({[input.dataset.spotValue]:Number(input.value)},'move');
    };
    input.onchange=input.onblur=input.onpointercancel=finishRange;
  });
  function skin([x,y]){
    if(x<0||y<0||x>=canvas.width||y>=canvas.height)return null;
    return result.skinAt?.(x,y);
  }
  function addSpot(at,phase){
    const all=spots();
    if(all.length>=limit){
      notify(t('印は12個までです。不要な印を選んで削除できます。','You can add up to 12 marks. Select one to delete it.'));
      return false;
    }
    const xyz=skin(at);
    if(!xyz){
      notify(t('髪や眼鏡のふちを避けて肌を選んでください。','Choose exposed skin away from hair and frames.'));
      return false;
    }
    current=all.length;
    placing=false;
    cursor=null;
    change({spots:[...all,{...brush,...xyz}]},phase);
    updateMarks();
    return true;
  }
  // Convert the preset and remove the fixed mark in the same undo step.
  function convertCheek(phase){
    const mark=params().mark,at=result.cheekMark;
    if(!mark||!at||spots().length>=limit)return false;
    const xyz=skin(at);
    if(!xyz)return false;
    const style=mark===3?{...brushFor(1),angle:-60,size:6}:brushFor(0);
    current=spots().length;placing=false;cursor=null;
    change({mark:0,spots:[...spots(),{...style,...xyz}]},phase);
    updateMarks();
    return true;
  }
  function nearest(at){
    let id=-1,distance=12*canvas.width/canvas.getBoundingClientRect().width;
    const consider=(pt,i)=>{
      if(!pt)return;
      const d=Math.hypot(pt[0]-at[0],pt[1]-at[1]);
      if(d<=distance){id=i;distance=d}
    };
    if(params().mark)consider(result.cheekMark,-2);
    spots().forEach((_,i)=>{
      consider(project(i),i);
      result.spotPaths?.[i]?.forEach(pt=>consider(pt,i));
    });
    return id;
  }
  const coords=({x,y,z})=>[x,y,z];
  const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  function strokePatch(path){
    const [x,y,z]=path[Math.floor(path.length/2)];
    return {x,y,z,path};
  }
  // Subsample in model space. Keep the ends when the pointer sends many events.
  // Sample against the original frame, not the lower resolution drag preview.
  function trace(state,end){
    if(state.stopped)return;
    const from=state.last,steps=Math.ceil(Math.hypot(end[0]-from[0],end[1]-from[1])/2);
    let changed=false;
    for(let n=1;n<=steps;n++){
      const x=from[0]+(end[0]-from[0])*n/steps,y=from[1]+(end[1]-from[1])*n/steps;
      const v=state.surface(x,y);
      if(!v){state.stopped=true;break}
      const next=coords(v),delta=gap(state.path.at(-1),next);
      if(delta<.006)continue;
      if(delta>.055||state.length+delta>2.5){state.stopped=true;break}
      if(state.path.length===80){
        let choice=-1,best=Infinity;
        for(let j=1;j<79;j++){
          const a=state.path[j-1],b=state.path[j],c=state.path[j+1],span=gap(a,c);
          const cost=gap(a,b)+gap(b,c)-span+span*.02;
          if(span<.155&&cost<best){choice=j;best=cost}
        }
        if(choice===-1){state.stopped=true;break}
        state.path.splice(choice,1);
      }
      state.path.push(next);state.length+=delta;changed=true;
    }
    state.last=end;
    return changed;
  }
  // Move the whole line along the visible skin. Do not stretch a hidden end
  // or bridge a gap under the glasses.
  function translate(state,dx,dy,phase){
    if(!state.line){
      const xyz=state.surface(state.origin[0]+dx,state.origin[1]+dy);
      if(xyz)editSpot(xyz,phase);
      return;
    }
    const path=[];
    let length=0;
    for(const pt of state.line){
      if(!pt)return;
      const xyz=state.surface(pt[0]+dx,pt[1]+dy);
      if(!xyz)return;
      const next=coords(xyz);
      if(path.length){
        const d=gap(path.at(-1),next);
        length+=d;
        if(d>.16||length>2.5)return;
      }
      path.push(next);
    }
    if(length>0)editSpot(strokePatch(path),phase);
  }
  // Trim by arc length, so speed and the number of sampled points do not set the step.
  function trim(back){
    const path=spots()[current]?.path;
    if(!path||path.length<=2||redraw)return;
    const points=back?path.slice().reverse():path;
    let left=points.slice(1).reduce((n,pt,i)=>n+gap(pt,points[i]),0)*.1;
    let i=0;
    do {left-=gap(points[i],points[i+1]);i++}while(left>0&&i<points.length-2);
    const kept=points.slice(i);
    while(kept.length>1&&!gap(kept[0],kept[1]))kept.shift();
    if(kept.length>1)editSpot(strokePatch(back?kept.reverse():kept),'once');
  }
  select('#trimStart').onclick=()=>trim(false);
  select('#trimEnd').onclick=()=>trim(true);
  select('#redrawScar').onclick=()=>{
    pad.removeAttribute('data-move');
    redraw=redraw?null:spots()[current]?.path;
    updateMarks();
    focus(pad);
  };
  function aim(){
    if(!cursor){
      const {tone,nose,chin}=result.points;
      cursor=[...([tone,nose,chin].find(skin)||tone)];
    }
    updateMarks();
  }
  pad.onfocus=()=>{if(current<0&&pad.matches(':focus-visible'))aim()};
  pad.onblur=()=>{cursor=null;ring.hidden=current<0||!project(current)};
  pad.onclick=e=>{
    if(e.detail===0&&current<0){aim();addSpot(cursor,'once')}
  };
  pad.onkeydown=e=>{
    if(drag){
      if(e.key==='Escape'){e.preventDefault();stopDrag(true)}
      return;
    }
    if(redraw){
      if(e.key==='Escape'){redraw=null;updateMarks()}
      return;
    }
    if(e.key==='Escape'){chooseMark(-1);aim();return}
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteSpot();aim();return}
    const delta=arrows[e.key];
    if(!delta)return;
    e.preventDefault();
    if(current<0)aim();
    const origin=current<0?cursor:project(current);
    if(!origin)return;
    const offset=(e.shiftKey?12:2)*canvas.width/canvas.getBoundingClientRect().width;
    const at=origin.map((v,i)=>clamp(v+delta[i]*offset,0,canvas.width-1));
    if(current<0){cursor=at;updateMarks()}
    else {
      translate({surface:result.skinAt,origin,line:result.spotPaths?.[current]},at[0]-origin[0],at[1]-origin[1],'once');
    }
  };
  function point(e){
    const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];
  }
  function stopDrag(cancel=false){
    if(!drag)return;
    const {id,previous}=drag;
    drag=null;
    if(cancel&&previous){({current,brush,placing}=previous)}
    if(layer.hasPointerCapture(id))layer.releasePointerCapture(id);
    change({},cancel?'cancel':'end');
  }
  layer.onpointerdown=e=>{
    e.stopPropagation();
    if(!e.isPrimary||e.button!==0||drag)return;
    const button=e.target.closest('button');
    if(!button)return;
    e.preventDefault();
    focus(button);
    const start=point(e),key=button.dataset.handle;
    const state={id:e.pointerId,x:e.clientX,y:e.clientY,key,base:value(key),start};
    change({},'start');
    if(key)pickHandle(key);
    else {
      cursor=null;
      if(current<0)ring.hidden=true;
      // A chosen type is an explicit request to add, even beside another mark.
      state.previous={current,brush,placing};
      const i=placing||redraw?-1:nearest(start);
      state.surface=result.skinAt;
      if(redraw){
        const xyz=skin(start);
        if(!xyz){
          change({},'end');
          notify(t('肌の上から描き始めてください。','Start drawing on exposed skin.'));
          return;
        }
        state.drawing=true;state.path=[coords(xyz)];state.last=start;state.length=0;
      }else if(i>=0){
        chooseMark(i);
        state.origin=project(i);
        state.line=result.spotPaths?.[i];
        if(state.line?.some(pt=>!pt)){
          notify(t('傷全体が見える向きにしてから移動してください。','Turn the face so the whole scar is visible before moving it.'));
          change({},'end');return;
        }
      }else if(i===-2){
        state.origin=result.cheekMark;
        if(!convertCheek('move')){change({},'end');return}
      }else {
        if(!addSpot(start,'move')){change({},'end');return}
        state.origin=start;
        if(brush.type===1){
          state.drawing=true;state.path=[coords(spots()[current])];
          state.last=start;state.length=0;
        }
      }
    }
    drag=state;
    layer.setPointerCapture(e.pointerId);
  };
  function movePointer(e){
    e.stopPropagation();
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.key){
      const h=handles.find(h=>h.key===drag.key);
      if(!h)return;
      const distance=(h.vertical?dy:dx)*h.sign;
      const step=Math.max(8,canvas.clientWidth/30);
      shift(h.key,Math.round(distance/step),'move',drag.base);
    }else if(Math.hypot(dx,dy)>2||drag.moved){
      drag.moved=true;
      const at=point(e);
      if(drag.drawing){
        // Preserve the intermediate mouse samples even if 3D drawing took a frame.
        let changed=false;
        for(const evt of e.getCoalescedEvents?.()||[])if(trace(drag,point(evt)))changed=true;
        if(trace(drag,at)||changed)editSpot(strokePatch(drag.path.slice()),'move');
      }
      else translate(drag,at[0]-drag.start[0],at[1]-drag.start[1],'move');
    }
  }
  layer.onpointermove=e=>{
    if(!drag&&mode==='marks'&&e.pointerType==='mouse'){
      const overMark=!placing&&!redraw&&nearest(point(e))!==-1;
      pad.toggleAttribute('data-move',overMark);
      return;
    }
    movePointer(e);
  };
  layer.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    movePointer(e);
    if(redraw&&drag.drawing)notify(t('押したままなぞると描き直せます。','Drag to redraw the scar.'));
    else if(drag.stopped)notify(t('肌の境目か長さの上限で止めました。','Stopped at a skin boundary or the length limit.'));
    stopDrag();
  };
  layer.onpointercancel=layer.onlostpointercapture=e=>{
    e.stopPropagation();
    if(e.pointerId===drag?.id)stopDrag(true);
  };
  layer.onkeydown=e=>e.stopPropagation();
  function refresh(){
    if(!result||mode==='rotate')return;
    if(mode==='shape'){shapeLayout();pickHandle(active)}
    else {
      const r=canvas.getBoundingClientRect();
      pad.style.width=r.width+'px';
      pad.style.height=r.height+'px';
      updateMarks();
    }
  }
  const observer=new ResizeObserver(refresh);
  observer.observe(canvas);
  observer.observe(glass);
  mask();
  return {
    openMarks(keyboard=false,convert=false){
      setMode('marks',keyboard);
      if(convert&&mode==='marks'&&convertCheek('once'))focus(pad);
    },
    sync(frame){
      result=frame;
      if(getView().compare&&mode!=='rotate'){setMode('rotate');return}
      if(buttons[1].disabled!==getView().compare)mask();
      refresh();
    },
    leave(){
      stopDrag();finishRange();
      observer.disconnect();
      result=null;
    }
  };
}
window.ForgeSculpt={mount};
})();
