/* Source details for each still portrait are in SOURCES.md.
   Hand-placed marks use a 360-unit square, in the order of photo.js.
   Hair, facial details, age and colour are illustrative editor choices. */
window.ForgeHeritage=(()=>{
  'use strict';
  const set=[
    {"id":"0104_1","box":[510,80,14,398],"names":["渋沢栄一","Eiichi Shibusawa"],"tip":["左の頬は影の中です。輪郭の位置をどこまで読み取れますか。","Look for the cheek edge in the shadow on the left."],"points":[144,164,215,168,75,204,261,204,150,221,209,221,136,262,203,266,106,297,222,297,167,315],"settings":{"tone":1,"age":4,"hair":4,"hairGrey":5,"browGrey":2,"texture":1,"aperture":-1,"lid":2,"wrinkles":4,"chin":1,"brows":1,"sagging":3}},
    {"id":"0292_11","box":[990,105,2,620],"names":["津田梅子","Umeko Tsuda"],"tip":["口角とあごの丸みに注目して、目印を合わせてみましょう。","Check the corners of the mouth and the roundness of the chin."],"points":[143,201,216,203,89,231,257,231,157,251,202,251,145,281,214,280,111,306,234,306,176,332],"settings":{"tone":1,"age":3,"hair":11,"hairGrey":3,"aperture":0,"texture":2,"lid":2,"smile":1,"brows":-2,"lipTint":1,"nose":-1,"tip":1,"chin":-1,"lips":1}},
    {"id":"0259_1","box":[485,65,12,360],"names":["北里柴三郎","Shibasaburō Kitasato"],"tip":["眼鏡の中心と瞳の位置は同じでしょうか。影で見えにくい点は仮置きです。","Do the pupils line up with the centers of the round lenses? Shadowed points are estimates."],"points":[125,177,194,177,81,210,272,210,139,218,179,219,134,252,190,253,107,274,239,274,166,305],"settings":{"tone":1,"age":4,"hair":1,"glasses":1,"aperture":-1,"lid":1,"brows":-1,"browGrey":3,"texture":1,"sagging":3}},
    {"id":"0185_7","box":[500,44,24,397],"names":["福沢諭吉","Yukichi Fukuzawa"],"tip":["少し右を向いています。左右の頬の見え方を比べましょう。","Notice how turning slightly to the right affects the visible width of each cheek."],"points":[163,179,236,179,100,214,267,211,181,235,229,234,165,273,228,269,131,299,246,299,198,329],"settings":{"tone":1,"age":3,"hair":5,"hairGrey":7,"lid":2,"browTilt":0,"texture":1,"bridge":1,"nose":1}},
    {"id":"0315_1","box":[590,164,55,320],"names":["樋口一葉","Ichiyō Higuchi"],"tip":["目の間隔と口の幅を比べて、正面の形を見てみましょう。","Compare the distance between the pupils with the width of the mouth."],"points":[143,185,213,186,118,207,260,207,158,236,194,236,149,261,204,261,137,284,235,284,181,314],"settings":{"tone":1,"age":0,"hair":11,"hairGrey":1,"lid":2,"brows":-2,"texture":2,"browTilt":1,"lips":1,"nose":-1,"chin":-1,"aperture":2,"lipTint":1,"tip":1}},
    {"id":"0312_1","box":[555,70,8,404],"names":["野口英世","Hideyo Noguchi"],"tip":["口ひげの下で、唇がどこまで続いているか見てみましょう。","Trace the corners of the mouth under the mustache."],"points":[143,196,218,187,104,227,277,222,159,244,201,241,148,273,203,269,127,293,248,293,184,325],"settings":{"tone":1,"age":2,"hair":0,"beard":1,"hairGrey":1,"beardGrey":1,"brows":2,"lid":0,"bridge":1,"texture":1}},
    {"id":"0307_3","box":[240,44,22,158],"names":["夏目漱石","Sōseki Natsume"],"tip":["口ひげの両端と口角は、どれくらい離れていますか。","How far does the mustache extend past each corner of the mouth?"],"points":[134,183,205,182,100,215,272,215,144,238,190,235,140,277,195,277,119,298,233,298,174,323],"settings":{"tone":1,"age":2,"hair":5,"hairGrey":1,"beard":1,"beardGrey":1,"brows":1,"browTilt":1,"lid":2,"texture":1,"bridge":1},"pack":"japan","reading":"なつめそうせき"},
    {"id":"0347_1","box":[235,43,7,179],"names":["与謝野晶子","Akiko Yosano"],"tip":["左右の瞳を結ぶ線と、口角を結ぶ線の傾きを比べましょう。","Compare the slope of the line between the pupils with the line between the mouth corners."],"points":[139,181,214,189,99,209,255,215,148,240,193,245,144,272,194,274,130,295,224,295,177,321],"settings":{"tone":1,"age":0,"hair":7,"hairGrey":1,"brows":-2,"lid":2,"texture":2,"lipTint":1,"lips":1,"aperture":1},"pack":"japan","reading":"よさのあきこ"},
    {"id":"0316_1","box":[178,47,48,87],"names":["土方歳三","Toshizō Hijikata"],"tip":["あごの下に濃い影があります。あごと影の境目を探してみましょう。","Look for the edge of the chin where it meets the dark shadow below."],"points":[130,188,198,184,103,218,264,214,147,244,187,241,136,271,200,270,132,295,230,295,178,319],"settings":{"tone":1,"age":0,"hair":5,"hairGrey":1,"brows":2,"browTilt":1,"aperture":-1,"texture":1,"bridge":1,"lid":2},"pack":"japan","reading":"ひじかたとしぞう"},
    {"id":"0380_2","box":[240,27,9,179],"names":["平塚らいてう","Raichō Hiratsuka"],"tip":["画面右の頬は影に隠れています。明るい側と比べて輪郭をたどりましょう。","The cheek on the right is in shadow. Compare it with the brighter side to trace the outline."],"points":[126,177,200,182,95,206,250,214,139,239,183,240,126,269,189,270,116,295,215,295,158,322],"settings":{"tone":1,"age":0,"hair":11,"hairGrey":1,"brows":-1,"lid":0,"texture":2,"lipTint":1,"lips":1,"aperture":2},"pack":"japan","reading":"ひらつからいちょう"},
    {"id":"0012_1","box":[240,51,8,133],"names":["伊藤博文","Hirobumi Itō"],"tip":["白いひげであごの下端が見えません。あごの目印は仮置きです。","The white beard hides the bottom of the chin. The jaw and chin guides are estimates."],"points":[157,135,230,136,103,179,263,179,164,183,219,184,163,223,218,224,124,264,240,264,185,295],"settings":{"tone":1,"age":4,"hair":4,"hairGrey":5,"browGrey":3,"beard":2,"beardGrey":5,"lid":2,"texture":1,"wrinkles":3,"sagging":3,"aperture":-1},"pack":"japan","reading":"いとうひろぶみ"},
    {"id":"6452_1","box":[223,55,0,111],"names":["人見絹枝","Kinue Hitomi"],"tip":["画面左の目は眉の下の影と重なっています。瞳の中心はどこでしょうか。","The eye on the left blends into the shadow under the brow. Where is the center of the pupil?"],"points":[128,187,200,189,100,212,261,215,141,240,181,243,133,271,195,274,128,296,223,296,176,318],"settings":{"tone":1,"age":0,"hair":6,"hairGrey":1,"brows":1,"browTilt":0,"lid":2,"texture":2,"chin":-1,"nose":-1},"pack":"japan","reading":"ひとみきぬえ"},
    {"id":"us-lincoln","box":[478,4,6,446],"names":["エイブラハム・リンカーン","Abraham Lincoln"],"tip":["ひげの端より少し上にあごの下端を仮置きしました。口元からの距離を見てみましょう。","The chin guide sits above the end of the beard. Check its distance from the mouth."],"points":[141,176,212,171,99,205,252,205,155,222,197,221,140,257,211,255,125,288,228,288,173,316],"settings":{"tone":5,"age":3,"hair":5,"hairGrey":2,"beard":2,"beardGrey":2,"brows":2,"lid":2,"aperture":-1,"texture":1,"nose":2,"bridge":2,"tip":-1,"ear":2,"wrinkles":4,"sagging":3,"chin":1},"pack":"us","url":"https://www.loc.gov/pictures/item/2013649738/","credit":["米国議会図書館","Library of Congress"]},
    {"id":"us-tubman","box":[653,241,61,156],"names":["ハリエット・タブマン","Harriet Tubman"],"tip":["右の頬が影に入っています。頬からあごにかけて、どこで輪郭が細くなりますか。","The cheek on the right is in shadow. Where does the outline start to taper toward the chin?"],"points":[141,184,229,193,78,220,285,230,141,237,207,240,143,281,212,284,105,304,235,310,171,335],"settings":{"tone":7,"age":3,"hair":11,"hairGrey":2,"texture":0,"brows":1,"lid":0,"aperture":1,"bridge":-1,"lips":2,"wrinkles":2,"sagging":2},"pack":"us","url":"https://www.loc.gov/item/2018645051/","credit":["スミソニアン／米国議会図書館","Smithsonian / Library of Congress"]},
    {"id":"us-edison","box":[421,63,67,292],"names":["トーマス・エジソン","Thomas Edison"],"tip":["明るい左の頬と暗い右の頬で、耳の付け根と頬の境目を探しましょう。","Find where each cheek meets the ear. Compare the bright left side with the shaded right side."],"points":[151,188,229,189,98,230,267,230,160,241,206,242,147,282,218,283,114,310,242,310,178,337],"settings":{"tone":0,"age":2,"hair":5,"hairGrey":4,"browGrey":2,"texture":2,"brows":1,"lid":2,"nose":1,"bridge":1,"wrinkles":2,"chin":1},"pack":"us","url":"https://www.loc.gov/pictures/item/89714702/","credit":["米国議会図書館","Library of Congress"]},
    {"id":"us-anthony","box":[801,315,98,274],"names":["スーザン・B・アンソニー","Susan B. Anthony"],"tip":["左のレンズに影がかかっています。眼鏡のふちとまぶたを見分けて、瞳の位置を確かめましょう。","The lens on the left is in shadow. Distinguish the rim from the eyelid to locate the pupil."],"points":[127,178,214,172,82,225,280,222,149,228,195,224,129,281,218,272,105,305,252,305,176,337],"settings":{"tone":0,"age":4,"hair":11,"hairGrey":5,"browGrey":4,"glasses":1,"texture":1,"brows":-2,"aperture":-1,"lid":2,"nose":2,"wrinkles":4,"sagging":4,"lips":-1},"pack":"us","url":"https://www.loc.gov/pictures/item/2001704086/","credit":["米国議会図書館","Library of Congress"]},
    {"id":"us-twain","box":[435,108,137,218],"names":["マーク・トウェイン","Mark Twain"],"tip":["口ひげが唇の両端を隠しています。口角の仮の位置と、ひげの幅を比べましょう。","The mustache hides both corners of the mouth. Compare the estimated width of the mouth with the width of the mustache."],"points":[148,195,218,194,115,222,261,222,157,250,201,247,152,281,209,279,134,299,244,299,181,321],"settings":{"tone":5,"age":0,"hair":9,"hairGrey":1,"beard":1,"beardGrey":1,"brows":2,"lid":2,"aperture":-1,"texture":0,"nose":1,"bridge":1,"tip":-1,"chin":1},"pack":"us","url":"https://www.loc.gov/pictures/item/2004678589/","credit":["米国議会図書館","Library of Congress"]},
    {"id":"us-barton","box":[444,98,85,254],"names":["クララ・バートン","Clara Barton"],"tip":["口角のすぐ外側にもしわがあります。上下の唇が合わさる線を両端までたどりましょう。","There are creases just beyond the corners of the mouth. Trace the line where the lips meet to find both ends."],"points":[139,180,233,179,76,222,282,222,158,238,219,237,136,276,235,275,105,305,253,305,182,338],"settings":{"tone":0,"age":4,"hair":6,"hairGrey":2,"texture":1,"brows":-1,"aperture":-1,"lid":0,"wrinkles":4,"sagging":3,"lips":-1},"pack":"us","url":"https://www.loc.gov/pictures/item/2005693027/","credit":["米国議会図書館","Library of Congress"]},
    {"id":"world-curie","box":[500,0,90,500],"names":["マリー・キュリー","Marie Curie"],"tip":["画面右の頬に影が差しています。耳との境目を探してみましょう。","Look for the edge of the cheek in the shadow just before the ear on the right."],"points":[102,170,191,168,59,205,268,204,115,230,175,229,101,274,180,270,97,299,219,298,145,322],"settings":{"tone":4,"age":3,"hair":11,"hairGrey":3,"iris":4,"brows":1,"aperture":1,"lid":0,"texture":1,"wrinkles":3,"sagging":2,"bridge":1},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Marie_Curie_-_Henri_Manuel.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]},
    {"id":"world-mahler","box":[500,120,5,298],"names":["グスタフ・マーラー","Gustav Mahler"],"tip":["眼鏡の縁をたどり、左右の瞳を結ぶ線と傾きを比べましょう。","Compare the tilt of the glasses with the line between the pupils."],"points":[163,186,222,179,120,226,251,217,167,230,205,224,165,259,219,247,143,278,236,273,188,302],"settings":{"tone":5,"age":2,"hair":9,"hairGrey":2,"lid":2,"texture":1,"glasses":5,"bridge":2,"nose":2,"aperture":-1,"lips":-1},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Photo_of_Gustav_Mahler_by_Moritz_N%C3%A4hr_01a.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]},
    {"id":"world-nightingale","box":[500,185,24,120],"names":["フローレンス・ナイチンゲール","Florence Nightingale"],"tip":["白い布の内側で、頬からあごへ続く線をたどりましょう。","Follow the line from cheek to chin inside the white headdress."],"points":[155,185,231,193,113,217,281,227,168,237,213,242,157,264,218,271,132,290,247,296,191,320],"settings":{"tone":5,"age":2,"hair":6,"hairColor":1,"hairGrey":1,"lid":2,"texture":2,"brows":-1,"aperture":-1,"bridge":1},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Florence_Nightingale_by_Henry_Hering%2C_1858.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]},
    {"id":"world-bernhardt","box":[500,152,120,180],"names":["サラ・ベルナール","Sarah Bernhardt"],"tip":["頭が傾いています。左右の瞳と口角をそれぞれ結ぶと、どんな傾きになりますか。","Compare the slopes of the lines joining the pupils and the corners of the mouth."],"points":[146,192,224,209,119,219,276,253,146,247,188,257,139,277,191,290,138,309,246,321,165,331],"settings":{"tone":5,"age":1,"hair":8,"hairColor":1,"hairGrey":1,"texture":2,"brows":1,"aperture":2,"lips":1,"lipTint":1,"nose":1},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Sarah_Bernhardt_by_Nadar%2C_2.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]},
    {"id":"world-tchaikovsky","box":[500,51,85,363],"names":["ピョートル・チャイコフスキー","Pyotr Ilyich Tchaikovsky"],"tip":["画面左を向いています。耳を含めずに左右の頬の幅を比べましょう。","The face turns to the left. Compare the visible widths of the cheeks, leaving out the ear."],"points":[147,153,208,155,119,184,261,189,151,195,190,200,133,222,198,230,130,251,236,258,171,280],"settings":{"tone":4,"age":3,"hair":5,"hairGrey":4,"browGrey":3,"beard":2,"beardGrey":4,"texture":1,"lid":2,"iris":3,"bridge":1,"wrinkles":3,"sagging":2},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Tchaikovsky_by_Reutlinger_%28cropped%29.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]},
    {"id":"world-tagore","box":[340,0,0,340],"names":["ラビンドラナート・タゴール","Rabindranath Tagore"],"tip":["ひげに隠れた口角とあごの点は仮置きです。ひげの先とあごの先を区別しましょう。","The mouth corners and chin are estimates. Where might the chin end under the long beard?"],"points":[129,157,190,151,101,188,238,177,138,210,179,207,136,245,183,241,119,267,214,260,162,288],"settings":{"tone":2,"age":4,"hair":8,"hairGrey":5,"brows":2,"browGrey":3,"beard":2,"beardGrey":5,"texture":1,"wrinkles":3,"sagging":3,"bridge":1},"pack":"world","url":"https://commons.wikimedia.org/wiki/File:Rabindranath_Tagore_by_Hugo_Erfurth.jpg","credit":["ウィキメディア・コモンズ","Wikimedia Commons"]}
  ];
  const library='https://www.ndl.go.jp/portrait/';
  const originalCredit=t=>t('出典　国立国会図書館「近代日本人の肖像」','Source · National Diet Library, Japan, Portraits of Modern Japanese Historical Figures');
  const pageSize=6;
  // Data URLs keep the editing canvas readable even when opened from file://.
  // Only fetch packs needed by this page, and decode only the visible portraits.
  const packs={
    first:['heritage','ForgeHeritageImages'],
    japan:['heritage-japan','ForgeHeritageJapan'],
    us:['heritage-us','ForgeHeritageUS'],
    world:['heritage-world','ForgeHeritageWorld']
  };
  const pending=new Map();
  function pictures(key){
    if(pending.has(key))return pending.get(key);
    const [file,name]=packs[key];
    const pack=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      function failed(){script.remove();pending.delete(key);reject(new Error('Local portrait pack unavailable'))}
      script.src='assets/'+file+'.js';
      script.onload=()=>window[name]?resolve(window[name]):failed();
      script.onerror=failed;
      document.head.append(script);
    });
    pending.set(key,pack);
    return pack;
  }
  async function portrait(item){
    const data=await pictures(item.pack||'first');
    if(!data[item.id])throw new Error('Missing portrait');
    const img=new Image();
    img.src=data[item.id];await img.decode();
    const [w,x,y,span]=item.box,scale=img.naturalWidth/w;
    const c=document.createElement('canvas');
    c.width=c.height=720;
    c.getContext('2d').drawImage(img,x*scale,y*scale,span*scale,span*scale,0,0,720,720);
    return c;
  }
  function fold(s){
    return s.normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
      .replace(/[・.\s'’\-]/g,'').replace(/澤/g,'沢').replace(/國/g,'国');
  }
  const japan=item=>!item.pack||item.pack==='japan';
  const regions=[set,set.filter(japan),set.filter(item=>!japan(item))];
  const labels=[['すべて','All'],['日本','Japan'],['海外','World']];
  const localNames=['しぶさわえいいち','つだうめこ','きたさとしばさぶろう','ふくざわゆきち','ひぐちいちよう','のぐちひでよ'];
  const keys=new Map(set.map((item,i)=>[item,[...item.names,item.reading||localNames[i]||'',
    item.names[1].split(' ').reverse().join('')].map(fold)]));
  function open({dialog,modal,t,edit},previous={}){
    let region=previous.region??0,page=previous.page??0,revision=0;
    dialog(t('歴史上の人物の肖像','Historical portraits'),`
      <div class="portraitGallery">
        <div class="portraitFallback">
          <p id="portraitHint">${t('一覧にない人物も、手元の正面写真から編集できる3Dの原型を作れます。','Someone missing? Use a front-facing photo and adjust the guides to build an editable 3D model.')}</p>
          <button id="portraitPhoto" aria-describedby="portraitHint">${t('写真から作る →','Use a photo →')}</button>
        </div>
        <div class="portraitTools">
          <div class="portraitRegions" role="group" aria-label="${t('地域で絞り込む','Filter by region')}">
            ${labels.map((v,i)=>`<button type="button" data-region="${i}" aria-pressed="${i===region}">${t(...v)} <span>${regions[i].length}</span></button>`).join('')}
          </div>
          <input type="search" id="portraitSearch" autocomplete="off" maxlength="80" aria-controls="portraitGrid"
            aria-label="${t('人物名で検索','Search by name')}" placeholder="${t('名前・よみで検索','Search by name')}">
        </div>
        <div class="portraitPages">
          <button id="portraitPrev" aria-controls="portraitGrid">${t('← 前へ','← Prev')}</button>
          <span id="portraitStatus" role="status" aria-atomic="true"></span>
          <button id="portraitNext" aria-controls="portraitGrid">${t('次へ →','Next →')}</button>
        </div>
        <div id="portraitGrid"></div>
        <button id="portraitMore" aria-controls="portraitGrid" hidden></button>
        <footer>
          <p>${t('写真を開くと、その肖像の出典を確認できます。目印と3Dの習作は本ツールで作成しています。','Open a portrait for its source. Montage Forge supplies the framing, guides and 3D studies.')}</p>
          <a href="SOURCES.md" target="_blank" rel="noopener noreferrer">${t('全画像の出典と利用条件','All image credits and terms')} ↗</a>
        </footer>
      </div>`);
    const find=s=>modal.querySelector(s);
    const grid=find('#portraitGrid'),status=find('#portraitStatus'),search=find('#portraitSearch');
    const prev=find('#portraitPrev'),next=find('#portraitNext');
    const filters=[...modal.querySelectorAll('[data-region]')];
    const close=find('#close');
    const more=find('#portraitMore');
    const upload=find('#portraitPhoto');
    upload.onclick=()=>{
      edit(null);
      modal.scrollTop=0;
      find('#photoChoose').focus({preventScroll:true});
    };
    search.value=previous.query||'';
    modal.scrollTop=0;
    close.focus({preventScroll:true});
    function show(returnId){
      const turn=++revision;
      const live=()=>turn===revision&&modal.open&&grid.isConnected;
      const words=search.value.trim().split(/\s+/).map(fold).filter(Boolean);
      const matches=regions[region].filter(item=>words.every(term=>keys.get(item).some(key=>key.includes(term))));
      page=Math.max(0,Math.min(page,Math.ceil(matches.length/pageSize)-1));
      const first=page*pageSize,items=matches.slice(first,first+pageSize);
      const summary=(first+1)+'–'+(first+items.length)+' / '+matches.length+t('人','');
      prev.disabled=!page;
      next.disabled=first+items.length>=matches.length;
      more.hidden=next.disabled;
      const remaining=Math.min(pageSize,matches.length-first-items.length);
      more.textContent=t('次の'+remaining+'人を見る →','Show next '+remaining+' →');
      upload.classList.toggle('primary',!items.length);
      filters.forEach((b,i)=>b.setAttribute('aria-pressed',i===region));
      grid.replaceChildren();
      if(!items.length){
        status.textContent=t('該当なし','No matches');
        const clear=document.createElement('button');
        clear.id='portraitClear';
        clear.textContent=t('絞り込みを解除して全員を見る','Clear filters and show all');
        clear.onclick=()=>{region=page=0;search.value='';show();search.focus()};
        grid.append(clear);
        return;
      }
      status.textContent=summary;
      for(const item of items){
        const title=t(...item.names);
        const b=document.createElement('button'),label=document.createElement('span');
        b.dataset.portrait=item.id;
        b.disabled=true;
        label.textContent=title;
        const placeholder=document.createElement('div');
        placeholder.className='portraitPending';
        placeholder.textContent='…';
        b.append(placeholder,label);
        grid.append(b);
        portrait(item).then(canvas=>{
          if(!live())return;
          canvas.setAttribute('aria-hidden','true');
          placeholder.replaceWith(canvas);
          b.disabled=false;
          b.onclick=()=>{
            if(!live())return;
            const snapshot={region,page,query:search.value,id:item.id};
            edit({title,photo:canvas,coords:item.points,settings:item.settings,
              hint:t(...item.tip),url:item.url||library+'datas/'+parseInt(item.id,10)+'/',
              credit:item.credit?t('出典　','Source · ')+t(...item.credit):originalCredit(t),
              back:()=>open({dialog,modal,t,edit},snapshot)});
          };
          if(item.id===returnId&&document.activeElement===close){
            b.focus({preventScroll:true});
            if(previous.id)b.scrollIntoView({block:'nearest'});
          }
        }).catch(()=>{
          if(!live())return;
          placeholder.textContent=t('画像なし','Unavailable');
          status.textContent=t('画像を開けません。assets フォルダーを確認してください。','Missing image. Check the assets folder.');
        });
      }
    }
    filters.forEach((b,i)=>b.onclick=()=>{region=i;page=0;show()});
    function turnPage(delta){
      page+=delta;show();
      const back=delta<0?prev:next;
      (back.disabled?(delta<0?next:prev):back).focus({preventScroll:true});
      modal.scrollTop=0;
    }
    prev.onclick=()=>turnPage(-1);
    next.onclick=more.onclick=()=>turnPage(1);
    search.oninput=e=>{if(!e.isComposing){page=0;show()}};
    search.oncompositionend=()=>{page=0;show()};
    show(previous.id||set[0].id);
  }
  return Object.freeze({open});
})();
