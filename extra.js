/* Age and glasses controls use the same change history as the portrait. */
(() => {
  'use strict';

  const value=(p,k)=>window.ForgeModel.value(p,k);
  function button(text,action){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=text;
    b.addEventListener('click',action);
    return b;
  }

  // Group a drag or a sequence of color previews into a single Undo step.
  // Some color pickers send only a final change event.
  function continuous(input,patch,change){
    let editing=false;
    input.addEventListener('input',()=>{
      const phase=editing?'move':'start';
      editing=true;
      change(patch(),phase);
    });
    function end(event){
      if(editing){
        editing=false;
        change(patch(),'end');
      }else if(event.type==='change')change(patch(),'once');
    }
    for(const event of ['change','blur','pointercancel'])input.addEventListener(event,end);
  }

  function age(box,{host,t,get,change,historic}){
    box.id='field-ageYears';
    box.innerHTML=`
      <div class="mf-x-title">
        <label for="ageYears">${historic?t('見た目の年齢（仮）','Age · placeholder'):t('見た目の年齢（目安）','Apparent age')}</label>
        <output id="out-ageYears" for="ageYears" aria-live="off"></output>
      </div>
      <div class="mf-x-range">
        <input type="range" min="5" max="90" step="1" id="ageYears">
      </div>
      <div class="mf-x-ages" role="group" aria-label="${t('年齢の例','Age presets')}"></div>`;
    const slider=box.querySelector('input'),out=box.querySelector('output');
    const row=box.querySelector('.mf-x-ages');
    // Age morphs the face. Keep separate personal details under the artist's control.
    const keep=document.createElement('div');
    keep.className='mf-x-age-note';
    const message=document.createElement('span');
    const remove=button(t('ひげを外す','Remove facial hair'),()=>{
      change({beard:0},'once');
      slider.focus({preventScroll:true});
    });
    remove.id='removeAgeBeard';
    keep.append(message,remove);row.after(keep);
    const text=n=>t(n+'歳',n+' years');
    const current=()=>value(get(),'ageYears');
    const patch=n=>({age:window.StudioAge.group(n),ageYears:n});
    function choose(n){
      if(n>=5&&n<=90&&n!==current())change(patch(n),'once');
    }
    const less=button('−',()=>choose(current()-1));
    const more=button('＋',()=>choose(current()+1));
    less.setAttribute('aria-label',t('1歳若くする','One year younger'));
    more.setAttribute('aria-label',t('1歳上げる','One year older'));
    slider.before(less);slider.after(more);
    continuous(slider,()=>patch(slider.valueAsNumber),change);
    for(const n of [5,12,20,40,65,90]){
      const b=button(t(n+'歳',String(n)),()=>choose(n));
      b.setAttribute('aria-label',text(n));
      b.dataset.ageYears=n;
      row.append(b);
    }
    host.prepend(box);
    return ()=>{
      const n=current();
      if(slider.valueAsNumber!==n)slider.value=n;
      slider.setAttribute('aria-valuetext',text(n));
      out.textContent=text(n);
      less.disabled=n<=5;more.disabled=n>=90;
      const beard=!!get().beard;
      const note=beard?t('年齢を変えても、ひげはそのままです。','Changing age keeps the facial hair.'):
        t('年齢を変えても、白髪や化粧の設定は残ります。','Changing age keeps grey hair and makeup settings.');
      if(message.textContent!==note)message.textContent=note;
      remove.hidden=!beard;
      for(const b of row.children)b.setAttribute('aria-pressed',+b.dataset.ageYears===n);
    };
  }

  function temples(box,{host,t,get,change,rotate}){
    box.id='field-templeColor';
    box.innerHTML=`
      <div class="mf-x-title">
        <span id="label-templeColor">${t('つるの色','Arm color')}</span>
        <div class="mf-x-views" role="group" aria-label="${t('顔の向き','Face view')}"></div>
      </div>
      <div id="armSwatches" role="group" aria-labelledby="label-templeColor" aria-describedby="templeHint"></div>
      <p id="templeHint"></p>
      <figure id="templeDetail" hidden>
        <canvas width="600" height="190" aria-hidden="true"></canvas>
        <figcaption></figcaption>
      </figure>`;
    const views=box.querySelector('.mf-x-views'),grid=box.querySelector('#armSwatches');
    const hint=box.querySelector('#templeHint');
    const profile=button(t('横顔','Profile'),()=>rotate(90,0));
    const front=button(t('正面','Front'),()=>rotate(0,0));
    profile.id='templeView';front.id='templeFront';
    views.append(profile,front);
    const finishes=window.StudioTemples.finishes;
    const presets=finishes.map(([ja,en,hex,metal],i)=>{
      const b=button(t(ja,en),()=>{
        if(value(get(),'templeColor')!==i)change({templeColor:i},'once');
        reveal();
      });
      b.dataset.templeColor=i;
      const chip=document.createElement('span');
      chip.className='mf-x-chip'+(metal?' mf-x-metal':'');
      chip.setAttribute('aria-hidden','true');
      if(hex)chip.style.setProperty('--chip',hex);
      b.prepend(chip);
      grid.append(b);
      return b;
    });
    const label=document.createElement('label');
    label.className='mf-x-custom';
    label.innerHTML=`<span class="mf-x-chip" aria-hidden="true"></span>${t('自由色','Custom')}
      <input type="color" id="customTemple" aria-describedby="templeHint">`;
    const picker=label.querySelector('input');
    continuous(picker,()=>({templeColor:picker.value}),change);
    grid.append(label);
    const detail=box.querySelector('#templeDetail'),frame=detail.querySelector('canvas');
    function reveal(){
      if(innerWidth<880)requestAnimationFrame(()=>{
        if(detail.isConnected&&!detail.hidden&&detail.getBoundingClientRect().bottom>innerHeight)detail.scrollIntoView({block:'nearest'});
      });
    }
    picker.addEventListener('change',reveal);
    let last='',pending=0;
    function paintDetail(){
      pending=0;
      if(!box.isConnected||detail.hidden)return;
      // A separate side view keeps the temple visible even under long hair.
      const p={...get(),hair:1},stamp=JSON.stringify(p);
      if(last===stamp)return;
      const c=document.createElement('canvas');
      c.width=c.height=1024;
      Forge3D.draw(c,p,{yaw:90,fit:.95});
      const ctx=frame.getContext('2d');
      ctx.clearRect(0,0,600,190);
      ctx.drawImage(c,332,396,540,171,0,0,600,190);
      last=stamp;
    }
    const glasses=host.querySelector('#field-glasses');
    if(glasses)glasses.after(box);
    else host.append(box);
    return ()=>{
      const p=get(),color=value(p,'templeColor'),custom=typeof color==='string';
      const off=!p.glasses;
      profile.disabled=front.disabled=picker.disabled=off;
      detail.hidden=off;
      if(!off){
        const text=custom?color.toUpperCase():t(...finishes[color]);
        detail.querySelector('figcaption').textContent=t('右のつる　','Right arm · ')+text+
          (p.hair===1?'':t('　／　拡大図のみ髪を非表示',' · Hair hidden in this detail only'));
        if(!pending)pending=requestAnimationFrame(paintDetail);
      }
      presets.forEach((b,i)=>{
        b.disabled=off;
        b.setAttribute('aria-pressed',color===i);
      });
      label.classList.toggle('is-inactive',off);
      label.classList.toggle('is-chosen',custom);
      const hex=custom?color.toLowerCase():finishes[color][2]||'#8e56be';
      if(picker.value!==hex)picker.value=hex;
      if(custom)label.style.setProperty('--chip',hex);
      else label.style.removeProperty('--chip');
      hint.textContent=off?t('先に眼鏡を選んでください。','Choose glasses first.'):
        t('耳にかける部分だけ色が変わります。','Only the arms change color.')+(custom?' '+hex.toUpperCase():'');
    };
  }

  function mount(options){
    const {host,group}=options;
    host.querySelector('.mf-extra')?.remove();
    if(group!==0&&group!==4)return {sync(){}};
    const box=document.createElement('div');
    box.className='part mf-extra';
    const sync=(group===0?age:temples)(box,options);
    sync();
    return {sync};
  }

  window.ForgeExtras=Object.freeze({mount});
})();
