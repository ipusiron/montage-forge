/* Montage Forge · portrait format 5. Fictional portraits only. No image uploads. */
(function (lib) {
  if (typeof module !== 'undefined' && module.exports) module.exports = lib;
  else window.ForgeModel = lib;
})(function () {
  'use strict';
  const groups = [
    ['輪郭・肌', 'Face', ['skull','age','jaw','chin','height','asym','ear','tone','texture','skinDetail']],
    ['目・眉', 'Eyes', ['eyes','lid','aperture','apertureRight','apertureLeft','iris','brows','browTilt','browGrey']],
    ['鼻・口', 'Nose / lips', ['nose','noseWidth','bridge','tip','mouth','lips','smile','expression']],
    ['髪・ひげ', 'Hair', ['hair','hairColor','hairGrey','beard','beardGrey']],
    ['眼鏡・印', 'Glasses & marks', ['glasses', 'mark']],
    ['化粧','Makeup',['lipTint','blusher','eyeLine','eyeShadow']],
    ['しわ・しみ','Skin details',['wrinkles','sagging','pigmentation','acne']],
    ['歯','Teeth',['teeth','toothColor']]
  ];
  const greyJa=['年齢に連動','なし','少し','半分','多め','全体','まだら'];
  const greyEn=['By age','None','A few','Half','Most','All white','Patchy'];
  // slider: [ja, en, smaller, larger, smallerEn, largerEn]
  // switch: [ja, en, ja options, en options]
  const fields = {
    height:['顔の長さ','Face length','短く','長く','Short','Long'],
    aperture:['両目の開き','Both eyes','細める','開く','Narrow','Open'],
    texture:['肌の質感','Complexion',['自然','陰影','やわらか'],['Natural','Defined','Soft']],
    smile:['口角','Mouth corners','下げる','上げる','Lower','Raise'],
    hairColor:['髪の色','Hair color',['黒','茶','金','灰'],['Dark','Brown','Blond','Grey']],
    jaw:['あごの幅','Jaw width','細く','広く','Narrow','Broad'],
    chin:['あごの出方','Chin depth','奥へ','前へ','Back','Forward'],
    tone:['肌の色','Skin tone',['明るめ','中間','小麦色','濃いめ','淡い色','ベージュ','はちみつ','栗色'],['Light','Medium','Tan','Deep','Fair','Beige','Honey','Chestnut']],
    eyes:['目の間隔','Eye spacing','近く','離す','Closer','Wider'],
    brows:['眉の太さ','Brow thickness','細く','太く','Fine','Thick'],
    nose:['鼻先の出方','Nose depth','奥へ','前へ','Back','Forward'],
    noseWidth:['鼻の幅','Nose width','細く','広く','Narrow','Broad'],
    mouth:['口の幅','Mouth width','狭く','広く','Narrow','Wide'],
    lips:['唇の厚さ','Lip fullness','薄く','厚く','Thin','Full'],
    hair:['髪型','Hairstyle',
      ['短髪','なし','前髪あり','長めの直毛','坊主','オールバック','センター分け','ボブ','長めのウェーブ','カーリー','ポニーテール','お団子'],
      ['Short','None','Bangs','Long straight','Buzz cut','Swept back','Center part','Bob','Long waves','Curls','Ponytail','Bun']],
    beard:['ひげ','Facial hair',['なし','口ひげ','あごひげ','無精ひげ','濃い無精ひげ'],['None','Mustache','Chin beard','Stubble','Heavy stubble']],
    glasses:['眼鏡','Glasses',['なし','丸','角','楕円・金縁','黒の太縁','ふちなし','サングラス'],['None','Round','Square','Gold oval','Thick black','Rimless','Sunglasses']],
    mark:['頬の印','Cheek mark',['なし','右にほくろ','左にほくろ','左に小傷'],['None','Mole · right','Mole · left','Scar · left']],
    skull:['骨格','Face shape',['標準','丸顔','面長','逆三角','四角','頬骨張り'],['Oval','Round','Long','Heart','Square','High cheeks']],
    age:['年齢の表現','Age cues',['成人','若め','壮年','中年','高齢'],['Adult','Younger','Mature','Middle age','Older']],
    asym:['左右のずれ','Asymmetry','左へ','右へ','Left','Right'],
    browTilt:['眉の傾き','Brow angle','眉尻を下げる','上げる','Lower ends','Raise ends'],
    lid:['まぶた','Eyelids',['二重','一重','奥二重'],['Double','Single','Hooded']],
    iris:['瞳の色','Iris',['こげ茶','茶','緑','青','灰'],['Dark brown','Brown','Green','Blue','Grey']],
    ear:['耳の大きさ','Ear size','小さく','大きく','Small','Large'],
    skinDetail:['肌の特徴','Skin detail',['なし','そばかす','ニキビ跡','剃り跡'],['None','Freckles','Acne scars','Shave shadow']],
    expression:['表情','Expression',['普通','微笑み','しかめ面','口を開く'],['Neutral','Smile','Frown','Parted lips']],
    bridge:['鼻筋','Nose bridge','くぼむ','盛り上がる','Concave','Convex'],
    tip:['鼻先の向き','Nose tip','下向き','上向き','Down','Up'],
    hairGrey:['白髪の混じり方','Grey hair',[...greyJa,'こめかみ','前にひと筋'],[...greyEn,'Temples','Front streak']],
    browGrey:['眉の白髪','Grey brows',greyJa,greyEn],
    beardGrey:['ひげの白髪','Grey facial hair',greyJa,greyEn],
    lipTint:['口紅','Lipstick',['なし','薄桃','コーラル','赤','ボルドー'],['None','Peach','Coral','Red','Berry']],
    blusher:['チーク','Blush',['なし','ピーチ','ローズ','ブロンズ'],['None','Peach','Rose','Bronze']],
    eyeLine:['アイライン','Eyeliner',['なし','細め','太め','跳ね上げ'],['None','Fine','Bold','Winged']],
    eyeShadow:['アイシャドウ','Eye shadow',['なし','ブラウン','ローズ','スモーキー'],['None','Brown','Rose','Smoky']],
    wrinkles:['しわ','Wrinkles',['年齢に連動','なし','薄い','くっきり','深い'],['By age','None','Fine','Defined','Deep']],
    sagging:['目の下・頬のたるみ','Under-eye bags and jowls',['年齢に連動','なし','軽め','中程度','強め'],['By age','None','Slight','Medium','Heavy']],
    pigmentation:['しみ','Dark spots',['なし','少し','多め','濃い'],['None','A few','More','Darker']],
    acne:['ニキビ','Acne',['なし','少し','多め','広範囲'],['None','A few','More','Widespread']],
    apertureRight:['右目の調整','Right eye offset','細める','開く','Narrow','Open'],
    apertureLeft:['左目の調整','Left eye offset','細める','開く','Narrow','Open'],
    teeth:['上の前歯の例','Upper incisor preset',['指定なし','少し開く','右が欠けた','左が欠けた','右が1本ない','左が1本ない','すきっ歯'],['No preset','Slight opening','Right chipped','Left chipped','Right missing','Left missing','Gap']],
    toothColor:['歯の色','Tooth color',['自然','白め','黄み','褐色'],['Natural','White','Yellow','Brown']]
  };
  const keys=Object.keys(fields);
  const bounds=k=>fields[k].length===6?[-4,4]:[0,fields[k][2].length-1];
  const copy=o=>JSON.parse(JSON.stringify(o));
  const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
  // Optional details are not independent axes in the confidence generator.
  const years=[28,18,40,55,75];
  const checks={
    ageYears:y=>int(y,5,90),
    templeColor:c=>int(c,0,8)||typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c),
    mouthOpen:n=>int(n,-1,100),
    dental:a=>Array.isArray(a)&&a.length===12&&Array.from(a).every(n=>int(n,0,45)&&n%10<=5)
  };
  const details=Object.keys(checks);
  function value(p,k){
    if(p[k]!==undefined)return p[k];
    if(k==='ageYears')return years[p.age??0];
    if(k==='templeColor')return 0;
    if(k==='mouthOpen')return -1;
    if(k==='dental')return Array(12).fill(0);
  }
  function extras(p){
    const out={};
    for(const k of details)if(p&&Object.hasOwn(p,k))
      out[k]=k==='dental'&&Array.isArray(p[k])?p[k].slice():p[k];
    return out;
  }
  const clean=p=>({...Object.fromEntries(keys.map(k=>[k, p?.[k] ?? 0])),
    ...(p?.spots?.length?{spots:copy(p.spots)}:{}),...extras(p)});
  const spotKeys=['x','y','z','type','size','angle','color','strength'];
  const coordinate=n=>Number.isFinite(n)&&Math.abs(n)<=10;
  function validPath({type,path,x,y,z}){
    if(type!==1||!Array.isArray(path)||!int(path.length,2,80))return false;
    let length=0;
    for(let i=0;i<path.length;i++){
      const point=path[i];
      if(!Array.isArray(point)||point.length!==3||!coordinate(point[0])||!coordinate(point[1])||!coordinate(point[2]))return false;
      if(i){
        const prev=path[i-1];
        const step=Math.hypot(point[0]-prev[0],point[1]-prev[1],point[2]-prev[2]);
        // Allow rounding at the boundary when subtracting decimal coordinates.
        if(step>.16+1e-12)return false;
        length+=step;
      }
    }
    const mid=path[Math.floor(path.length/2)];
    return length>0&&length<=2.5+1e-12&&x===mid[0]&&y===mid[1]&&z===mid[2];
  }
  function validSpot(s){
    if(!s||typeof s!=='object'||Array.isArray(s)||!spotKeys.every(k=>Object.hasOwn(s,k)))return false;
    const drawn=Object.hasOwn(s,'path');
    return Object.keys(s).length===spotKeys.length+Number(drawn)&&coordinate(s.x)&&coordinate(s.y)&&coordinate(s.z)&&
      int(s.type,0,7)&&int(s.size,1,8)&&int(s.angle,-180,180)&&int(s.color,0,4)&&int(s.strength,1,10)&&
      (!drawn||validPath(s));
  }
  // Palette order is independent of the stable shade IDs in v1–v3 portraits.
  const shadeOrder=[4,0,5,1,6,2,7,3];
  const genders=[['指定なし','Any'],['女性','Female'],['男性','Male']];
  // Individual fictional sketches, not population measurements or a classifier.
  // Each tuple overrides shape, lids, hair color, iris, tone, nose depth, chin depth.
  const collections=[
    ['指定なし','Any'],
    ['東アジア系','East Asian',[
      [0,2,0,0,5,0,1],[1,1,0,0,0,-1,-1],[4,1,3,1,1,1,2],[3,0,1,0,4,1,0],
      [2,0,0,0,6,2,-1],[5,2,0,1,5,0,2],[1,1,1,0,0,-2,1],[0,2,0,0,1,2,0]]],
    ['東南アジア系','Southeast Asian',[
      [5,0,0,0,1,1,0],[0,2,1,1,6,0,2],[2,2,3,0,2,2,1],[1,1,0,0,5,-1,1],
      [4,1,0,0,7,1,-1],[3,0,0,1,1,2,1],[5,2,1,0,6,0,0],[2,0,0,1,0,1,-1]]],
    ['南アジア系','South Asian',[
      [1,0,0,0,6,1,-1],[2,2,0,0,5,2,0],[5,0,3,1,7,0,2],[0,0,1,0,2,2,1],
      [4,2,0,0,1,3,1],[1,1,0,0,3,0,0],[2,0,1,2,6,0,-1],[3,2,0,1,2,1,-1]]],
    ['西アジア系','West Asian',[
      [2,0,1,1,5,3,0],[4,2,0,2,1,1,1],[0,2,3,0,6,2,1],[5,0,0,0,0,0,0],
      [1,0,1,1,2,-1,2],[3,2,1,0,5,1,-1],[4,0,0,0,6,1,1],[0,0,0,2,1,2,0]]],
    ['ヨーロッパ系','European',[
      [4,2,1,3,0,0,2],[3,0,2,1,4,2,0],[2,0,3,4,5,3,1],[1,2,0,2,1,0,0],
      [0,0,2,3,4,1,-1],[5,1,1,4,0,1,1],[3,2,0,0,6,2,1],[2,0,1,2,5,-1,0]]],
    ['アフリカ系','African',[
      [0,0,0,0,3,0,1],[5,2,0,1,2,2,0],[1,0,3,0,7,-1,1],[4,0,1,0,6,1,1],
      [3,2,1,1,1,2,0],[2,0,0,0,7,1,-1],[4,1,0,0,2,0,2],[0,2,0,1,3,-1,0]]],
    ['中南米系','Latin American',[
      [3,0,0,1,1,1,1],[5,2,0,0,2,0,-1],[4,0,3,1,0,2,0],[2,1,1,2,7,-1,2],
      [1,0,0,0,5,2,0],[0,2,1,0,6,0,1],[2,0,0,1,3,1,-1],[5,0,1,0,4,1,1]]]
  ];
  const starters=[
    {skull:2,bridge:1,asym:1,hair:0,glasses:1,nose:2,chin:-1,jaw:1,smile:1,aperture:1,height:1},
    {skull:1,lid:1,tip:2,iris:1,hair:2,tone:1,eyes:1,mark:1,brows:-1,lips:1,mouth:1,jaw:1,nose:-1,smile:1,height:-1,aperture:1,hairColor:1,texture:2},
    {skull:4,age:4,ear:2,browTilt:-2,asym:-2,hair:1,tone:2,glasses:2,beard:2,jaw:4,noseWidth:3,eyes:-1,brows:2,chin:2,height:3,texture:1,aperture:-1},
    {skull:5,lid:2,age:2,tip:-1,hair:3,tone:5,brows:0,mark:2,lips:2,chin:1,jaw:-1,noseWidth:2,mouth:2,texture:2,smile:2,aperture:2,height:-1},
    {skull:0,hair:0,hairColor:1,age:2,iris:1,tone:7,beard:1,ear:-1,jaw:2,chin:2,aperture:-1,browTilt:1},
    {skull:3,lid:2,hair:2,tone:4,age:1,eyes:-1,iris:2,hairColor:1,skinDetail:1,chin:-1,nose:1,tip:2,jaw:-2,smile:1},
    {skull:5,tone:6,age:3,iris:1,hair:2,hairColor:3,eyes:2,asym:1,brows:1,jaw:1,bridge:-1,lips:1,nose:1},
    {skull:0,tone:3,age:2,hair:0,glasses:1,eyes:1,brows:-1,browTilt:1,smile:2,noseWidth:1,lips:1,texture:1}
  ].map(clean);
  const femaleSketches=[
    {hair:3,brows:-2,jaw:-2,lips:1,aperture:2,height:0,browTilt:1,noseWidth:-1},
    {hair:2,aperture:2,jaw:-1,browTilt:1,lips:2},
    {hair:3,brows:-1,browTilt:1,jaw:-2,noseWidth:0,ear:0,smile:2,lips:1,aperture:1,height:1},
    {brows:-1,browTilt:1,jaw:-2},
    {hair:3,brows:-2,jaw:0,smile:1,lips:2,aperture:1,tip:1},
    {hair:2,lips:2,jaw:-1,aperture:2,brows:-1},
    {hair:0,brows:-1,browTilt:2,jaw:-2,smile:1,aperture:2,tip:1},
    {hair:3,lips:2,aperture:1,jaw:-1}
  ];
  const maleSketches=[
    {hair:0,brows:1,jaw:3,lips:0,height:0,aperture:0},
    {hair:2,beard:2,jaw:1,brows:2,aperture:1,smile:0},
    {hair:0,brows:2,jaw:1,lips:-1,aperture:-1,height:1},
    {hair:1,jaw:2,brows:1,height:1,smile:0}
  ];
  function sketch(i,{gender=0,collection=0,tone=-1}={}){
    const p={...starters[i]},sample=collections[collection][2]?.[i];
    if(sample)[p.skull,p.lid,p.hairColor,p.iris,p.tone,p.nose,p.chin]=sample;
    // Paired drawings. Filters select a starting sketch, not restrictions on subsequent edits.
    const female=gender===1 || (!gender && i%2===1);
    if(female){
      Object.assign(p,femaleSketches[i],{beard:0});
    }else if(i%2===1){
      Object.assign(p,maleSketches[(i-1)/2]);
    }
    if(tone>=0)p.tone=tone;
    return p;
  }
  const startingFaces=filters=>starters.map((_,i)=>sketch(i,filters));
  const presets=startingFaces();
  // Retain the original sketch weights and include each new style in both pools.
  const moreHair=fields.hair[2].map((_,id)=>id).slice(4);
  const femaleHair=[0,2,3,3,...moreHair],maleHair=[0,0,1,2,3,...moreHair];
  function variation(i,filters,rnd){
    const gender=filters.gender||1+Math.floor(rnd()*2);
    const p=sketch(i,{...filters,gender});
    const pick=n=>Math.floor(rnd()*n);
    for(const k of keys)if(fields[k].length===6)
      p[k]=Math.max(-4,Math.min(4,p[k]+pick(4)-pick(4)));
    const female=gender===1;
    p.age=pick(5);
    const styles=female?femaleHair:maleHair;
    p.hair=styles[pick(styles.length)];
    p.beard=female?0:[0,0,0,0,1,2,3,4][pick(8)];
    if(female&&pick(2)){
      p.lipTint=1+pick(4);p.blusher=pick(3);p.eyeLine=pick(4);p.eyeShadow=pick(4);
    }
    if(p.hair!==1&&pick(6)===0)p.hairGrey=pick(2)?6:7;
    if(p.age>=3&&pick(3)===0)p.browGrey=pick(2)?2:6;
    if(p.beard&&pick(4)===0)p.beardGrey=pick(2)?3:6;
    p.skinDetail=pick(female?3:4);
    p.glasses=pick(3)?0:1+pick(6);p.mark=pick(4);p.texture=pick(3);
    p.apertureRight=pick(4)?0:pick(5)-2;
    p.apertureLeft=pick(4)?0:pick(5)-2;
    if(!pick(6))p.pigmentation=1+pick(2);
    if(!pick(9))p.acne=1+pick(2);
    p.expression=pick(3)?0:pick(4);
    if(!filters.collection){p.hairColor=pick(4);p.iris=pick(5)}
    return p;
  }
  // Draw without replacement. A fixed tone is independent of the chosen sketch.
  function generator(rnd=Math.random){
    let bag=[],previous=-1,priorTone=-1,priorCollection=-1;
    return (filters={})=>{
      const collection=filters.collection||0;
      if(!bag.length||priorCollection!==collection){
        bag=starters.map((_,i)=>i);
        priorCollection=collection;
      }
      const choices=bag.filter(i=>i!==previous&&sketch(i,{collection}).tone!==priorTone);
      const pool=choices.length?choices:bag;
      const i=pool[Math.floor(rnd()*pool.length)];
      bag.splice(bag.indexOf(i),1);
      previous=i;
      const p=variation(i,filters,rnd);
      priorTone=p.tone;
      return p;
    };
  }
  function random(rnd=Math.random,filters={}){return variation(Math.floor(rnd()*starters.length),filters,rnd)}
  function valid(p) {
    return p && typeof p==='object' && !Array.isArray(p) && keys.every(k=>{
      const [a,b]=bounds(k);
      return Number.isInteger(p[k]) && p[k]>=a && p[k]<=b;
    }) && Object.keys(p).every(k=>keys.includes(k)||k==='spots'||Object.hasOwn(checks,k)&&checks[k](p[k])) &&
      (p.spots===undefined || Array.isArray(p.spots)&&p.spots.length<=12&&Array.from(p.spots).every(validSpot));
  }
  function changed(a,b){
    // Report age only once. Old portraits retain the original age-group label.
    const customAge=[a,b].some(p=>value(p,'ageYears')!==years[p.age??0]);
    const diff=keys.filter(k=>a[k]!==b[k]&&!(customAge&&k==='age'));
    const markFields=[...spotKeys,'path'];
    if(JSON.stringify(a.spots||[],markFields)!==JSON.stringify(b.spots||[],markFields))diff.push('spots');
    if(customAge&&value(a,'ageYears')!==value(b,'ageYears'))diff.push('ageYears');
    for(const k of ['templeColor','mouthOpen'])if(value(a,k)!==value(b,k))diff.push(k);
    if(a.dental||b.dental){
      const left=value(a,'dental'),right=value(b,'dental');
      if(left.some((n,i)=>n!==right[i]))diff.push('dental');
    }
    return diff;
  }
  function syncAge(p,original){
    if(p.age!==original.age&&original.ageYears!==undefined)p.ageYears=years[p.age];
    return p;
  }
  // A rating is an observation about a feature, never a probability of a match.
  // Unrated regions stay fixed. The manually placed marks are distinct from the cheek exercise.
  const regions={
    face:['skull','height','jaw','chin','asym'],skin:['tone','texture','skinDetail','age'],
    ear:['ear'],eyes:['eyes','aperture','lid','iris','apertureRight','apertureLeft'],brows:['brows','browTilt','browGrey'],
    nose:['nose','noseWidth','bridge','tip'],mouth:['mouth','lips','smile','expression'],
    hair:['hair','hairColor','hairGrey'],beard:['beard','beardGrey'],glasses:['glasses'],mark:['mark'],
    makeup:['lipTint','blusher','eyeLine','eyeShadow'],
    ageing:['wrinkles','sagging'],blemishes:['pigmentation','acne'],teeth:['teeth','toothColor']
  };
  const witnessField=(d,k)=>d.source==='case' && ['hair','glasses','nose'].includes(k);
  function uncertainGroups(d){
    return Object.entries(regions).filter(([region])=>d.confidence?.[region]>=2)
      .map(([,fields])=>fields.filter(k=>!witnessField(d,k)&&!(k==='hairGrey'&&d.params.hair===1&&witnessField(d,'hair'))));
  }
  function vary(d,rnd=Math.random){
    const next=clean(d.params);
    for(const k of uncertainGroups(d).flat()){
      if((k==='hairGrey'&&next.hair===1)||(k==='beardGrey'&&!next.beard)||(k==='toothColor'&&!next.teeth))continue;
      const [lo,hi]=bounds(k),span=hi-lo;
      next[k]=lo+(d.params[k]-lo+1+Math.floor(rnd()*span))%(span+1);
    }
    return syncAge(next,d.params);
  }
  function interleave(rows){
    const out=[];
    for(let i=0;rows.some(row=>i<row.length);i++)
      for(const row of rows)if(i<row.length)out.push(row[i]);
    return out;
  }
  // Scale random words to the whole BigInt range, with a spare word for rounding.
  function randomIndex(size,rnd){
    let n=0n,scale=1n;
    while(scale<(size<<32n)){
      n=(n<<32n)+BigInt(Math.floor(rnd()*2**32));
      scale<<=32n;
    }
    return n*size/scale;
  }
  function variants(d){
    const original=clean(d.params);
    // Each field is one mixed-radix digit. Digit 0 keeps the current value.
    // Hair color also shades eyebrows, even when the hairstyle is "None".
    const variable=interleave(uncertainGroups(d));
    function orderFor(key){
      const [lo,hi]=bounds(key);
      const order=key==='tone'?shadeOrder:Array.from({length:hi-lo+1},(_,i)=>lo+i);
      const distance=v=>Math.abs(order.indexOf(v)-order.indexOf(original[key]));
      return [...order].sort((a,b)=>distance(a)-distance(b));
    }
    // An absent feature has only one state, regardless of its dormant color.
    const dependents={hair:'hairGrey',beard:'beardGrey',teeth:'toothColor'};
    const axes=[];
    for(const key of variable){
      if(key==='beardGrey'||key==='toothColor'||(key==='hairGrey'&&variable.includes('hair')))continue;
      const shade=dependents[key];
      const values=[];
      for(const value of orderFor(key)){
        if(!shade){values.push({[key]:value});continue}
        const absent=key==='hair'?value===1:value===0;
        for(const color of absent?[original[shade]]:orderFor(shade))
          values.push({[key]:value,[shade]:color});
      }
      axes.push({values,radix:BigInt(values.length)});
    }
    // Promote all single changes, cycling through regions before repeating a field.
    // The flattened rows are already in numerical order, so we can skip those
    // codes later without enumerating the product or walking earlier pages.
    let place=1n;
    const rows=axes.map(({values,radix})=>{
      const codes=[],subtle=[];
      values.forEach((patch,i)=>{
        if(i&&Object.keys(patch).filter(k=>patch[k]!==original[k]).length===1){
          const shapeChanged=['hair','beard','teeth'].some(k=>k in patch&&patch[k]!==original[k]);
          (shapeChanged?codes:subtle).push(BigInt(i)*place);
        }
      });
      place*=radix;
      return codes.concat(subtle);
    });
    const total=place-1n,first=interleave(rows),skip=rows.flat().sort((a,b)=>a<b?-1:a>b?1:0);
    function at(index){
      if(typeof index!=='bigint'||index<0n||index>=total)throw RangeError('Invalid variant index');
      let code=first[index];
      if(code===undefined){
        code=index-BigInt(first.length)+1n;
        for(const single of skip){
          if(single>code)break;
          code++;
        }
      }
      const p=clean(original);
      for(const {values,radix} of axes){
        Object.assign(p,values[Number(code%radix)]);
        code/=radix;
      }
      return syncAge(p,original);
    }
    function sample(limit,rnd=Math.random){
      if(!Number.isSafeInteger(limit)||limit<0)throw RangeError('Invalid sample size');
      // Partial Fisher-Yates. Only the swapped indices occupy space.
      const swaps=new Map(),out=[];
      let remaining=total;
      while(remaining>0n&&out.length<limit){
        const i=randomIndex(remaining,rnd);
        out.push(at(swaps.get(i)??i));
        remaining--;
        swaps.set(i,swaps.get(remaining)??remaining);
      }
      return out;
    }
    // Use the exact same axes for the explanation and for enumeration.
    const factors=axes.map(({values,radix})=>({fields:Object.keys(values[0]),count:radix}));
    return {keys:variable,total,at,sample,factors};
  }
  const recallKeys=['hair','glasses','beard','mark'];
  function design(p=presets[0],source='studio',answers,observed) {
    const confidence={};
    if(source==='memory')for(const k of recallKeys){
      if(answers?.[k]==='forgot')confidence[k]=3;
      if(answers?.[k]==='unseen')confidence[k]=4;
    }
    return {params:clean(p),base:clean(p),source,confidence,...(source==='memory'&&answers?{answers:copy(answers)}:{}),
      ...(source==='memory'&&observed?{observed:copy(observed)}:{})};
  }
  function provenance(d,k) {
    if(witnessField(d,k))
      return d.params[k]===d.base[k]?'witness':'edited';
    if(d.source==='memory' && recallKeys.includes(k) && d.answers){
      const v=d.answers[k];
      return Number.isInteger(v)?(d.params[k]===v?'memory':'edited'):v;
    }
    return 'draft';
  }
  const textOK=(s,max)=>typeof s==='string' && s.length<=max && !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s);
  // The last fitting method is independent of the original account. Keep
  // only this optional v5 tag, never file names, images, meshes or landmarks.
  const inputLabels=new Map([
    ['front',['正面写真','Front photo']],
    ['history',['歴史上の人物の肖像写真','Historical portrait photo']],
    ['pair',['正面・横顔写真','Front and profile photos']],
    ['scan',['3Dスキャン（正面）','3D scan (front)']],
    ['scanPair',['3Dスキャン（正面・横顔）','3D scan (front and profile)']]
  ]);
  function inputLabel(d,t){
    const label=inputLabels.get(d.inputKind);
    return label?t(...label):'';
  }
  function record(d,name='',note='') {
    if(d.inputKind!==undefined&&!inputLabels.has(d.inputKind))throw Error('Invalid input kind');
    return {version:5,confidence:copy(d.confidence??{}),
            ...(d.family!==undefined?{family:d.family}:{}),revision:d.revision??1,favorite:d.favorite??false,tags:d.tags??'',
            params:clean(d.params),base:clean(d.base),source:d.source,
            ...(d.inputKind!==undefined?{inputKind:d.inputKind}:{}),
            ...(d.earReport!==undefined?{earReport:d.earReport}:{}),
            ...(d.candidateRef?{candidateRef:{batch:d.candidateRef.batch,index:d.candidateRef.index}}:{}),
            ...(d.answers?{answers:copy(d.answers)}:{}),...(d.observed?{observed:copy(d.observed)}:{}),name:name.trim(),note:note.trim()};
  }
  // Keep eight fields per mark for v5 readers. A null slot is a regular mark.
  // The anchor remains a usable short scar if an older reader drops the path.
  function splitPaths(out,p,key){
    if(!p.spots?.some(s=>s.path))return;
    out[key]=p.spots.map(s=>{
      const path=s.path??null;
      delete s.path;
      return path;
    });
  }
  function restorePaths(r,p,key){
    if(!Object.hasOwn(r,key))return;
    const paths=r[key];
    if(!Array.isArray(paths)||paths.length>12||!Array.isArray(p.spots)||paths.length!==p.spots.length||
       !paths.some(path=>path!==null))throw Error('Invalid scar paths');
    p.spots=p.spots.map((s,i)=>{
      if(!s||typeof s!=='object'||Array.isArray(s)||Object.hasOwn(s,'path'))throw Error('Invalid scar mark');
      return paths[i]===null?s:{...s,path:paths[i]};
    });
  }
  // Older v5 readers reject the entire album for one unknown style, even in
  // memory answers or observations. Keep a similar style in each original slot.
  const hairSlots=['params','base','answers','observed'];
  const legacyHair=[0,1,2,3,0,0,2,3,3,2,3,0];
  function splitHair(out){
    for(const slot of hairSlots){
      const id=out[slot]?.hair;
      if(!Number.isInteger(id)||id<4)continue;
      (out.hairStyles??={})[slot]=id;
      out[slot].hair=legacyHair[id];
    }
  }
  function restoreHair(r){
    if(!Object.hasOwn(r,'hairStyles'))return;
    const styles=r.hairStyles;
    if(!styles||typeof styles!=='object'||Array.isArray(styles)||!Object.keys(styles).length)
      throw Error('Invalid hairstyles');
    for(const [slot,id] of Object.entries(styles)){
      if(!hairSlots.includes(slot)||!int(id,4,legacyHair.length-1)||
         !r[slot]||Array.isArray(r[slot])||r[slot].hair!==legacyHair[id])throw Error('Invalid hairstyle');
      r[slot]={...r[slot],hair:id};
    }
  }
  // Original v5 readers validate every key inside params/base. Put optional
  // details outside both on disk, retaining the studio preview's top-level keys.
  function serialize(r){
    const out=parse(r);
    splitHair(out);
    splitPaths(out,out.params,'spotPaths');
    splitPaths(out,out.base,'baseSpotPaths');
    Object.assign(out,extras(out.params));
    const baseExtras=extras(out.base);
    if(Object.keys(baseExtras).length)out.baseExtras=baseExtras;
    for(const k of details){
      delete out.params[k];
      delete out.base[k];
    }
    return out;
  }
  function restore(p,outer){
    if(!p||typeof p!=='object'||Array.isArray(p)||!outer||typeof outer!=='object'||Array.isArray(outer)||
       Object.keys(outer).some(k=>!Object.hasOwn(checks,k)||Object.hasOwn(p,k)))
      throw Error('Invalid portrait details');
    return {...p,...outer};
  }
  function parse(r) {
    if(r&&r.version!==5&&(Object.hasOwn(r,'inputKind')||Object.hasOwn(r,'spotPaths')||Object.hasOwn(r,'baseSpotPaths')||
      Object.hasOwn(r,'hairStyles')||hairSlots.some(slot=>Number.isInteger(r[slot]?.hair)&&r[slot].hair>3)))
      throw Error('Invalid legacy data');
    if(r?.version===1||r?.version===2){
      const expected=keys.slice(r.version===1?5:0,18);
      const legacy=o=>o && Object.keys(o).length===expected.length && expected.every(k=>Number.isInteger(o[k]));
      if(!legacy(r.params)||!legacy(r.base))throw Error('Invalid legacy data');
      const {params,base,source,name,note,answers}=r;
      r={...design(params,source,answers),base:clean(base),version:5,name,note,answers};
    }else if(r?.version===3||r?.version===4){
      const extra=keys.slice(keys.indexOf(r.version===3?'hairGrey':'wrinkles'));
      const upgrade=p=>{
        if(!p||typeof p!=='object'||Array.isArray(p)||extra.concat(details).some(k=>Object.hasOwn(p,k))||
          (Array.isArray(p.spots)&&p.spots.some(s=>s&&Object.hasOwn(s,'path')))||
          (r.version===3&&p.beard>2)||p.glasses>2)throw Error('Invalid legacy data');
        return {...p,...Object.fromEntries(extra.map(k=>[k,0]))};
      };
      r={...r,version:5,params:upgrade(r.params),base:upgrade(r.base)};
    }else if(r?.version===5){
      r={...r,params:restore(r.params,extras(r)),base:restore(r.base,r.baseExtras===undefined?{}:r.baseExtras)};
      restoreHair(r);
      restorePaths(r,r.params,'spotPaths');
      restorePaths(r,r.base,'baseSpotPaths');
    }
    const a=r?.confidence;
    if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(regions,k)||!int(a[k],0,4)))
      throw Error('Invalid confidence');
    if((r.family!==undefined&&(typeof r.family!=='string'||!/^[a-zA-Z0-9-]{1,48}$/.test(r.family)))||
       (r.favorite!==undefined&&typeof r.favorite!=='boolean')||
       (r.revision!==undefined&&!int(r.revision,1,1000000))||
       (r.tags!==undefined&&!textOK(r.tags,60)))throw Error('Invalid album data');
    if(r?.answers!==undefined){
      const a=r.answers;
      if(r.source!=='memory'||!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==4 ||
        recallKeys.some(k=>!['unseen','forgot'].includes(a[k])&&(!Number.isInteger(a[k])||a[k]!==r.base?.[k])))throw Error('Invalid answers');
    }
    // Keep the original values only for answered features. Never fill in a hold.
    if(r?.observed!==undefined){
      const observed=r.observed;
      if(!r.answers||!observed||Array.isArray(observed)||typeof observed!=='object'||
        Object.keys(observed).some(k=>!recallKeys.includes(k))||
        recallKeys.some(k=>Number.isInteger(r.answers[k])?!int(observed[k],...bounds(k)):Object.hasOwn(observed,k)))
          throw Error('Invalid observation');
    }
    if(r?.version!==5 || !valid(r.params) || !valid(r.base) || !textOK(r.name,36) || !textOK(r.note,180) ||
      !['studio','case','memory'].includes(r.source)) throw Error('Invalid portrait');
    if(r.candidateRef!==undefined){
      const ref=r.candidateRef;
      if(!ref||!Number.isSafeInteger(ref.batch)||ref.batch<0||
         typeof ref.index!=='string'||!/^[1-9][0-9]{0,79}$/.test(ref.index)||
         (ref.batch>0&&Number(ref.index)>72))throw Error('Invalid candidate number');
    }
    if(r.earReport!==undefined&&(r.source!=='case'||!['unknown','no','yes'].includes(r.earReport)))throw Error('Invalid ear report');
    if(r.source==='case' && (r.base.glasses!==1 || r.base.nose!==4 || r.base.hair!==0)) throw Error('Invalid source');
    return record(r,r.name,r.note);
  }
  const limit=24,albumChars=512000;
  function library(storage) {
    const key='montage-forge.portraits.v1';
    let data=[],snapshot=null,writable=false,issue='';
    try {
      snapshot=storage.getItem(key);
      if(snapshot!==null){
        issue='damaged';
        if(snapshot.length>albumChars) throw Error();
        const records=JSON.parse(snapshot);
        if(!Array.isArray(records) || records.length>limit) throw Error();
        data=records.map(parse);
        for(const r of data)if(!r.family){
          let id;
          do { id='legacy-'+Math.random().toString(36).slice(2) } while(data.some(v=>v.family===id));
          r.family=id;
        }
      }
      issue=''; writable=true;
    } catch {issue=issue||'blocked'}
    function write(next) {
      if(next.length>limit) return 'full';
      if(writable) {
        try {
          if(storage.getItem(key)!==snapshot) return 'stale';
          const text=JSON.stringify(next.map(serialize));
          // Never persist a shelf that this or a previous v5 reader cannot open.
          if(text.length>albumChars)return 'quota';
          if(next.length) storage.setItem(key,text);
          else storage.removeItem(key);
          snapshot=next.length?text:null;
        } catch {
          // A failed delete must never appear to have succeeded.
          if(next.length<data.length) return 'denied';
          return 'quota';
        }
      }
      data=next;
      return writable?'ok':'temporary';
    }
    return {
      list:()=>copy(data),issue:()=>issue,
      add:r=>write([parse(r),...data]),
      // Validate every entry first. A full shelf or a failed write keeps the whole batch out.
      addBatch:records=>{
        if(!Array.isArray(records)||!records.length)throw TypeError('Expected portraits');
        return write([...records.map(parse),...data]);
      },
      replace:(i,r)=>Number.isInteger(i)&&data[i]?write(data.map((entry,j)=>i===j?parse(r):entry)):'missing',
      remove:i=>Number.isInteger(i)&&data[i]?write(data.filter((_,j)=>j!==i)):'missing'
    };
  }
  return {shadeOrder,genders,collections,startingFaces,generator,regions,vary,variants,groups,fields,keys,recallKeys,bounds,clean,value,presets,random,copy,changed,design,provenance,inputLabel,record,parse,serialize,library,limit};
}());
