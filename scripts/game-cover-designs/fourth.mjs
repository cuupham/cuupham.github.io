// Original 640×360 cover illustrations; the scene builder paints the shared atmosphere.
const cap = (x,y,label,fill='#fff1ca',size=34,weight=800) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="middle">${label}</text>`;
const gradient = (id,hi,lo) => `<linearGradient id="${id}" x2=".28" y2="1"><stop stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>`;
const star = (x,y,s,fill='#ffe49d') =>
  `<path d="M${x},${y-s}q2 ${s-2} ${s} ${s}q-${s-2} 2 -${s} ${s}q-2 -${s-2} -${s} -${s}q${s-2} -2 ${s} -${s}z" fill="${fill}"/>`;
const coin = (cx,cy,r,accent) =>
  `<circle cx="${cx+2}" cy="${cy+4}" r="${r}" fill="#101b2a" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}" stroke="#e9fff4" stroke-opacity=".35" stroke-width="2"/><ellipse cx="${cx-r*.26}" cy="${cy-r*.3}" rx="${r*.36}" ry="${r*.22}" fill="#fff" opacity=".23"/>`;

function tube(x, y, balls) {
  return `<g transform="translate(${x} ${y})">
    <path d="M-27 0v145a27 27 0 0 0 54 0V0Z" fill="#c6ffef" fill-opacity=".14" stroke="#bdf5e9" stroke-width="3.5"/>
    <path d="M-19 15v119m36-10v22c0 17-10 20-16 21" fill="none" stroke="#fff" stroke-opacity=".44" stroke-width="3.6" stroke-linecap="round"/>
    ${balls.map((color,i)=>coin(0,143-i*40,18,color)).join('')}
    <ellipse rx="29" ry="7" fill="#9dfeef" fill-opacity=".19" stroke="#c2ebed" stroke-width="2.5"/>
  </g>`;
}

function tile(face, label, x, y, width, height, {fg='#fff2d8', font=32, stroke='#fff2d8', radius=10} = {}) {
  return `<g transform="translate(${x} ${y})"><rect y="5" width="${width}" height="${height}" rx="${radius}" fill="#111b2f" opacity=".55"/><rect width="${width}" height="${height}" rx="${radius}" fill="${face}" stroke="${stroke}" stroke-opacity=".45" stroke-width="1.5"/><path d="M9 8h${width-18}" stroke="#fff" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"/>${label===''?'':cap(width/2,height*.67,label,fg,font)}</g>`;
}

const gemColors=[
  ['#43b8ba','#a5f9eb','#236877'],
  ['#e48696','#ffd5d2','#a74276'],
  ['#e9af50','#fff0ac','#a9683c'],
  ['#909cf5','#dfddff','#574f9f'],
  ['#80cd6c','#eff8a9','#3d805c'],
];
function gem(cx,cy,i,scale=1) {
  const [body,light,dark]=gemColors[i];
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
    <path d="M0-21 18-13l5 14-11 17H-12L-23 1l5-14Z" fill="${body}" stroke="${light}" stroke-opacity=".7" stroke-width="1.6"/>
    <path d="M0-21 8-7l10-6M-18-13-7-7 0-21M-23 1-7-7-12 18M23 1 8-7 12 18M-12 18 0 9l12 9" fill="${dark}" fill-opacity=".55"/>
    <path d="m-7-7 15 0 6 8-14 8-13-8z" fill="${light}" fill-opacity=".65"/>
    <path d="m-12-12 6-3 3 4-7 3" fill="none" stroke="#fff" stroke-opacity=".45" stroke-linecap="round"/>
  </g>`;
}

const covers = {
  'doan-so': {
    palette: ['#5476a8','#132847','#a76c8e','#482f57','#ffd27c'],
    art: `
      <defs>${gradient('num-card','#ffd89b','#b97465')}${gradient('num-blue','#669dbe','#34507c')}</defs>
      <g fill="none" stroke="#c8d9f7" stroke-opacity=".14" stroke-width="2"><circle cx="321" cy="165" r="135"/><circle cx="321" cy="165" r="159"/><path d="M100 165h440M321 38v255" stroke-dasharray="2 8"/></g>
      <ellipse cx="317" cy="295" rx="195" ry="28" fill="#120f2c" opacity=".43"/>
      <g filter="url(#shadow)">
        <g transform="translate(127 127) rotate(-15 58 70)">${tile('url(#num-blue)','24',0,0,114,136,{font:55})}<path d="M44 104h26" stroke="#ccf7ed" stroke-width="4" stroke-linecap="round" opacity=".5"/></g>
        <g transform="translate(398 128) rotate(15 58 70)">${tile('url(#num-blue)','76',0,0,114,136,{font:55})}<path d="M44 104h26" stroke="#ccf7ed" stroke-width="4" stroke-linecap="round" opacity=".5"/></g>
        <g transform="translate(249 73) rotate(4 71 97)"><rect x="0" y="8" width="142" height="191" rx="20" fill="#6b3654"/><rect width="142" height="191" rx="20" fill="url(#num-card)" stroke="#ffe2ab" stroke-width="4"/><rect x="10" y="10" width="122" height="171" rx="14" fill="none" stroke="#f6e5b2" stroke-width="2" opacity=".64"/>${cap(71,133,'?','#552844',112)}</g>
      </g>
      <g stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M196 96V52m-12 13 12-13 12 13" stroke="#9debb7"/><path d="M448 267v35m-12-13 12 13 12-13" stroke="#ffad9b"/></g>
      ${star(421,78,13)}${star(96,224,9)}${star(532,205,13,'#b4f2dd')}${star(234,286,7)}
    `,
  },
  'nem-phi-tieu': {
    palette: ['#6c5875','#23213b','#a25445','#462633','#ffbb71'],
    art: `
      <defs>${gradient('dart-rim','#e9a773','#875050')}${gradient('dart-in','#fff1bd','#aa7282')}</defs>
      <path d="M87 62h465M82 93h475M78 127h484M73 161h494M70 194h500" stroke="#fbb8a2" stroke-opacity=".12" fill="none" stroke-width="2"/>
      <g fill="none" stroke="#e7b595" stroke-width="3" opacity=".27"><path d="M90 182q230-26 460 0"/><path d="M116 176v13m38-16v15m39-18v15m252-12v15m37-13v13m40-11v13"/></g>
      <ellipse cx="325" cy="306" rx="162" ry="22" fill="#1c1025" opacity=".62"/>
      <g filter="url(#shadow)">
        <circle cx="328" cy="177" r="118" fill="#261d35"/>
        <circle cx="319" cy="169" r="119" fill="url(#dart-rim)" stroke="#ffc9a1" stroke-width="3"/>
        <circle cx="319" cy="169" r="106" fill="#322a48" stroke="#793f55" stroke-width="2"/>
        <path d="M319 169V66A103 103 0 0 1 392 96ZM319 169h103a103 103 0 0 1-30 73ZM319 169v103a103 103 0 0 1-73-30ZM319 169H216a103 103 0 0 1 30-73Z" fill="url(#dart-in)"/>
        <path d="M319 66v206M216 169h206M246 96l146 146M246 242 392 96" stroke="#f3b58a" stroke-width="2" opacity=".7"/>
        <circle cx="319" cy="169" r="83" fill="none" stroke="#66a795" stroke-width="10"/><circle cx="319" cy="169" r="68" fill="none" stroke="#ffc683" stroke-width="1.5"/>
        <circle cx="319" cy="169" r="49" fill="none" stroke="#d36b7e" stroke-width="10"/><circle cx="319" cy="169" r="26" fill="#c87471" stroke="#ffddb1" stroke-width="2.5"/>
        <circle cx="319" cy="169" r="13" fill="#ffe1a4"/><circle cx="319" cy="169" r="6" fill="#672c49"/>
      </g>
      <g fill="none" stroke="#fceab2" opacity=".78" stroke-width="3" stroke-linecap="round"><path d="M421 120h22v22m-22 79h22v-22M217 120h-22v22m22 79h-22v-22"/><path d="M319 38v24m0 222v24M188 169h24m215 0h24"/></g>
      ${star(146,112,15,'#e8a8a4')}${star(494,235,14)}${star(480,94,9)}
    `,
  },
  'oan-tu-ti': {
    palette: ['#438389','#173853','#b86d73','#693759','#fbd09a'],
    art: `
      <defs>${gradient('hand-peach','#ffd7aa','#ca785f')}${gradient('hand-amber','#ffe4a0','#d78a56')}${gradient('hand-pink','#ffe1c1','#d98296')}</defs>
      <path d="M101 225q133-171 218-141t221 143M113 273q125 19 215 21t200-21" fill="none" stroke="#d3ffc5" stroke-opacity=".2" stroke-width="2.5" stroke-dasharray="5 10"/>
      <ellipse cx="323" cy="285" rx="217" ry="24" fill="#1f1a36" opacity=".56"/>
      <g filter="url(#shadow)">
        <rect x="109" y="110" width="132" height="146" rx="22" transform="rotate(-12 175 183)" fill="#42647d" stroke="#a0dcdc" stroke-width="3"/>
        <rect x="399" y="110" width="132" height="146" rx="22" transform="rotate(12 465 183)" fill="#8c5675" stroke="#e9abb7" stroke-width="3"/>
        <rect x="253" y="72" width="134" height="174" rx="24" fill="#b26759" stroke="#ffcf96" stroke-width="3"/>
      </g>
      <g stroke="#603a44" stroke-width="4" stroke-linejoin="round">
        <path d="M144 219v-32c-8-16-6-24 1-39 3-7 11-10 18-7 4-8 13-11 20-7 6-5 13-4 17 2 9-1 16 5 16 12v29c0 13-8 21-17 28v14z" fill="url(#hand-peach)"/>
        <path d="M304 221v-29l-14-25c-3-7 0-13 5-14l9 3-13-40c-2-7 1-12 6-14 6-1 11 4 13 9l15 32 8-36c2-7 7-11 13-9s8 8 7 14l-3 51c10 1 13 7 12 18l-10 18v22z" fill="url(#hand-amber)"/>
        <path d="M446 225v-24l-21-33c-3-6 1-12 7-12 4 0 8 4 14 9l-2-46c1-5 5-8 9-6 4 1 6 5 7 9l1 32 4-45c1-7 5-10 11-9 4 1 6 6 6 11l-2 44 9-36c1-5 6-8 11-7 4 2 6 6 5 12l-7 35 11-19c2-5 8-5 12-2 3 3 3 7 1 13l-11 38c-2 9-9 13-13 19v18z" fill="url(#hand-pink)"/>
      </g>
      <path d="M152 154v18m21-26v19m18-19v20m17-22v18m-44 20q13-7 28 2m124-16q13 1 20 16m116-7q17-8 33 1" stroke="#965248" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${star(119,75,11,'#acffe4')}${star(409,51,11)}${star(524,88,14,'#ffcadd')}${star(317,279,10)}
    `,
  },
  'xep-mau': {
    palette: ['#956595','#422846','#a77074','#543759','#f6db9e'],
    art: `
      <g stroke="#a7e9df" opacity=".22" fill="none"><path d="M105 208v-96h48v96m19-55h55v57m221-72v72m31-73h42v73" stroke-width="4"/><path d="M118 114v80m383-53v60M93 220h449M124 240h393" stroke-width="2"/><circle cx="496" cy="108" r="16"/><circle cx="138" cy="78" r="8"/></g>
      <ellipse cx="330" cy="284" rx="217" ry="22" fill="#152b4a" opacity=".55"/>
      <rect x="119" y="274" width="413" height="16" rx="8" fill="#447981" stroke="#bbede0" stroke-width="2"/>
      <g filter="url(#shadow)">
        ${tube(164,106,['#ed8992','#ed8992','#efb277'])}
        ${tube(265,106,['#8bd68b','#8bd68b','#8bd68b'])}
        ${tube(366,106,['#87bbf6','#87bbf6'])}
        ${tube(466,106,['#e6a171'])}
      </g>
      <path d="M361 63q37-28 89 5l13 13m-11-1 13 3V70" fill="none" stroke="#f9d784" stroke-width="3" stroke-dasharray="5 6" stroke-linecap="round"/>
      <g filter="url(#shadow)">${coin(382,56,17,'#87c1f4')}</g>
      ${star(221,77,13,'#d6f8b8')}${star(530,163,11)}${star(105,262,8)}
    `,
  },
  'tinh-nhanh': {
    palette: ['#4d788d','#152642','#a26269','#4e304d','#ffcf6e'],
    art: `
      <defs>${gradient('clock-edge','#ffe7ac','#b16b6b')}${gradient('clock-dial','#527b8f','#263f61')}</defs>
      <path d="M92 81 q190-72 444 14M100 141q181-76 407 24M123 226q163-50 408 27" fill="none" stroke="#add3e5" stroke-opacity=".18" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="324" cy="295" rx="194" ry="23" fill="#261a46" opacity=".53"/>
      <g transform="translate(319 171)" filter="url(#shadow)">
        <path d="M-15-94v-29h30v29m-26-31h22" fill="#ca8b77" stroke="#ffe3a0" stroke-width="3" stroke-linecap="round"/>
        <rect x="-23" y="-131" width="46" height="17" rx="5" fill="#efb679" stroke="#ffe3a0" stroke-width="2.5"/>
        <circle cy="5" r="101" fill="#69445d"/><circle r="99" fill="url(#clock-edge)" stroke="#ffdf9a" stroke-width="4"/>
        <circle r="85" fill="url(#clock-dial)" stroke="#5f4c75" stroke-width="3"/>
        <path d="M0-67v11m67 56H56M0 67V56M-67 0h11m104-48-8 8m8 88-8-8m-88 8 8-8m-8-88 8 8" stroke="#e6f2b9" stroke-width="3" stroke-linecap="round"/>
        <path d="M0 0 35-44M0 0l-24 23" fill="none" stroke="#ffd883" stroke-width="5" stroke-linecap="round"/><circle r="7" fill="#ffeeb2"/>
      </g>
      <g transform="translate(104 117) rotate(-13 45 35)" filter="url(#shadow)">${tile('#6475a3','+',0,0,89,72,{font:49})}</g>
      <g transform="translate(437 161) rotate(14 44 36)" filter="url(#shadow)">${tile('#a65d7a','×',0,0,89,72,{font:49})}</g>
      <g transform="translate(188 230) rotate(-9 98 34)" filter="url(#shadow)">${tile('#efaa77','7 × 6',0,0,196,65,{fg:'#523253',font:35})}</g>
      ${star(445,83,14)}${star(167,63,9,'#cef0db')}${star(523,130,10)}
    `,
  },
  'do-vui': {
    palette: ['#584f9a','#15183e','#725b9b','#37234d','#fed986'],
    art: `
      <defs>${gradient('quiz-card','#6d67b1','#303360')}${gradient('quiz-ladder','#edca8f','#b46475')}</defs>
      <path d="M152 30 99 259h166zM495 30l-96 229h145z" fill="#abdeff" opacity=".13"/>
      <g fill="none" stroke="#d7adf4" opacity=".28"><ellipse cx="320" cy="277" rx="235" ry="28"/><ellipse cx="320" cy="277" rx="173" ry="48"/><path d="M102 237q224-59 436 0" stroke-width="2"/></g>
      <ellipse cx="322" cy="294" rx="204" ry="24" fill="#1a143a" opacity=".58"/>
      <g filter="url(#shadow)">
        <rect x="132" y="77" width="282" height="192" rx="22" fill="#212047" stroke="#d69cd0" stroke-width="3"/>
        <rect x="143" y="89" width="260" height="73" rx="13" fill="url(#quiz-card)" stroke="#aaa7e8" stroke-opacity=".7" stroke-width="2"/>
        ${cap(274,146,'?','#fff2b2',52)}
        <rect x="145" y="175" width="122" height="32" rx="8" fill="#4e72a4" stroke="#9cd4df" stroke-width="1.5"/>
        <rect x="278" y="175" width="123" height="32" rx="8" fill="#725baf" stroke="#bba2e7" stroke-width="1.5"/>
        <rect x="145" y="219" width="122" height="32" rx="8" fill="#7962a6" stroke="#d1aee6" stroke-width="1.5"/>
        <rect x="278" y="219" width="123" height="32" rx="8" fill="#dca272" stroke="#ffe2a9" stroke-width="2"/>
        <path d="M176 191h62m72 0h59m-193 44h62m72 0h59" stroke="#f4e1bb" stroke-width="2.5" stroke-linecap="round" opacity=".67"/>
        <g transform="translate(435 74)">
          <rect width="83" height="194" rx="15" fill="#212047" stroke="#c4b0e3" stroke-width="2"/>
          ${[0,1,2,3,4,5,6].map((i)=>`<rect x="12" y="${12+i*25}" width="59" height="18" rx="6" fill="${[0,3,6].includes(i)?'url(#quiz-ladder)':'#695da2'}"/><circle cx="22" cy="${21+i*25}" r="2" fill="#ffe9ae"/><path d="M31 ${21+i*25}h30" stroke="#fff0c6" opacity=".55"/>`).join('')}
        </g>
      </g>
      ${star(119,55,15,'#b5e0fb')}${star(527,62,18)}${star(419,215,8)}
    `,
  },
  'noi-ba': {
    palette: ['#526ca1','#252848','#93658d','#4b375f','#ffd385'],
    art: `
      <g fill="none" stroke="#d1cafa" stroke-opacity=".22"><circle cx="317" cy="172" r="139"/><circle cx="317" cy="172" r="151"/><path d="M92 175h456M315 30v286" stroke-dasharray="4 7"/></g>
      <ellipse cx="321" cy="302" rx="171" ry="20" fill="#201530" opacity=".68"/>
      <g transform="translate(314 180) rotate(-6) translate(-314 -180)" filter="url(#shadow)">
        <rect x="156" y="63" width="325" height="242" rx="20" fill="#302a4a" stroke="#b7a2d3" stroke-width="3"/>
        ${Array.from({length:20},(_,i)=>{const x=170+(i%5)*61,y=76+Math.floor(i/5)*55;return `<rect x="${x}" y="${y}" width="55" height="49" rx="9" fill="${[6,7,8].includes(i)?'#785550':'#443b61'}" stroke="${[6,7,8].includes(i)?'#ffd38a':'#71658d'}" stroke-opacity=".75"/>`;}).join('')}
        <path d="M258 155h125" stroke="#ffe09a" stroke-opacity=".65" stroke-width="12" stroke-linecap="round"/>
        ${[0,1,3,4,2,3,2,2,2,0,4,0,1,3,1,1,4,3,0,2].map((v,i)=>gem(197+(i%5)*61,100+Math.floor(i/5)*55,v,.94)).join('')}
      </g>
      ${star(417,115,16)}${star(372,166,15)}${star(153,117,11,'#caf6ff')}${star(510,210,14,'#ffd491')}
    `,
  },
  'doan-chu': {
    palette: ['#507f87','#23364d','#b1757c','#654657','#ffd48e'],
    art: `
      <defs>${gradient('letter-paper','#567367','#334d5c')}</defs>
      <path d="M110 99 220 40m-90 80 84-55m213-16 111 59m-74-29 70 49" stroke="#def0c6" stroke-opacity=".15" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="315" cy="291" rx="210" ry="28" fill="#30243c" opacity=".57"/>
      <g transform="translate(320 170) rotate(-8) translate(-320 -170)" filter="url(#shadow)">
        <rect x="122" y="65" width="394" height="212" rx="20" fill="url(#letter-paper)" stroke="#a9d7ad" stroke-width="3"/>
        <rect x="133" y="76" width="372" height="187" rx="12" fill="#293c52" opacity=".7"/>
        ${['S','Ư','Ơ','N','G','T','R','Ă','N','G','', '', '', '', ''].map((v,i)=>tile(
           i<5?'#4c877c':i<10?[5,6,9].includes(i)?'#579d80':i===7?'#c38962':'#706387':'#47546c',v,140+(i%5)*73,83+Math.floor(i/5)*58,63,49,{font:32,stroke:'#c7e6bb',radius:8})).join('')}
      </g>
      <g transform="translate(478 242) rotate(-16)" filter="url(#shadow)">${tile('#c18b71','Ă',0,0,57,55,{fg:'#452e42',font:33})}</g>
      ${star(116,152,14,'#b9e7a8')}${star(480,64,14)}${star(397,305,10,'#edf4c0')}
    `,
  },
  'bat-bong': {
    palette: ['#566fb1','#253055','#8864a3','#443258','#ffc682'],
    art: `
      <defs>${gradient('catch-basket','#ffd58e','#b06466')}${gradient('catch-red','#ffb9a2','#ce6592')}${gradient('catch-blue','#b8f0ed','#5689c8')}${gradient('catch-star','#fff2a9','#d99f68')}</defs>
      <path d="M90 115q60-49 123 0t112-13q56-49 116 0t108 9" fill="none" stroke="#f1d2ff" stroke-opacity=".24" stroke-width="3"/>
      <g fill="none" stroke-linecap="round" stroke-width="4" stroke-dasharray="9 10"><path d="M221 44q7 56 53 91" stroke="#ffb4bd" opacity=".52"/><path d="M387 45q-18 55-21 116" stroke="#ffeac6" opacity=".55"/><path d="M489 66q19 70-48 138" stroke="#abf8eb" opacity=".52"/></g>
      <ellipse cx="328" cy="305" rx="194" ry="25" fill="#1f193a" opacity=".62"/>
      <g filter="url(#shadow)">
        <circle cx="271" cy="137" r="38" fill="url(#catch-red)" stroke="#ffc8bb" stroke-width="3"/><path d="M240 123q21-22 50-11M242 153q28-14 64-11" fill="none" stroke="#ffd7b8" stroke-width="2" opacity=".65"/>
        <circle cx="369" cy="161" r="34" fill="url(#catch-star)" stroke="#fff3b8" stroke-width="3"/><path d="m370 143 4 12 13 1-10 8 3 12-11-7-11 7 3-12-10-8 14-1z" fill="#935c79" opacity=".7"/>
        <circle cx="445" cy="198" r="26" fill="url(#catch-blue)" stroke="#c6f7ee" stroke-width="2.5"/><path d="M428 188q17-10 33 0m-34 13q19-9 38-1" stroke="#f2ffdc" stroke-width="2" opacity=".6" fill="none"/>
        <path d="M221 226h218l-29 67q-10 17-35 18H285q-29-2-35-18z" fill="url(#catch-basket)" stroke="#773d55" stroke-width="4"/>
        <ellipse cx="330" cy="224" rx="110" ry="19" fill="#683852" stroke="#ffc582" stroke-width="6"/>
        <path d="M250 246q80 25 163 0m-153 20q69 24 144 0m-133 19q57 19 122 0M279 242l14 55m25-48 6 57m31-57-5 57m29-61-14 54" stroke="#7c4d6b" opacity=".64" stroke-width="3" fill="none"/>
        <path d="M233 231q94 30 195 0" fill="none" stroke="#ffe4a1" stroke-width="4" stroke-linecap="round"/>
      </g>
      ${star(188,177,15)}${star(493,137,12,'#caedff')}${star(525,227,10)}
    `,
  },
  'nho-so': {
    palette: ['#586997','#252d53','#a66786','#563759','#ffc888'],
    art: `
      <defs>${gradient('memory-green','#9cdbaf','#558f9b')}${gradient('memory-blue','#aebbee','#6770b0')}${gradient('memory-red','#f5bf92','#b16d87')}</defs>
      <path d="M136 139q188-138 369 0M99 190q209-147 444 0M111 261q212-71 424 0" fill="none" stroke="#dfcaf9" stroke-opacity=".17" stroke-width="2.5" stroke-dasharray="4 8"/>
      <ellipse cx="315" cy="289" rx="206" ry="25" fill="#251a40" opacity=".55"/>
      <g filter="url(#shadow)">
        <g transform="translate(122 116) rotate(-13 59 74)">${tile('url(#memory-green)','7',0,0,118,149,{fg:'#274655',font:80,radius:17})}<path d="M43 127h32" stroke="#eff4b3" stroke-width="4" opacity=".6" stroke-linecap="round"/></g>
        <g transform="translate(263 83) rotate(-2 59 77)">${tile('url(#memory-blue)','0',0,0,118,156,{fg:'#35375f',font:84,radius:17})}<path d="M43 133h32" stroke="#e8d5fc" stroke-width="4" opacity=".6" stroke-linecap="round"/></g>
        <g transform="translate(405 116) rotate(13 59 74)">${tile('url(#memory-red)','4',0,0,118,149,{fg:'#563652',font:80,radius:17})}<path d="M43 127h32" stroke="#ffe5b3" stroke-width="4" opacity=".62" stroke-linecap="round"/></g>
      </g>
      <path d="M244 233q75 44 151 0m-10-2 12 2-5 10" stroke="#ffda9f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".65"/>
      <circle cx="319" cy="296" r="4.5" fill="#ffda9f"/><circle cx="298" cy="294" r="3.2" fill="#ffda9f" opacity=".6"/><circle cx="340" cy="294" r="3.2" fill="#ffda9f" opacity=".6"/>
      ${star(222,58,13,'#d0f8e4')}${star(443,77,15)}${star(108,210,11,'#ffd4a9')}
    `,
  },
  'truot-so': {
    palette: ['#598f9a','#24435c','#a86968','#644458','#ffd38f'],
    art: `
      <defs>${gradient('slide-case','#c79677','#8b5260')}${gradient('slide-piece','#ffc192','#cf8d80')}${gradient('slide-green','#c8e3a4','#75a995')}</defs>
      <path d="M88 248q171-39 464 11m-468 17q178-45 455 24m-418-12q188-24 391 20" fill="none" stroke="#ffd4b0" stroke-opacity=".21" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="332" cy="302" rx="170" ry="23" fill="#2b253e" opacity=".54"/>
      <g transform="translate(320 176) rotate(-7) translate(-320 -176)" filter="url(#shadow)">
        <rect x="166" y="36" width="309" height="285" rx="20" fill="#6d435a"/>
        <rect x="162" y="35" width="309" height="278" rx="19" fill="url(#slide-case)" stroke="#ffcb96" stroke-width="3"/>
        <rect x="174" y="47" width="283" height="254" rx="12" fill="#513849" stroke="#d39884" stroke-width="2"/>
        ${Array.from({length:16},(_,i)=>{const x=180+(i%4)*67,y=53+Math.floor(i/4)*61;return i===14?`<rect x="${x}" y="${y}" width="58" height="53" rx="8" fill="#322c45" stroke="#bf8ea2" stroke-dasharray="4 3"/>`:
          tile(i===15?'url(#slide-green)':'url(#slide-piece)',i===15?'15':i+1,x,y,58,53,{fg:i===15?'#314c51':'#643d57',font:25,radius:7});}).join('')}
        <path d="M396 267h-49m0 0 10-9m-10 9 10 9" fill="none" stroke="#ffe7ac" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      ${star(132,110,14,'#b2f2df')}${star(516,163,13)}${star(501,267,10,'#eeaabc')}
    `,
  },
  'nhay-vuot': {
    palette: ['#786298','#3c355c','#d28772','#64475f','#ffca83'],
    art: `
      <defs>${gradient('run-track','#dc906e','#ad6874')}${gradient('run-runner','#ffde9c','#ea7e75')}</defs>
      <circle cx="478" cy="102" r="60" fill="#ffc583" opacity=".32"/><circle cx="478" cy="102" r="47" fill="#ffca87" opacity=".56"/>
      <path d="M0 192q95-64 180 0 71-69 151 0 95-55 176-8 65-51 133-2v78H0z" fill="#6f688b" opacity=".68"/>
      <path d="M0 220q126-36 239 0 102-65 217-7 86-26 184 5v142H0z" fill="#6f576e" opacity=".66"/>
      <path d="M0 281q205-61 640-25v104H0z" fill="url(#run-track)"/>
      <path d="M0 311q237-70 640-35M82 332q246-55 485-40" fill="none" stroke="#ffc793" stroke-opacity=".63" stroke-width="3"/>
      <ellipse cx="352" cy="282" rx="180" ry="19" fill="#713e5d" opacity=".53"/>
      <g filter="url(#shadow)">
        <path d="M390 212h70v63h-70z" fill="#ab695f" stroke="#6b475e" stroke-width="3"/><path d="M390 212l14-13h66l-10 13z" fill="#e9a277" stroke="#9a605e" stroke-width="2"/><path d="m460 212 10-13v60l-10 16z" fill="#754759"/>
        <path d="M401 225l47 40m0-40-47 40" stroke="#ffcd83" stroke-width="3" stroke-linecap="round" opacity=".9"/>
        <path d="M289 170l57-19 29 30-12 10-26-17-36 34z" fill="#344566" stroke="#262e4e" stroke-width="4" stroke-linejoin="round"/>
        <path d="M301 201l-20 18-53-11-18 13-23-5 22-20 58 4 13-21z" fill="#516278" stroke="#292f51" stroke-width="4" stroke-linejoin="round"/>
        <path d="M323 137l-34 5-23-23-13 5 26 43 32-4" stroke="#3d415f" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M309 131q14-20 37-7l11 25-38 37-34-15 14-16z" fill="url(#run-runner)" stroke="#874e66" stroke-width="3" stroke-linejoin="round"/>
        <path d="M346 135l31-8 20-22" stroke="#e99878" stroke-width="11" stroke-linecap="round" fill="none"/>
        <circle cx="355" cy="105" r="24" fill="#f8bc8c" stroke="#8a5065" stroke-width="2.5"/>
        <path d="M332 105q3-24 23-25 23 0 26 21l14 6h-31l-8-9z" fill="#4a496f" stroke="#383653" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="366" cy="106" r="2.5" fill="#4a3554"/>
        <path d="M364 186l11-10 15 7 3 9-27 6z" fill="#fff1ba" stroke="#b05c72" stroke-width="2.5"/>
      </g>
      <path d="M109 192h54m-36 18h59m-40 20h22m41-75h35m-95 99h20" stroke="#ffe09e" stroke-width="4" stroke-linecap="round" opacity=".68"/>
      ${star(458,161,12)}${star(496,195,9,'#ffd2b1')}${star(218,90,10,'#ffe5bb')}
    `,
  },
};

export default covers;
