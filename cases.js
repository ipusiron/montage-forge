/* Two fictional witness exercises. No storage, remote requests or file imports. */
(() => {
  'use strict';

  const first = ['髪は短くて、丸い眼鏡をかけていました。', 'They had short hair and wore round glasses.'];
  const second = ['横から見ると、鼻先が眼鏡のふちよりずっと前に出ていました。', 'In profile, the tip of their nose was well past the rim of their glasses.'];
  const draft = chin => ({hair: 0, glasses: 1, nose: 4, chin});
  const sketches = {A: {...draft(-1), nose: 0}, B: draft(-4), C: draft(4)};
  const ids = Object.keys(sketches);
  const freshProfile = () => ({
    step: 0, yaw: 0, zoom: false, selected: new Set(), outline: false, marks: false, chin: 0, adjusted: false, hint: '', details: false
  });
  // Each row is a separate telling. A statement about an earring cannot establish ownership.
  const accounts = [
    {ear:'unknown',claim:2,quote:['横から眼鏡のつるが見えました。','I saw the arm of their glasses from the side.']},
    {ear:'no',claim:2,quote:['右耳がよく見えました。耳飾りはありませんでした。','I could see the right ear clearly. There was no earring.']},
    {ear:'yes',claim:1,quote:['右耳に小さな金色の輪がありました。','There was a small gold hoop on the right ear.']}
  ];
  const tickets = 2;
  const freshDesk = (index=0, replay=false) => ({
    index, replay, step: 0, view: 'map', yaw: 90, hint: '', skipped:false, reviewView:'two'
  });

  // Only this open page remembers progress, including across mount calls.
  // Keep the learner’s choice across retries. Always explain the answer after the check.
  let assist = false;
  const unassisted = () => !assist && profile.step < 2;
  let current = 0, profile = freshProfile(), desk = freshDesk(), experiment = ForgeLineup.fresh();
  const button = (name, label, cls = '', pressed) =>
    `<button type="button" data-case="${name}" class="${cls}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
  const note = (speaker, line) => `<div class="cf-note"><b>${speaker}</b><p>${line}</p></div>`;
  const message = '<p class="cf-hint" role="status" aria-atomic="true"></p>';

  function mount(root, api) {
    const {t} = api;
    const find = selector => root.querySelector(selector);
    const control = name => find(`[data-case="${name}"]`);
    const on = (name, fn) => {
      const el = control(name);
      if (el) el.addEventListener('click', () => { api.sound(); fn(el); });
    };
    const press = (name, value) => control(name)?.setAttribute('aria-pressed', value);
    const doneMark = `<span aria-label="${t('完了','Done')}" role="img">✓</span>`;
    root.classList.add('cases');

    // Fit the question and choices together. If text is enlarged, prioritize the new information.
    function reveal(group, fallback) {
      const target = group.getBoundingClientRect().height <= window.innerHeight - 24 ? group : fallback;
      target.scrollIntoView({block: 'nearest'});
    }

    function feedback(text, announce) {
      const box = find('.cf-hint');
      box.textContent = text;
      if (text && announce) reveal(find('.cf-decision'), box);
    }

    const heading=(time,step,count,title,scene)=>`
      <div class="cf-line"><span>${time}</span><span>${step} / ${count}</span></div>
      <h2 class="cf-title" tabindex="-1">${title}</h2>
      ${scene?`<p class="cf-scene">${scene}</p>`:''}`;
    const instruction=text=>`<p class="cf-direction"><strong>${t('やること','Your task')}</strong>${text}</p>`;
    const sendD=()=>api.toStudio(draft(profile.chin),{hair:[...first],glasses:[...first],nose:[...second],ear:accounts[desk.index].ear},null,profile.yaw);
    function render(focus) {
      const titles = [t('横顔を比べる', 'Compare faces'), t('窓口で確かめる', 'At the counter'), t('証言を重ねる','Combine clues')];
      const done = [profile.adjusted, desk.step === 6, experiment.done];
      root.innerHTML = `
        <div class="cf-mast">
          <div class="cf-name"><svg width="34" height="36" viewBox="0 0 34 36" aria-hidden="true">
            <g stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <rect x="5" y="3" width="24" height="25" rx="5"/><path d="M5 9h24M5 19h24M17 9v10M10 28l-5 6m19-6 5 6M9 32h16M14 6h6"/>
              <path d="M10 23h2m10 0h2" stroke-width="3"/>
            </g></svg>
            <div><small>${t('海浜駅　忘れ物係','Seaside Station · Lost & Found')}</small><strong>${t('終電と紺の手帳','The last train & the navy notebook')}</strong></div>
          </div>
          <div class="cf-index" role="group" aria-label="${t('場面を選ぶ','Choose a scene')}">
            ${titles.map((title, i) => button('tab' + i, `${done[i] ? doneMark : `<span>0${i+1}</span>`}${title}`, '', i === current)).join('')}
          </div>
        </div>
        <div class="cf-sheet ${current===2?'cf-lab':current ? 'cf-file' : 'cf-portraits'}">${current===2?'':current ? deskHTML() : profileHTML()}</div>
        <div class="cf-foot">
          ${button('reset', t('この章をやり直す','Restart this chapter'))}
        </div>`;
      const choose = index => { current = index; render('.cf-title'); };
      on('tab0', () => choose(0));
      on('tab1', () => choose(1));
      on('tab2', () => choose(2));
      on('experiment', () => choose(2));
      on('other', () => choose(1 - current));
      on('reset', () => {
        if (current===2) experiment=ForgeLineup.fresh();
        else if (current) desk = freshDesk(desk.index,desk.replay);
        else profile = freshProfile();
        render('.cf-title');
      });
      if (current===2) ForgeLineup.mount(find('.cf-lab'),{...api,sendD,sendGuess(chin,yaw){
          api.toStudio(draft(chin),{hair:[...first],glasses:[...first],nose:[...second],
            ear:desk.step===6?accounts[desk.index].ear:undefined},null,yaw);
        },hasSketchD:profile.adjusted && desk.step===6,completed(){
        control('tab2').querySelector('span').outerHTML=doneMark;
      }},experiment);
      else if (current) bindDesk();
      else bindProfile();
      if (focus) {
        const el = focus.startsWith('.') ? find(focus) : control(focus);
        el.focus({preventScroll: true});
        if (focus === '.cf-title') {
          const sheet=find('.cf-sheet'), rect=sheet.getBoundingClientRect();
          if(rect.top<0 || rect.bottom>innerHeight) sheet.scrollIntoView({block:'start'});
        } else if (el.closest('.cf-chin')) reveal(find('.cf-edit'), el);
        else if (el.closest('.cf-decision')) reveal(find('.cf-decision'), el);
        else el.scrollIntoView({block:'nearest'});
      }
    }

    function controls(state, trio) {
      return `<div class="cf-rotator">
          <div class="cf-presets">
            ${button('front', t('正面','Front'), '', state.yaw === 0)}
            ${button('side', trio ? t('真横','Profile') : t('本人の右耳','Right ear'), '', (trio ? Math.abs(state.yaw) : state.yaw) === 90)}
            ${trio ? button('zoom', t('拡大','Zoom'), '', state.zoom) : ''}
          </div>
          <label class="cf-yaw"><input class="cf-rotate" type="range" min="-180" max="180" value="${state.yaw}"
            aria-label="${trio ? t('3案を一緒に回す','Turn all three sketches') : t('模型を回す','Turn the model')}">
            <span>${state.yaw}°</span>
          </label>
        </div>`;
    }

    function bindControls(state, draw) {
      const range = find('.cf-rotate');
      const turn = a => {
        state.yaw = Math.round(a - Math.sign(a) * 360 * Math.ceil((Math.abs(a) - 180) / 360));
        if (Math.abs(state.yaw) !== 90 && state === profile) {
          state.outline = false;
          state.marks = false;
        }
        range.value = state.yaw;
        find('.cf-yaw span').textContent = state.yaw + '°';
        press('front', state.yaw === 0);
        press('side', (state===profile? Math.abs(state.yaw) : state.yaw) === 90);
        draw();
      };
      on('front', () => turn(0));
      on('side', () => turn(90));
      range.addEventListener('input', () => turn(Number(range.value)));

      // All drag listeners belong to this render. Vertical gestures keep scrolling the page.
      let drag = null, frame = 0;
      const area = find('.cf-drag');
      area.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
        area.setPointerCapture(e.pointerId);
        drag = {x:e.clientX, y:e.clientY, yaw:state.yaw, id:e.pointerId, pick:e.target.dataset.print};
      });
      const move = () => {
        if (drag && area.isConnected) turn(drag.yaw + (drag.last - drag.x) * 0.85);
        frame = 0;
      };
      area.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        if(drag.last===undefined && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
        drag.last = e.clientX;
        if (!frame) frame = requestAnimationFrame(move);
      });
      const stop = e => {
        if (drag?.id !== e.pointerId) return;
        if (frame) {
          cancelAnimationFrame(frame);
          move();
        }
        const tap=e.type==='pointerup' && drag.last===undefined && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6;
        const id=drag.pick;
        drag=null;
        if(tap && id && state===profile && profile.step===1)control(id)?.click();
      };
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(type, stop);
      return turn;
    }

    function guideText(text){
      const line=find('.cf-direction').lastChild;
      if(line.textContent!==text)line.textContent=text;
    }
    const independentTask = t('鼻先と眼鏡のふちを見比べて、話に合う案をすべて選ぼう。','Compare the nose with the rim. Select all the sketches that fit.');
    function profileHTML() {
      const p=profile, editing=p.step===3, choosing=p.step===1;
      const faces=editing?['D','B','C']:ids;
      const title=[
        t('手帳を探していたのはどんな人？','How would you describe the passenger?'),
        t('2人の話に合うのはどの案？','Which sketches fit both accounts?'),
        t('正解はBとC。あごが違うのに？','B and C both fit. Why different chins?'),
        t('あごを変えて、もう1案作ろう','Make another sketch by moving the chin')
      ][p.step];
      const story=[
        t('「明日また来ます」。その人が終電に乗った後、探していた紺の手帳が届きました。朝の係に似顔絵とメモを残しましょう。','“I’ll be back tomorrow.” The navy notebook turned up after its owner took the last train. Leave a sketch for the morning clerk.'),
        t('短髪と丸眼鏡は3案とも同じ。横から見た人の話で、もっと絞れるかな？','All three have short hair and round glasses. Can a second witness narrow it down?'),
        t('Aも少しだけ出ています。点線から鼻先までの横線が長いのはBとCです。','A also extends a little past the rim. Only B and C have a long line from the guide to the nose.'),
        t('あなたも似顔絵の描き手です。あごの位置は、どちらの証言にも出てきません。','Now you are the sketch artist. Neither witness described the chin.')
      ][p.step];
      const testimony= p.step===0 ? note(t('窓口係の話','Clerk'),t(...first)) :
        choosing ? note(t('ベンチにいた人の話','Witness on the bench'),t(...second)) :
        p.step===2 ? note(t('2人が話した特徴','What the witnesses described'),t('短い髪、丸眼鏡、前に出た鼻先。あごの話はありません。','Short hair, round glasses and a prominent nose. Neither mentioned the chin.')) : '';
      const task=[
        t('同じ人を描いた3案を真横にして、次の証言を読もう。','Three sketches, one person. View the profiles and read the next account.'),
        t('点線は眼鏡のふちです。証言に合う横顔をすべて選び、［答え合わせ］を押そう。','The dots mark the rim. Select all profiles that fit the account, then check your answers.'),
        t('あごの線を見比べよう。破線がB、実線がCです。','Compare the chin outlines. B is dashed and C is solid.'),
        t('案Dの下のつまみを左右に動かそう。','Move the slider below sketch D.')
      ][p.step];
      let action;
      if (p.step===0) {
        action=button('more',t('真横にして次の証言を読む →','Profiles & next witness →'),'primary');
      } else if(choosing) {
        action=`${button('check',t('答え合わせ','Check answers'),'primary')}${message}`;
      } else if(!editing) {
        action=`<p class="cf-result">${t('あごの形を決めたのは似顔絵の描き手。どちらの案も証言と矛盾しません。','The artist supplied the chin. Both sketches agree with the accounts.')}</p>
          ${button('create',t('自分の案Dを作る →','Make sketch D →'),'primary')}`;
      } else {
        action=`<div class="cf-handoff" ${p.adjusted?'':'hidden'}>
          ${note(t('引き継ぎメモ　横顔','Handover · Profile'),t('短髪、丸眼鏡、鼻先はふちよりずっと前。あごは仮の形。','Short hair, round glasses, nose well past the rim. The chin is a guess.'))}
          <p>${t('メモには「右耳の耳飾りは？」と空欄が残っています。','One blank remains. Did the passenger wear an earring on the right?')}</p>
          ${button('other',t('02 右耳の記録を調べる →','02 Check the right ear →'),'primary')}
        </div>${button('studio',t('案Dを作業台で編集','Edit D in the studio'))}`;
      }
      return `
        <div class="cf-notes">
          ${heading(t('閉駅後　似顔絵の依頼','After closing · The sketches'),p.step+1,4,title,story)}
          ${testimony}
          ${choosing ? `<label class="cf-assist"><input type="checkbox" data-case="assist" ${assist?'checked':''}>${t('目印とヒントを表示','Show guides and hints')}</label>` : ''}
          ${instruction(choosing && !assist ? independentTask : task)}
        </div>
        <div class="cf-visual">
        <div class="cf-stage">
          <div class="cf-edit">
            <div class="cf-film cf-drag" role="group" aria-label="${t('3つの案','Three sketches')}">${faces.map(id=>`<figure>
              <div class="cf-print"><canvas width="384" height="384" role="img" data-print="${id}"></canvas></div>
              <figcaption>${choosing ? button(id,id,'cf-pick',p.selected.has(id)) : id+(p.step>=2 && id!=='D' ? (id==='A'?' ×':' ✓') : '')}</figcaption>
            </figure>`).join('')}</div>
            ${editing?`<label class="cf-chin">${t('案Dのあご','D’s chin')}
              <span class="cf-slider"><span>${t('奥','Back')}</span><input type="range" min="-4" max="4" value="${p.chin}"><span>${t('前','Forward')}</span></span>
            </label>
            <p class="cf-draft" role="status"></p>`:''}
          </div>
          ${choosing?`<p class="cf-current" aria-live="polite"></p>`:''}
          ${p.step>1 ? `<p class="cf-legend" ${p.outline?'':'hidden'}>${t('重ねた線　Bは破線、Cは実線です。','Overlay · dashed B, solid C.')}</p>`:''}
        </div>
        <div class="cf-optional">
          ${controls(p,true)}
          <div class="cf-tools">
            ${p.step>1?button('overlay',p.outline?t('重ねた線を消す','Hide overlay'):t('BとCのあごを重ねる','Overlay B and C'),'',p.outline):''}
            ${p.step===0||unassisted()?'':button('mark',t('鼻とあごに印','Mark nose & chin'),'',p.marks)}
            <span class="cf-caption"></span>
          </div>
          <details${p.step===0?' hidden':p.details?' open':''}><summary>${t('横顔の違いを文章で読む（答えを含む）','Read about the differences (includes the answer)')}</summary>
            <p>${editing?t('Dのあごは自由に動かせます。','You can move D’s chin.'):t('Aの鼻先はふちのすぐ前です。','A’s nose ends just beyond the rim.')}
            ${t('BとCの鼻先はふちよりずっと前で、BのあごはCより奥です。','The noses in B and C extend well past the rim. B’s chin sits farther back than C’s.')}</p>
          </details>
        </div>
        </div>
        <div class="cf-actions">
          <div class="${choosing?'cf-decision':'cf-task'}">${action}</div>
          ${p.step?button('back',t('← ひとつ戻る','← Back'),'cf-back'):''}
        </div>`;
    }

    function bindProfile() {
      const p = profile;
      const canvases = [...root.querySelectorAll('[data-print]')];
      const draw = () => {
        const side = Math.abs(p.yaw) === 90, direction=p.yaw<0?-1:1;
        if(!p.step&&control('more'))control('more').textContent=side?
          t('次の証言を読む →','Read the next account →'):t('真横にして次の証言を読む →','Profiles & next witness →');
        const edges = {};
        for (const canvas of canvases) {
          const id = canvas.dataset.print;
          const params = id === 'D' ? draft(p.chin) : sketches[id];
          const {edge, rimX, points} = Forge3D.draw(canvas, params, {yaw: p.yaw});
          edges[id] = {edge, points};
          const size = canvas.width;
          const ctx = canvas.getContext('2d');
          if (side && p.step > 0 && !unassisted()) {
            // Measure at the most forward pixel near the projected tip, at this scale.
            const y0 = Math.round(points.nose[1]);
            let y = y0;
            for (let i = y0 - 6; i <= y0 + 6; i++) if (direction*edge[i] > direction*edge[y]) y = i;
            ctx.save();
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(rimX, y - size * 0.19);
            ctx.lineTo(rimX, y + size * 0.10);
            ctx.lineWidth = 5;
            ctx.strokeStyle = '#fff9e9';
            ctx.stroke();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#902f19';
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(rimX, y);
            ctx.lineTo(edge[y], y);
            ctx.strokeStyle='#fff9e9';ctx.lineWidth=10;ctx.stroke();
            ctx.strokeStyle='#b72c13';ctx.lineWidth=6;ctx.stroke();
            ctx.restore();
          }
          if (p.marks) {
            ctx.save();
            ctx.strokeStyle = '#9b4025';
            ctx.lineWidth = 3;
            for (const point of [points.nose, points.chin]) {
              ctx.beginPath();
              ctx.arc(point[0] - direction * size * 0.016, point[1], size * 0.05, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }
          const label = id === 'D' ? t('自分であごの形を決める案D', 'D, with the chin you choose') :
            t('案' + id + '。短髪に丸い眼鏡。', 'Sketch ' + id + '. Short hair and round glasses.');
          canvas.setAttribute('aria-label', label);
          canvas.style.transformOrigin = (50 + 42 * Math.sin(p.yaw * Math.PI / 180)) + '% 69%';
          canvas.style.transform = p.zoom ? 'scale(1.74)' : 'none';
        }
        if (p.outline) {
          for (const canvas of canvases.slice(1)) {
            const ctx = canvas.getContext('2d');
            ctx.save();
            for (const id of ['B','C']) {
              // Start below the lips. Stop where the silhouette jumps back to the neck.
              const {edge, points} = edges[id];
              ctx.beginPath();
              for (let y = Math.ceil(points.lips[1] + 9); y < edge.length; y++) {
                if (edge[y] < 0 || edge[y]>=edge.length || (y > points.chin[1] && direction*(edge[y - 1] - edge[y]) > 12)) break;
                ctx.lineTo(edge[y], y);
              }
              ctx.setLineDash(id === 'B' ? [9, 6] : []);
              ctx.strokeStyle = '#fff9e9';
              ctx.lineWidth = 9;
              ctx.stroke();
              ctx.strokeStyle = id === 'B' ? '#942d14' : '#0c514d';
              ctx.lineWidth = 5.5;
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        press('mark', p.marks);
        press('overlay', p.outline);
        const key = find('.cf-legend');
        if (key) {
          key.hidden = !p.outline || p.step===2;
          control('overlay').textContent=p.outline?t('重ねた線を消す','Hide overlay'):t('BとCのあごを重ねる','Overlay B and C');
          if(p.step===2)guideText(p.outline?
            t('破線がB、実線がC。あごの位置を見比べよう。','Compare the two chin outlines. B is dashed and C is solid.'):
            t('あごを重ねて比べるか、案Dを作ってみよう。','Overlay the chins or make your own sketch D.'));
        }
        if(p.step===1){
          guideText(!assist ? independentTask : side?
            t('点線は眼鏡のふちです。証言に合う横顔をすべて選び、［答え合わせ］を押そう。','The dots mark the rim. Select all profiles that fit the account, then check your answers.'):
            t('［真横］を押して点線を出し、鼻先までの横線を比べよう。','Press Profile to restore the guide and compare nose lengths.'));
        }
        find('.cf-caption').textContent = p.step === 0 || unassisted()
          ? t('どの顔を左右にドラッグしても、3案が一緒に回ります。','Drag any face sideways to turn all three.')
          : side ? t('点線は眼鏡のふちの前端です。','The dotted line marks the front of the rim.')
          : t('真横にすると、ふちに点線が出ます。','Choose Profile to see the rim guide.');
      };
      const turn = bindControls(p, draw);
      const details = find('details');
      details.addEventListener('toggle', () => { if (details.isConnected) p.details = details.open; });
      const step = n => {
        p.step = n;
        p.hint = '';
        p.outline = n===2;
        p.marks = false;
        p.details=n!==0 && details.open;
        p.yaw = n ? (p.yaw===-90 ? -90 : 90) : 0;
        if(!n) p.zoom=false;
        if(n===1&&root.clientWidth<600)p.zoom=true;
        render('.cf-title');
      };
      control('assist')?.addEventListener('change', e => {
        assist = e.currentTarget.checked;
        api.sound();
        p.marks = false;
        p.details = false;
        render('assist');
      });
      on('more', () => step(1));
      on('back', () => step(p.step - 1));
      on('zoom', () => { p.zoom = !p.zoom; press('zoom', p.zoom); draw(); });
      on('mark', () => { p.marks = !p.marks; p.outline = false; turn(p.yaw===-90?-90:90); });
      on('overlay', () => { p.outline = !p.outline; p.marks = false; turn(p.yaw===-90?-90:90); });
      const showHint = announce => {
        if (!assist && (p.hint === 'A' || p.hint === 'few')) {
          feedback(t('「ずっと前」に注目。迷ったら上の［目印とヒントを表示］を使おう。','Check “well past” again. For help, turn on Show guides and hints above.'),announce);
          return;
        }
        feedback(p.hint === 'A'
          ? t('Aは少しだけ前です。「ずっと前」と合うでしょうか。Aをもう一度押すと外せます。','A’s nose is close to the dotted line. Does that match “well past”? Select A again to remove it.')
          : p.hint === 'few' ? t('その案は合っています。同じ長さの赤い横線がもう1つあります。','One more sketch fits. Compare how far each nose extends past the dotted line.')
          : p.hint === 'empty' ? t('顔かその下の文字を押して、証言に合う案を選んでください。','Choose the sketches that fit before checking.') : '', announce);
      };
      if (p.step === 1) {
        const update=()=>{
          for(const canvas of canvases){
            const id=canvas.dataset.print,chosen=p.selected.has(id);
            press(id,chosen);canvas.closest('figure').classList.toggle('cf-selected',chosen);
          }
          const selection=ids.filter(id=>p.selected.has(id)).join(t('・',', '));
          find('.cf-current').textContent=selection?t('選択中　','Selected · ')+selection+t('　もう一度押すと外れます。',' · Press again to remove.'):t('顔か、その下の文字を押して選択（複数可）','Tap faces or letters to select one or more.');
        };
        const toggle=id=>{
          if(!p.selected.delete(id))p.selected.add(id);
          p.hint='';
          const box=find('.cf-hint');
          const height=box.getBoundingClientRect().height;
          if(height)box.style.minHeight=height+'px';
          update();showHint();
        };
        update();showHint();
        for(const id of ids) on(id,()=>toggle(id));
        // An ordinary tap selects the thumbnail. Horizontal movement only turns the faces.
        on('check', () => {
          const fits=id=>sketches[id].nose===4;
          if(ids.every(id=>p.selected.has(id)===fits(id)))return step(2);
          p.hint=p.selected.has('A')?'A':p.selected.size?'few':'empty';
          turn(p.yaw===-90?-90:90);showHint(true);
        });
      }
      on('create', () => step(3));
      if (p.step === 3) {
        const progress = () => {
          control('studio').disabled = !p.adjusted;
          find('[data-print="D"]').closest('figure').querySelector('figcaption').textContent = p.adjusted ? 'D ✓' : 'D';
          find('.cf-handoff').hidden=!p.adjusted;
          if(p.adjusted){
            find('.cf-title').textContent=t('案Dが完成。次は右耳の記録へ','Sketch D is ready. Next, the right ear.');
            guideText(t('次は窓口係の席から見てみよう。','Next, check what the clerk could see.'));
          }
          find('.cf-draft').textContent = p.adjusted
            ? t('あごの形はあなたが補ったものです。','You supplied the shape of the chin.')
            : t('正解の位置はありません。好きな位置に動かしてください。','There is no correct position. Choose one to try.');
        };
        progress();
        find('.cf-chin input').addEventListener('input', e => {
          const chin = Number(e.target.value);
          if (p.chin === chin) return;
          p.chin = chin;
          if (!p.adjusted) {
            p.adjusted = true;
            control('tab0').querySelector('span').outerHTML = doneMark;
            progress();
          }
          draw();
        });
      }
      on('studio', () => api.toStudio(draft(p.chin), {hair: [...first], glasses: [...first], nose: [...second],ear:desk.step===6?accounts[desk.index].ear:undefined},null,p.yaw));
      draw();
    }

    function floorPlan() {
      // The visitor faces down the page. Their right ear is on the left in this view.
      const seat = (x, y, angle, n) => `
        <g transform="translate(${x} ${y})">
          <g transform="rotate(${angle})" fill="#edf1dc" stroke="#143c3b" stroke-width="2">
            <rect x="-21" y="-19" width="42" height="39" rx="10"/>
            <rect x="-21" y="12" width="42" height="8" rx="3"/>
            <path d="M-14 -9 Q0 -31 14 -9" fill="#143c3b"/>
          </g>
          <circle r="15" fill="#143c3b"/>
          <text fill="#fff9e9" y="6">${n}</text>
        </g>`;
      return `<svg class="cf-plan" viewBox="0 0 344 276" role="img" aria-label="${t('上から見た駅。来客は下の席1に向かって立っています。右耳は図の左。席1からは柱の陰。左の席2からは見える位置です。','A pillar stands between the visitor and seat 1 at the counter. Seat 2 is on the visitor’s right.')}">
        <defs>
          <pattern id="cf-tiles" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#f7f2de" stroke="#d1d2bd"/>
          </pattern>
          <pattern id="cf-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
            <rect width="7" height="7" fill="#dcb888"/>
            <path d="M1 0V7" stroke="#743c22" stroke-width="2"/>
          </pattern>
        </defs>
        <rect width="344" height="276" fill="url(#cf-tiles)"/>
        <path d="M0 5H344M0 270H344M7 0V142M337 158V276" stroke="#315653" stroke-width="9"/>
        <path d="M56 73L165 43V101Z" fill="#8ab9a6" fill-opacity=".6"/>
        <path d="M175 231L127 68H223Z" fill="#e6b552" fill-opacity=".48"/>
        <path d="M56 73H155M175 231L192 72" stroke="#2d5a52" stroke-dasharray="5 4" stroke-width="2"/>
        <path d="M175 231L153 72" stroke="#9b4025" stroke-width="2" stroke-dasharray="3 3"/>
        <path d="M172 115V28" stroke="#143c3b" stroke-width="2" opacity=".18"/>
        <g transform="translate(175 73)">
          <rect x="-30" y="-13" width="60" height="24" rx="12" fill="#8b3823"/>
          <circle r="19" fill="#fff2cf" stroke="#143c3b" stroke-width="2"/>
          <path d="M-19 0A19 19 0 1 1 19 0Q0 -10 -19 0" fill="#143c3b"/>
          <path d="M-15 10Q-7 21 -2 12L2 12Q7 21 15 10" fill="none" stroke="#143c3b" stroke-width="2.5"/>
          <path d="M-22 6L-43 38H-52" stroke="#983c22" fill="none" stroke-width="2"/>
          <text x="-86" y="43" font-size="14" fill="#70331f">${t('右耳','Right ear')}</text>
        </g>
        <path d="M133 125H171V162H133Z" fill="url(#cf-stripes)" stroke="#75331f" stroke-width="2.5"/>
        <path d="M174 142H201" stroke="#75331f" stroke-width="1.5"/>
        <g fill="#143c3b">
          <text x="229" y="148">${t('柱','Pillar')}</text>
          <text x="175" y="33">${t('来客','Visitor')}</text>
        </g>
        <rect x="51" y="181" width="276" height="29" rx="3" fill="#143c3b"/>
        <path d="M63 188H114M63 194H114M63 200H114" stroke="#85a395" stroke-width="3"/>
        <text x="231" y="202" fill="#fff9e9">${t('忘れ物窓口','Lost & Found')}</text>
        ${seat(175,238,0,1)}${seat(50,73,90,2)}
      </svg>`;
    }

    function notebook(open, drawing=false) {
      const ticket = (x, y, tilt, n) => `
        <g transform="translate(${x} ${y}) rotate(${tilt})">
          <path d="M0 0H160V18a7 7 0 0 0 0 14V51H0V32A7 7 0 0 0 0 18Z" fill="#bcd9e0" stroke="#1d4860" stroke-width="2"/>
          <text x="62" y="21" fill="#1d4860" font-size="14">${t('海浜鉄道','Coast Rail')}</text>
          <path d="M10 29H109M10 35H67M10 40H86M126 4V47" stroke="#1d4860" stroke-dasharray="3 2"/>
          <text x="143" y="33" font-size="18" fill="#1d4860">${n}</text>
        </g>`;
      return `<svg class="cf-plan" viewBox="0 0 344 276" role="img" aria-label="${open ? t('紺の手帳と、はさんであった青い切符2枚','A navy notebook with two blue tickets')+(drawing?t('。最後のページに青い電車の絵。','. A blue train is drawn on the last page.'):'') : t('紺の手帳','A navy notebook')}">
        <rect width="344" height="276" fill="#e9d6ad"/>
        <path d="M0 91H344M0 177H344M0 264H344" stroke="#b99f70" stroke-width="3"/>
        <g transform="rotate(-9 172 138)">
          <rect x="113" y="46" width="138" height="200" rx="10" fill="#503218" opacity=".25"/>
          <rect x="107" y="36" width="134" height="201" rx="9" fill="#142c3c"/>
          <rect x="113" y="40" width="127" height="192" rx="7" fill="#fff8e8" stroke="#65472d"/>
          <rect x="101" y="31" width="132" height="192" rx="8" fill="#1f4055" stroke="#142d3e" stroke-width="2"/>
          <rect x="108" y="37" width="118" height="179" rx="5" fill="none" stroke="#bba375" stroke-dasharray="2 3"/>
          <path d="M117 32V223" stroke="#102a3c" stroke-width="3"/>
          <text x="170" y="89" font-family="Georgia, serif" font-size="16" letter-spacing="2" fill="#efd29b">NOTES</text>
          <path d="M143 98H195M153 102H185" stroke="#cfb581"/>
          <path d="M145 224V248L151 243L157 248V224" fill="#b63f24"/>
        </g>
        ${open ? ticket(25,100,-12,1) + ticket(55,160,7,tickets) : ''}
        ${drawing?`<g transform="translate(216 117) rotate(9)">
          <rect width="104" height="119" fill="#fffcf3" stroke="#796348" rx="4"/>
          <g stroke="#2d6481" fill="none" stroke-linecap="round" stroke-width="3">
            <path d="M7 95h91M19 89l64-2M20 78l65 1-4-48Q57 20 22 31Z"/>
            <path d="M29 41l18-1 1 19-20-1ZM56 40l18 1 2 17-20 1ZM40 92l-9 16m31-16 11 15M41 18L54 9l15 8-15 9Z"/>
            <circle cx="33" cy="69" r="4"/><circle cx="71" cy="69" r="4"/>
          </g></g>`:''}
      </svg>`;
    }

    function deskHTML() {
      const {step,view,index}=desk;
      const account=accounts[index], match=account.claim===tickets;
      const model=view==='model', seat1=view==='one';
      const accountName=t('席2　ベンチにいた人','Seat 2 · Witness on the bench');
      const earRecord=account.ear==='unknown'
        ? t('未確認。席1では見えず、席2の人は眼鏡の話だけ。「覚えていない」とも「なかった」とも言っていません。','Unconfirmed. Seat 1 had no view. Seat 2 mentioned only glasses. We can’t tell whether they forgot or saw no earring.')
        : account.ear==='no'
        ? t('「耳飾りはなかった」と席2の人がはっきり話しました。','The witness in seat 2 explicitly said there was no earring.')
        : t('席2の人は「小さな金色の輪」があったと話しました。','The witness in seat 2 reported a small gold hoop.');
      const claim=account.claim===1?t('「青い切符を1枚、はさんでいます」','“I tucked one blue ticket inside.”'):t('「青い切符を2枚、はさんでいます」','“I tucked two blue tickets inside.”');
      const sceneName=step<4?t('閉駅後　右耳の記録','After closing · The right ear'):t('翌朝　忘れ物窓口','Next morning · Lost & Found');
      const title=[
        t('右耳の欄を埋められる？','Can we fill in the earring entry?'),
        t('席1では柱が視界をさえぎる','A pillar blocks part of the view'),
        model?t('右耳の位置を確かめよう','Locate the right ear'):t('柱の陰に右耳が隠れた','The pillar hides the right ear'),
        t('耳飾りについて何と記録する？','What can you record about an earring?'),
        t('手帳を見せる前に、何を聞く？','What will you ask before showing the notebook?'),
        t('返事と手帳の中身は合う？','Does the reply match the contents?'),
        match?t('色も枚数も一致。最後の手がかりは？','Both match. One last clue…'):t('枚数が違う。返却は保留','Different counts. Hold the notebook.')
      ][step];
      let story='',evidence='',task='',action='',scene;
      if(step===0){
        story=desk.replay?t('別の展開です。今度はベンチの人の話が変わります。','An alternate telling. The witness on the bench gives a different account.')
          :t('紺の手帳を探していた人が明日また来ます。駅の忘れ物係として、似顔絵に添えるメモを仕上げましょう。','A passenger will return tomorrow for a navy notebook. Finish the note that goes with the sketch at Lost & Found.');
        evidence=note(t('引き継ぎメモ　残り1項目','Handover · One blank'),t('本人の右耳に耳飾りはあった？','Did the passenger wear an earring on the right?'));
        task=t('図は真上から見たところです。まず席1の窓口係の目で見てみよう。','This is a view from above. First take the clerk’s seat.');
        scene=floorPlan();
        action=button('seat1',t('席1から見る →','Look from seat 1 →'),'primary')+
          (desk.replay?button('skipSeat',t('席2の新しい証言へ','Skip to the new account')):'');
      }else if(step===1){
        story=t('窓口係と来客の間には太い柱が立っています。向かい合うと、本人の右耳は画面の左側です。','A pillar stands between the clerk and the passenger. Facing the passenger, their right ear is on your left.');
        task=t('柱を外した模型で、本人の右耳を探そう。','Find the right ear on a model without the pillar.');
        action=button('model',t('模型で右耳を見る →','Find the right ear →'),'primary');
      }else if(step===2){
        story=model?t('点線の輪は耳の位置を示す目印です。模型は見えないところも補って作っています。','The dashed circle marks the ear. The model fills in details hidden from the clerk.')
          :t('柱で初めから右耳が見えませんでした。「見たけれど覚えていない」場合と区別して記録しましょう。','The clerk never saw the right ear. That’s different from seeing it and forgetting the details.');
        task=model?t('席1に戻り、右耳が柱に隠れるか確かめよう。','Return to seat 1 to see if the pillar hides that ear.'):t('席2の人が実際に話した言葉を確かめよう。','Read what the person in seat 2 actually said.');
        action=model?button('seat1',t('席1に戻って比べる →','Compare with seat 1 →'),'primary'):
          button('seat2',t('席2の人の話を聞く →','Read the seat 2 account →'),'primary')+button('model',t('模型をもう一度見る','See the model again'));
      }else if(step===3){
        evidence=note(accountName,t(...account.quote));
        task=t('席1では右耳は柱の陰。席2の人が話したことだけをもとに、1つ選ぼう。','The pillar blocked seat 1. Choose one entry based only on the words from seat 2.');
        action=`<div class="cf-choices" role="group" aria-label="${title}">
          ${button('yes',t('耳飾りがあった','Wore an earring'))}
          ${button('no',t('耳飾りはなかった','No earring'))}
          ${button('unknown',t('未確認のままにする','Leave unconfirmed'))}</div>${message}`;
      }else if(step===4){
        evidence=note(t('✓ 右耳の記録　正解','✓ Correct entry · Right ear'),earRecord);
        story=t('「昨日の手帳、届いていますか？」と、似顔絵にそっくりな人が窓口へ。顔が似ているだけでは渡せません。','“Did my notebook turn up?” Someone who resembles the sketch is at the counter. A resemblance alone is not enough.');
        task=t('返事を手帳の実物と照らし合わせられる質問を1つ選ぼう。','Pick the question that lets you check a detail about the notebook.');
        action=button('hair',t('「きのうの髪型は？」','“What was your hairstyle yesterday?”'))+
          button('inside',t('「手帳に何をはさんでいましたか？」','“What did you tuck inside?”'))+message;
      }else if(step===5){
        story=t('髪型よりも、表紙の外からは分からない中身が手がかりになります。返事を聞いてから手帳を開きました。','The contents are hidden by the cover. You hear the reply before opening the notebook.');
        evidence=note(t('来客の返事','Passenger’s reply'),claim);
        task=t('絵の切符と返事を見比べて、1つ選ぼう。','Compare the tickets with the reply. Choose one.');
        action=button('matches',t('色も枚数も合う','Both color and count match'))+
          button('differs',t('色は同じ、枚数が違う','Same color, different count'))+message;
      }else{
        story=match?t('正解。青い切符が2枚。でも、それだけでは持ち主と決められません。「娘が最後のページに電車を描いたんです」。めくると、そこには青い電車が。','Correct. Both blue tickets match, but that alone cannot prove ownership. “My daughter drew a train on the last page,” the visitor adds. There it is, in blue pencil.')
          :t('正解。来客は1枚、手帳には2枚。話と中身が食い違います。もう一度確認するまで手帳を預かります。','Correct. The visitor said one, but there are two tickets. Keep the notebook until the discrepancy is resolved.');
        evidence=`<div class="cf-summary">
          <strong>${t('引き継ぎメモ　記入完了','Handover complete')}</strong>
          ${profile.adjusted?`<p>${t('横顔　鼻先は証言、あごは作り手の仮置き。','Profile · The nose came from the witness. The chin was a guess.')}</p>`:''}
          ${profile.adjusted?`<p class="fine">${t('［案Dを作業台へ］から人物帳に保存すると、右耳の証言も残ります。耳飾りは模型には付きません。','Open D in studio and save to the album to keep the ear account. Earrings are not drawn.')}</p>`:''}
          <p>${t('右耳　','Right ear · ')}${earRecord}</p>
          <p>${match?t('手帳　切符と絵が一致。係に伝え、返却の手続きへ。','Notebook · Tickets and drawing match. Refer to the clerk for return checks.'):t('手帳　枚数が違うため、返却を保留。','Notebook · Counts differ. Put the return on hold.')}</p></div>`;
        task=t('似顔絵だけなら、何案まで絞れたかな？　次は証言を1つずつ重ねて確かめよう。','How many sketches would still fit? Try the statements one at a time.');
        action=button('experiment',t('03 証言を重ねる →','03 Combine clues →'),'primary')+
          (profile.adjusted?button('sendD',t('案Dを作業台へ','Open D in studio')):'')+button('again',t('別の証言で試す →','Try another account →'))+
          button('other',profile.adjusted?t('横顔の案Dを見直す','Review sketch D'):t('01 横顔を比べる','01 Compare faces'));
      }
      if(step>=4){
        scene=notebook(step>=5,step===6&&match);
      }else if(step>0){
        const desc=model?t('右耳の位置を確かめる模型。耳飾りは省略。','Model of the ear position. Earrings omitted.'):
          seat1?t('柱の陰で本人の右耳は見えません。','The pillar blocks the right ear.'):
          t('席2から右耳の位置は見えます。耳飾りは模型では省略しています。','Seat 2 has a clear view of the right ear. Earrings omitted in all models.');
        const caption=model?t('位置を確かめる模型','Position model'):seat1?t('席1　窓口係の視界','Seat 1 · Clerk’s view'):t('席2　ベンチからの視界','Seat 2 · Bench view');
        scene=`<div class="cf-window ${model?'cf-model cf-drag':'cf-station'}">
          <canvas width="456" height="456" role="img" aria-label="${desc}"></canvas>
          ${!model&&seat1?`<div class="cf-pillar"><span>${t('柱','Pillar')}</span></div>`:''}
          <b class="cf-badge">${caption}</b></div>
          <p class="cf-disclaimer">${t('視界を示す模型です。耳飾りはどの図でも省いています。','Model of the view. Earrings are omitted in every view.')}</p>
          ${model?controls(desk,false):''}
          ${step===3?`<div class="cf-views" role="group" aria-label="${t('視点を選ぶ','Viewpoint')}">
            ${button('seat1',t('席1','Seat 1'),'',seat1)}
            ${button('seat2',t('席2','Seat 2'),'',view==='two')}
            ${button('model',t('模型','Model'),'',model)}
          </div>`:''}`;
      }
      return `<div class="cf-notes">
          ${heading(sceneName,step+1+(step>2||step===2&&seat1?1:0),8,title,story)}
          ${evidence}${task?instruction(task):''}</div>
        <div class="cf-stage cf-desk">${scene}</div>
        <div class="cf-actions">
          <div class="${step>=3&&step<=5?'cf-decision':'cf-task'}">${action}</div>
          ${step?button('back',t('← ひとつ戻る','← Back'),'cf-back'):''}</div>`;
    }

    function bindDesk() {
      const d=desk,account=accounts[d.index];
      const open=(step,view,focus='.cf-title')=>{
        d.step=step;d.view=view;d.hint='';
        if(view==='model')d.yaw=90;
        render(focus);
      };
      const review=d.step===3;
      on('seat1',()=>open(d.step||1,'one',review?'seat1':'.cf-title'));
      on('seat2',()=>open(3,'two',review?'seat2':'.cf-title'));
      on('skipSeat',()=>{d.skipped=true;open(3,'two')});
      on('model',()=>open(review?3:2,'model',review?'model':'.cf-title'));
      const showHint=announce=>{
        if(!d.hint)return;
        const retry=t('もう一度。','Try again. ');
        const hint=d.hint==='hair'?t('髪型を知っていても、手帳がその人のものかは分かりません。表紙から見えないことを聞こう。','A hairstyle tells you nothing about the notebook. Ask about something hidden by the cover.')
          :d.step===5?t('切符を1枚ずつ数え、返事の枚数と比べよう。','Count the tickets and compare with the number in the reply.')
          :account.ear==='unknown'?t('「眼鏡のつる」は耳にかかる部分です。耳飾りについて話した言葉はありますか？','The arm holds the glasses in place. Did the witness actually mention an earring?')
          :account.ear==='no'?t('今回は「ありませんでした」とはっきり話しています。言葉どおりに記録しよう。','The witness explicitly said there was no earring. Record those words.')
          :t('席2の人が話した「小さな金色の輪」は何でしょう。模型では耳飾りを省いています。','What was the small gold hoop? The model leaves out earrings.');
        feedback(retry+hint,announce);
      };
      showHint();
      for(const choice of ['yes','no','unknown'])on(choice,()=>{
        if(choice===account.ear){d.reviewView=d.view;return open(4,'book')}
        d.hint=choice;showHint(true);
      });
      on('hair',()=>{d.hint='hair';showHint(true)});
      on('inside',()=>open(5,'book'));
      for(const choice of ['matches','differs'])on(choice,()=>{
        if((choice==='matches')===(account.claim===tickets))return open(6,'book');
        d.hint=choice;showHint(true);
      });
      on('sendD',sendD);
      on('again',()=>{
        desk=freshDesk((d.index+1)%accounts.length,true);
        render('.cf-title');
      });
      on('back',()=>{
        if(d.step===2&&d.view==='one')return open(2,'model');
        if(d.step===3&&d.skipped){d.skipped=false;return open(0,'map')}
        open(d.step-1,['map','one','one',d.reviewView,'book','book'][d.step-1]);
      });
      if (d.step === 0 || d.step >= 4) return;
      const model = d.view === 'model';
      const canvas = find('canvas');
      const draw = () => {
        const yaw = model ? d.yaw : d.view === 'two' ? 90 : 0;
        const {points} = Forge3D.draw(canvas, draft(profile.adjusted ? profile.chin : 0), {yaw});
        if (!model) return;
        const marked = yaw >= 0 || yaw === -180;
        const caption = yaw === 0 ? t('画面左の輪が本人の右耳','Right ear circled on your left')
          : marked ? t('点線の輪が本人の右耳','Right ear circled')
          : t('右耳を見るには［本人の右耳］','Select Right ear to see it');
        find('.cf-badge').textContent = caption;
        canvas.setAttribute('aria-label', caption + t('。耳飾りは省略。',' · Earrings omitted.'));
        if (marked) {
          const ctx = canvas.getContext('2d');
          ctx.save();
          ctx.strokeStyle = '#943219';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          ctx.arc(points.earR[0], points.earR[1], 38, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      };
      if (model) bindControls(d, draw);
      draw();
    }

    render();
  }
  window.ForgeCases = {mount};
})();
