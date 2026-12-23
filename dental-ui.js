/* The diagram is a front view: the subject's right appears on the left. */
(() => {
  'use strict';
  let selected = 2;
  const crowns = [
    'M10 29 C8 14 10 5 22 4 Q36 4 35 20 L34 32 Q33 35 24 41 Q21 43 18 39 Z',
    'M8 29 C6 9 12 4 22 4 C36 4 37 14 36 32 Q35 39 31 39 L14 39 Q9 39 8 29 Z',
    'M5 29 C4 10 9 3 22 3 C37 3 40 10 39 30 Q39 40 35 40 L10 40 Q6 40 5 29 Z'
  ];
  const finishes = [
    ['#b99f82','#e5cfab','#fff7dc','#e3d3b8'],
    ['#b99f82','#e5cfab','#fff7dc','#e3d3b8'],
    null,
    ['#774730','#ab7042','#d6a55c','#bf8747'],
    ['#a5621e','#ffda69','#fff4ab','#dc9125'],
    ['#697783','#b4c9d7','#ffffff','#82939f']
  ];
  function icon(i, value) {
    const type = Math.min(i%6,5-i%6), lower = i>=6, right = i%6<3;
    const state = value%10, pos = Math.floor(value/10);
    const id = 'mf-crown-'+i;
    const mirror = right?'':'translate(44 0) scale(-1 1)';
    const flip = lower?'translate(22 44) scale(.87 -1) translate(-22 0)':'';
    const offset = ['', 'translate(0 2) scale(1.06 1)', 'translate(2 -2) scale(.91 .94)',
      'rotate(-14 22 22)', 'translate(-3 -3) rotate(11 22 22)'][pos];
    const fill = finishes[state];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 46" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}" x2="15%" y2="100%">
          ${fill?fill.map((c,k)=>`<stop offset="${[0,32,73,100][k]}%" stop-color="${c}"/>`).join(''):''}
        </linearGradient>
        <clipPath id="${id}-chip"><path d="M0 0H44V30L36 33L28 32L29 36L23 38L21 45H0Z"/></clipPath>
      </defs>
      <g transform="${mirror} ${flip}">
        ${!fill?`<path d="${crowns[type]}" fill="none" stroke="#d9cbc2" stroke-dasharray="3 3" stroke-width="1.6"/>
          <path stroke="#d9cbc2" stroke-width="2" d="M17 24h10"/>`:
        `<g transform="${offset}" opacity="${pos===2 ? .72 : 1}">
          <g ${state===1?'clip-path="url(#'+id+'-chip)"':''}>
            <path d="${crowns[type]}" fill="url(#${id})" stroke="#604c3e" stroke-width=".9"/>
            <path d="M14 22Q14 10 22 10" stroke="#fff" opacity=".55" fill="none" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M30 13Q34 23 29 31" stroke="#613e25" opacity=".14" fill="none" stroke-width="2"/>
          </g>
        </g>`}
      </g></svg>`;
  }

  function values(p) {
    const row = p.dental ? p.dental.slice() : Array(12).fill(0);
    if (p.teeth>=2 && p.teeth<=5) row[2+p.teeth%2]=Math.floor(p.teeth/2);
    return row;
  }

  // Use the renderer's visible enamel samples. U is the tooth's original X,
  // V is positive for the top row. No model changes or extra 3D pass.
  function crownTips({N,material,samples,depth},p) {
    const extent=Array.from({length:12},()=>({left:N,right:0,edge:0}));
    const gap=p.teeth===6 ? .015 : .0008;
    for(let j=N*N/4;j<N*N*3/4;j++){
      if(material[j]!==9 || depth[j]===-100)continue;
      const u=samples[4*j],top=samples[4*j+1]>0;
      const x=Math.abs(u)-(top?gap:.0008);
      // Widths and the gaps between crowns match ForgeDentition.build.
      const n=+(x>(top ? .0845 : .0655)) + +(x>(top ? .1535 : .1345));
      const box=extent[(top?0:6)+(u<0?2-n:3+n)];
      box.left=Math.min(box.left,j%N);
      box.right=Math.max(box.right,j%N);
      const y=Math.floor(j/N);
      box.edge=Math.max(box.edge,top?N-y:y);
    }
    return extent.map((b,i)=>{
      if(!b.edge)return null;
      const above=i<6;
      const fromEdge=Math.max(26,Math.round(N*.75-b.edge)-2);
      return {x:(b.left+b.right)/2, y:above?fromEdge:N/2-fromEdge, above};
    });
  }

  function pointer(host) {
    const detail=host.parentNode.querySelector('#mouthDetail');
    const inset=document.getElementById('mouthInset');
    const wrap=document.createElement('div'),layer=document.createElement('canvas');
    wrap.className='mf-d-closeup';
    layer.width=detail.width;layer.height=detail.height;
    layer.setAttribute('aria-hidden','true');
    detail.before(wrap);
    wrap.append(detail,layer);
    let tips=[], inspecting=false;
    function locate(data,p){tips=crownTips(data,p)}
    // Keep the primary crop pristine. The inset is the only disposable copy.
    function draw(){
      const large=layer.getContext('2d'),small=inset.getContext('2d');
      large.clearRect(0,0,layer.width,layer.height);
      small.drawImage(detail,0,0);
      const point=tips[selected];
      if(!inspecting||!point)return;
      for(const ctx of [large,small]){
        const size=ctx===large?12:19;
        ctx.save();
        ctx.translate(point.x,point.y);
        if(!point.above)ctx.scale(1,-1);
        ctx.fillStyle='#ffda8d';
        ctx.strokeStyle='#1a120c';
        ctx.lineWidth=ctx===large?3:5;
        ctx.lineJoin='round';
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.lineTo(size,-size*1.13);
        ctx.lineTo(-size,-size*1.13);
        ctx.closePath();
        ctx.fill();ctx.stroke();
        ctx.restore();
      }
    }
    return {locate,mark(value){inspecting=value;draw()},select(){
      if(inspecting)draw();
      else document.getElementById('inspectTeeth').click();
    }};
  }

  function mount({host,t,get,change}) {
    const root = document.createElement('div');
    root.className = 'mf-dental';
    const states = t(['通常','欠け','欠損','変色','金歯','銀歯'],
      ['Intact','Chipped','Missing','Stained','Gold','Silver']);
    const positions = t(['通常','前に出る','奥に入る','傾く','八重歯'],
      ['Even','Forward','Back','Tilted','Overlap']);
    const teeth = Array.from({length:12},(_,i)=>{
      const type=Math.min(i%6,5-i%6);
      return t((i>=6?'下':'上')+'・'+(i%6<3?'右':'左')+'の'+['犬歯','側切歯','中切歯'][type],
        (i>=6?'Lower ':'Upper ')+(i%6<3?'right ':'left ')+['canine','lateral incisor','central incisor'][type]);
    });
    const codes=teeth.map((_,i)=>(i<6?t('上','U'):t('下','L'))+
      (i%6<3?t('右','R'):t('左','L'))+(i%6<3?3-i%6:i%6-2));
    const pointerUI=pointer(host);
    function group(label,key,items) {
      return `<div class="mf-d-label">${label}</div>
        <div role="group" aria-label="${label}" class="mf-d-options">
        ${items.map((x,k)=>`<button type="button" data-${key}="${k}">${x}</button>`).join('')}</div>`;
    }
    root.innerHTML = `
      <div class="mf-d-opening">
        <label for="mouthOpen">${t('口の開き','Mouth opening')}</label>
        <output for="mouthOpen" aria-live="off"></output>
        <button type="button" id="autoMouth" aria-label="${t('口の開きを自動に戻す','Reset mouth opening to auto')}">${t('自動に戻す','Auto')}</button>
      </div>
      <input type="range" id="mouthOpen" min="0" max="100" step="1">
      <div class="mf-d-label">${t('歯を選ぶ　番号は中央から外へ','Select a tooth. Count from the center.')}</div>
      <div class="mf-d-head"><span>${t('本人の右','Their right')}</span><span>${t('上の歯','Upper')}</span><span>${t('本人の左','Their left')}</span></div>
      <div class="mf-d-chart" role="group" aria-label="${t('上下の前歯と犬歯、正面から見た図','Front view of upper and lower incisors and canines')}">
        ${teeth.map((_,i)=>`<button type="button" data-tooth="${i}"></button>`).join('')}
        <div class="mf-d-numbers" aria-hidden="true"><span>3</span><span>2</span><span>1</span><span>1</span><span>2</span><span>3</span></div>
      </div>
      <div class="mf-d-foot">${t('下の歯','Lower')}</div>
      <div class="mf-d-selected">
        <div class="mf-d-current" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div>
        <button type="button" data-reset-tooth>${t('この歯を戻す','Reset tooth')}</button>
      </div>
      ${group(t('状態','Condition'),'condition',states)}
      ${group(t('並び','Position'),'align',positions)}
      <div class="mf-d-note" hidden></div>`;
    host.appendChild(root);
    const slider=root.querySelector('input'),auto=root.querySelector('#autoMouth');
    const slots=Array.from(root.querySelectorAll('[data-tooth]'));
    const reset=root.querySelector('[data-reset-tooth]');
    const note=root.querySelector('.mf-d-note');
    function sync(){
      const p=get(), row=values(p);
      const automatic=p.mouthOpen==null||p.mouthOpen===-1;
      const openness=automatic?(p.teeth?35:p.expression===3?25:0):p.mouthOpen;
      slider.value=openness;
      const text=(automatic?t('自動 ','Auto '):'')+openness+'%';
      slider.setAttribute('aria-valuetext',text);
      root.querySelector('output').textContent=text;
      auto.setAttribute('aria-disabled',automatic);
      slots.forEach((b,i)=>{
        const value=row[i];
        if (b.dataset.value!==String(value)){
          b.innerHTML=icon(i,value);
          b.dataset.value=value;
          const description=[teeth[i],codes[i],states[value%10]];
          if(value%10!==2)description.push(positions[Math.floor(value/10)]);
          const text=description.join(t('、',', '));
          b.setAttribute('aria-label',text);
          b.title=text;
        }
        b.setAttribute('aria-pressed',i===selected);
      });
      const v=row[selected],missing=v%10===2;
      const label=root.querySelector('.mf-d-current');
      const title=codes[selected]+' · '+teeth[selected];
      const alignment=positions[Math.floor(v/10)];
      const info=states[v%10]+(missing?'':' · '+(v<10?t('通常の並び',alignment):alignment));
      if(label.firstElementChild.textContent!==title)label.firstElementChild.textContent=title;
      if(label.lastElementChild.textContent!==info)label.lastElementChild.textContent=info;
      root.querySelectorAll('.mf-d-numbers span').forEach((s,i)=>s.classList.toggle('mf-d-active',i===selected%6));
      reset.setAttribute('aria-disabled',v===0);
      root.querySelectorAll('[data-condition]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.condition===v%10));
      root.querySelectorAll('[data-align]').forEach(b=>{
        b.disabled=missing;
        b.setAttribute('aria-pressed',!missing && +b.dataset.align===Math.floor(v/10));
      });
      note.hidden=!missing;
      note.textContent=missing?t('欠損した歯には矢印が付きません。別の状態を選ぶと、並びを変えられます。','Missing teeth have no marker. Choose another condition to adjust the position.'):'';
    }
    function edit(value){
      const p=get(), dental=values(p);
      if(dental[selected]===value)return;
      dental[selected]=value;
      const patch={dental};
      if(p.teeth>=2 && p.teeth<=5) patch.teeth=1;
      change(patch,'once');
    }
    slots.forEach((b,i)=>{
      b.onclick=()=>{selected=i;sync();pointerUI.select()};
      b.onkeydown=e=>{
        const d={ArrowUp:-6,ArrowDown:6,ArrowLeft:-1,ArrowRight:1}[e.key];
        if(!d)return;
        e.preventDefault();
        if(!slots[i+d] || (d===1&&i%6===5) || (d===-1&&i%6===0))return;
        slots[i+d].focus();
        slots[i+d].click();
      };
    });
    root.querySelectorAll('[data-condition]').forEach(b=>{
      b.onclick=()=>edit(Math.floor(values(get())[selected]/10)*10 + Number(b.dataset.condition));
    });
    root.querySelectorAll('[data-align]').forEach(b=>{
      b.onclick=()=>edit(Number(b.dataset.align)*10 + values(get())[selected]%10);
    });
    reset.onclick=()=>edit(0);
    auto.onclick=()=>{
      if(auto.getAttribute('aria-disabled')==='false')change({mouthOpen:-1},'once');
    };
    let sliding=false;
    slider.oninput=()=>{
      change({mouthOpen:+slider.value},sliding?'move':'start');
      sliding=true;
    };
    slider.onchange=slider.onblur=slider.onpointercancel=()=>{
      if(!sliding)return;
      sliding=false;
      change({mouthOpen:+slider.value},'end');
    };
    sync();
    return {sync,locate:pointerUI.locate,mark:pointerUI.mark};
  }
  window.DentalPanel={mount};
})();
