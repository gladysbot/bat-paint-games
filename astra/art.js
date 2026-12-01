/* Original cut-paper scenery. Castle walls, the foreground and the pilot move independently. */
(() => {
  'use strict';
  const ink = '#493952';
  const stops = (id, colors, x2 = '0%', y2 = '100%') =>
    `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${colors.map(([at,c]) => `<stop offset="${at}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const stages = [
    {name:'Castel Lilas', roof:['#c6b3f5','#926bc8','#684a9a'], sky:['#78cfe6','#b8ebed','#fde2c9'], flag:'#ff7999', peak:'#9fbcd2', shift:0},
    {name:'Castel Menthe', roof:['#98dfca','#56aeaa','#417d8c'], sky:['#7cd2d6','#c5ead6','#ffe1ad'], flag:'#ffc350', peak:'#9abfaf', shift:1},
    {name:'Castel Pêche', roof:['#ffc299','#ed947d','#bb7287'], sky:['#a9b9e7','#f5d1e2','#ffe2b8'], flag:'#9bdfd9', peak:'#bdadcb', shift:2}
  ];
  const paints = [
    {name:'Framboise', base:'#ff809b', light:'#ffb2b3', shade:'#d05e88'},
    {name:'Soleil', base:'#ffce5d', light:'#ffe68d', shade:'#dfa157'},
    {name:'Lagon', base:'#65d6c5', light:'#a0ead6', shade:'#52a7ae'}
  ];
  const glint = (x,y,r,c='#fff8d9') => `<path d="M${x} ${y-r}q1 ${r-1} ${r} ${r}q-${r-1} 1 -${r} ${r}q-1 -${r-1} -${r} -${r}q${r-1} -1 ${r} -${r}Z" fill="${c}"/>`;
  const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  function random(seed) {
    return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  }
  const cloudShape = 'M-93 18Q-109 15 -101 5Q-97 -3 -80 -1Q-77 -22 -54 -18Q-46 -56 -14 -46Q2 -77 29 -59Q43 -53 44 -32Q62 -40 74 -26Q80 -20 78 -12Q97 -18 104 -5Q130 -6 126 8Q115 22 65 20Q12 28 -38 20Z';
  function cloud(x,y,s,opacity=1,flip=1) {
    return `<g transform="translate(${x} ${y}) scale(${s*flip} ${s})" opacity="${opacity}"><path d="${cloudShape}" fill="#fff6df"/><path d="M-101 9Q-79 12 -59 4Q-44 15 -22 6Q-5 11 11 1Q36 12 59 -1Q76 9 92 4Q107 6 125 1Q135 19 75 20Q22 27 -38 20Q-93 23 -101 9Z" fill="#f0deda"/><path d="M-64 17q23 1 35 -3m98 -1 24 -3" fill="none" stroke="#d3cbcf" stroke-width="2" stroke-linecap="round"/></g>`;
  }
  function mountain(x,y,s,c,sh) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-205 115 -129 45 -113 41 -99 13 -77 -2 -21 -99 -12 -102 7 -142 17 -145 42 -107 50 -105 86 -35 102 -41 153 38 212 110Z" fill="${c}"/><path d="m17 -145 -7 48 -9 16 11 17 -9 23 16 25 -2 23 43 69 26 27 121 7 -54 -72 -51 -79 -16 6 -36 -70 -8 -2Z" fill="${sh}"/><path d="m-37 -73 25 -30 19 -39 10 -3 25 38 8 2 14 29 -23 -9 -11 -19 -8 13 -7 -12 -15 22 -6 -6Z" fill="#f9eade" opacity=".72"/></g>`;
  }
  function backdrop(i) {
    const t=stages[i], rng=random(3596);
    const freckles=Array.from({length:55},()=>dot(Math.round(rng()*1490),Math.round(rng()*478),(.7+rng()*1.7).toFixed(1),'#ecffff')).join('');
    return `<defs>${stops('sky',[[0,t.sky[0]],[67,t.sky[1]],[100,t.sky[2]]])}
      ${stops('sun',[[0,'#fff4b6'],[100,'#ffdc92']])}
      <pattern id="skyDots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="#d9f9ec"/></pattern>
      </defs><path fill="url(#sky)" d="M0 0h1440v630H0z"/>
      <g fill="none" stroke="#fdffdb"><circle cx="1081" cy="119" r="108" stroke-width="2" opacity=".28"/><circle cx="1081" cy="119" r="94" stroke-width="11" opacity=".18"/></g>
      <circle cx="1081" cy="119" r="83" fill="url(#sun)"/><g opacity=".8">${freckles}</g>
      <path d="M0 60Q168 -28 277 0Q182 8 132 49Q65 90 0 103ZM1196 0H1440V92Q1390 49 1324 61Q1250 69 1196 0Z" fill="url(#skyDots)" opacity=".49"/>
      <g id="high-clouds">${cloud(30,95,1.26,.94)}${cloud(365,104,.56,.85)}${cloud(689,95,.54,.9)}${cloud(1149,139,.58,.85)}${cloud(1394,104,1.15,.98)}</g>
      <g opacity=".6">${mountain(340,470,1.12,'#b6cddd','#a6bed5')}${mountain(729,387,.87,'#c3cfdd',t.peak)}${mountain(1280,409,1.16,'#c8cdd9',t.peak)}</g>
      <path d="M0 314Q85 305 151 355Q186 354 244 392Q315 368 369 390Q451 352 524 368Q637 329 719 361Q891 321 989 369Q1114 319 1205 364Q1356 283 1440 313V630H0Z" fill="#e8eeee" opacity=".64"/>
      ${cloud(70,277,.63,.85)}${cloud(543,248,.53,.79)}${cloud(770,322,.8,.8)}${cloud(1340,274,.85,.92)}
      <path d="M0 366Q51 341 85 370Q111 332 145 356Q170 321 204 346Q230 340 252 370Q301 367 326 395Q352 373 390 386Q438 335 470 372Q504 351 529 386Q596 356 623 393Q659 377 696 392Q743 360 780 388Q832 344 883 379Q923 356 970 395Q1016 349 1070 371Q1113 337 1166 365Q1231 321 1286 352Q1344 314 1379 345Q1410 329 1440 344V630H0Z" fill="#fff3df"/>
      <path d="M0 427Q88 375 143 416Q194 379 257 414Q312 397 357 428Q442 385 506 414Q572 380 616 417Q694 383 765 412Q853 377 910 422Q1020 375 1093 412Q1166 368 1239 405Q1355 343 1440 393V630H0Z" fill="#f6dfd5"/>
      <g opacity=".87">${mountain(-28,538,1.32,'#a8b9cf','#93a5c3')}${mountain(287,585,.79,'#bcc4d4','#a6b0cb')}${mountain(716,600,1.04,'#b4bdd3','#9faac6')}${mountain(1491,509,1.45,'#adb9d0','#94a5c0')}</g>
      <path d="M0 516Q50 479 104 502Q134 451 174 480Q208 467 229 490Q269 476 310 517Q363 487 397 499Q446 440 499 475Q544 457 576 494Q640 456 691 501Q732 479 770 502Q825 459 873 491Q927 473 975 509Q1037 460 1087 494Q1138 459 1191 478Q1247 422 1309 458Q1374 414 1440 432V630H0Z" fill="#ddd4dd"/>
      <path d="M0 554Q77 514 139 549Q200 502 261 536Q316 519 371 560Q428 520 470 540Q519 484 582 520Q635 499 681 537Q730 518 779 550Q867 500 922 540Q981 473 1045 505Q1135 448 1191 491Q1282 437 1344 468Q1406 433 1440 449V630H0Z" fill="#fff1d9"/>
      <path d="M0 594Q61 568 134 592Q232 545 294 572Q364 547 426 584Q541 534 597 573Q654 542 697 565Q799 535 867 571Q979 513 1068 549Q1165 505 1233 524Q1347 465 1440 498V630H0Z" fill="#f2dacf"/>
      ${glint(600,157,8)}${glint(1276,62,6)}${glint(807,182,5)}${glint(300,195,5)}${glint(79,194,6)}`;
  }

  function pine(x,y,s,c='#65aa9f',shade='#43888c') {
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke-linejoin="round"><path d="m-3 0 1 -25h5L4 1Z" fill="#896e72"/><path d="M-3 -8Q-17 -6 -21 -11L-12 -24 -19 -23 -9 -39 -15 -36 -4 -57 -6 -57 0 -72 9 -52 6 -53 15 -36 10 -38 21 -21 14 -23 24 -11Q13 -6 4 -9Z" fill="${c}" stroke="${shade}" stroke-width="1.6"/><path d="m0 -66 2 20 5 4 -4 0 4 14 5 4 -6 -1 5 13 9 2 -18 2Z" fill="${shade}"/><path d="m-9 -31 6 -3m-9 16 7 -3" stroke="#d6eac5" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
  }
  function rock(x,y,s) {
    return `<g transform="translate(${x} ${y}) scale(${s})" stroke="#756378" stroke-width="2.4" stroke-linejoin="round"><path d="m-14 -3 7 -11 17 0 8 13 -13 7 -19 -4Z" fill="#d4b0bd"/><path d="m-14 -3 17 1 7 -12 8 13 -13 7 -19 -4Z" fill="#ad8eaa" stroke="none"/></g>`;
  }
  function islandLand(i) {
    const rng=random(234+i*60);
    const grass=Array.from({length:53},()=> {
      const a=rng()*Math.PI*2,r=.79+.17*rng(),x=Math.round(258*r*Math.cos(a)),y=Math.round(60*r*Math.sin(a)-8);
      return `<path d="m${x} ${y} -3 -5 5 4 4 -5 -2 6" fill="none" stroke="${rng()>.5?'#559c8f':'#e2edac'}" stroke-width="1.8" stroke-linecap="round"/>`;
    }).join('');
    return `<g stroke-linejoin="round" stroke-linecap="round">
      ${rock(-223,129,.76)}${rock(-192,160,.44)}${rock(242,117,.61)}${rock(207,167,.42)}
      <path d="M-280 -12 -249 37 -222 51 -212 92 -180 101 -162 142 -141 143 -127 173 -99 186 -80 228 -54 211 -34 223 -9 193 16 198 38 178 62 158 87 155 102 129 131 148 151 120 171 116 190 81 214 79 225 52 251 35 276 -17Z" fill="#a287ac" stroke="${ink}" stroke-width="3.4"/>
      <path d="m-269 -7 53 37 21 48 35 11 21 39 35 11 24 45 13 33 -13 11 -19 -42 -28 -13 -14 -30 -21 -1 -18 -41 -32 -9 -10 -41 -27 -14Z" fill="#d9a7ac"/>
      <path d="m-228 9 58 23 17 36 30 11 21 64 -37 -15 -21 -39 -35 -11Z" fill="#edb8b0"/>
      <path d="m-170 32 79 14 5 48 18 11 -3 50 -25 -28 -27 -48 -30 -11Z" fill="#c59bab"/>
      <path d="m-90 40 63 2 2 78 -27 40 -2 51 -26 17 9 -73 3 -50 -18 -11Z" fill="#ad8da7"/>
      <path d="m-26 45 79 -9 -23 60 8 32 -22 70 -25 -5 11 -59 -27 -14Z" fill="#8e7da3"/>
      <path d="m55 35 57 -10 -11 45 -19 25 4 32 -24 31 -24 20 -1 -50 -8 -32Z" fill="#c89eb0"/>
      <path d="m113 25 56 -15 -14 48 -22 28 -2 62 -29 -19 -15 26 -5 -60 19 -25Z" fill="#957e9f"/>
      <path d="m169 10 87 -27 -20 42 -34 15 -14 30 -23 11 -14 39 -20 28 2 -62 22 -28Z" fill="#b496ae"/>
      <g fill="none" stroke="#765f87" stroke-width="2.3" opacity=".8"><path d="m-247 24 31 13 14 36m23 10 17 9 9 20m-43 -84 26 11 8 16m62 11 8 29 11 6m-34 36 15 9 8 18m50 -87 8 26 -7 21m-9 47 -7 28m107 -106 -12 32 -10 11m87 -73 -17 13 -7 20m50 -72 -13 16 -18 4"/></g>
      <path d="M-281 -18Q-270 -42 -234 -39Q-210 -66 -179 -58Q-146 -81 -105 -70Q-65 -88 -18 -75Q47 -85 87 -72Q140 -80 170 -54Q208 -63 228 -40Q259 -42 280 -18L260 8 234 10 224 25 196 24 177 39 148 35 118 49 83 44 58 62 20 54 -13 67 -43 55 -75 59 -103 45 -135 47 -166 31 -200 33 -213 20 -241 17 -249 5 -271 2Z" fill="#69af93" stroke="${ink}" stroke-width="3.1"/>
      <path d="M-280 -18Q-270 -42 -234 -39Q-210 -66 -179 -58Q-146 -81 -105 -70Q-65 -88 -18 -75Q47 -85 87 -72Q140 -80 170 -54Q208 -63 228 -40Q259 -42 279 -18Q260 -2 236 -4Q221 13 195 11Q173 25 145 23Q108 39 80 33Q44 51 17 42Q-8 54 -39 43Q-75 49 -103 33Q-134 36 -161 19Q-191 24 -209 9Q-239 10 -253 -6Q-271 -4 -280 -18Z" fill="#a9d4a1"/>
      <path d="M-206 -25Q-130 -75 -2 -62Q137 -65 208 -26Q150 22 22 26Q-124 35 -206 -25Z" fill="#bbdb9e"/>
      <path d="M-27 -15Q60 -27 91 -7Q99 0 79 11Q65 19 77 23Q107 28 105 34L83 45 61 48Q76 34 51 32Q17 24 47 11Q75 -4 37 -5Z" fill="#7dcfc7"/>
      <path d="M67 46q17 -4 37 -12q-7 25 -7 68q-2 49 -16 95l-6 1q11 -68 7 -99q-1 42 -14 78l-8 12q11 -69 7 -143Z" fill="#86d4d0" opacity=".93"/>
      <path d="M80 45q-1 50 -8 83m19 -82q-1 43 -5 60m-8 45 -3 20" fill="none" stroke="#d6f4df" stroke-width="3"/>
      ${grass}${rock(-222,-7,.7)}${rock(-193,13,.44)}${rock(198,-2,.55)}
      ${pine(-235,-23,.8)}${pine(-202,-33,1.07,'#78b6a3','#528e92')}${pine(-255,-19,.51)}${pine(227,-17,.87)}${pine(246,-15,.55,'#84be9f','#52948b')}
      </g>`;
  }
  function arch(x,y,w,h,door=false) {
    const d=`M${x-w/2} ${y}v-${h*.51}q0 -${h*.29} ${w/2} -${h*.49}q${w/2} ${h*.20} ${w/2} ${h*.49}v${h*.51}Z`;
    return `<g><path d="${d}" transform="translate(0 1)" fill="#ffeac0" stroke="#f9d5a3" stroke-width="${door?12:6}"/><path d="${d}" fill="${door?'#705371':'#705a81'}" stroke="${ink}" stroke-width="2.8"/>
      ${door?`<path d="M${x-w*.37} ${y-1}v-${h*.47}q4 -12 11 -15v${h*.76}Z" fill="#99708b"/><path d="M${x-w*.14} ${y}v-${h*.75}m${w*.23} ${h*.75}v-${h*.82}m${w*.2} ${h*.82}v-${h*.61}" fill="none" stroke="#4d405c" stroke-width="2"/>${dot(x+7,y-12,2.5,'#f8bd69')}`:`<path d="m${x-3} ${y-2}v-${Math.max(5,h*.46)}q0 -4 4 -7v${Math.max(5,h*.46)+7}Z" fill="#ffc875"/><path d="M${x-w*.4} ${y-h*.35}h${w*.8}" stroke="#675171" stroke-width="2"/>`}
      </g>`;
  }
  function roof(cx,cy,w,h,t,flag=true) {
    const r=w/2;
    const rows=[.44,.67,.85].map((v,j)=>{
      const half=r*v*.83;
      return `<path d="M${-half} ${-h*(1-v)}q${half*.8} ${10*v} ${half*2} ${2*v}" stroke="${t.roof[2]}" opacity=".68" stroke-width="2" fill="none"/><path d="M${-half*.43} ${-h*(1-v)+2}l-2 5m${half*(.62+j*.09)} -5 -1 5" stroke="${t.roof[2]}" stroke-width="2" opacity=".72"/>`;
    }).join('');
    return `<g transform="translate(${cx} ${cy})" stroke-linejoin="round" stroke-linecap="round">
      ${flag?`<g class="pennant"><path d="M1 ${-h-12}q13 -9 28 -2q10 4 23 0q-6 8 -18 11q-15 1 -31 4Z" fill="${t.flag}" stroke="${ink}" stroke-width="2.2"/><path d="M5 ${-h-11}q11 -5 20 -2" fill="none" stroke="#fff0c4" stroke-width="2"/></g><path d="M0 ${-h+3}v-21" stroke="${ink}" stroke-width="3"/>${dot(0,-h-19,3.7,'#ffd165')}`:''}
      <path d="M-2 ${-h}Q${-r*.42} ${-h*.32} ${-r} -3Q${-r*.8} 10 0 12Q${r*.68} 12 ${r} 0Q${r*.44} ${-h*.34} 3 ${-h}Z" fill="${t.roof[1]}" stroke="${ink}" stroke-width="3.4"/>
      <path d="M-1 ${-h+4}Q${-r*.4} ${-h*.29} ${-r+4} -3Q${-r*.77} 3 ${-r*.53} 5Q${-r*.25} ${-h*.31} 0 ${-h+4}Z" fill="${t.roof[0]}"/>
      <path d="M2 ${-h+4}Q${r*.42} ${-h*.32} ${r-3} -1Q${r*.55} 10 ${r*.18} 10Q${r*.27} ${-h*.18} 2 ${-h+4}Z" fill="${t.roof[2]}"/>
      ${rows}<path d="M${-r+2} -2Q-6 13 ${r-2} 0" fill="none" stroke="${ink}" stroke-width="2.6"/>${dot(0,-h,3.6,'#ffce80')}</g>`;
  }
  function bricks(w,h,seed) {
    const rng=random(seed);
    return Array.from({length:Math.floor(w*h/680)},()=>{
      const x=Math.round((rng()-.5)*w*.81), y=-Math.round(rng()*(h-26))-9;
      return `<path d="m${x} ${y}h${Math.round(w*.09)}v-3m-3 3h5" stroke="#a77c85" opacity=".48" stroke-width="1.5" fill="none"/>`;
    }).join('');
  }
  function tower(index,x,y,w,h,roofH,t) {
    const r=w/2;
    return `<g id="piece-${index}" transform="translate(${x} ${y})">
      <path class="wall" d="M${-r} ${-h}q${r} -14 ${w} 2l-3 ${h-4}q-${r*.81} 18 -${w-5} 2Z" fill="url(#stone-${index})" stroke="${ink}" stroke-width="3.2"/>
      <path d="M${r*.45} ${-h+2}q${r*.34} 1 ${r*.55} 0l-3 ${h-4}q-7 5 -${r*.58} 8Z" fill="#8c769c" opacity=".28"/>
      ${bricks(w,h,23+index)}
      <path d="M${-r-2} ${-h+3}q${r} 13 ${w+3} 1v9q-${r*.93} 13 -${w+2} -1Z" fill="#e9c7ad" stroke="${ink}" stroke-width="2.3"/>
      ${arch(-w*.09,-h*.50,w*.21,h*.28)}${w>85?arch(w*.32,-h*.57,w*.105,h*.18):''}
      <path d="M${-r+2} -9q${r} 17 ${w-7} 0" fill="none" stroke="#997d86" stroke-width="2"/>
      ${roof(0,-h-1,w*1.22,roofH,t)}</g>`;
  }
  function gate(t) {
    return `<g id="piece-3">
      <path class="wall" d="M-92 -89 -1 -73 92 -95 90 -12 0 20 -91 -6Z" fill="url(#stone-3)" stroke="${ink}" stroke-width="3"/>
      <path d="m1 -72 90 -23 -2 82 -88 32Z" fill="#957a9b" opacity=".31"/>
      <path d="m-96 -91 0 -18 16 2 0 10 14 3v-10l16 3v10l14 3v-10l17 3v10l18 3 0 -10 16 -3v10l13 -4v-10l17 -4v10l14 -4v-10l16 -5v10l13 -3v-10l16 -4v20L0 -65Z" fill="#ffebc7" stroke="${ink}" stroke-width="2.7"/>
      <path d="m-94 -89 94 20 99 -26 -1 8 -97 26 -94 -22Z" fill="#d4ab9c" stroke="${ink}" stroke-width="2"/>
      <g transform="matrix(1,.21,0,1,-44,-1)">${arch(0,8,37,54,true)}</g>
      <path d="m-70 -6 43 10 -16 7 -40 -10Z" fill="#edc5a6" stroke="#826b78" stroke-width="2"/>
      <path d="m-83 1 40 10 -1 4 -40 -10Z" fill="#c99fa4"/>
      <g transform="matrix(1,-.27,0,1,49,-32)">${arch(0,0,14,24)}</g>
      <path d="m10 -64 19 -5v32l-9 -4 -9 10Z" fill="${t.flag}" stroke="${ink}" stroke-width="1.8"/><path d="m19 -60 4 2 -3 6 -4 -2Z" fill="#ffdda0"/>
      <path d="m-85 -48 9 2 0 -4m49 12 11 3 0 -4m0 25 11 2m56 -56 9 -3v-3m-34 48 13 -4 0 -3m33 -29 6 -2" fill="none" stroke="#a17c88" opacity=".8" stroke-width="2"/>
      </g>`;
  }
  function castle(i) {
    const t=stages[i];
    const layouts=[
      [[0,-43,99,160,96],[-110,-18,66,91,68],[106,-38,74,117,80]],
      [[-10,-46,115,133,74],[-116,-18,63,120,87],[109,-32,76,90,57]],
      [[0,-42,87,177,100],[-110,-23,83,106,62],[102,-32,57,137,90]]
    ];
    return `<defs>${[0,1,2,3].map(n=>stops('stone-'+n,[[0,'#fff1cc'],[50,'#f5dfba'],[78,'#efd2b3'],[100,'#d5b7b2']],'100%','15%')).join('')}</defs>
      ${islandLand(i)}
      <ellipse cx="2" cy="-22" rx="164" ry="32" fill="#637c82" opacity=".28"/>
      <g stroke-linecap="round" stroke-linejoin="round">
      ${tower(0,...layouts[i][0],t)}
      <path d="m-112 -77 92 -43 125 19 -12 65 -109 40 -103 -30Z" fill="#ddc0ab" stroke="${ink}" stroke-width="2.9"/>
      <path d="m-100 -82 90 -35 98 15 -86 34Z" fill="#b18d9e"/>
      ${tower(2,...layouts[i][2],t)}${tower(1,...layouts[i][1],t)}${gate(t)}
      ${pine(-169,5,.68,'#6cad9e','#468b88')}${pine(-190,3,.40,'#97c69c','#64a186')}
      ${pine(166,-4,.65,'#79b5a2','#4c8b8a')}
      <g fill="#f9bd77" stroke="#ac8a69" stroke-width=".8">${dot(-151,12,3,'#f8b586')}${dot(-146,10,2.5,'#ffe687')}${dot(136,10,3,'#ffcf7f')}${dot(143,6,2.5,'#ffe68f')}</g></g>`;
  }
  function bat() {
    return `<g stroke-linejoin="round" stroke-linecap="round">
      <!-- Far wing, tilted away from the viewer. -->
      <g id="far-wing"><path d="M6 -22Q24 -62 70 -84Q84 -91 94 -89Q78 -74 80 -58Q62 -60 60 -40Q45 -43 39 -21Q24 -27 15 -8Z" fill="#9c7ed1" stroke="#443452" stroke-width="3.7"/>
      <path d="M12 -20Q48 -70 86 -85Q63 -65 60 -42Q47 -43 40 -23Z" fill="#c0a1e4"/><path d="M18 -22Q54 -65 84 -83M40 -25Q51 -56 79 -80" fill="none" stroke="#74569c" stroke-width="2.3"/></g>
      <!-- Trailing boots and a little scarf in the slipstream. -->
      <path d="M-45 21q-19 3 -28 13q2 9 17 4l23 -5m0 -4q-10 12 -11 18q6 7 18 -1l12 -12" fill="#74569d" stroke="#443452" stroke-width="3.5"/>
      <path d="M-2 15Q-28 30 -67 9Q-87 -2 -103 8L-92 15 -100 21Q-85 17 -73 22Q-33 48 3 27Z" fill="#ff8e76" stroke="#51394f" stroke-width="3.3"/>
      <path d="M-21 29Q-49 32 -68 20" fill="none" stroke="#c65c6f" stroke-width="3"/>
      <path d="M-51 -2Q-33 -25 4 -20Q33 -18 36 12Q38 40 6 50Q-20 56 -43 40L-49 42 -48 35 -59 31 -54 24Q-66 12 -51 -2Z" fill="#8466b8" stroke="#443452" stroke-width="4"/>
      <path d="M-32 27Q-27 7 -3 7Q17 8 26 25Q19 45 0 47Q-15 49 -32 37l-5 1Z" fill="#be9cdd"/>
      <!-- Near wing with three fingers, membranes and the thumb claw. -->
      <g id="near-wing"><path d="M-25 6Q-52 -14 -76 -44Q-110 -77 -157 -79Q-168 -79 -174 -74Q-147 -65 -138 -43Q-120 -48 -105 -21Q-86 -25 -70 1Q-57 -3 -47 15Q-35 19 -25 6Z" fill="#9776cc" stroke="#443452" stroke-width="4.2"/>
      <path d="M-31 6Q-86 -52 -157 -73Q-113 -62 -80 -45Q-58 -24 -31 6Z" fill="#ceb3e9"/>
      <path d="M-46 13Q-77 -15 -102 -26Q-85 -20 -70 1Q-57 -3 -47 15Z" fill="#7155a1"/>
      <path d="M-33 8Q-75 -36 -133 -58M-70 -1Q-91 -36 -152 -67M-105 -23Q-117 -47 -153 -66" fill="none" stroke="#654987" stroke-width="2.8"/>
      <path d="M-127 -69Q-134 -83 -127 -85Q-120 -80 -116 -66" fill="#e9d0df" stroke="#443452" stroke-width="2.6"/></g>
      <path d="M-13 9Q0 19 25 9l10 7Q19 32 -5 27l-12 -8Z" fill="#ff9c80" stroke="#51394f" stroke-width="3"/><path d="M-1 21q11 3 24 -3" fill="none" stroke="#e57173" stroke-width="2.6"/>
      <!-- Warm inner ears with a dark rim. -->
      <path d="M-13 -32Q-37 -62 -29 -87Q-27 -95 -20 -88Q-3 -77 9 -50M32 -47Q45 -73 66 -78Q73 -78 70 -66Q65 -46 51 -31" fill="#9676c9" stroke="#443452" stroke-width="4"/>
      <path d="M-15 -46Q-27 -62 -25 -81Q-11 -70 -1 -50ZM44 -44Q51 -62 64 -69Q61 -57 51 -45Z" fill="#f7a7b8" stroke="#745478" stroke-width="2.2"/>
      <path d="M-19 -34Q-8 -54 16 -52Q41 -57 56 -39Q65 -29 63 -12l5 3 -6 6 3 3 -7 2Q44 20 18 21Q-7 22 -18 7L-27 5 -23 0 -31 -4 -24 -10Q-29 -23 -19 -34Z" fill="#a986d1" stroke="#443452" stroke-width="4"/>
      <path d="M-19 -15Q-4 -26 11 -13Q25 -28 52 -23Q63 -21 60 -9Q58 5 45 11Q19 23 -3 12Q-13 8 -19 -3L-24 -4Z" fill="#dbb9e4"/>
      <!-- A jaunty raspberry beret. -->
      <path d="M-16 -46Q-31 -52 -22 -62Q-16 -71 2 -70Q20 -75 34 -66Q48 -61 43 -54Q35 -47 22 -45Q3 -40 -16 -46Z" fill="#f58098" stroke="#51394f" stroke-width="3.6"/>
      <path d="M-19 -58q9 -10 25 -9m-2 -3q-2 -9 5 -10l5 3q-6 3 -6 7" fill="#fa9fab" stroke="#51394f" stroke-width="2.5"/>
      <path d="M-13 -46Q14 -42 39 -56l0 6Q16 -36 -10 -39Z" fill="#bb6888" stroke="#51394f" stroke-width="2.7"/>
      <!-- Large reading eyes, freckles, and two tiny milk teeth. -->
      <ellipse cx="7" cy="-18" rx="13" ry="16" fill="#fff7da" stroke="#51394f" stroke-width="2.7" transform="rotate(-8 7 -18)"/>
      <ellipse cx="42" cy="-24" rx="10.7" ry="14.4" fill="#fff7da" stroke="#51394f" stroke-width="2.5" transform="rotate(-7 42 -24)"/>
      <ellipse cx="11" cy="-17" rx="8.2" ry="11" fill="#41344e"/><ellipse cx="45" cy="-23" rx="7.1" ry="10.1" fill="#41344e"/>
      ${dot(13,-22,3.9,'#fffbe5')}${dot(47,-27,3.5,'#fffbe5')}${dot(8,-12,1.6,'#d7e9ea')}${dot(43,-18,1.4,'#d7e9ea')}
      <path d="M-5 -36q6 -5 13 -4m26 0q4 -4 9 -3" fill="none" stroke="#624b78" stroke-width="3"/>
      <path d="M20 -9q5 -6 13 -3q4 3 -5 8q-4 1 -8 -5Z" fill="#5b405e"/><path d="M13 0q12 6 31 -7Q41 7 28 10Q19 11 13 0Z" fill="#6e415f" stroke="#51394f" stroke-width="2"/>
      <path d="m18 2 6 0 -1 5Zm17 -3 5 -3 -2 6Z" fill="#fff4dc"/><path d="M28 8q3 -5 9 -5q-3 4 -9 5Z" fill="#ee90a0"/>
      <ellipse cx="-6" cy="-1" rx="7" ry="3.6" fill="#ed99b3"/><ellipse cx="53" cy="-8" rx="5" ry="2.8" fill="#ed99b3"/>
      ${dot(-8,-2,.9,'#b6719b')}${dot(-4,-1,.9,'#b6719b')}
      <!-- Prune carries the brush in her paw. -->
      <g transform="rotate(-24 57 26)"><path d="M10 24q-6 3 0 7l65 -1 0 -8Z" fill="#eab575" stroke="#503c51" stroke-width="3"/>
      <path d="m65 21 23 -4 4 17 -27 -3Z" fill="#b7d4ce" stroke="#503c51" stroke-width="2.8"/><path d="m70 22 1 8m12 -11 3 13" fill="none" stroke="#6d969b" stroke-width="2.4"/>
      <path d="M88 18q6 -11 17 -9q10 3 22 -3q-2 19 -18 25q-12 5 -18 1Z" fill="#fdca8c" stroke="#503c51" stroke-width="3"/>
      <path id="brush-paint" d="M99 10q6 -3 10 -1q9 1 18 -3q-2 14 -12 22q-1 -6 -6 -4q-5 4 -5 -4q1 -4 -3 -3q-6 2 -2 -7Z" fill="#fd819a" stroke="#734557" stroke-width="1.7"/><path d="M113 13q5 1 9 -3" stroke="#ffe0d0" stroke-width="2.3" fill="none"/></g>
      <path d="M23 26q4 -12 13 -11q7 1 6 7q5 -2 6 3q-1 11 -15 13q-9 -1 -10 -6Z" fill="#aa85d2" stroke="#493651" stroke-width="3"/>
      <path d="m35 29 4 -5m1 8 4 -4" fill="none" stroke="#795b9f" stroke-width="1.8"/>
      </g>`;
  }
  function trail() {
    return `<g fill="none" stroke="#fff9df" stroke-linecap="round"><path d="M-68 15Q-114 22 -161 38" stroke-width="4" opacity=".86"/><path d="M-105 35Q-157 42 -190 64Q-229 90 -252 75Q-273 60 -259 47Q-245 33 -232 44Q-212 63 -256 88Q-278 99 -315 105" stroke-width="3" stroke-dasharray="9 10" opacity=".9"/><path d="M-92 45q-21 7 -36 16" stroke-width="2.7" opacity=".76"/></g>${glint(-175,15,7)}${glint(-231,100,6)}`;
  }
  function groundDecor() {
    return `<path d="M0 571q50 -37 66 0q34 -11 49 20q31 -1 48 27l24 12H0Z" fill="#9aa6bd"/><path d="M0 586q36 -23 59 0q23 -7 38 15q34 -1 53 29H0Z" fill="#c4bbce"/><path d="M1440 541q-33 -8 -57 19q-32 -3 -53 30q-45 -5 -70 40h180Z" fill="#a1adbf"/><path d="M1440 569q-42 -6 -61 28q-29 -1 -51 33h112Z" fill="#c5bfce"/>`;
  }
  function distantIsle(x,y,s) {
    return `<g transform="translate(${x} ${y}) scale(${s})" opacity=".79"><path d="m-50 0 13 25 10 4 15 26 8 -3 7 11 12 -28 13 -5 5 -14 18 -15Z" fill="#b19eb8"/><path d="m-43 3 28 7 13 39 -10 6 -16 -26 -9 -4Z" fill="#d0b3bf"/><path d="M-52 1Q-42 -11 -27 -9Q-15 -21 2 -14Q22 -20 33 -10Q45 -12 52 -1Q16 18 -27 11Z" fill="#a1c8b2"/>${pine(-13,-7,.51,'#8db5ae','#74a2a5')}${pine(6,-8,.7,'#91bcb3','#79a7ab')}${pine(22,-7,.37,'#9ac4b4','#7caaa9')}</g>`;
  }
  function pinSvg(i) {
    const t=stages[i];
    return `<svg viewBox="0 0 58 60" aria-hidden="true"><g stroke="#4e405b" stroke-linejoin="round" stroke-width="1.8"><path d="m5 43 6 9 7 1 8 5 6 -4 9 -1 10 -11Z" fill="#b79cb6"/><path d="M4 42q6 -8 20 -8q20 -4 29 7q-10 11 -28 9q-14 0 -21 -8Z" fill="#a4cf9f"/><path d="M19 24h20v19q-9 5 -20 0Z" fill="#f2d9b7"/><path d="m15 24 14 -17 14 17q-14 5 -28 0Z" fill="${t.roof[1]}"/><path d="M29 8V2l11 1 -10 5" fill="${t.flag}"/><path d="M10 32h10v11l-10 -2Zm28 -1 10 -2v12l-10 3Z" fill="#f8e5c2"/><path d="m7 32 8 -12 8 12q-7 3 -16 0Zm28 0 7 -13 9 10Z" fill="${t.roof[0]}"/><path d="M25 44v-7q4 -8 8 -1v8Z" fill="#8e7692"/><path d="M27 30v-2q1 -4 3 -1v3Z" fill="#ffbd6b"/></g></svg>`;
  }
  const api={stages,paints,backdrop,castle,bat,trail,glint,groundDecor,distantIsle,pinSvg};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else globalThis.ChromaArt=api;
})();
