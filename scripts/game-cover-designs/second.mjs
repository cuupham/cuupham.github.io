// Original compact poster compositions. The cover builder supplies the
// background, paper grain and shared depth shadow.
const scene = (palette, art) => ({ palette, art });
const fan = n => Array.from({ length: n }, (_, i) => i);
const spark = (x, y, r, color = '#fff2bc', opacity = 1) =>
  `<path d="M${x} ${y-r}q2 ${r-2} ${r} ${r}q-${r-2} 2 -${r} ${r}q-2 -${r-2} -${r} -${r}q${r-2} -2 ${r} -${r}Z" fill="${color}" opacity="${opacity}"/>`;
const star = (x, y, r, color) => {
  const p = fan(10).map(i => {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const s = i % 2 ? r * .46 : r;
    return `${(x + Math.cos(a) * s).toFixed(1)},${(y + Math.sin(a) * s).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${p}" fill="${color}"/>`;
};
const tile = (x,y,a,glyph,body,top,ink) => `<g transform="translate(${x} ${y}) rotate(${a})" filter="url(#shadow)">
  <rect x="-31" y="-27" width="62" height="68" rx="10" fill="${body}"/>
  <rect x="-31" y="-35" width="62" height="64" rx="10" fill="${top}" stroke="#ffedbd" stroke-width="2"/>
  <path d="M-22-25h43" stroke="#fff7dc" stroke-width="1.8" stroke-linecap="round" opacity=".72"/>
  <text x="0" y="12" text-anchor="middle" font-family="system-ui,sans-serif" font-size="37" font-weight="800" fill="${ink}">${glyph}</text>
  <circle cx="22" cy="19" r="2" fill="${body}"/>
</g>`;
const fruit = (x,y,a,c,d,kind = 'orange') => `<g transform="translate(${x} ${y}) rotate(${a})">
  <ellipse cx="0" cy="17" rx="22" ry="7" fill="#522e37" opacity=".22"/>
  <path d="M-22 2Q-24-21 -6-20Q0-21 4-17 21-25 23-6 26 11 11 23Q4 29 -3 24-13 30-19 19Z" fill="${c}" stroke="${d}" stroke-width="2.3"/>
  <path d="M-17-4Q-15-15-6-15" fill="none" stroke="#fff1cf" stroke-width="3.2" stroke-linecap="round" opacity=".62"/>
  <path d="M0-19Q-3-29 1-35" fill="none" stroke="#704b43" stroke-width="3" stroke-linecap="round"/>
  <path d="M0-24Q10-37 21-30 19-20 2-21Z" fill="${kind === 'lime' ? '#478278' : '#7da16a'}" stroke="#466b5d" stroke-width="1.2"/>
</g>`;
const pin = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x-r*.27}" cy="${y-r*.31}" r="${r*.21}" fill="#fff" opacity=".68"/>`;
const flora = (x,y,scale,ink,blossom) => `<g transform="translate(${x} ${y}) scale(${scale})">
  <path d="M0 0q1-21-7-39m8 25q6-10 14-10m-16 9q-6-10-16-10" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-11-35q-11-5-5-12 5-3 8 0-3-8 4-8 6 0 6 6 7-5 11 1 5 8-4 10 1 8-6 9-5 1-8-4-2 3-6-2Z" fill="${blossom}"/>
  <circle cx="-4" cy="-41" r="4.1" fill="#ffd472"/>
</g>`;
const balloon = (x,y,a,s,c,d) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
  <path d="M0 50q17 14 6 37-13 19 8 36" fill="none" stroke="#ffe4cb" stroke-width="2" opacity=".83"/>
  <path d="m0 43-6 9q6 3 12 0Z" fill="${d}" stroke="${c}" stroke-width="1.3"/>
  <path d="M-44-9q-3-41 36-49 41-7 51 32 6 44-30 67-7 5-16 7-33-12-40-57Z" fill="${d}" stroke="#33294f" stroke-width="2.4"/>
  <path d="M-40-10q0-35 30-45 32-10 48 17 9 29-6 50-15 20-29 24-36-14-43-46Z" fill="${c}"/>
  <path d="M-29-20q5-16 17-20" stroke="#fff9e2" stroke-width="4.2" opacity=".65" stroke-linecap="round" fill="none"/>
  <circle cx="-29" cy="-10" r="2.8" fill="#fff9e2" opacity=".58"/>
</g>`;
const marble = (x,y,r,c,d) => `<g>
  <ellipse cx="${x}" cy="${y+r*.68}" rx="${r*1.08}" ry="${r*.41}" fill="#2d2946" opacity=".27"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="${d}" stroke="#4c3751" stroke-width="1.4"/>
  <circle cx="${x-r*.13}" cy="${y-r*.17}" r="${r*.77}" fill="${c}"/>
  <circle cx="${x-r*.33}" cy="${y-r*.37}" r="${r*.19}" fill="#fff8db" opacity=".84"/>
</g>`;
const distantStars = [[123,70,1.4],[177,54,2],[225,100,1.5],[279,70,2],[334,57,1.4],[380,94,2.2],[422,50,1.3],[494,74,1.8],[513,117,1.6],
  [111,130,1.7],[143,187,1.5],[218,147,1.2],[267,171,1.6],[369,126,1.1],[403,198,1.4],[457,163,1.3],[535,175,2.1],[481,216,1.4]];

export default {
  'hung-sao': scene(['#787fc2','#1e2e61','#575889','#253658','#ffcf7c'], `
    <path d="M0 244q41-40 91-37 38-33 86-10 42-29 86-5 49-18 92 9 76-28 117-2 81-28 168 22v50H0Z" fill="#26345c" opacity=".7"/>
    <path d="M427 74a43 43 0 1 0 46 54 40 40 0 0 1-46-54Z" fill="#fbeecc" opacity=".86"/>
    <path d="M399 74a68 68 0 1 1 87 82" fill="none" stroke="#ffe7b1" stroke-width="1" opacity=".24"/>
    <g fill="#fae6c3" opacity=".64">${distantStars.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <path d="M145 107q24 16 44 58m46-104q23 14 37 53m25 8q23 20 26 47m112-26q23 9 28 35" fill="none" stroke="#ffe9af" stroke-width="3" stroke-linecap="round" opacity=".58"/>
    <g filter="url(#shadow)">${star(184,176,28,'#ffd66d')}${star(269,121,36,'#ffed9e')}${star(331,189,28,'#fff1b5')}</g>
    <path d="M452 165l17 12 8 23-22 11-20-12 1-19Z" fill="#857e95" stroke="#504969" stroke-width="3"/>
    <path d="m443 181 17-11 9 18-15 4Z" fill="#b7a7ac" opacity=".8"/>
    ${spark(210,105,11)}${spark(358,121,9)}${spark(373,206,12)}
    <g filter="url(#shadow)">
      <path d="M218 249l23 41q69 28 138 0l25-41Z" fill="#b45b58" stroke="#613d51" stroke-width="4"/>
      <path d="M227 255q71 27 166 0l-16 29q-59 25-135 1Z" fill="#ec9c63"/>
      <path d="M247 261l13 32m5-27 10 31m9-27 6 30m13-28 2 29m16-29-2 29m17-29-7 27m20-30-10 27m25-33-14 30" stroke="#8e555c" stroke-width="3.5" opacity=".68" fill="none"/>
      <ellipse cx="311" cy="250" rx="93" ry="24" fill="#674363" stroke="#ffe0a0" stroke-width="5"/>
      <path d="M234 252q22 20 83 18 51-2 71-18" fill="none" stroke="#be785e" stroke-width="2"/>
    </g>
    ${star(336,243,19,'#fff1a7')}${star(292,248,15,'#f8cc76')}${spark(319,216,13)}
    <path d="M167 291h49m-36 13h30m193-14h48m-43 12h22" fill="none" stroke="#dcae96" stroke-width="2.5" opacity=".72" stroke-linecap="round"/>
  `),

  'xep-chu': scene(['#e5b578','#804b55','#c9915c','#654954','#f6ead0'], `
    <path d="M114 211l67-112 314 12 48 125-69 70-299-12Z" fill="#668977" stroke="#e1b884" stroke-width="5" filter="url(#shadow)"/>
    <path d="M129 208l61-98 292 10 43 109-59 65-285-8Z" fill="#3f6d68" stroke="#9fb09a" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="M158 235q155 36 334-2m-311 25q135 24 283 8M185 151q141-13 265 4" fill="none" stroke="#b2bc91" stroke-width="2" opacity=".52"/>
    <g transform="rotate(-6 330 224)" filter="url(#shadow)">
      <path d="M154 209h354l-10 39q-3 12-14 12H178q-14 0-18-12Z" fill="#754d52" stroke="#523c49" stroke-width="3"/>
      <path d="M163 216h336l-7 17q-2 6-15 6H183q-14 0-16-10Z" fill="#dfa975"/>
      <path d="M174 248h313" stroke="#b67c63" stroke-width="2" opacity=".8"/>
    </g>
    ${tile(210,204,-8,'M','#c68f57','#f8e0ae','#3a524f')}
    ${tile(280,199,-8,'Â','#b99061','#fff0cd','#3a524f')}
    ${tile(350,193,-6,'Y','#c68f57','#f7ddb0','#3a524f')}
    ${tile(428,188,-5,'Ô','#c69057','#ead092','#3a524f')}
    ${tile(252,117,10,'I','#ab6c60','#db9e80','#603e53')}
    ${tile(396,103,-13,'G','#827a6d','#c9c3a0','#4f5254')}
    <path d="M116 275l19-8m10 15 10-5m317-8 15-6m17 13 13-3" stroke="#efd2a0" fill="none" stroke-width="2" stroke-linecap="round" opacity=".66"/>
    ${spark(321,104,17,'#ffe6a8')}${spark(472,130,10,'#ffe6a8')}${spark(184,129,8,'#ffe6a8')}
  `),

  'dem-nhanh': scene(['#eaab86','#955167','#7d596d','#533d61','#ffd185'], `
    <path d="M78 254q36-115 195-146 132-30 226 57l50 82q-53 65-193 63-163 3-278-56Z" fill="#ecc492" opacity=".33"/>
    <g transform="rotate(-8 282 192)" filter="url(#shadow)">
      <ellipse cx="273" cy="203" rx="154" ry="89" fill="#9f7569" stroke="#543f65" stroke-width="4"/>
      <ellipse cx="273" cy="191" rx="157" ry="91" fill="#ffebcd" stroke="#ca977f" stroke-width="4"/>
      <ellipse cx="273" cy="190" rx="134" ry="71" fill="#e6ac7d" stroke="#eecc94" stroke-width="3"/>
      <path d="M123 202q44 56 146 66 110-2 148-55" fill="none" stroke="#fff3d8" stroke-width="4" opacity=".72"/>
      ${fruit(207,164,-17,'#f08269','#ac5e63')}
      ${fruit(264,150,12,'#efb655','#b07b56')}
      ${fruit(328,161,-5,'#e98c67','#ae655f')}
      ${fruit(191,217,12,'#ecb953','#b67f58')}
      ${fruit(264,213,-10,'#e98172','#a75566')}
      ${fruit(338,211,12,'#b4b977','#72795d','lime')}
    </g>
    <g transform="rotate(11 464 104)" filter="url(#shadow)">
      <path d="M457 47h14v20h-14Z" fill="#7b5968" stroke="#483652" stroke-width="2"/>
      <rect x="449" y="43" width="29" height="14" rx="5" fill="#eed58e" stroke="#b2766d" stroke-width="2"/>
      <circle cx="464" cy="108" r="44" fill="#80627e" stroke="#513c61" stroke-width="4"/>
      <circle cx="464" cy="105" r="38" fill="#fff0cf" stroke="#d49a81" stroke-width="3"/>
      <path d="M464 78v8m25 19h-8m-17 26v-8m-25-18h8" fill="none" stroke="#ae7f7b" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M464 88v18l13 10" stroke="#a45e70" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="464" cy="106" r="4" fill="#a45e70"/>
    </g>
    <g transform="rotate(7 475 245)" filter="url(#shadow)">
      <rect x="435" y="205" width="83" height="83" rx="12" fill="#754e6a"/>
      <rect x="435" y="198" width="83" height="80" rx="12" fill="#e8bd84" stroke="#fff1c5" stroke-width="3"/>
      <text x="477" y="255" text-anchor="middle" font-family="system-ui,sans-serif" font-size="45" font-weight="800" fill="#684a61">6</text>
    </g>
    ${spark(126,128,10,'#ffecc4')}${spark(397,82,10,'#ffecc4')}${spark(536,183,9,'#ffecc4')}
  `),

  'nhay-lo-co': scene(['#a4cdb8','#4c8d91','#c48c78','#775669','#ffdb8c'], `
    <path d="M0 209q119-41 249-45 206-6 391 40v153H0Z" fill="#c39285" opacity=".67"/>
    <path d="M83 311 211 151l235 1 112 159-99 39H164Z" fill="#aa8179" opacity=".46"/>
    <path d="M180 329 257 146m214 183-75-182M71 300q274-28 491 4" stroke="#e3bb98" stroke-width="2" opacity=".5" fill="none"/>
    <path d="M0 140c55-20 101-14 146 2 49-12 86-13 123 3 31-14 56-15 99-4 46-19 77-16 120 1 63-15 116-17 152 5v34H0Z" fill="#629b82" opacity=".78"/>
    <path d="M48 169v-36m113 32v-43m320 44v-39m113 47v-41M26 149l169-4m251 4 192 5" stroke="#c4cfac" stroke-width="3" opacity=".72"/>
    <g stroke="#fff0cc" stroke-width="3.2" stroke-linejoin="round">
      <path d="m272 292 101 1 16 50H255Z" fill="#5b938d"/>
      <path d="m284 242 79 1 11 47-101-1Z" fill="#cc8d77"/>
      <path d="m229 199 92 1v39l-106-2Zm92 1 87 2 16 39-103-2Z" fill="#bd886f"/>
      <path d="m294 165 57 1 10 32-76-1Z" fill="#7ca48b"/>
      <path d="m260 137 62 1v26l-70-1Zm62 1 60 2 9 25-69-1Z" fill="#8ba58a"/>
      <path d="m307 117 30 1 14 16-56-1Z" fill="#b6ad8d"/>
    </g>
    <g text-anchor="middle" fill="#fff3c8" font-family="system-ui,sans-serif" font-weight="700">
     <text x="323" y="330" font-size="25">1</text><text x="324" y="272" font-size="21">2</text><text x="271" y="229" font-size="20">3</text>
     <text x="369" y="230" font-size="20">4</text><text x="322" y="189" font-size="18">5</text><text x="284" y="157" font-size="14">6</text>
     <text x="354" y="158" font-size="14">7</text>
    </g>
    <ellipse cx="339" cy="249" rx="63" ry="13" fill="#573d59" opacity=".26"/>
    <g transform="translate(323 183) rotate(-19)" filter="url(#shadow)">
      <path d="M-28 52 9 53l17 34q26 4 42 17 10 8 3 19-11 14-62 7l-36-2q-14-2-14-14l8-25Z" fill="#ede5c4" stroke="#5a4d64" stroke-width="3"/>
      <path d="M-32 84q11 10 38 2 9 13 26 15 30 3 35 14-14 6-49 4l-50-4Z" fill="#d87d72"/>
      <path d="M-38 116q55 14 108-2m-76-23 22-3m-17 10 24-4" stroke="#fef3cb" stroke-width="3.3" fill="none" stroke-linecap="round"/>
      <path d="M-37 9h33l13 48q-18 13-41 0Z" fill="#83afa5" stroke="#486c76" stroke-width="3"/>
      <path d="M-33 48q13 9 38 3" fill="none" stroke="#c3d6bc" stroke-width="3"/>
    </g>
    <path d="M186 235q-26-27 6-65m-28 65q-14-14-5-29m273 65q34 4 54-19" fill="none" stroke="#ffdf9f" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    ${spark(205,153,11)}${spark(420,184,12)}
  `),

  'ban-cung': scene(['#f5bd79','#91596a','#b48572','#654d69','#fbe6a2'], `
    <path d="M0 185q50-54 95-49 49-31 108-6 52-42 100-16 79 30 127-4 84-32 210 43v48H0Z" fill="#788b82" opacity=".7"/>
    <path d="M0 188q76-29 161-18 86-21 165-12 151-8 314 43v159H0Z" fill="#8a9a79" opacity=".54"/>
    <path d="M0 258q156-74 327-57 139-7 313 70v89H0Z" fill="#ca936d"/>
    <path d="M37 347 284 206m304 141L368 206M166 315q157-23 309-3" stroke="#eac798" fill="none" stroke-width="3" opacity=".72"/>
    <path d="M73 214v-83m492 86v-87" stroke="#684d61" stroke-width="4"/>
    <path d="m74 132 57 8-58 17Zm491-1-56 9 55 17Z" fill="#eaa370" stroke="#a36266" stroke-width="2"/>
    <ellipse cx="319" cy="290" rx="141" ry="23" fill="#6a4f61" opacity=".3"/>
    <g filter="url(#shadow)">
      <path d="m281 203-31 83 15 5 39-86m38-1 42 86 12-5-35-89" fill="#ad7761" stroke="#614b59" stroke-width="4" stroke-linejoin="round"/>
      <path d="M261 266h124" stroke="#634d57" stroke-width="7" stroke-linecap="round"/>
      <circle cx="321" cy="164" r="102" fill="#674d63" stroke="#5d455c" stroke-width="3"/>
      <circle cx="316" cy="160" r="98" fill="#f5db9d" stroke="#e5ac74" stroke-width="4"/>
      <circle cx="316" cy="160" r="80" fill="#c86d69" stroke="#fff2b4" stroke-width="2"/>
      <circle cx="316" cy="160" r="62" fill="#435b75" stroke="#ec9a75" stroke-width="2"/>
      <circle cx="316" cy="160" r="47" fill="#6aa198" stroke="#f0cb9a" stroke-width="2.5"/>
      <circle cx="316" cy="160" r="28" fill="#ea8d65" stroke="#e8d69b" stroke-width="2.5"/>
      <circle cx="316" cy="160" r="13" fill="#ffe49a" stroke="#b96f62" stroke-width="3"/>
      <path d="M249 99q25-34 68-37c25 0 49 11 61 22" fill="none" stroke="#fff1c2" stroke-width="3.1" opacity=".82" stroke-linecap="round"/>
    </g>
    ${spark(321,159,8,'#fff5bf')}${spark(438,115,12,'#ffe8a9')}${spark(189,157,13,'#ffe8a9')}
    <path d="M176 176h27m235-11h31m-20 12h20" stroke="#ffdcab" fill="none" opacity=".66" stroke-width="2.5" stroke-linecap="round"/>
  `),

  'noi-sao': scene(['#5c6ba6','#18254b','#4c567c','#263253','#96dae0'], `
    <path d="M0 233l80-48 62 24 58-33 72 46 60-56 56 49 62-42 54 34 57-34 79 51v136H0Z" fill="#3c546e" opacity=".69"/>
    <path d="M0 273q63-46 138-32 75-23 158 5 84-33 144 2 99-65 200-8v120H0Z" fill="#243e55"/>
    <path d="M0 315q101-39 173-30 89-24 153 8 89-21 164-5 66-23 150-17v89H0Z" fill="#202e4a"/>
    <circle cx="473" cy="93" r="40" fill="#ecdbab" opacity=".85"/>
    <circle cx="488" cy="85" r="38" fill="#344467"/>
    <g fill="#e4eff0" opacity=".5">${distantStars.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <ellipse cx="317" cy="165" rx="195" ry="117" stroke="#aacad9" stroke-width="1" fill="none" opacity=".35" transform="rotate(-12 317 165)"/>
    <ellipse cx="317" cy="165" rx="201" ry="128" stroke="#b6b7d5" stroke-width="1" fill="none" opacity=".25"/>
    <path d="M132 178 208 112 267 167 328 111 378 160 459 151 430 214 349 226 378 160" fill="none" stroke="#75bacb" stroke-width="7" opacity=".22" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M132 178 208 112 267 167 328 111 378 160 459 151 430 214 349 226 378 160" fill="none" stroke="#d1f3e9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    ${[[132,178,9],[208,112,14],[267,167,11],[328,111,14],[378,160,15],[459,151,13],[430,214,10],[349,226,11]].map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="${r+5}" fill="#86d8d6" opacity=".16"/>${spark(x,y,r,i===4?'#fff0b2':'#def5ea')}`).join('')}
    <g transform="translate(305 291) rotate(-29)" filter="url(#shadow)">
      <path d="m21-8 26 63m-27-63-29 61m28-61v60" fill="none" stroke="#9d9eae" stroke-width="4" stroke-linecap="round"/>
      <rect x="-45" y="-30" width="103" height="31" rx="9" fill="#92b4be" stroke="#334c69" stroke-width="3"/>
      <rect x="40" y="-34" width="26" height="38" rx="7" fill="#bfb6a6" stroke="#324b69" stroke-width="3"/>
      <rect x="-55" y="-24" width="18" height="20" rx="5" fill="#c8baa8" stroke="#324b69" stroke-width="3"/>
      <path d="M-31-22h59" stroke="#e9e0c8" stroke-width="2.2" stroke-linecap="round"/>
    </g>
    <path d="M91 283h51m337-6h62m-70 19h24" stroke="#8f9cb4" stroke-width="1.8" opacity=".54" stroke-linecap="round"/>
  `),

  'phi-ngua': scene(['#c9c591','#598d86','#ca9474','#764e61','#ffdaa2'], `
    <path d="M0 167q92-39 168-21 39-34 109-28 66-13 124 14 120-39 239 13v67H0Z" fill="#639282" opacity=".75"/>
    <path d="M0 214q83-43 186-20 164-53 340 0 65-4 114 16v150H0Z" fill="#ae936f"/>
    <path d="M0 298q184-44 312-33 144-12 328 45v50H0Z" fill="#ad7466"/>
    <path d="M0 308q169-33 290-26 164-2 350 40m-600 9q145-26 283-19 115-6 243 20" fill="none" stroke="#e4a885" stroke-width="3" opacity=".72"/>
    <path d="M96 227h89m322-10h71" stroke="#efe0a6" stroke-width="3" stroke-linecap="round" opacity=".65"/>
    <g filter="url(#shadow)">
      <path d="M366 243v57m126-62v61" fill="none" stroke="#633f55" stroke-width="13" stroke-linecap="round"/>
      <path d="m366 244 126-7v12l-126 8Z" fill="#f8dab0" stroke="#935c64" stroke-width="3"/>
      <path d="m380 245 18-1-7 11-19 1Zm35-2 18-1-7 10-19 1Zm36-2 18-1-7 10-18 1Z" fill="#d98272"/>
    </g>
    <ellipse cx="308" cy="290" rx="154" ry="24" fill="#5e4959" opacity=".28"/>
    <g transform="rotate(-8 323 192)" filter="url(#shadow)">
      <path d="M236 183q-24 9-42-15-20-16-39-7 12 14 7 23-17-7-26-3 16 26 41 29 30 10 58-10Z" fill="#653e50" stroke="#52394d" stroke-width="3"/>
      <path d="M346 202q27 13 40 34l18 3 1 10-29 4-22-31Z" fill="#9a615d" stroke="#664651" stroke-width="3"/>
      <path d="M253 199q-3 29-26 33l-13 28-14-2 12-44 25-17Z" fill="#a7665a" stroke="#684651" stroke-width="3"/>
      <path d="M238 167q30-28 74-11 20 3 31-16l15-28 18 2 32 31-3 19-28 3-15 34q-21 31-65 21l-37-10q-25 4-40-15-8-14 18-30Z" fill="#cf936e" stroke="#6f4f53" stroke-width="4"/>
      <path d="M227 192q34 23 72 17l64-15q-17 45-67 32-55-12-70-29Z" fill="#b17664" opacity=".8"/>
      <path d="M340 148q-8-28 13-42 16-10 28 6l-11 5q-12 6-15 24-12 16-22 18Z" fill="#653f4f"/>
      <path d="M364 116l-1-20q8 0 14 18m4 1 11-15 3 23" fill="#bb826c" stroke="#6f4f53" stroke-width="3" stroke-linejoin="round"/>
      <path d="M397 139q17 3 23 15-4 12-18 11l-17 1 4-16Z" fill="#efd2a8" stroke="#775457" stroke-width="3"/>
      <ellipse cx="394" cy="136" rx="4.5" ry="5.2" fill="#523c4b"/><circle cx="395" cy="135" r="1.1" fill="#fff1c8"/>
      <path d="M264 194q3 14-11 27l-3 24-16 17-10-7 11-32 10-17Z" fill="#c68265" stroke="#704955" stroke-width="3"/>
      <path d="M340 193q17-6 25 8l14 10 28-6 1 12-33 12-18-7-27-15Z" fill="#df9d73" stroke="#79545a" stroke-width="3"/>
      <path d="m403 206 13-5 3 12-11 6m-187 33 10 4-4 15-11-5m-11-11 11 4-4 13-13-4" fill="#705162" stroke="#594050" stroke-width="2"/>
      <path d="M289 154q27 0 39 15l-12 14-29-3-20-13Z" fill="#b95365" stroke="#754658" stroke-width="3"/>
      <path d="M275 163q24 14 47 12" fill="none" stroke="#f4b183" stroke-width="2" stroke-linecap="round"/>
      <path d="M247 172q13-12 27-13m66 29 11-18m7-19 8-9" fill="none" stroke="#f3bd8b" stroke-width="2" opacity=".84" stroke-linecap="round"/>
    </g>
    <path d="M116 252h62m-45 14h39m277-68 31-4m-18 15 29-3" stroke="#ffdeb0" stroke-width="2.7" stroke-linecap="round" opacity=".78"/>
    ${spark(494,161,10,'#ffe5ac')}${spark(205,131,9,'#ffe5ac')}
  `),

  'tim-bi-nang': scene(['#a79ab6','#575772','#9b876f','#61546d','#ffd78e'], `
    <path d="M0 267q120-66 275-41 160-37 365 42v92H0Z" fill="#ad8f79" opacity=".47"/>
    <path d="M95 293h446M127 310h370m-370 20h362" stroke="#d7b797" stroke-width="2" opacity=".55"/>
    <g filter="url(#shadow)">
      <path d="M291 272h64l13 26h-91Z" fill="#a36c64" stroke="#644d60" stroke-width="3"/>
      <rect x="271" y="290" width="101" height="13" rx="6" fill="#d3a477" stroke="#765566" stroke-width="2.4"/>
      <path d="M320 283V105" stroke="#bd8469" stroke-width="17" stroke-linecap="round"/>
      <path d="M316 279V108" stroke="#e6bc86" stroke-width="4" stroke-linecap="round"/>
      <path d="M154 134l329 37" stroke="#694f62" stroke-width="13" stroke-linecap="round"/>
      <path d="M154 131l329 37" stroke="#e4b778" stroke-width="7" stroke-linecap="round"/>
      <circle cx="320" cy="150" r="22" fill="#f0c887" stroke="#855a64" stroke-width="4"/>
      <circle cx="320" cy="150" r="9" fill="#ba7f6c"/>
      <path d="M154 134l-56 89m56-89 58 89m88-73 20 26 23-22M483 171l-58 89m58-89 56 89" fill="none" stroke="#f0d4a1" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M89 220h129q-5 43-63 46-54-2-66-46Zm328 37h132q-7 42-63 45-56-1-69-45Z" fill="#ad7d73" stroke="#6e5364" stroke-width="3.5"/>
      <path d="M101 226h108m220 38h109" stroke="#f0c58d" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M115 240q51 23 74 3m247 31q52 24 84 2" stroke="#dab080" stroke-width="2" fill="none" opacity=".77" stroke-linecap="round"/>
    </g>
    ${marble(128,206,15,'#a8c5b0','#668e91')}${marble(156,206,15,'#aec5b1','#699493')}${marble(185,206,15,'#a8c5b0','#668e91')}
    ${marble(456,243,16,'#b1c5a8','#728d84')}${marble(512,242,16,'#b1c5a8','#728d84')}${marble(483,235,21,'#f8bd78','#c67b65')}
    ${marble(219,281,15,'#9fbab5','#5e8898')}${marble(391,291,14,'#b2c5bc','#668c96')}${marble(257,294,12,'#aebbc0','#6e86a0')}
    ${spark(520,198,11,'#ffe7a5')}${spark(271,74,10,'#ffe7a5')}${spark(382,107,11,'#ffe7a5')}
  `),

  'noi-ong': scene(['#76b5a8','#3f737c','#869583','#485b69','#e8ad76'], `
    <path d="m145 74 354 2 35 193-64 35H150l-44-38Z" fill="#365a65" stroke="#a4ab91" stroke-width="5" filter="url(#shadow)"/>
    <path d="m159 88 325 1 29 171-51 29H159l-38-29Z" fill="#597e7a" stroke="#96a99a" stroke-width="2.5"/>
    <path d="M178 92l-32 179m113-180-11 194m86-195 12 194m66-195 34 187M137 128h351m-360 44h371m-381 47h390m-385 43h375" fill="none" stroke="#abc7ae" stroke-width="1.1" opacity=".54"/>
    <path d="M118 155h102q28 0 28-29V105q0-12 15-12h52q17 0 17 16v80q0 20 22 20h53q21 0 21-21v-18q0-12 16-12h58"
      fill="none" stroke="#2d4a5e" stroke-width="34" stroke-linejoin="round"/>
    <path d="M118 153h102q28 0 28-29V103q0-12 15-12h52q17 0 17 16v80q0 20 22 20h53q21 0 21-21v-18q0-12 16-12h58"
      fill="none" stroke="#d8ae7c" stroke-width="25" stroke-linejoin="round"/>
    <path d="M118 153h102q28 0 28-29V103q0-12 15-12h52q17 0 17 16v80q0 20 22 20h53q21 0 21-21v-18q0-12 16-12h58"
      fill="none" stroke="#7fa9a5" stroke-width="13" stroke-linejoin="round"/>
    <path d="M118 151h102q25 0 25-27V103q0-15 18-15h54q18 0 18 19v80q0 17 19 17h53q18 0 18-18v-18q0-15 19-15h58"
      fill="none" stroke="#c8f1dc" stroke-width="2.5" stroke-linejoin="round" opacity=".9"/>
    <g fill="#dfa97b" stroke="#775a62" stroke-width="2.7">
      <rect x="170" y="135" width="10" height="36" rx="3"/><rect x="240" y="107" width="37" height="9" rx="3" transform="rotate(-90 256 111)"/>
      <rect x="314" y="140" width="35" height="10" rx="3"/><rect x="380" y="189" width="10" height="38" rx="3"/>
      <rect x="464" y="138" width="10" height="36" rx="3"/>
    </g>
    <g fill="#d3a57e" stroke="#4a5564" stroke-width="3">
      <path d="M171 225h61q18 0 18 16v24h-23v-18h-56Z"/><path d="M296 231h21v32h35v21h-46q-10 0-10-13Z"/>
    </g>
    <path d="M172 229h58q15 0 15 16v16m52-27v36q0 11 12 11h40" fill="none" stroke="#f4d7a6" stroke-width="2" opacity=".76" stroke-linecap="round"/>
    <path d="M99 141q15 0 25-4v33q-13-5-26-4Z" fill="#a1ddd2" stroke="#527d81" stroke-width="3"/>
    <path d="M514 132q10 16 15 23 5 8 1 15-4 7-11 7-13-1-14-13-1-9 9-32Z" fill="#9be4da" stroke="#539c9b" stroke-width="2.5"/>
    <path d="M514 154q-6 9-2 13" fill="none" stroke="#e6fff0" stroke-width="2.5" stroke-linecap="round"/>
    ${spark(202,104,10,'#e4efbc')}${spark(381,120,9,'#e4efbc')}${spark(477,229,13,'#e4efbc')}
  `),

  'ban-bong-bay': scene(['#a5b4d4','#594f91','#a68199','#5c4e79','#ffe39a'], `
    <path d="M0 245q55-41 170-44 144-34 296-12 76 8 174 35v136H0Z" fill="#816d8f" opacity=".59"/>
    <path d="M0 275q77-48 155-20 77-33 159-14 129-48 210 3 82-34 116-17v133H0Z" fill="#776487" opacity=".68"/>
    <path d="M0 62q123 48 242 29m143 0Q514 104 640 57" fill="none" stroke="#fff0c9" stroke-width="2.1" opacity=".7"/>
    <g opacity=".85">
      <path d="m57 78 28 7-19 23Zm86 15 30 4-19 20Zm294 6 29-3-10 22Zm88-11 31-8-11 24Z" fill="#f2b57d"/>
      <path d="m96 86 29 6-19 21Zm90 12 26-3-13 22Zm290-3 31-5-12 24Zm86-17 27-9-7 26Z" fill="#da818d"/>
    </g>
    <g filter="url(#shadow)">
      ${balloon(192,167,-16,.94,'#e2818e','#b85e7f')}
      ${balloon(269,121,-7,1.12,'#edb86e','#c78a66')}
      ${balloon(376,137,12,1.06,'#87bdb1','#659d9e')}
      ${balloon(465,175,18,.93,'#9a8ec3','#766da8')}
    </g>
    <path d="M306 216l12-19 9 18 23-10-6 23 22 3-18 11 16 16-23 2-5 24-14-17-17 17-3-23-26-1 18-14-17-15 24-4-3-23Z" fill="#ffdc87" stroke="#e7a875" stroke-width="3"/>
    <path d="M314 226l10-8 7 12 14 9-13 6-7 12-7-12-13-8Z" fill="#fff3c2"/>
    <path d="m276 229-15-8m21 35-13 7m95-48 17-11m-16 48 18 4m-62 32 2 12" fill="none" stroke="#ffeab6" stroke-width="3.4" stroke-linecap="round"/>
    ${spark(140,113,12,'#ffefc1')}${spark(326,80,14,'#ffefc1')}${spark(502,103,11,'#ffefc1')}
    <path d="m179 268-8 8m272 2 10-7m-45 34 16-8m-203-4 12 6" stroke="#e5ab9b" opacity=".8" fill="none" stroke-width="2.3" stroke-linecap="round"/>
  `),

  'tim-kho-bau': scene(['#84bcb2','#427d83','#c8a77d','#6c685f','#ffce7b'], `
    <path d="M0 184q149-33 299-6 179-29 341 19v163H0Z" fill="#5a9a91" opacity=".53"/>
    <path d="M0 210q85-17 145-8 198 53 304 21 114-26 191 3v134H0Z" fill="#54948b" opacity=".63"/>
    <path d="M25 289q130-16 192 11m250-37q80 7 152-10m-584 61q111-12 159 11m236 4q103-21 183-13" stroke="#acd2ae" stroke-width="2.1" fill="none" opacity=".67"/>
    <g filter="url(#shadow)">
      <path d="m148 82 331-9 51 33-9 160-73 37-302-8-36-47 14-129Z" fill="#896b65" stroke="#617874" stroke-width="4"/>
      <path d="m141 73 334-11 45 33-8 158-68 38-291-9-36-45 11-133Z" fill="#f0cb90" stroke="#f8deb0" stroke-width="3.4"/>
      <path d="M141 85l333-12 34 27-8 147-63 32-278-7-32-36 9-127Z" fill="#dca975" opacity=".65"/>
      <path d="m172 102-13 142m52-144-10 168m54-168-7 170m58-172-7 174m56-177-5 179m56-181-2 181m53-183-4 168M136 129l369-12m-374 47 370-11m-373 45 370-11m-366 44 362-10m-331 43 297-9" fill="none" stroke="#ac886d" stroke-width="1.5" opacity=".56"/>
    </g>
    <path d="M160 201q32-35 73-26 31 4 37-32 28-35 68-4 26 13 42-13 21-9 46 4 21 17 34 4l20 21q-11 29-42 36-29 26-56 17-50 34-96 17-18-23-49-7-37 10-66-17Z" fill="#a8b78b" stroke="#86997c" stroke-width="3.1" opacity=".92"/>
    <path d="M163 202q38-13 73 4 27-2 35-33 9-29 42-21t52 11q21-13 48-5" fill="none" stroke="#805f6a" stroke-width="3" stroke-dasharray="4 8" stroke-linecap="round"/>
    <path d="m408 146 20 21m-20 0 19-22" fill="none" stroke="#bf6564" stroke-width="4.3" stroke-linecap="round"/>
    <g transform="translate(345 201)" filter="url(#shadow)">
      <path d="M-55-7q2-34 35-35h57q19 0 24 33v12h-117Z" fill="#945b58" stroke="#614957" stroke-width="3"/>
      <path d="M-53-9q4-27 33-27h48q20 1 26 27Z" fill="#d69264"/>
      <path d="M-57-5h119v64q0 8-8 9H-48q-8-1-9-10Z" fill="#ac675d" stroke="#694a57" stroke-width="3.5"/>
      <path d="M-53 8H58v44H-53Z" fill="#c98361"/>
      <path d="M-56 14H59m-113 20H58m-111 18H56" stroke="#8d5c5f" stroke-width="2.3" opacity=".75"/>
      <path d="M-39-40h13v108h-13Zm75 1 12 10v97H36Z" fill="#edbc76" opacity=".86"/>
      <path d="M-57-7H62V5H-57Z" fill="#eac47f" stroke="#a87562" stroke-width="2.2"/>
      <rect x="-8" y="2" width="22" height="25" rx="4" fill="#ffe197" stroke="#b07e62" stroke-width="2.1"/>
      <path d="M2 9a3 3 0 0 1 4 0l-1 10H3Z" fill="#865f64"/>
    </g>
    ${spark(344,150,18,'#fff1b3')}${spark(376,161,10,'#ffeb9e')}${spark(300,173,10,'#ffeb9e')}
    ${pin(211,237,8,'#698f8b')}${pin(434,234,8,'#ca876a')}${pin(272,130,5,'#c68362')}
  `),

  'bat-buom': scene(['#a7bea2','#548579','#80a681','#3c6e67','#ffd68b'], `
    <path d="M0 189q85-45 143-21 34-41 111-17 52-15 119 14 123-39 267 12v183H0Z" fill="#8bb28a" opacity=".77"/>
    <path d="M0 241q86-42 164-21 112-46 187-10 139-29 289 31v119H0Z" fill="#639b82"/>
    <path d="M0 309q182-27 273-15 132-32 367-6v72H0Z" fill="#438375"/>
    <path d="M0 330q54-12 84-7-24-24-41-51 27 3 55 49-4-22 4-53 9 16 15 47 52-18 95 19l-2 26H0Zm640-19q-67 2-95 12 15-33 40-46-37 4-57 44-6-27-22-45-4 22 9 46-28-12-52 0l-7 38h184Z" fill="#3f7c6c"/>
    <path d="M82 320q17-18 43-18m-32 11-13-23m449 31 19-34m-12 31 32-8" stroke="#74a58a" stroke-width="2" stroke-linecap="round" fill="none"/>
    ${flora(149,306,1.05,'#4d8568','#eea391')}${flora(194,333,.78,'#6c9d76','#f5c492')}${flora(489,320,1.12,'#4d8568','#b7a5c2')}${flora(540,298,.83,'#5c947a','#f6d7a2')}${flora(251,321,.68,'#649478','#eed3a3')}
    <!-- A light mesh catcher enters from the lower right. -->
    <g transform="translate(458 225) rotate(32)">
      <path d="M-8 20H8v93q0 7-8 7t-8-7Z" fill="#cfa27b" stroke="#685d66" stroke-width="3"/>
      <path d="M-46-33q3 55 46 59 38-7 46-61" fill="#add6b4" opacity=".23"/>
      <path d="m-40-24 58 42m-49-36 57 23m-38-26 45 13m-23-18 33 11m-82-11 59 50m27-51-62 45m55-35-66 16m53-17-61 7m42-15-51 6" fill="none" stroke="#edf0c5" stroke-width="1" opacity=".6"/>
      <ellipse cx="0" cy="-30" rx="47" ry="16" fill="none" stroke="#737c75" stroke-width="6"/>
      <ellipse cx="0" cy="-31" rx="47" ry="15" fill="none" stroke="#ffe9bc" stroke-width="3.2"/>
    </g>
    <g transform="translate(313 167) rotate(-13)" filter="url(#shadow)">
      <path d="M-8 6q-21-75-88-78-27-1-23 24 3 37 66 71-45 5-27 30 16 24 51 4 25-10 29-39Z" fill="#e8a171" stroke="#715467" stroke-width="4" stroke-linejoin="round"/>
      <path d="M8 6q21-75 88-78 27-1 23 24-3 37-66 71 45 5 27 30-16 24-51 4Q4 47 0 18Z" fill="#db8b86" stroke="#715467" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-10 7q-30-59-76-64-21-1-18 14 10 34 58 56l29 6q-42 11-43 25 2 13 26 3 17-13 24-29Z" fill="#ffd393"/>
      <path d="M10 7q30-59 76-64 21-1 18 14-10 34-58 56L17 19q42 11 43 25-2 13-26 3-17-13-24-29Z" fill="#f8bd98"/>
      <path d="M-14 14q-30-15-54-15m49 9q-30-26-58-37m90 43q30-15 54-15M19 8q30-26 58-37" fill="none" stroke="#b77578" stroke-width="2.2" opacity=".8"/>
      <path d="M0-21q8 0 9 10l-4 47q-4 12-8 0l-5-44q0-12 8-13Z" fill="#6a5067"/>
      <path d="M-3-17q-1-16-17-24m24 24q4-17 17-24" fill="none" stroke="#6a5067" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="-20" cy="-41" r="3" fill="#6a5067"/><circle cx="21" cy="-41" r="3" fill="#6a5067"/>
      <g fill="#fff0bf"><circle cx="-75" cy="-29" r="6"/><circle cx="-50" cy="-7" r="4"/><circle cx="76" cy="-30" r="6"/><circle cx="50" cy="-7" r="4"/><circle cx="42" cy="42" r="6"/><circle cx="-41" cy="42" r="6"/></g>
    </g>
    ${spark(148,114,13,'#ffeeb5')}${spark(481,97,9,'#ffeeb5')}${spark(199,207,9,'#ffeeb5')}${spark(423,114,8,'#ffeeb5')}
    <path d="M170 163q-10 7-6 17m278-57 8-8" fill="none" stroke="#e5d7ae" stroke-width="2.4" stroke-linecap="round"/>
  `),
};
