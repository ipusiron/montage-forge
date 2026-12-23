// Temple finishes in the two studio views. Keep these IDs stable for JSON.
(() => {
  'use strict';
  const finishes=[
    ['標準','Auto',null],
    ['黒','Black','#191b20'],
    ['茶','Brown','#8e502b'],
    ['赤','Red','#cb3039'],
    ['紺','Navy','#294985'],
    ['緑','Green','#21785f'],
    ['白','White','#f4eee0'],
    ['銀','Silver','#bcc8d5',true],
    ['金','Gold','#e3ab50',true]
  ];
  function material(value){
    // Decode a swatch or a custom sRGB color once per frame.
    const preset=Number.isInteger(value)?finishes[value]:null;
    const hex=preset?preset[2]:value;
    if(typeof hex!=='string'||!/^#[a-f0-9]{6}$/i.test(hex))return null;
    const rgb=parseInt(hex.slice(1),16);
    return {r:rgb>>16,g:(rgb>>8)&255,b:rgb&255,metal:!!preset?.[3]};
  }
  function shade({r,g,b,metal},light,spec){
    const diffuse=metal?.23+.76*light:.36+.61*light;
    const glint=metal?8.4*spec:2.3*spec;
    return [r*diffuse+glint,g*diffuse+glint,b*diffuse+glint];
  }
  window.StudioTemples=Object.freeze({finishes,material,shade});
})();
