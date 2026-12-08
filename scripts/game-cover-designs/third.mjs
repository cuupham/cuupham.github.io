const lit = (id, first, last) => `<linearGradient id="${id}" x2="0.25" y2="1"><stop stop-color="${first}"/><stop offset="1" stop-color="${last}"/></linearGradient>`;
const glint = (x, y, r, color = '#fff5c9') => `<path d="M${x-r} ${y}h${r*2}m-${r} -${r}v${r*2}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
const circles = (points, fill, radius = 4) => points.map(([x,y,r = radius]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');

const leaf = '<path d="M-24 18C-41-7-18-33 26-31 34 11 14 34-12 26Z" fill="#6fe3a2"/><path d="M-26 27Q-5 8 14-13m-20 22-1-20m5 12 19-2" fill="none" stroke="#245b50" stroke-width="4" stroke-linecap="round"/>';
const card = (x,y,angle,kind) => `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shadow)"><rect x="-57" y="-74" width="114" height="148" rx="13" fill="#251948"/><rect x="-57" y="-80" width="114" height="145" rx="13" fill="${kind === 'back' ? 'url(#cardBack)' : 'url(#cardFace)'}" stroke="${kind === 'back' ? '#a498f2' : '#ebdafa'}" stroke-width="3"/>
    ${kind === 'back' ? '<rect x="-43" y="-66" width="86" height="118" rx="8" fill="none" stroke="#ae9cf0" stroke-width="2" opacity=".6"/><path d="M0-50 22-8 0 34-22-8Z" fill="#c7aafb"/><path d="M0-32 11-8 0 17-11-8Z" fill="#7550b4"/>' : `<circle cy="-7" r="40" fill="#c7e8d3"/><g transform="translate(0 -5) scale(.82)">${leaf}</g>`}
  </g>`;

const domino = (x, y, angle, left, right, fill='url(#dominoIvory)') => `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shadow)"><rect x="-79" y="-40" width="158" height="84" rx="11" fill="#31515b"/><rect x="-79" y="-46" width="158" height="82" rx="11" fill="${fill}" stroke="#ebfff6" stroke-width="3"/><path d="M0-37V28" stroke="#83a4a8" stroke-width="3" stroke-linecap="round"/>${circles(left.map(([dx,dy])=>[dx-39,dy-4]),'#1d4051',6)}${circles(right.map(([dx,dy])=>[dx+39,dy-4]),'#1d4051',6)}</g>`;
const DOMINO_PIPS = [[0,0],[-20,-20],[20,20],[-20,20],[20,-20],[-20,0],[20,0]];

const orangeWedge = (x,y,rotation,scale) => `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})" filter="url(#shadow)">
  <path d="M-103 2A105 105 0 0 0 103 2L101 20A103 103 0 0 1-101 20Z" fill="#bd5d27"/>
  <path d="M-103 0A103 103 0 0 0 103 0Z" fill="#ffb440" stroke="#ffe876" stroke-width="6"/>
  <path d="M-92 5A92 92 0 0 0 92 5Z" fill="#f6853d"/>
  <path d="M-80 9H-16L-61 58ZM-6 12 1 81-46 68ZM11 11 55 67 14 81ZM26 9H79L64 53Z" fill="#ffcf66"/>
  <path d="M-85 27 0 13 85 27m-140 31 55-45 55 45M0 77V13" fill="none" stroke="#ffed9f" stroke-width="3" opacity=".7"/>
</g>`;

const kiwi = (x,y,rotation,scale) => `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})" filter="url(#shadow)">
  <ellipse cy="8" rx="66" ry="46" fill="#6b5334"/><ellipse rx="65" ry="45" fill="#b1d861" stroke="#796d42" stroke-width="4"/><ellipse rx="41" ry="28" fill="#d3e98b"/><ellipse rx="15" ry="10" fill="#fff2ab"/>
  ${Array.from({length: 16}, (_,i)=>{const a=i*Math.PI/8;return `<ellipse cx="${(31*Math.cos(a)).toFixed(1)}" cy="${(20*Math.sin(a)).toFixed(1)}" rx="2" ry="4" transform="rotate(${(i*22.5+90)} ${(31*Math.cos(a)).toFixed(1)} ${(20*Math.sin(a)).toFixed(1)})" fill="#47543b"/>`;}).join('')}
</g>`;

function photo(x, y, changed) {
  return `<g transform="translate(${x} ${y})" filter="url(#shadow)">
    <rect x="-107" y="-75" width="214" height="154" rx="14" fill="#254854"/>
    <rect x="-106" y="-82" width="212" height="151" rx="12" fill="#fbefd8" stroke="#e9ffe8" stroke-width="3"/>
    <rect x="-96" y="-72" width="192" height="131" rx="6" fill="url(#postcardSky)"/>
    <circle cx="-48" cy="-44" r="18" fill="#ffcf71"/>
    <path d="M-96 3-60-28l39 31 36-37L65 7l31-24v65H-96z" fill="#6b9f83"/>
    <path d="M-96 24Q-50 8-12 24T96 18v32a9 9 0 0 1-9 9H-87a9 9 0 0 1-9-9z" fill="#3d7672"/>
    <path d="M-79 40Q-38 37-9 41m51 0h34" fill="none" stroke="#82c1a9" stroke-width="3" stroke-linecap="round"/>
    <path d="M-21 21h69v6h-69zm10-51h53v53h-53z" fill="#e4af67"/>
    <path d="M-23-17 15-44l41 27z" fill="#a94f4a"/>
    <path d="M-21-20 14-44l39 24" fill="none" stroke="#ffd187" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 22V2a6 6 0 0 1 12 0v20" fill="#644951"/>
    <rect x="${changed ? 34 : -5}" y="-9" width="10" height="11" rx="2" fill="#ffe2a1"/>
    ${changed ? '<path d="M-72 13q-5 5-9 0m9 0q5-5 9 0" fill="none" stroke="#fff0ce" stroke-width="3" stroke-linecap="round"/>' : '<path d="M64-38q-6-6-12-1 5-2 12 4 6-6 12-4-6-4-12 1" fill="#fff0ce"/>'}
  </g>`;
}

const stones = [
  [[-20,0],[-5,-14],[13,-7],[7,13],[24,7]], [[-14,-9],[2,7],[16,-5],[20,14]],
  [[-18,5],[-5,-10],[10,11],[19,-4]], [[-12,-5],[8,9]], [[-18,7],[1,-8],[18,3]],
  [[-13,5],[4,-9],[18,8]], [[-20,-3],[-4,9],[15,0]], [[-8,6],[9,-7]],
  [[-22,3],[-7,-6],[9,9],[22,-2]], [[-16,-7],[1,8],[18,-6]],
];
function pit(x,y,pebbles) {
  return `<g transform="translate(${x} ${y})">
    <ellipse rx="31" ry="27" fill="#f4b67c" opacity=".76"/><ellipse cy="-2" rx="29" ry="24" fill="#75494b"/><ellipse cy="2" rx="24" ry="18" fill="#9e6152"/>
    ${pebbles.map(([dx,dy],i)=>`<ellipse cx="${dx}" cy="${dy+2}" rx="6.5" ry="4.2" transform="rotate(${i*29} ${dx} ${dy+2})" fill="${i%3===0 ? '#77baaa' : '#e7d0a2'}"/>`).join('')}
  </g>`;
}

const fish = (x,y,scale,color,light) => `<g transform="translate(${x} ${y}) scale(${scale})">
  <path d="M54-3Q79-21 102-34l-15 29 18 29Q78 21 53 7Z" fill="${light}"/>
  <path d="M-11-24 17-47 42-17M2 22l20 22 18-24" fill="${light}"/>
  <path d="M-66 0Q-34-41 11-29 43-26 66 1 42 28 7 34-41 39-66 0Z" fill="${color}"/>
  <path d="M-61 5q38 19 91 3 15-5 24-10Q44 25 9 31-35 35-61 5Z" fill="${light}"/>
  <path d="M-31-18q13 19 0 35m41-29q10 7 14 14-10 12-25 17" fill="none" stroke="#fff3c2" stroke-width="3.5" opacity=".7" stroke-linecap="round"/>
  <circle cx="-46" cy="-5" r="7.5" fill="#fff3c2"/><circle cx="-48" cy="-6" r="3.8" fill="#153b48"/>
</g>`;

const disk = (x,y,rx,height,color,light) => `<g transform="translate(${x} ${y})"><path d="M-${rx} 0v${height}a${rx} 16 0 0 0 ${rx*2} 0V0Z" fill="${color}"/><ellipse rx="${rx}" ry="16" fill="${light}" stroke="#fff1d7" stroke-opacity=".38" stroke-width="2"/><ellipse rx="9" ry="5" fill="#613650"/><path d="M-${Math.round(rx*.73)} ${height-2}h${Math.round(rx*.34)}" stroke="#fff6e0" stroke-width="3" stroke-linecap="round" opacity=".45"/></g>`;


export default {
  'nho-hinh': {
    palette: ['#7766b3','#272249','#57376c','#282945','#a8e8bc'],
    art: `
      <defs>${lit('cardFace','#fff9e9','#dbbdf5')}${lit('cardBack','#8671cc','#4b397e')}</defs>
      <g fill="none" stroke="#d6a9ee" opacity=".23" stroke-width="3"><path d="M103 244Q233 165 288 209T526 143"/><path d="M118 266q96-48 164-31t217-48"/><path d="M163 93l362 105m-366-77 362 104"/></g>
      ${card(204,169,-14,'back')}${card(426,178,15,'back')}
      <path d="M244 117Q322 40 400 115" fill="none" stroke="#89e4be" stroke-width="4" stroke-dasharray="6 8" stroke-linecap="round"/>
      ${card(267,183,-8,'face')}${card(378,167,10,'face')}
      ${glint(324,76,12,'#c5f8d0')}${glint(144,139,8,'#d9c7f7')}${glint(490,127,8,'#e7c3ff')}${circles([[145,230,4],[503,218,5],[333,263,4]],'#ad9eec')}
    `,
  },
  'dua-thuyen': {
    palette: ['#6bd1cd','#19546c','#278d9a','#123a60','#ffcf78'],
    art: `
      <defs>${lit('canoe','#ffca67','#c26350')}${lit('river','#6dc7cc','#1f86ad')}</defs>
      <path d="M79 226q145-40 218-103 45-39 109-48 44-7 147 15l-7 62q-65 18-121 47-60 32-107 108H109z" fill="url(#river)" opacity=".95"/>
      <path d="M68 187q78 9 141-16 71-28 135-77l-63 19-51-25-84 24-32 19zm466-85-12 43q-58 11-130 51 33-48 73-60z" fill="#27626a"/>
      <path d="M112 218q105-15 169-59m-126 100q69-21 149-71m59 66q33-39 112-61m-76 5q53-32 110-38m-71-29 68-19" fill="none" stroke="#b0f2dc" stroke-width="4" stroke-linecap="round" opacity=".64"/>
      <path d="M119 279l33-46 48-1 29 31-30 25zM441 234l32-25 41 8 24 38-59 11z" fill="#34546b" stroke="#72949b" stroke-width="4"/>
      <path d="M130 270l31-28 32-1 15 14m245-18 27-19 30 6 17 21" fill="none" stroke="#9eb6a4" stroke-width="4" opacity=".57"/>
      <path d="M211 285q76-23 114-100m-102 97q53-12 80-47m85-26q41-15 58-36" fill="none" stroke="#f1ffe7" stroke-width="6" stroke-linecap="round" opacity=".83"/>
      <g transform="translate(326 182) rotate(34)" filter="url(#shadow)">
        <path d="M0-118Q44-69 44 6 42 66 2 102-38 68-41 8-45-67 0-118Z" fill="#713e4b"/>
        <path d="M0-123Q43-73 41 2 39 57 1 91-37 56-39 3-41-67 0-123Z" fill="url(#canoe)" stroke="#fff0b7" stroke-width="4"/>
        <path d="M0-96C37-56 30 34 2 66-26 36-35-56 0-96Z" fill="#543c52"/>
        <path d="M-14-65 15-65m-24 103h20" stroke="#bf7853" stroke-width="5" stroke-linecap="round"/>
        <ellipse cy="10" rx="20" ry="25" fill="#298a87"/><ellipse cy="-16" rx="17" ry="15" fill="#fff0a4"/>
        <path d="M-72 13 72-18" stroke="#edc7a0" stroke-width="7" stroke-linecap="round"/><path d="M-70 6Q-105 7-96 21-80 26-66 20zm140-33q35-8 35 7-16 13-31 9z" fill="#c0e5df"/>
      </g>
      ${glint(192,171,7,'#ffee98')}${glint(473,172,9,'#e5ffe0')}
    `,
  },
  'xep-domino': {
    palette: ['#539b8a','#153c4c','#30645c','#143248','#b6ffd4'],
    art: `
      <defs>${lit('dominoIvory','#ffffeb','#bccdcc')}${lit('dominoMint','#e5fbcc','#8fcbb8')}</defs>
      <g fill="none" stroke="#acddbf" opacity=".25" stroke-width="2"><ellipse cx="320" cy="194" rx="241" ry="100"/><ellipse cx="320" cy="194" rx="206" ry="80"/><path d="M94 170h447M100 218h451m-379-109v166m302-165v164"/></g>
      ${domino(184,177,-12,DOMINO_PIPS.slice(1,3),DOMINO_PIPS.slice(1,6))}
      ${domino(317,227,12,DOMINO_PIPS.slice(1,6),DOMINO_PIPS.slice(0,3),'url(#dominoMint)')}
      ${domino(444,159,-31,DOMINO_PIPS.slice(0,3),DOMINO_PIPS.slice(1,5))}
      <path d="M245 195l29 15m88-16 33-25" stroke="#c3ffd9" stroke-width="4" stroke-dasharray="4 8" stroke-linecap="round"/>
      ${glint(275,114,11,'#b6f6c9')}${glint(491,241,8,'#c7ffd7')}
    `,
  },
  'doan-hinh': {
    palette: ['#7e85b4','#30365c','#51527f','#252f52','#fbd393'],
    art: `
      <defs>${lit('puzzleSky','#ffe3a2','#d49b84')}<clipPath id="puzzleFrame"><rect x="157" y="66" width="326" height="225" rx="15"/></clipPath></defs>
      <rect x="146" y="59" width="348" height="244" rx="22" fill="#342c62" filter="url(#shadow)"/>
      <g clip-path="url(#puzzleFrame)">
        <rect x="157" y="66" width="326" height="225" fill="url(#puzzleSky)"/>
        <circle cx="285" cy="133" r="34" fill="#ffdd7c"/>
        <path d="M156 219l84-76 73 60 36-68 105 68 33-25v116H156z" fill="#627a9c"/>
        <path d="M153 238q54-19 95-14t68 21q87-41 169-30v80H153z" fill="#3d686d"/>
        <path d="M156 264q67-6 111-2t121 1q44 3 95-15m-315 26h104m41-1h132" fill="none" stroke="#91c6ad" stroke-width="4" opacity=".7"/>
        <path d="M157 66h105v76h-105zM374 66h109v76H374zM265 142h109v75H265zM375 217h109v74H375z" fill="#455785"/>
        <path d="M265 66v225m109-225v225m-217-149h326m-326 75h326" fill="none" stroke="#ffe2ad" stroke-width="3" opacity=".72"/>
      </g>
      <rect x="157" y="66" width="326" height="225" rx="15" fill="none" stroke="#fbedcf" stroke-width="4"/>
      <g transform="translate(440 85) rotate(-18)" filter="url(#shadow)">
        <rect x="-48" y="-31" width="96" height="62" rx="8" fill="#6c5e9d" stroke="#e6c9f6" stroke-width="3"/>
        <path d="M-23 13 0-12 20 7l10-10 9 16z" fill="#f2bc86"/><circle cx="-20" cy="-12" r="7" fill="#ffe2a0"/>
      </g>
      ${glint(511,97,9,'#ffe2a7')}${glint(113,203,8,'#e4c9fb')}${circles([[124,115,4],[527,213,4]],'#ccb4ed')}
    `,
  },
  'nhay-day': {
    palette: ['#6864b2','#242652','#553f90','#2c2857','#f8b5bc'],
    art: `
      <defs>${lit('athleteCoat','#ffb890','#df677c')}${lit('athletePants','#5e61b1','#373b88')}</defs>
      <path d="M108 272h426m-393 18h358m-312 19h267" stroke="#b59ce0" stroke-width="2" opacity=".26" stroke-linecap="round"/>
      <ellipse cx="326" cy="281" rx="128" ry="17" fill="#30274f" opacity=".76"/>
      <path d="M206 182C192 62 426 44 443 166 454 278 203 340 206 182Z" fill="none" stroke="#945fb0" stroke-width="10" opacity=".52"/>
      <path d="M211 175C205 71 416 55 439 158" fill="none" stroke="#f4c8c1" stroke-width="7" stroke-linecap="round" opacity=".62"/>
      <g filter="url(#shadow)">
        <path d="M310 171Q297 195 268 229l-17 21m73-77q24 26 18 51l-39 16" fill="none" stroke="#363b82" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M301 195 281 222m55-29 9 22" stroke="#7071ba" stroke-width="6" stroke-linecap="round"/>
        <path d="M256 240q-10-1-22 15l-12 6q0 13 25 8l19-18zm53-7q-7-7-24-3l-17-1q-12 8-1 17l28 7z" fill="#f9ead6"/>
        <path d="M222 265q13 3 26-1l16-13m3-7q18 6 29 3" fill="none" stroke="#7aaab7" stroke-width="4"/>
        <path d="M297 111 271 139l-55 23m102-54 36 19 71 36" fill="none" stroke="#e7a084" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M297 103q27-14 48 13l-9 72-44 4-16-35 15-42z" fill="url(#athleteCoat)" stroke="#ffd0a4" stroke-width="3"/>
        <path d="M312 116q1 19 15 31m-32 6q18 4 38-3" fill="none" stroke="#ffce9f" stroke-width="4" stroke-linecap="round"/>
        <path d="M298 77q-14 4-17-7 2-19 21-27 25-9 38 11l-27 6z" fill="#452d63"/>
        <ellipse cx="319" cy="77" rx="23" ry="28" fill="#edaa87"/>
        <path d="M294 76q-9-22 6-34 27-12 44 8 6 17-4 25-4-15-14-17-10 14-32 18z" fill="#452d63"/>
        <path d="M321 82q5 5 11 0" fill="none" stroke="#7a4753" stroke-width="3" stroke-linecap="round"/>
      </g>
      <path d="M210 165c-30 96 33 134 97 135 65 1 148-42 129-131" fill="none" stroke="#ffe4a5" stroke-width="7" stroke-linecap="round"/>
      <path d="M202 175l15-14m209 1 17 14" stroke="#f282a2" stroke-width="10" stroke-linecap="round"/>
      ${glint(480,197,10,'#ffd59a')}${glint(161,200,6,'#f4c2ef')}
    `,
  },
  'noi-chu': {
    palette: ['#629889','#1e4658','#3f7771','#1e4556','#ffd18a'],
    art: `
      <defs>${lit('letterTile','#fff0bf','#e3b982')}${lit('linkTile','#a8f1ca','#6cb8ab')}</defs>
      <path d="M125 233q68-96 167-72 61 19 103-24t114-6" fill="none" stroke="#a9e6d4" stroke-width="3" stroke-dasharray="5 9" opacity=".47" stroke-linecap="round"/>
      <path d="M151 263q90-22 158-19t182-26" fill="none" stroke="#b0e5d4" stroke-width="3" opacity=".28"/>
      <g transform="translate(191 175) rotate(-14)" filter="url(#shadow)">
        <rect x="-49" y="-48" width="98" height="103" rx="12" fill="#ad774f"/>
        <rect x="-49" y="-55" width="98" height="100" rx="12" fill="url(#letterTile)" stroke="#fff0c3" stroke-width="3"/>
        <path d="M-22 24 0-30l22 54m-33-18h22" fill="none" stroke="#4c4753" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <g transform="translate(287 194) rotate(7)" filter="url(#shadow)">
        <rect x="-49" y="-48" width="98" height="103" rx="12" fill="#386f69"/>
        <rect x="-49" y="-55" width="98" height="100" rx="12" fill="url(#linkTile)" stroke="#d9ffdc" stroke-width="3"/>
        <path d="M-21-25H21m-21 0v46m-18 0H18" fill="none" stroke="#276162" stroke-width="8" stroke-linecap="round"/>
      </g>
      <g transform="translate(435 162) rotate(12)" filter="url(#shadow)">
        <rect x="-49" y="-48" width="98" height="103" rx="12" fill="#ad774f"/>
        <rect x="-49" y="-55" width="98" height="100" rx="12" fill="url(#letterTile)" stroke="#fff0c3" stroke-width="3"/>
        <path d="M-21-25H21m-21 0v46m-18 0H18" fill="none" stroke="#4c4753" stroke-width="8" stroke-linecap="round"/>
      </g>
      <path d="M327 170q34-42 65-18" fill="none" stroke="#fffad2" stroke-width="6" stroke-dasharray="4 10" stroke-linecap="round"/>
      <path d="m380 144 12 8-16 3" fill="none" stroke="#fffad2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      ${glint(299,106,9,'#c9ffe1')}${glint(495,223,8,'#ffd69e')}${circles([[129,177,4],[366,242,5]],'#9be1ce')}
    `,
  },
  'chat-trai-cay': {
    palette: ['#8c8c69','#314e58','#4b735a','#263b4f','#ffc973'],
    art: `
      <path d="M92 240Q174 148 296 133T554 101m-443 163q58-55 131-74m186-32q71-18 110-27m-241 141 161-56" fill="none" stroke="#dfffbc" stroke-width="3" opacity=".34" stroke-linecap="round"/>
      <path d="M136 269q39-28 88-40m195-68q43-15 80-13m-266-33q38-21 76-23" fill="none" stroke="#f8ffd6" stroke-width="5" opacity=".64" stroke-linecap="round"/>
      ${kiwi(169,177,-23,.93)}
      <g transform="translate(385 128) rotate(19)" filter="url(#shadow)">
        <path d="M-93 0A94 94 0 0 0 93 0L90 18A94 94 0 0 1-91 18Z" fill="#3b6958"/>
        <path d="M-93 0A93 93 0 0 0 93 0Z" fill="#3b9b65" stroke="#7fbe6d" stroke-width="5"/>
        <path d="M-81 3A81 81 0 0 0 81 3Z" fill="#fff1ab"/>
        <path d="M-73 4A73 73 0 0 0 73 4Z" fill="#efa29a"/>
        <path d="M-70 5A70 70 0 0 0 70 5Z" fill="#dc6a77"/>
        <path d="M-43 13l4 8m18 12 7 7m12-27v8m19 28 2 8m16-32-4 8m29-20-7 6" stroke="#4b4557" stroke-width="4" stroke-linecap="round"/>
      </g>
      ${orangeWedge(305,190,-19,1)}
      ${orangeWedge(496,218,24,.48)}
      ${circles([[279,90,5],[289,62,4],[380,79,6],[408,212,6],[447,238,5],[235,257,7],[196,263,4],[237,150,5]],'#ffdc85')}
      ${glint(532,179,8,'#ffefb2')}${glint(115,123,8,'#c9e998')}
    `,
  },
  'tim-diem-khac': {
    palette: ['#64978e','#2e5366','#3e716e','#223f56','#ffce84'],
    art: `
      <defs>${lit('postcardSky','#ffe8ac','#a9d3b3')}</defs>
      <path d="M108 268q227-38 422 3m-378 21q161-15 302-4" fill="none" stroke="#b3d4ba" stroke-width="2.5" opacity=".4" stroke-linecap="round"/>
      <g transform="rotate(-7 200 170)">${photo(200,170,false)}</g>
      <g transform="rotate(7 437 172)">${photo(437,172,true)}</g>
      <path d="M454 159a24 24 0 1 1 50 0 24 24 0 0 1-50 0zm43 18 32 33" fill="none" stroke="#ffd08a" stroke-width="8" stroke-linecap="round" filter="url(#shadow)"/>
      <path d="M458 151q22-22 36-7" fill="none" stroke="#fff4ca" stroke-width="3" opacity=".75" stroke-linecap="round"/>
      <path d="M299 162h41m-32-8-10 8 10 8m24-16 10 8-10 8" fill="none" stroke="#ffe3a5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      ${glint(102,227,6,'#ecdca2')}${glint(513,102,8,'#ffd99d')}
    `,
  },
  'o-an-quan': {
    palette: ['#a0826b','#473648','#90674f','#473b4a','#a9d8b8'],
    art: `
      <defs>${lit('quanWood','#d69c69','#aa674d')}${lit('quanEnd','#e8d3a8','#bc886c')}</defs>
      <path d="M105 271 550 239m-441 48 420-18m-395 32 366-11" fill="none" stroke="#f4cb91" stroke-width="2" opacity=".3" stroke-linecap="round"/>
      <g transform="rotate(-8 320 176)" filter="url(#shadow)">
        <rect x="92" y="109" width="456" height="154" rx="49" fill="#68444a"/>
        <rect x="92" y="96" width="456" height="154" rx="49" fill="url(#quanWood)" stroke="#ffd298" stroke-width="4"/>
        <rect x="103" y="106" width="434" height="134" rx="41" fill="none" stroke="#a25e4c" stroke-width="3"/>
        <path d="M125 117q89-8 148 0t227 0m-371 110q90 8 161-1t203 1" fill="none" stroke="#f6c18b" stroke-width="2" opacity=".55" stroke-linecap="round"/>
        <path d="M164 120q-54 0-54 55t54 55Z M475 120q58 0 58 55t-58 55Z" fill="#7a5051" stroke="#edac74" stroke-width="4"/>
        <path d="M163 132q-39 1-40 43t40 42m313-83q42 0 42 41t-42 40" fill="none" stroke="#b57763" stroke-width="4"/>
        <path d="M128 185l1-15 11-12 13 7 5 13-8 12z M482 186v-16l13-12 15 8 3 14-10 11z" fill="url(#quanEnd)" stroke="#f4dbaf" stroke-width="2"/>
        ${stones.map((p,i)=>pit(193+(i%5)*63, i<5?145:201,p)).join('')}
        <path d="M175 174h290" stroke="#8b564f" stroke-width="2" opacity=".65"/>
      </g>
      ${circles([[338,76,8],[358,73,7],[380,78,6],[204,264,6],[216,276,5]],'#f6d39e')}
      <path d="M313 87q20-16 49-16m-32 15 36-5" fill="none" stroke="#b7ebbb" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 7"/>
      ${glint(504,95,9,'#ffd8a0')}${glint(135,225,6,'#ffdbb3')}
    `,
  },
  'cau-ca': {
    palette: ['#669eba','#244b67','#267c99','#193e69','#ffdc92'],
    art: `
      <defs>${lit('pond','#4daeb3','#1b5276')}${lit('float','#fff0bd','#df8f79')}</defs>
      <path d="M83 155q70-24 146-12t134 0q79-13 190 8v155H87Z" fill="url(#pond)"/>
      <path d="M86 155q78-22 148-11t134-2q86-12 181 8M120 170q63-11 103 0m194-6q51 0 104 9" fill="none" stroke="#b2e8d4" stroke-width="4" opacity=".7" stroke-linecap="round"/>
      <path d="m207 156 78 143m96-145-41 142m113-141-61 151" fill="none" stroke="#b0e3c5" stroke-width="20" opacity=".09"/>
      <path d="M135 299q31-53 1-87 4 45-21 63 17-28-7-48m401 74q-24-50-1-82-8 44 24 67-17-26 1-48" fill="none" stroke="#4d9e93" stroke-width="8" stroke-linecap="round" opacity=".65"/>
      <path d="M367 56q-36 27-37 84 2 30-2 53" fill="none" stroke="#fff1be" stroke-width="3" stroke-linecap="round"/>
      <path d="M327 187q2 12 13 12t10-12" fill="none" stroke="#cdece4" stroke-width="3" stroke-linecap="round"/>
      <g filter="url(#shadow)">
        <ellipse cx="330" cy="142" rx="49" ry="9" fill="none" stroke="#8fdfca" stroke-width="3"/>
        <ellipse cx="330" cy="142" rx="32" ry="6" fill="none" stroke="#def3d2" stroke-width="2"/>
        <path d="M330 103q18 7 17 24 0 13-17 16-16-2-16-16-1-17 16-24Z" fill="url(#float)" stroke="#f8e7b5" stroke-width="2"/>
        <path d="M315 126h30q1 14-15 17-15-3-15-17Z" fill="#e16f6b"/>
      </g>
      <g filter="url(#shadow)">${fish(302,238,1.08,'#f4c56d','#cb8163')}${fish(441,241,-.55,'#78b8b3','#4f8da1')}</g>
      ${circles([[254,200,5],[243,184,3],[406,215,4],[422,192,5],[223,273,4]],'#a4ddbf')}
      ${glint(399,108,8,'#ffdd9b')}${glint(250,104,6,'#d1eee0')}
    `,
  },
  'thap-ha-noi': {
    palette: ['#9d793f','#44394f','#9c624d','#4e4050','#fbe096'],
    art: `
      <defs>${lit('hanoiBase','#ba8067','#824b56')}${lit('hanoiPeg','#ecc58b','#97645f')}${lit('hanoiGhost','#ffedaf','#f7a979')}</defs>
      <path d="M104 284q215-39 435-2m-403 20q176-21 369-8" fill="none" stroke="#e4b687" stroke-width="3" opacity=".38" stroke-linecap="round"/>
      <g filter="url(#shadow)">
        <path d="M101 243q7-16 19-16h396q12 2 19 16l10 23q3 12-14 14H113q-16-2-14-11z" fill="#613b52"/>
        <path d="M102 240q5-13 20-15h393q13 3 20 15l10 20q3 7-14 8H113q-16-1-14-9z" fill="url(#hanoiBase)" stroke="#e6a87d" stroke-width="3"/>
        <path d="M127 248h391m-367 10h340" stroke="#ad6d62" stroke-width="3" stroke-linecap="round"/>
        <g fill="url(#hanoiPeg)" stroke="#f3cd98" stroke-width="2">
          <rect x="173" y="108" width="15" height="136" rx="7"/><rect x="311" y="108" width="15" height="136" rx="7"/><rect x="449" y="108" width="15" height="136" rx="7"/>
        </g>
        ${disk(181,226,64,15,'#9f526d','#e88988')}
        ${disk(181,205,50,13,'#8e5b86','#bc89ae')}
        ${disk(181,185,38,12,'#5e8092','#8bc8bd')}
        ${disk(319,72,24,12,'#b36654','url(#hanoiGhost)')}
      </g>
      <path d="M191 155Q225 85 289 75m66 1q64 12 88 66m-17-8 19 12 4-21" fill="none" stroke="#ffecaf" stroke-width="4" stroke-dasharray="6 9" stroke-linecap="round" stroke-linejoin="round"/>
      ${glint(381,107,7,'#ffe2a2')}${glint(136,153,8,'#ffd09c')}${circles([[473,191,4],[372,195,4]],'#f5d4a2')}
    `,
  },
  'tim-chu': {
    palette: ['#6e9c79','#254d58','#437b68','#214558','#f4d67b'],
    art: `
      <defs>${lit('searchBoard','#244e61','#173b51')}${lit('searchLens','#e8f9d1','#92c5b1')}</defs>
      <path d="M137 266q214-40 385-13m-365 29q142-20 328-11" fill="none" stroke="#c0e8bf" stroke-width="2" opacity=".3" stroke-linecap="round"/>
      <g transform="translate(282 181) rotate(-9)" filter="url(#shadow)">
        <rect x="-125" y="-125" width="250" height="250" rx="19" fill="url(#searchBoard)" stroke="#a3d2b6" stroke-width="4"/>
        <path d="M-106-106h212v212h-212z" fill="#315e6c"/>
        <path d="M-107-80h214m-214 27h214m-214 27h214m-214 27h214m-214 27h214m-214 27h214m-214 27h214M-80-107v214m27-214v214m27-214v214m27-214v214m27-214v214m27-214v214m27-214v214" fill="none" stroke="#93bcb0" stroke-width="1.3" opacity=".55"/>
        <path d="M-67-67-13-13" fill="none" stroke="#d8e999" stroke-width="25" stroke-linecap="round"/>
        <g fill="#d6f3d5" font-size="17" font-weight="700" font-family="system-ui, sans-serif" text-anchor="middle">
          ${['ĐAMỎPTUA','VPTHLOÀT','CỮTHỚCXP','LGRỚUQHC','BTAĐNVÊK','HDSỔIVMN','KHTÂAMƠB','TĂIHÚPGÊ'].map((row,y)=>Array.from(row,(letter,x)=>`<text x="${-93+x*27}" y="${-87+y*27}"${x===y && x>0 && x<4 ? ' fill="#214758"' : ''}>${x===y? ['Đ','P','H','Ở'][x]??letter : letter}</text>`).join('')).join('')}
        </g>
      </g>
      <g transform="translate(450 205) rotate(-30)" filter="url(#shadow)">
        <path d="M-5 19v67" stroke="#294b5e" stroke-width="23" stroke-linecap="round"/><path d="M-8 34v49" stroke="#78a69a" stroke-width="5" stroke-linecap="round"/>
        <circle cx="-5" cy="-29" r="55" fill="url(#searchLens)" fill-opacity=".55" stroke="#f4d985" stroke-width="11"/>
        <circle cx="-5" cy="-29" r="46" fill="none" stroke="#fff3b6" stroke-opacity=".89" stroke-width="3"/>
        <path d="M-40-49q13-21 39-21" fill="none" stroke="#eaf6d3" stroke-width="7" stroke-linecap="round"/>
      </g>
      ${glint(523,112,10,'#ffe7a1')}${glint(128,161,8,'#e5eea2')}${circles([[465,113,4],[487,244,4]],'#b3dbad')}
    `,
  },
};
