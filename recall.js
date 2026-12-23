// A short exercise with fictional faces. Nothing survives a page reload.
(() => {
  'use strict';

  const studioChoices = key => {
    const [, , ja, en] = ForgeModel.fields[key];
    return ja.map((label, i) => [label, en[i]]);
  };
  const features = {
    hair: {
      name: ['髪型', 'Hair'],
      choices: studioChoices('hair')
    },
    glasses: {
      name: ['眼鏡', 'Glasses'],
      choices: studioChoices('glasses')
    },
    beard: {
      name: ['ひげ', 'Facial hair'],
      choices: [['なし', 'None'], ['口ひげ', 'Mustache'], ['あごひげ', 'Chin beard'], ['無精ひげ', 'Stubble'], ['濃い無精ひげ', 'Heavy stubble']]
    },
    mark: {
      name: ['ほお', 'Cheeks'],
      choices: [['なし', 'None'], ['右にほくろ', 'Mole on right'], ['左にほくろ', 'Mole on left'], ['左に小傷', 'Scar on left']]
    }
  };
  // Keep the original exercise labels, including an explicit distinction from deferring.
  features.hair.choices[1] = ['髪なし', 'Bald'];
  const profile = { yaw: -90, fit: .83 };
  const keys = Object.keys(features);
  const unsure = {
    forgot: ['覚えていない', 'I don’t remember'],
    unseen: ['見なかった', 'I didn’t look']
  };
  // Self-reports are for this round only. Studio ratings have a separate scale.
  const levels = {
    unrated: ['未指定', 'Unrated'],
    high: ['自信あり', 'Confident'],
    low: ['自信なし', 'Unsure']
  };
  let confidence;
  let root, api, t, timer, frame;
  let stage = 'ready';
  let markGuide=false;
  let face, fromAlbum, answers, current, deadline, yaw, zoom, variation;

  function el(tag, cls, ...parts) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.append(...parts);
    return node;
  }

  function button(text, handler, cls = '') {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', () => {
      api.sound();
      handler();
    });
    return node;
  }

  function portrait(params, size, label, view = {}) {
    const canvas = el('canvas');
    canvas.width = canvas.height = size;
    if (label) {
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', label);
    } else {
      canvas.setAttribute('aria-hidden', 'true');
    }
    window.Forge3D.draw(canvas, params, view);
    return canvas;
  }

  const name = key => t(...features[key].name);
  const choice = (key, answer) => t(...(features[key].choices[answer] || unsure[answer]));
  const known = key => Number.isInteger(answers[key]);
  const sides = () => t('左右は本人から見た向き。正面では、画面の左が本人の右です。',
    'Use the person’s right and left. When they face you, their right is on your left.');

  function heading(title, number) {
    const h = el('h2', 'rec-title', title);
    h.tabIndex = -1;
    return el('div', 'rec-heading', el('span', 'rec-index', number), h);
  }

  function newFace() {
    const next = api.practiceFace();
    if (face && keys.every(key => next[key] === face[key])) {
      next.hair = (next.hair + 1) % features.hair.choices.length;
    }
    return next;
  }

  function practice(params) {
    start(false, params);
  }

  function start(timed, saved = null) {
    fromAlbum = saved !== null;
    face = fromAlbum ? { ...saved } : newFace();
    answers = {};
    confidence = {};
    current = 0;
    markGuide=false;
    yaw = variation = 0;
    zoom = 1;
    deadline = timed ? Infinity : null;
    show('observe');
  }

  function ready() {
    const samples = [
      { hair: 2, tone: 2, glasses: 1, mark: 1 },
      { hair: 0, beard: 1, mark: 3 },
      { hair: 3, tone: 1, glasses: 2, brows: 2 }
    ];
    const strip = el('div', 'rec-negatives', ...samples.map(params =>
      el('div', 'rec-print', portrait(params, 224))));
    const art = el('div', 'rec-art', strip, el('span', 'rec-stamp', t('見本', 'SAMPLE')));
    art.setAttribute('aria-hidden', 'true');

    const copy = el('div', 'rec-intro',
      heading(t('一度見た顔を思い出せる？', 'Can you recall a face after one look?'), t('記憶に挑戦', 'MEMORY')),
      el('p', '', t('架空の人物を見て、顔が隠れたら髪型・眼鏡・ひげ・ほおのほくろや傷を選びます。そばかすやしみは数えません。最後に、2つの顔を回して見比べましょう。',
        'Study a fictional face. Once it disappears, pick the hair, glasses, facial hair and any mole or scar on a cheek. Ignore freckles and skin spots. Then turn the two faces together.')),
      el('div', 'rec-actions',
        button(t('5秒で挑戦', 'Start 5-second challenge'), () => start(true), 'primary'),
        button(t('自分のペースで練習', 'Practice at your own pace'), () => start(false))),
      el('p', 'rec-note', t('練習では、顔を隠すタイミングを自分で決められます。',
        'In practice, you decide when to hide the face.')));
    const summary = api.filterSummary();
    if (summary) copy.append(el('p','rec-note',t('作業台で選んだ条件　','Studio filters · ')+summary));
    root.append(el('div', 'rec-paper rec-entry', art, copy));
  }

  function observe() {
    const timed = deadline !== null;
    const time = el('span', 'rec-time');
    time.setAttribute('role', 'timer');
    const meter = el('progress');
    meter.max = meter.value = 5;
    meter.setAttribute('aria-hidden', 'true');
    const details = el('div', 'rec-watch-info',
      heading(fromAlbum ? t('人物帳の顔を覚えよう', 'Study this face from your album')
        : t('この顔を覚えよう', 'Study this face'), '01 / 03'),
      el('p', '', t('髪型、眼鏡、ひげ、ほおのほくろや傷に注目。そばかすやしみは数えません。', 'Look at the hair, glasses, facial hair and any mole or scar on the cheeks. Ignore freckles and skin spots.')));
    if (timed) details.append(el('div', 'rec-clock', meter, time));
    details.append(button(t('顔を隠して答える', 'Hide face and answer'), () => show('answer'), 'primary'));
    // A ponytail or bun can be hidden from the front. Give every round the same two views.
    root.append(el('div', 'rec-paper rec-watch',
      el('div', 'rec-photo', portrait(face, 512, t('お題の顔', 'Original face')),
        portrait(face, 256, t('お題の横顔', 'Original profile'), profile)), details));
    if (!timed) return;
    // The five seconds begin after both views are drawn. Remounting never restarts them.
    if (deadline === Infinity) deadline = performance.now() + 5000;
    function tick() {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        show('answer', root.contains(document.activeElement));
        return;
      }
      time.textContent = Math.ceil(remaining / 1000) + t(' 秒', ' s');
      meter.value = remaining / 1000;
      timer = setTimeout(tick, Math.min(remaining, api.motion ? 80 : 500));
    }
    tick();
  }

  // Unspecified parts are always illustrative, never silently scored as “none”.
  // They cycle independently of the original, even when a stand-in happens to match.
  function model() {
    // Keep all other features, including any newer studio controls, unchanged.
    const params = { ...face };
    for (const key of keys) {
      if (!known(key)) params[key] = variation % features[key].choices.length;
      else params[key] = answers[key];
    }
    return params;
  }

  function pending() {
    return keys.filter(key => !known(key));
  }

  function list(keys) {
    return keys.map(name).join(t('・', ', '));
  }

  function option(key, value) {
    const input = el('input');
    input.type = 'radio';
    input.name = 'rec-' + key;
    input.value = String(value);
    input.checked = answers[key] === value;
    const label = el('label', 'rec-option', input);
    if (Number.isInteger(value)) {
      // Examples are fixed. They never receive the target's features or the answers.
      let example;
      if (key === 'hair') {
        // The studio sheet avoids keeping a timed face visible while rendering twelve heads.
        const count = features.hair.choices.length;
        example = el('span', 'rec-cut');
        example.setAttribute('aria-hidden', 'true');
        example.style.backgroundSize = (count * 100) + '% 100%';
        example.style.backgroundPosition = (value * 100 / (count - 1)) + '% 0';
      } else {
        const sample={tone:2,hair:0,hairColor:0,glasses:0,beard:0,mark:0,[key]:value};
        example=portrait(sample,key==='mark'||key==='beard'?448:224);
      }
      label.append(el('span', 'rec-sample rec-' + key, example));
    }
    label.append(el('span', 'rec-option-name', choice(key, value)));
    input.addEventListener('change', () => {
      answers[key] = value;
      delete confidence[key];
      api.sound();
      updateAnswer();
    });
    return label;
  }

  function confidencePicker(key) {
    const title = el('legend', '', t(name(key) + 'の回答への自信（任意）', name(key) + ' · Confidence (optional)'));
    const choices = el('div', 'rec-levels');
    for (const [level, label] of Object.entries(levels)) {
      const input = el('input');
      input.type = 'radio';
      input.name = 'rec-confidence';
      input.value = level;
      input.addEventListener('change', () => {
        confidence[key] = level;
        api.sound();
        updateAnswer();
      });
      choices.append(el('label', 'rec-option', input, el('span', '', t(...label))));
    }
    return el('fieldset', 'rec-confidence', title, choices);
  }

  function updateAnswer() {
    const memo=root.querySelector('.rec-answer-list');
    memo.replaceChildren(...keys.map(part=>{
      const row=el('div','',el('dt','',name(part)),el('dd','',part in answers?choice(part,answers[part]):'—'));
      if (known(part) && confidence[part] && confidence[part] !== 'unrated') {
        row.lastChild.append(el('span', 'rec-note', t(...levels[confidence[part]])));
      }
      if(part===keys[current])row.className='active-part';
      return row;
    }));
    root.querySelector('.rec-preview p').textContent=t('回答 ','Answered ')+Object.keys(answers).length+' / 4';
    const key = keys[current];
    const picker = root.querySelector('.rec-confidence');
    picker.hidden = !known(key);
    picker.disabled = !known(key);
    const jump=root.querySelector('.rec-skip');
    if(jump)jump.textContent=known(key)?t('自信を選ぶ ↓','Rate confidence ↓'):t('保留の選択肢へ ↓','Skip to open answers ↓');
    for (const input of picker.querySelectorAll('input')) {
      input.checked = known(key) && input.value === (confidence[key] || 'unrated');
    }
    const active = root.querySelector('.rec-track [aria-current]');
    active.dataset.filled = String(key in answers);
    if (key in answers) active.setAttribute('aria-label', name(key) + ' · ' + choice(key, answers[key]));
    root.querySelector('.rec-next').disabled = !(key in answers);
    const next = nextQuestion();
    root.querySelector('.rec-next').textContent = next < 0
      ? t('答え合わせ', 'Compare faces')
      : t('次は' + name(keys[next]) + 'へ', 'Next · ' + name(keys[next]));
  }

  function nextQuestion() {
    const missing = keys.findIndex((key, index) => index !== current && !(key in answers));
    if (missing === -1) return -1;
    const later = keys.findIndex((key, index) => index > current && !(key in answers));
    return later < 0 ? missing : later;
  }

  function choose(index) {
    current = index;
    show('answer');
  }

  function answer() {
    const key = keys[current];
    const track = el('div', 'rec-track', ...keys.map((part, index) => {
      const node = button(name(part), () => choose(index));
      if (part === key) node.setAttribute('aria-current', 'step');
      node.dataset.filled = String(part in answers);
      if (part in answers) node.setAttribute('aria-label', name(part) + ' · ' + choice(part, answers[part]));
      return node;
    }));
    const questions = {
      hair: ['どんな髪型でしたか？', 'What did their hair look like?'],
      glasses: ['眼鏡はどのタイプでしたか？', 'Which glasses, if any, did they wear?'],
      beard: ['ひげは生えていましたか？', 'Did they have facial hair?'],
      mark: ['ほおにほくろや傷がありましたか？', 'Was there a mole or a scar on a cheek?']
    };
    const title = el('legend', '', t(...questions[key]));
    const options = el('fieldset', 'rec-options', title);
    if (key === 'mark') {
      const hint = el('p', 'rec-note', t('そばかすやしみは数えません。','Ignore freckles and skin spots. ')+sides());
      hint.id = 'rec-sides';
      options.setAttribute('aria-describedby', hint.id);
      options.append(hint);
    }
    const samples = el('div', 'rec-samples', ...features[key].choices.map((_, i) => option(key, i)));
    if(key==='hair'||key==='mark'||key==='beard'){
      const zoom=button(t('選択肢を拡大','Enlarge examples'),()=>{
        const large=samples.classList.toggle('large-samples');
        zoom.setAttribute('aria-pressed',String(large));
        zoom.textContent=large?t('元の大きさに戻す','Restore size'):t('選択肢を拡大','Enlarge examples');
      }, 'rec-magnify');
      zoom.setAttribute('aria-pressed','false');
      if (key === 'hair') {
        const skip = button(t('保留の選択肢へ ↓','Skip to open answers ↓'), () => {
          const area=known(key)?root.querySelector('.rec-confidence'):options.querySelector('.rec-unsure');
          const first=area.querySelector('input:checked')||area.querySelector('input');
          first.focus({preventScroll:true});
          area.scrollIntoView({block:'center'});
        },'rec-skip');
        options.append(el('div','rec-tools',skip,zoom));
      } else options.append(zoom);
    }
    options.append(samples, el('div', 'rec-unsure', ...Object.keys(unsure).map(value => option(key, value))));
    const next = button('', () => {
      const index = nextQuestion();
      if (index < 0) show('compare');
      else choose(index);
    }, 'primary rec-next');
    const caption = el('p');
    caption.setAttribute('aria-live', 'polite');
    const preview = el('section','rec-preview rec-notebook',
      el('strong','',t('回答メモ','Your answers')),el('dl','rec-answer-list'),caption,
      el('span','rec-note',t('答え合わせで、選んだ顔をお題と並べます。','Compare the face you built with the original after all four questions.')));
    const desk = el('div', 'rec-desk',
      heading(t('記憶から組み立てよう', 'Rebuild from memory'), '02 / 03'),
      track, el('p','rec-note',t('下の顔は選択肢の見本です。答えを選ぶと、自信も記録できます。思い出せないときは保留できます。','The examples below illustrate the choices. You can rate your confidence after choosing an answer or leave the question open.')),
      options, confidencePicker(key), el('div', 'rec-actions', next,
        button(t('中断して最初へ', 'End round'), () => show('ready'))),
      el('p', 'rec-note', key==='hair'
        ? t('「髪なし」は髪がなかったと覚えているときに選びます。','Choose “Bald” only if you remember the person had no hair.')
        : t('「なし」は、ついていなかったと覚えているときに選びます。',
            'Choose “None” only if you remember it was absent.')));
    root.append(el('div', 'rec-paper rec-build', desk, preview));
    updateAnswer();
  }

  function status(key) {
    if (!known(key)) return 'open';
    return answers[key] === face[key] ? 'match' : 'diff';
  }

  function confidenceReport() {
    const report = el('section', 'rec-report',
      el('h3', '', t('今回の自信別正答率', 'Accuracy by confidence this round')));
    for (const level of ['high', 'low']) {
      const rated = keys.filter(key => known(key) && confidence[key] === level);
      const matches = rated.filter(key => status(key) === 'match');
      const misses = rated.filter(key => status(key) === 'diff');
      const score = rated.length
        ? Math.round(100 * matches.length / rated.length) + '% (' + matches.length + '/' + rated.length + ')'
        : t('対象なし', 'No answers');
      const group = el('div', 'rec-' + level,
        el('p', 'rec-score', el('strong', '', t(...levels[level])), el('span', '', score)));
      if (rated.length===1) group.append(el('p','rec-note',t('この割合は1問分です。','This percentage is for one answer.')));
      if (matches.length) group.append(el('p', '', t('一致　', 'Matched · ') + list(matches)));
      if (misses.length) group.append(el('p', 'rec-misses', t('不一致　', 'Missed · ') + list(misses)));
      report.append(group);
    }
    const unrated = keys.filter(key => known(key) && (!confidence[key] || confidence[key] === 'unrated'));
    if (unrated.length) report.append(el('p', '', t('未指定　', 'Unrated · ') + list(unrated)));
    if (pending().length) report.append(el('p', '', t('保留　', 'Open · ') + list(pending())));
    report.append(el('p', 'rec-note',
      t('割合は一致数÷回答数です。未指定と保留は除きます。今回の4問だけで記憶力は判断できません。今回の自信は作業台には移りません。保留した部位には「覚えていない」「見なかった」の区別が残ります。',
        'Each rate divides matches by rated answers in that group. These four questions cannot measure memory ability. Unrated and open answers are excluded. Your confidence choices stay here. In Studio, only skipped details are marked as forgotten or unseen.')));
    return report;
  }

  function ledger() {
    const table = el('table', 'rec-ledger');
    const labels = [t('特徴', 'Part'), t('お題', 'Original'), t('あなたの回答', 'Your answer'), t('結果', 'Result')];
    table.append(el('thead', '', el('tr', '', ...labels.map(label => el('th', '', label)))));
    const rows = el('tbody');
    const results = {
      match: t('一致', 'Match'),
      diff: t('違い', 'Differs'),
      open: t('保留', 'Open')
    };
    for (const key of keys) {
      const result = status(key);
      const label = el('th', '', name(key));
      label.scope = 'row';
      rows.append(el('tr', 'rec-' + result, label, el('td', '', choice(key, face[key])),
        el('td', '', choice(key, answers[key])), el('td', '', results[result])));
    }
    table.append(rows);
    return table;
  }

  // Mark the pixels the model actually drew, including after rotating either way.
  function markLocation(canvas,params){
    if(!markGuide||!params.mark)return;
    const plain=el('canvas');
    const side=canvas.width;
    plain.width=plain.height=side;
    window.Forge3D.draw(plain,{...params,mark:0},{yaw,zoom});
    const ctx=canvas.getContext('2d'),a=ctx.getImageData(0,0,side,side).data;
    const b=plain.getContext('2d').getImageData(0,0,side,side).data;
    let left=side,top=side,right=-1,bottom=-1;
    for(let i=0;i<a.length;i+=4){
      if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<18)continue;
      const x=i/4%side,y=Math.floor(i/4/side);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<0)return;
    ctx.save();ctx.beginPath();
    ctx.arc((left+right)/2,(top+bottom)/2,Math.max(15,Math.hypot(right-left,bottom-top)/2+9),0,Math.PI*2);
    ctx.strokeStyle='#231910';ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle='#ffe27e';ctx.lineWidth=3;ctx.stroke();ctx.restore();
  }

  function rotate(angle) {
    yaw = Math.round(Math.min(180, Math.max(-180, angle)));
    const range = root.querySelector('.rec-turn input');
    range.value = String(yaw);
    range.setAttribute('aria-valuetext', yaw + '°');
    root.querySelector('.rec-angle').textContent = yaw + '°';
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const [a, b] = root.querySelectorAll('.rec-pair canvas');
      window.Forge3D.draw(a, face, { yaw, zoom });
      const draft=model();
      window.Forge3D.draw(b, draft, { yaw, zoom });
      markLocation(a,face);markLocation(b,draft);
    });
  }

  function controls() {
    const range = el('input');
    range.type = 'range';
    range.min = '-180';
    range.max = '180';
    range.value = String(yaw);
    range.setAttribute('aria-label', t('2つの顔を一緒に回す', 'Turn both faces'));
    range.setAttribute('aria-valuetext', yaw + '°');
    range.addEventListener('input', () => rotate(Number(range.value)));
    const enlarge = button(t('拡大', 'Zoom in'), () => {
      zoom = zoom === 1 ? 1.4 : 1;
      enlarge.setAttribute('aria-pressed', String(zoom !== 1));
      rotate(yaw);
    });
    enlarge.setAttribute('aria-pressed', String(zoom !== 1));
    const ring=button(t('ほくろ・傷を囲む','Circle mole or scar'),()=>{
      markGuide=!markGuide;
      ring.setAttribute('aria-pressed',String(markGuide));
      rotate(markGuide?0:yaw);
    });
    ring.setAttribute('aria-pressed',String(markGuide));
    return el('div', 'rec-controls',
      el('p','fine',t('［ほくろ・傷を囲む］で正面に戻り、追加した印だけを囲みます。そばかすやしみには丸が付きません。','Circle mole or scar returns to the front and highlights only the added mark. Freckles and spots stay unmarked.')),
      el('div', 'rec-turn', range, el('span', 'rec-angle', yaw + '°')),
      el('div', 'rec-tools',
        button('−45°', () => rotate(yaw - 45)),
        button(t('正面', 'Front'), () => rotate(0)),
        button('+45°', () => rotate(yaw + 45)),
        enlarge),ring);
  }

  function draggable(canvas) {
    let start;
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      start = { x: event.clientX, yaw, id: event.pointerId };
    });
    canvas.addEventListener('pointermove', event => {
      if (!start || start.id !== event.pointerId) return;
      rotate(start.yaw + (event.clientX - start.x) * 180 / canvas.clientWidth);
    });
    canvas.addEventListener('lostpointercapture', () => { start = null; });
  }

  function comparison() {
    const missing = pending();
    const pair = el('div', 'rec-pair');
    const left = t('お題', 'Original');
    const right = missing.length ? t('再現（仮置きあり）', 'Yours + stand-ins') : t('あなたの再現', 'Your version');
    for (const [params, label] of [[face, left], [model(), right]]) {
      const canvas = portrait(params, 384, label);
      draggable(canvas);
      pair.append(el('figure', '', el('figcaption', '', label), el('div', 'rec-photo', canvas)));
    }
    const viewer = el('div', 'rec-viewer', pair, controls(),
      el('p', 'rec-note', t('顔を左右にドラッグするか、スライダーで一緒に回せます。',
        'Drag either face sideways or use the slider to turn both.')));
    const record = el('div', 'rec-record', ledger(), el('p', 'rec-note', sides()), confidenceReport());
    if (missing.length) {
      const details = el('p', 'rec-assumed');
      details.setAttribute('aria-live', 'polite');
      function describe() {
        const placed = model();
        details.textContent = t('仮置き　', 'Stand-ins · ') +
          missing.map(key => name(key) + ' (' + choice(key, placed[key]) + ')').join(t('、', ', '));
      }
      describe();
      record.prepend(el('div', 'rec-experiment',
        el('strong', '', t('答えは同じでも、顔は変わる？', 'Same answers, different face?')),
        el('p', '', t('保留したところは仮置きです。偶然お題と同じになることもあります。そこだけを替えてみましょう。',
          'Stand-ins can match the original by chance. Try changing just the parts you left open.')),
        button(t('仮のパーツを替える', 'Swap stand-ins'), () => {
          variation++;
          describe();
          rotate(yaw);
          const bounds=pair.getBoundingClientRect();
          if(bounds.top<0||bounds.bottom>innerHeight){
            pair.scrollIntoView({block:'start',behavior:'instant'});
          }
        }), details));
    } else {
      const differing = keys.filter(key => status(key) === 'diff');
      record.append(el('p', 'rec-insight', differing.length
        ? t('違ったのは' + list(differing) + '。どの向きからなら違いが見つけやすいですか？',
          'Take another look at ' + list(differing) + '. Which angle makes the differences easiest to see?')
        : t('4か所とも一致しました。横を向けて、正面からは見えにくい部分を探してみましょう。',
          'All four parts match. Turn the faces and look for a detail that is hard to see from the front.')));
    }
    const actions = el('div', 'rec-actions');
    const timed=deadline!==null;
    const repeatRound=()=>fromAlbum?practice(face):start(timed);
    if (fromAlbum) {
      actions.append(
        button(t('同じ顔でもう一度', 'Try the same face again'), repeatRound, 'primary'),
        button(t('別の顔で挑戦', 'Try another face'), () => show('ready')));
    } else {
      actions.append(
        button(timed?t('別の顔で5秒に再挑戦','Another 5-second round'):t('別の顔で時間なしで練習','Another untimed round'),repeatRound,'primary rec-repeat'),
        button(t('時間を選び直す','Choose a time limit'), () => show('ready')));

    }
    actions.append(button(t('再現した顔を作業台へ', 'Open yours in studio'),
      () => api.toStudio(model(), null, { ...answers }, undefined,
        Object.fromEntries(keys.filter(known).map(key=>[key,face[key]])))));
    record.append(el('p', 'rec-note', t('答えた4か所以外はお題と同じです。作業台には、再現した顔を仮置きも含めて渡します。',
      'Only the four parts you were asked about can differ. The studio gets your version, including any stand-ins.')), actions);
    const resultHead=heading(t('2つの顔を見比べよう', 'Compare the faces'), '03 / 03');
    record.tabIndex=-1;
    resultHead.append(button(t('正誤と自信を確認 ↓','Answers & confidence ↓'),()=>{
      record.focus({preventScroll:true});
      record.scrollIntoView({block:'start',behavior:'instant'});
    },'rec-to-report'));
    const retry=button(t('もう一度','Try again'),repeatRound,'rec-quick-retry');
    resultHead.append(el('div','rec-shortcuts',resultHead.querySelector('.rec-to-report'),retry));
    root.append(el('div', 'rec-paper rec-results',resultHead, viewer, record));
    if (yaw || zoom !== 1 || markGuide) rotate(yaw);
  }

  function show(next, focus = true) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    stage = next;
    if (stage === 'observe' && deadline !== null && deadline <= performance.now()) stage = 'answer';
    root.replaceChildren();
    ({ ready, observe, answer, compare: comparison })[stage]();
    if (focus) {
      if (stage === 'answer') {
        // Focusing a radio does not select it. Return to the saved choice when revisiting.
        const input = root.querySelector('.rec-options input:checked') || root.querySelector('.rec-options input');
        input.focus({ preventScroll: true });
        root.querySelector('.rec-track').scrollIntoView({ block: 'start', behavior: 'instant' });
        input.closest('label').scrollIntoView({ block: 'nearest', behavior: 'instant' });
      } else {
        root.querySelector('.rec-title').focus({ preventScroll: true });
        root.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      const prints = root.querySelector('.rec-samples, .rec-pair');
      if (prints && api.motion) {
        prints.animate([{ transform: 'translateY(5px)', opacity: .6 }, { transform: 'none', opacity: 1 }], 160);
      }
    }
  }

  function leave() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    root = null;
  }

  function mount(container, context) {
    leave();
    root = container;
    api = context;
    t = api.t;
    root.classList.add('recall');
    show(stage, false);
  }

  window.ForgeRecall = { mount, leave, practice };
})();
