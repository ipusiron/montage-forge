/* Offline feature tables. Read the active model, not the compatibility fields
   written by the portrait JSON serializer. No photo, file, name or notes. */
(function(factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./model.js'));
  else window.ForgeFeatures=factory(window.ForgeModel);
})(function(M){
  'use strict';
  const region=new Map(Object.entries(M.regions).flatMap(([key,fields])=>fields.map(k=>[k,key])));
  for(const [k,r] of Object.entries({ageYears:'skin',templeColor:'glasses',mouthOpen:'mouth',dental:'teeth'}))region.set(k,r);
  const columns=['portrait','key','feature','value','meaning','region','confidence','confidence_label','basis','setting_note'];
  const axes=['x','y','z'];
  const idAt=i=>'P'+String(i+1).padStart(2,'0');

  function fields(d,{t,title,desc,toothName,toothSetting,levelName}){
    const p=d.params,out=[];
    const add=(key,feature,value,meaning='',parent=key,note='')=>{
      const r=region.get(parent)||'',confidence=d.confidence?.[r]??'';
      out.push({key,feature,value,meaning,region:r,confidence,
        confidence_label:confidence===''?'':levelName(d,r,confidence,t),
        basis:M.provenance(d,parent),setting_note:note});
    };
    const dormant=new Set();
    if(!p.glasses)dormant.add('templeColor');
    if(p.hair===1)dormant.add('hairGrey');
    if(!p.beard)dormant.add('beardGrey');
    if(!p.teeth&&!(p.mouthOpen>0)&&!p.dental?.some(Boolean))dormant.add('toothColor');
    for(const k of [...M.keys,'ageYears','templeColor','mouthOpen']){
      const v=M.value(p,k),field=M.fields[k];
      let meaning=desc(k,v);
      if(field?.length===6){
        const [low,high]=t([field[2],field[3]],[field[4],field[5]]);
        meaning=v===0?t('中央','Center'):v<0?low:high;
      }
      const note=dormant.has(k)?t('未使用の設定','Inactive setting'):
        k==='age'?t('年齢区分。年齢の目安はageYears','Age group. See ageYears for the age setting'):'';
      add(k,title(k),v,meaning,k,note);
    }
    const teeth=M.value(p,'dental');
    teeth.forEach((value,i)=>{
      const override=p.teeth>=2&&p.teeth<=5&&i===2+p.teeth%2;
      const note=override?t('表示は前歯の例を優先　','Rendered preset · ')+toothSetting(Math.floor(p.teeth/2)):'';
      add('dental.'+i,toothName(i),value,toothSetting(value),'dental',note);
    });
    // User-placed marks are separate from the four-choice cheek mark.
    const spots=p.spots||[];
    const types=t(['ほくろ','傷','そばかす','あざ','ピアス','しわ','しみ','ニキビ'],
      ['Mole','Scar','Freckles','Birthmark','Piercing','Wrinkle','Dark spot','Pimple']);
    const colors=t(['茶','黒','赤茶','金','銀'],['Brown','Black','Russet','Gold','Silver']);
    add('spots.count',t('自由に置いた印の数','Placed marks'),spots.length);
    spots.forEach((s,i)=>{
      const prefix='spots.'+i+'.',name=t('印','Mark ')+(i+1)+' · ';
      const mark=(key,caption,meaning='')=>add(prefix+key,name+caption,s[key],meaning,'spots');
      mark('type',t('種類','Type'),s.path?t('傷（線）','Drawn scar'):types[s.type]);
      mark('size',s.path?t('太さ','Width'):t('大きさ','Size'));
      mark('color',t('色','Color'),colors[s.color]);
      mark('strength',t('濃さ','Strength'));
      mark('angle',t('角度（度）','Angle (degrees)'));
      for(const axis of axes)mark(axis,t('位置 ','Position ')+axis.toUpperCase());
      add(prefix+'path.count',name+t('線の点数','Path points'),s.path?.length||0,'','spots');
      s.path?.forEach((point,j)=>axes.forEach((axis,k)=>{
        add(prefix+'path.'+j+'.'+axis,name+t('点','Point ')+(j+1)+' '+axis.toUpperCase(),point[k],'','spots');
      }));
    });
    return out;
  }
  function table(entries,layout,env){
    const rows=[],keys=new Set();
    for(const {id,d} of entries){
      const list=fields(d,env);
      if(layout==='long'){
        for(const r of list)rows.push([id,...columns.slice(1).map(k=>r[k])]);
      }else{
        const row=new Map();
        for(const {key,value} of list){keys.add(key);row.set(key,value)}
        for(const r of Object.keys(M.regions))row.set('confidence.'+r,d.confidence?.[r]??'');
        rows.push(row);
      }
    }
    if(layout==='long')return [columns,...rows];
    // A sparse union keeps every path point in a separate numeric cell.
    const headers=[...keys,...Object.keys(M.regions).map(r=>'confidence.'+r)];
    return [['portrait',...headers],...rows.map((r,i)=>[entries[i].id,...headers.map(k=>r.get(k)??'')])];
  }
  function cell(value){
    if(typeof value==='number'&&Number.isFinite(value))return String(value);
    let text=String(value);
    // Only generated IDs, built-in labels and model values reach this boundary.
    if(/^[\s\u0000-\u001f]*[=+@\-]/u.test(text))text="'"+text;
    return /[",\r\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
  }
  const csv=rows=>'\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  function open(env,opts){
    const {t,dialog,$,download}=env;
    const {draft,pin,album}=opts;
    const gallery=!!album;
    const entries=gallery?album.map((d,i)=>({id:idAt(i),d})):
      pin?[{id:'A',d:pin},{id:'B',d:draft}]:[{id:idAt(0),d:draft}];
    if(!entries.length)return;
    dialog(t('特徴データを書き出す','Export features'),`
      <div class="fx-panel">
        <label>${t('書き出す案','Portraits')}<select id="featureScope"></select></label>
        <label>${t('CSVの並べ方','CSV layout')}
          <select id="featureLayout">
            <option value="long">${t('1項目1行　値と意味を読む','Per feature · with labels')}</option>
            <option value="wide">${t('1案1行　数値を比較する','Per portrait · compare')}</option>
          </select>
        </label>
        <p class="fine" id="fxInfo"></p>
        <div class="fx-sample">
          <p id="fxCount" role="status" aria-atomic="true"></p>
          <table><caption></caption><thead></thead><tbody></tbody></table>
        </div>
        <p class="fine">${t('顔の設定値と記憶の確信度を保存します。名前・メモ・タグ・元の写真やスキャンは含みません。再編集にはJSONを使います。','Includes settings and memory ratings. Excludes names, notes, tags, photos and scans. Use JSON to edit again.')}</p>
        <button class="primary" id="featureDownload">${t('CSVを保存','Save CSV')}</button>
        <p class="fine" id="fxStatus" role="status"></p>
      </div>`);
    const scope=$('#featureScope'),layout=$('#featureLayout');
    const options=new Map();
    const add=(code,text,data)=>{
      options.set(code,data);
      scope.add(new Option(text,code));
    };
    if(gallery){
      add('all',t('人物帳の表示中の案　','Visible in album · ')+entries.length,entries);
      for(const item of entries){
        const {id,d}=item;
        add(id,id+' · '+(d.name||t('無題','Untitled'))+' · '+t('第'+d.revision+'版','v'+d.revision),[item]);
      }
    }else if(pin){
      add('pair',t('AとBの両方','Both A and B'),entries);
      add('a',t('A　固定した案','A · Pinned'),[entries[0]]);
      add('b',t('B　編集中の案','B · Draft'),[entries[1]]);
    }else add('current',t('作業台の案','Studio draft'),entries);
    scope.disabled=options.size===1;
    const status=$('#fxStatus');
    let data;
    function update(){
      const selection=options.get(scope.value),wide=layout.value==='wide';
      data=table(selection,layout.value,env);
      status.textContent='';
      const [headers]=data;
      const count=selection.length;
      $('#fxCount').textContent=t(count+'案　'+(data.length-1)+'行 × '+headers.length+'列',count+(count===1?' portrait':' portraits')+' · '+(data.length-1)+(data.length===2?' row × ':' rows × ')+headers.length+' columns');
      $('#fxInfo').textContent=(gallery?t('P01から順に、今の表示順です。','IDs start at P01 in display order. '):'')+
        (wide?t('列名は共通の英字です。髪型や眼鏡などは種類の番号です。','Column keys stay the same in both languages. Styles such as hair and glasses use numeric codes.'):
        t('設定値に項目名と意味を添えます。確信度の空欄は指定なしです。','Each value has a feature label and meaning. Blank ratings are unset.'));
      const sample=$('.fx-sample table');
      const row=(section,values,tag)=>{
        const tr=section.insertRow();
        for(const value of values){
          const el=document.createElement(tag);
          if(tag==='th')el.scope='col';
          el.textContent=value;tr.append(el);
        }
      };
      const head=sample.tHead,body=sample.tBodies[0];
      head.replaceChildren();body.replaceChildren();
      if(wide){
        const keys=['portrait','ageYears','hair','glasses'];
        sample.caption.textContent=t('見本　先頭の'+Math.min(count,4)+'案から4列','Preview · four columns');
        row(head,keys,'th');
        const index=keys.map(k=>headers.indexOf(k));
        for(const values of data.slice(1,5))row(body,index.map(i=>values[i]),'td');
      }else{
        sample.caption.textContent=t('見本　','Preview · ')+selection[0].id;
        row(head,t(['項目','値','内容'],['Feature','Value','Meaning']),'th');
        for(const key of ['ageYears','hair','glasses',selection[0].d.params.spots?.length?'spots.count':'nose']){
          const values=data.find(r=>r[1]===key);
          row(body,[values[2],values[3],values[4]||'—'],'td');
        }
      }
    }
    scope.onchange=layout.onchange=update;
    $('#featureDownload').onclick=()=>{
      try{
        download(new Blob([csv(data)],{type:'text/csv;charset=utf-8'}),'montage-forge-features.csv');
        status.textContent=t('ブラウザーのダウンロード先を確認してください。','Check your browser’s downloads.');
      }catch{
        status.textContent=t('保存を開始できませんでした。ブラウザーのダウンロード設定を確認してください。','Could not start the download. Check browser download settings.');
      }
    };
    update();
    (scope.disabled?layout:scope).focus({preventScroll:true});
  }
  return {fields,table,csv,open};
});
