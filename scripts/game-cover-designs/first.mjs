const times = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const star = (x, y, r, color = '#ffe39a', opacity = 1) => `<path transform="translate(${x} ${y}) scale(${r / 12})" d="M0-12C1-4 4-1 12 0 4 1 1 4 0 12-1 4-4 1-12 0-4-1-1-4 0-12Z" fill="${color}" opacity="${opacity}"/>`;
const ellipse = (x, y, rx, ry, fill, opacity = 1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}"/>`;

function leaf(x, y, scale, angle, fill) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"><path d="M0 0c5-20 25-32 47-27-4 19-20 30-47 27Z" fill="${fill}"/><path d="m3-1 33-17" stroke="#c5df96" stroke-width="1.6" opacity=".44" stroke-linecap="round"/></g>`;
}

function clueCard(x, y, angle, ink, paper, art) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><rect x="5" y="9" width="143" height="182" rx="18" fill="#201831" opacity=".38"/><rect width="143" height="182" rx="18" fill="${paper}" stroke="${ink}" stroke-width="3"/><path d="M15 16h112M16 163h111" stroke="${ink}" stroke-width="1.4" opacity=".36"/>${art}</g>`;
}

const pips = {
  1: [[.5, .5]],
  2: [[.33, .3], [.67, .7]],
  3: [[.28, .29], [.5, .5], [.72, .71]],
  4: [[.29, .28], [.71, .28], [.29, .72], [.71, .72]],
  5: [[.28, .27], [.72, .27], [.5, .5], [.28, .73], [.72, .73]],
  6: [[.28, .27], [.72, .27], [.28, .5], [.72, .5], [.28, .73], [.72, .73]],
};
function die(x, y, scale, angle, colors, numbers) {
  const [left, right, top, pip] = colors;
  const dots = (n, matrix) => pips[n].map(([u, v]) => `<circle cx="${u * 100}" cy="${v * 100}" r="7" fill="${pip}"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
    <path d="M0 40 74 4 148 40v71l-74 44-74-44Z" fill="#1e152a" opacity=".54" transform="translate(3 7)"/>
    <path d="M4 37 74 4l70 33-70 40Z" fill="${top}" stroke="#5e4050" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M4 37 74 77v73L4 109Z" fill="${left}" stroke="#5e4050" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="m74 77 70-40v72l-70 41Z" fill="${right}" stroke="#5e4050" stroke-width="3.2" stroke-linejoin="round"/>
    <g transform="matrix(.7 -.33 .7 .4 4 37)">${dots(numbers[0])}</g>
    <g transform="matrix(.7 .4 0 .72 4 37)">${dots(numbers[1])}</g>
    <g transform="matrix(.7 -.4 0 .72 74 77)">${dots(numbers[2])}</g>
    <path d="M12 37 74 9l60 28M9 44v61l59 36" fill="none" stroke="#fff4ce" stroke-opacity=".53" stroke-width="2.3" stroke-linecap="round"/>
  </g>`;
}

const landscapeArt = `<path fill="#bce2c7" d="M0 0h300v225H0z"/><circle cx="220" cy="49" r="29" fill="#f4be70"/>
  <path d="m0 125 73-81 39 44 42-57 82 100 64-50v144H0Z" fill="#789eae"/><path d="m56 63 17-19 34 38-25-10-13 1zm75-1 23-31 45 54-28-13-14 3z" fill="#d8e9dd"/>
  <path d="M0 135q62-41 123-6t107-8 70 7v97H0Z" fill="#6fa78a"/><path d="M0 154q81-22 126 0t174-9v80H0Z" fill="#557e73"/>
  <path d="M103 225q-8-32 63-57t47-35q25 6 11 16c-20 19-66 31-57 76Z" fill="#a7e1d5"/><path d="M128 219q1-22 44-42" fill="none" stroke="#e2fae6" stroke-width="4" stroke-linecap="round"/>
  <path d="M27 153 37 132l11 21h-6l8 14H26l7-14Zm214 31 12-34 12 34h-7l9 15h-29l8-15Z" fill="#386569"/><path d="M36 166v12m217 21v16" stroke="#485e57" stroke-width="3" stroke-linecap="round"/>
  <path d="M28 35q22-7 40 0m187 24q13-4 25 0" fill="none" stroke="#e0f2d8" stroke-width="4" stroke-linecap="round"/>`;

function mosaicTile(i) {
  const col = i % 3, row = Math.floor(i / 3);
  const x = 145 + col * 108, y = 57 + row * 80;
  const turn = i === 2 ? -10 : 0;
  const dx = i === 2 ? 15 : 0;
  const dy = i === 2 ? -12 : 0;
  return `<g transform="translate(${x + dx} ${y + dy}) rotate(${turn},50,37.5)">
    <rect x="1" y="4" width="100" height="75" rx="7" fill="#1a2c45" opacity=".73"/>
    <svg width="100" height="75" viewBox="${col * 100} ${row * 75} 100 75"><use href="#first-mosaic-scene"/></svg>
    <rect width="100" height="75" rx="3" fill="none" stroke="${i === 2 ? '#ffe2a2' : '#e6e8b8'}" stroke-width="${i === 2 ? 3.2 : 1.7}"/>
  </g>`;
}

function key(x, y, w, h, hue, highlight, letter = '', angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
    <rect y="6" width="${w}" height="${h}" rx="7" fill="#271b50"/>
    <rect width="${w}" height="${h}" rx="7" fill="${hue}" stroke="#544183" stroke-width="2"/>
    <path d="M7 ${h - 8}V8h${w - 15}" fill="none" stroke="${highlight}" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
    ${letter ? `<path d="${letter}" transform="translate(${(w - 22) / 2} ${(h - 25) / 2})" stroke="#fff1df" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` : ''}
  </g>`;
}

const drumLane = [
  [224, 60, 57, '#f89591'], [278, 60, 235, '#fbb66b'],
  [325, 60, 404, '#86dfd5'], [374, 60, 580, '#a9b4ff'],
];
function beat(x, y, w, fill) {
  return `<g transform="translate(${x} ${y})"><ellipse rx="${w * .63}" ry="13" fill="${fill}" opacity=".2"/><rect x="-${w / 2}" y="-5" width="${w}" height="10" rx="4" fill="${fill}"/><path d="M-${w * .33} -3H${w * .34}" stroke="#fff3ca" opacity=".62" stroke-linecap="round"/></g>`;
}

function balloon(x, y, scale, fill, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
    <path d="M0 41c-15 12 14 23 0 45s9 29-5 40" fill="none" stroke="#e7d4ac" stroke-width="2"/>
    <path d="m0 33-7 11h14z" fill="${fill}" stroke="#714f69" stroke-width="1.6"/>
    <path d="M0 36c-19-6-36-27-36-49 0-20 14-34 36-34 21 0 36 14 36 34C36 9 20 29 0 36Z" fill="${fill}" stroke="#78526d" stroke-width="2.5"/>
    <path d="M-21 14c24 7 47-8 50-34 5 17-5 43-29 54-10-4-17-10-21-20Z" fill="#694467" opacity=".17"/>
    <path d="M-24-8c-2-11 2-21 11-27" fill="none" stroke="#fff0d6" stroke-width="4" stroke-linecap="round" opacity=".72"/>
  </g>`;
}

const ballColors = { coral: ['#ed798c', '#9c486b'], teal: ['#82e2cc', '#317f8d'], gold: ['#ffcb72', '#c27a4d'], violet: ['#ad99e5', '#665b9d'] };
function glassBall(x, y, r, name) {
  const [base, shade] = ballColors[name];
  return `<g transform="translate(${x} ${y})">
    <circle r="${r}" fill="${base}" stroke="#31435d" stroke-width="1.5"/>
    <path d="M${-r + 3} ${r * .26}A${r} ${r} 0 0 0 ${r - 1} ${-r * .39}  A${r - 2} ${r - 2} 0 0 1 ${-r + 3} ${r * .26}Z" fill="${shade}" opacity=".83"/>
    <ellipse cx="${-r * .32}" cy="${-r * .43}" rx="${r * .31}" ry="${r * .18}" fill="#fff7e4" opacity=".78" transform="rotate(-34)"/>
  </g>`;
}
function tube(x, y, values, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
    <path d="M-26 1h52v118q0 26-26 26t-26-26Z" fill="#a9e9d6" fill-opacity=".18" stroke="#b6e4db" stroke-width="2.7"/>
    ${values.map((name, i) => glassBall(0, 119 - i * 30, 15, name)).join('')}
    <ellipse cy="1" rx="26" ry="6" fill="#367481" stroke="#c4f4e2" stroke-width="2"/>
    <path d="M-20 16v92q0 15 6 20M20 14v64" fill="none" stroke="#e3f6ed" stroke-width="2.4" stroke-linecap="round" opacity=".56"/>
  </g>`;
}

const eight = 'M0 0c0-8 15-8 15 0 0 7-15 7-15 14 0 8 15 8 15 0 0-7-15-7-15-14z';
const three = 'M0-5c14-6 20 7 7 12 14 0 11 16-7 13';
function countCell(i) {
  const x = 150 + (i % 5) * 58, y = 44 + Math.floor(i / 5) * 52;
  const odd = i === 17;
  return `<g transform="translate(${x} ${y})"><rect x="1" y="3" width="51" height="46" rx="8" fill="#3b655f"/><rect width="51" height="45" rx="8" fill="${odd ? '#f6d684' : i % 2 ? '#a8d2ae' : '#b9dbb9'}" stroke="#496d68" stroke-width="1.7"/><path d="${odd ? three : eight}" transform="translate(17 15)" fill="none" stroke="${odd ? '#6f403e' : '#345f65'}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/></g>`;
}

export default {
  'tron-tim': {
    palette: ['#69956e', '#254454', '#4b826f', '#193f49', '#ffca86'],
    art: `
      <path d="M61 224Q60 113 159 70q84-35 159 36 70-41 169-18 85 16 88 129z" fill="#658f76" opacity=".43"/>
      <path d="M141 292V124q0-52 47-67 38-9 67 9l-28 27-29 5v194z" fill="#503d4e" stroke="#283f49" stroke-width="4"/>
      <path d="M163 139q3-38 31-54m-27 73v109" fill="none" stroke="#a58070" stroke-width="4" opacity=".6" stroke-linecap="round"/>
      <path d="M60 126q8-44 51-49 11-35 57-37 47-9 72 20 40-7 64 24 27 19 0 46-47 28-94 12-37 25-75-1-55 18-75-15Z" fill="#2d5c59" stroke="#264350" stroke-width="3"/>
      <path d="M91 115q21-36 54-19 28-34 70-14 34-3 48 19" fill="none" stroke="#77a571" stroke-width="5" stroke-linecap="round" opacity=".67"/>
      <path d="M281 137q42-19 78-2l104-10 58 32-1 130H283z" fill="#387b70" stroke="#234953" stroke-width="4"/>
      <path d="M288 158q123-22 225 8m-224 77h223m-223 15h223" fill="none" stroke="#8cb18d" stroke-width="3.3" opacity=".7"/>
      <path d="M297 149v138m39-143v139m44-145v149m46-152v152m43-153v152m39-134v134" stroke="#2c5b63" stroke-width="8"/>
      <ellipse cx="439" cy="277" rx="91" ry="16" fill="#173646" opacity=".53"/>
      <path d="M372 244c9-18 22-28 38-29l27 5c21 11 33 29 41 61h-101z" fill="#c68d63" stroke="#654956" stroke-width="4"/>
      <path d="M375 207c-1-31 13-55 44-58 31-4 51 15 52 42 8 36-19 47-37 47-27 0-57-14-59-31Z" fill="#eeb789" stroke="#654956" stroke-width="4"/>
      <path d="M373 204q-18-16-12-42 6-25 35-31 42-18 66 13 9 20 2 34-15-19-33-18-18 10-42 7 4 24-16 37Z" fill="#5c4554" stroke="#4c4156" stroke-width="3"/>
      <path d="M405 187q5-5 13-4m18-2q6-4 13 1" fill="none" stroke="#795259" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="413" cy="196" rx="4.4" ry="6.1" fill="#3d3b51"/><ellipse cx="442" cy="193" rx="4.4" ry="6.1" fill="#3d3b51"/>
      <path d="M414 218q8 4 15 0" fill="none" stroke="#a46163" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M351 151v129q28-5 39 0V143q-24 2-39 8Z" fill="#69a089" stroke="#2b5961" stroke-width="4"/>
      <circle cx="378" cy="229" r="4" fill="#f6c67c"/>
      <path d="M379 229q-13-12-19 0 2 7 17 9m92 36 14-6" fill="none" stroke="#efb48b" stroke-width="7" stroke-linecap="round"/>
      ${leaf(89, 286, 1.3, -28, '#437b64')}${leaf(103, 281, 1.2, -67, '#689762')}${leaf(105, 286, .94, 18, '#88ab64')}
      ${leaf(470, 285, 1.1, -53, '#79a568')}${leaf(477, 286, 1.35, 8, '#497b65')}${leaf(510, 271, .8, -16, '#94ad64')}
      <path d="m273 242 46 45" stroke="#214055" stroke-width="23" stroke-linecap="round"/><path d="m275 242 42 43" stroke="#c19980" stroke-width="12" stroke-linecap="round"/>
      <circle cx="242" cy="203" r="52" fill="#8dc9c5" fill-opacity=".19" stroke="#274a59" stroke-width="12"/><circle cx="242" cy="203" r="50" fill="none" stroke="#fad390" stroke-width="5"/>
      <path d="M210 194q5-16 23-22" fill="none" stroke="#fff0bc" stroke-width="3" stroke-linecap="round" opacity=".75"/>
      ${star(483, 115, 8)}${star(330, 120, 5, '#dddf9b')}${star(135, 171, 4, '#fff0a4')}`,
  },
  'doan-nghe': {
    palette: ['#c77b63', '#654754', '#ad655c', '#563443', '#ffd18a'],
    art: `
      <ellipse cx="320" cy="283" rx="235" ry="32" fill="#43263c" opacity=".58"/>
      <path d="m115 207 387-19 38 70-432 22z" fill="#a35f62" stroke="#714352" stroke-width="3" opacity=".7"/>
      ${clueCard(120, 98, -12, '#835665', '#edb5a1', `
        <path d="M29 86c-14-4-19-25-9-39 8-11 19-13 31-9 3-14 13-22 28-22 17 0 26 9 29 23 14-5 25-2 30 10 6 14-3 30-17 33l-6 37H40z" transform="translate(4 17) scale(.86)" fill="#f6ecdc" stroke="#866476" stroke-width="4"/>
        <path d="M41 126h58v22H41Z" fill="#c5a4a6" stroke="#866476" stroke-width="3"/>
        <path d="M52 125v-27m17 29V89m17 37V102" stroke="#b8929d" stroke-width="2.5" stroke-linecap="round"/>`)}
      ${clueCard(411, 74, 13, '#966c48', '#fee0a0', `
        <path d="M25 102c0-29 15-52 39-58v-9h16v9c23 5 41 27 42 58" fill="#f3ae5f" stroke="#9b6452" stroke-width="4"/>
        <path d="M62 43v36m20-36v36M46 51q-13 15-13 43" fill="none" stroke="#ffe095" stroke-width="4" stroke-linecap="round"/>
        <path d="M24 98h96q8 1 8 7v10H17v-10q0-6 7-7Z" fill="#d68b4e" stroke="#9b6452" stroke-width="3"/>
        <path d="M97 148 117 129" stroke="#ae7852" stroke-width="6" stroke-linecap="round"/><path d="m109 129 10 9 4-4-10-9Z" fill="#7b6a7d"/>`)}
      ${clueCard(253, 53, 0, '#527e7a', '#b7dfc8', `
        <path d="M49 46c-12 5-14 15-13 29 2 21 15 27 27 27s24-10 25-27c1-18-3-24-14-29m-11 56v16c0 14 8 23 22 23 16 0 23-11 23-27" fill="none" stroke="#4a6c81" stroke-width="6" stroke-linecap="round"/>
        <path d="M49 45V33m26 12V33" stroke="#fdf2d5" stroke-width="7" stroke-linecap="round"/><circle cx="108" cy="112" r="13" fill="#f9e6bb" stroke="#527282" stroke-width="4"/>
        <circle cx="108" cy="112" r="7" fill="#75aeab"/><path d="M31 131h8m-4-4v8" stroke="#f9f0d6" stroke-width="2" stroke-linecap="round"/>`)}
      <path d="m328 226 41 42" stroke="#5d3f53" stroke-width="22" stroke-linecap="round"/>
      <path d="m330 226 38 42" stroke="#eb9d76" stroke-width="13" stroke-linecap="round"/>
      <circle cx="307" cy="205" r="34" fill="#e2eacf" fill-opacity=".33" stroke="#886055" stroke-width="8"/>
      <circle cx="307" cy="205" r="33" fill="none" stroke="#fce0a1" stroke-width="4"/>
      ${star(107, 93, 10)}${star(381, 99, 8)}${star(539, 227, 7)}${star(199, 281, 4, '#f7aa83')}`,
  },
  'lac-xi-ngau': {
    palette: ['#b16676', '#3c294f', '#773b65', '#3b2449', '#ffa878'],
    art: `
      <path d="M96 199q33-48 168-75 148-25 260 16 56 24 40 74-34 64-245 84-208 14-223-45-5-28 0-54Z" fill="#432541" opacity=".76"/>
      <path d="M78 194c10-49 90-78 219-83 145-5 224 20 255 61 28 51-69 103-232 110-134 5-244-36-242-88Z" fill="#673656" stroke="#bf766e" stroke-width="4"/>
      <path d="M88 196c24-44 115-73 229-74 104-1 208 27 223 63-8 52-113 85-233 84-117 0-220-27-219-73Z" fill="#7d4669" stroke="#e19b7f" stroke-width="1.8" stroke-dasharray="4 6"/>
      <path d="M95 232q36 36 138 48m198-16q71-21 100-51" fill="none" stroke="#ffa48b" stroke-opacity=".49" stroke-width="3"/>
      <ellipse cx="302" cy="218" rx="201" ry="51" fill="#442745" opacity=".75"/>
      ${die(323, 104, 1.03, 13, ['#bf6b76', '#ab5b6e', '#fed29b', '#5d364e'], [6, 2, 4])}
      ${die(148, 110, .91, -16, ['#cfa4a4', '#ae778e', '#fbe6c7', '#65435e'], [2, 1, 5])}
      ${die(228, 70, 1.3, -3, ['#cf9276', '#ab6e6c', '#fff1ce', '#754761'], [5, 4, 3])}
      <path d="m110 154 44-17m-39 7 22-19m305-28 38 31m-25-38 27 16" fill="none" stroke="#f6aa88" stroke-width="2.2" stroke-linecap="round" opacity=".84"/>
      ${star(200, 77, 10)}${star(485, 79, 13, '#ffcd8f')}${star(505, 231, 8)}${star(139, 231, 7)}`,
  },
  'xoay-hinh': {
    palette: ['#adcc9e', '#436b77', '#719c84', '#375666', '#ffe097'],
    art: `
      <defs><g id="first-mosaic-scene">${landscapeArt}</g></defs>
      <path d="m96 108 414-20 46 176-448 40z" fill="#294655" opacity=".55"/>
      <path d="M125 57q-8 3-9 16l3 216q0 10 12 10h367q12-3 12-13l-3-215q-2-13-14-14Z" fill="#477f79" stroke="#284e61" stroke-width="4"/>
      <rect x="131" y="48" width="337" height="251" rx="15" fill="#45796f" opacity=".5"/>
      ${times(9, mosaicTile)}
      <path d="M483 96c32 2 52 27 51 51-1 19-16 36-38 42" fill="none" stroke="#2a5963" stroke-width="11" stroke-linecap="round"/>
      <path d="M483 96c32 2 52 27 51 51-1 19-16 36-38 42" fill="none" stroke="#ffcd7c" stroke-width="6.5" stroke-linecap="round"/>
      <path d="m492 171-14 21 25 6z" fill="#ffe3a0" stroke="#8d7954" stroke-width="2" stroke-linejoin="round"/>
      ${star(485, 60, 9)}${star(536, 105, 5)}${star(102, 192, 6, '#d9efd0')}`,
  },
  'dem-sao': {
    palette: ['#566c9f', '#1a294d', '#344d72', '#17293f', '#ffe5a2'],
    art: `
      <path d="M52 278 134 167l63 73 87-104 63 91 40-62 159 108Z" fill="#314663" opacity=".82"/>
      <path d="M51 281q49-42 103-30 76 42 129 12 77-37 123-17 58 33 150 21v42H54z" fill="#223d53"/>
      <path d="M128 268 119 233l-7 17h-8l16-40 17 40h-8zM488 273l11-39 10 39H493l4 15h-13Z" fill="#345368"/>
      <path d="M169 93 231 142l71-68 60 67 70-30 53 55M303 73l23 113 67 15" fill="none" stroke="#a4baba" stroke-width="1.5" stroke-opacity=".73" stroke-dasharray="4 4"/>
      ${[[169,93,9],[231,142,10],[302,74,16],[362,141,13],[432,110,9],[485,166,8],[326,186,9],[393,201,9],[215,69,6],[391,77,6],[266,198,5],[456,68,6],[326,49,4],[140,148,5]].map(([x,y,r]) => ellipse(x, y, r * 1.55, r * 1.55, '#ffeca5', .11) + star(x, y, r, '#ffe8a6')).join('')}
      <g fill="#a8c4d2" opacity=".62">
        <circle cx="119" cy="104" r="1.7"/><circle cx="195" cy="169" r="2"/><circle cx="272" cy="111" r="2"/><circle cx="343" cy="95" r="1.4"/><circle cx="448" cy="151" r="1.5"/><circle cx="518" cy="123" r="1.4"/><circle cx="246" cy="51" r="1.5"/>
      </g>
      <ellipse cx="194" cy="296" rx="90" ry="15" fill="#142937" opacity=".7"/>
      <path d="M193 233 162 293m31-60 38 60m-40-51 2 50" fill="none" stroke="#deac77" stroke-width="5" stroke-linecap="round"/>
      <path d="m146 214 73-57 18 22-74 55z" fill="#aeb4b9" stroke="#35415d" stroke-width="4"/>
      <path d="m167 203 55-42 7 9-53 43z" fill="#eee2a7" opacity=".63"/>
      <ellipse cx="226" cy="167" rx="10" ry="15" fill="#6faeb3" stroke="#495a70" stroke-width="3" transform="rotate(-38 226 167)"/>
      <path d="m146 213 13 18-13 11-12-18z" fill="#6d7185" stroke="#35415d" stroke-width="3"/>
      <circle cx="194" cy="230" r="7" fill="#efc488" stroke="#4f5266" stroke-width="3"/>`,
  },
  'go-phim': {
    palette: ['#795fb2', '#2e2a61', '#563c88', '#2b234f', '#9cebe0'],
    art: `
      <path d="M109 57h423l-75 194H176Z" fill="#594d95" opacity=".41"/>
      <path d="M142 64 202 236m19-177 26 171m34-171 16 174m37-174-10 174m67-174-31 174m83-174-51 174m95-170-70 167" fill="none" stroke="#a79fd1" stroke-width="2" stroke-opacity=".3"/>
      <path d="M179 61v66m54-41v56m54-87v66m84-42v77m95-89v54" fill="none" stroke="#9de8dc" stroke-width="3" stroke-linecap="round" stroke-opacity=".55" stroke-dasharray="9 7"/>
      ${key(174, 127, 50, 47, '#65aaaf', '#c1f6df', 'M1 24 10 2h2l9 22M5 15h12', -9)}
      ${key(243, 71, 54, 50, '#c27fa7', '#ffc9cf', 'M20 4C7-2-1 8 10 12l5 2c11 4 3 14-13 8', 7)}
      ${key(328, 114, 59, 53, '#64aaa8', '#d1f3dd', 'M3 24V2h7c14 0 14 22 0 22Z', -6)}
      ${key(425, 70, 48, 48, '#bd8caf', '#ffe0b5', 'M3 2v22m0-11 17-11M6 11l14 13', 12)}
      <path d="M150 199h341l44 81-9 20H115l-9-20z" fill="#393058" stroke="#22213f" stroke-width="4"/>
      <path d="M150 199h341l43 78H107z" fill="#aa9fc5" stroke="#555174" stroke-width="3"/>
      <path d="M119 280h403l-6 12H125Z" fill="#695885"/>
      <g transform="translate(0 0)">
        ${times(9, i=>key(156+i*37, 207, 30, 17, i===3 ? '#6bc3b9' : i===5 ? '#de9ab2' : '#77679c', '#d5c5dc'))}
        ${times(10, i=>key(140+i*36.4, 229, 30, 17, i===4 ? '#d691ad' : i===5 ? '#75c2ba' : '#766598', '#d5c5dc'))}
        ${key(135, 252, 45, 17, '#77679c', '#d5c5dc')}${key(188, 252, 45, 17, '#77679c', '#d5c5dc')}
        ${key(241, 252, 158, 17, '#7bb4b9', '#bfebe2')}${key(408, 252, 44, 17, '#77679c', '#d5c5dc')}${key(461, 252, 45, 17, '#77679c', '#d5c5dc')}
      </g>
      ${star(125, 115, 11, '#a7ede5')}${star(497, 179, 10, '#fbe2a7')}${star(403, 157, 5, '#f5b7d4')}`,
  },
  'go-trong': {
    palette: ['#b46891', '#4f305e', '#754368', '#372748', '#ffcb98'],
    art: `
      <path d="m207 55 212 0 179 230H43z" fill="#493452" stroke="#77547a" stroke-width="3"/>
      <path d="M47 283h552m-508-58h461m-425-48h391m-354-45h318m-287-35h260" stroke="#b278a1" stroke-width="2" opacity=".55"/>
      ${drumLane.map(([x,y,to,fill])=>`<path d="M${x} ${y} ${to} 283" stroke="${fill}" opacity=".54" stroke-width="2"/>`).join('')}
      ${beat(199, 135, 31, '#f89591')}${beat(262, 97, 32, '#fbb66b')}${beat(340, 124, 37, '#86dfd5')}${beat(435, 124, 37, '#a9b4ff')}
      ${beat(152, 192, 48, '#f89591')}${beat(249, 167, 43, '#ffcc79')}${beat(366, 187, 46, '#89dfcb')}${beat(493, 207, 55, '#b7adff')}
      ${beat(90, 250, 63, '#fb958e')}${beat(549, 256, 72, '#b3b4f8')}
      <ellipse cx="316" cy="292" rx="139" ry="14" fill="#252241" opacity=".71"/>
      <path d="M207 206c2 29 13 48 27 63 26 28 135 28 164 0 14-14 25-33 24-63Z" fill="#bd6d8c" stroke="#653e67" stroke-width="4"/>
      <path d="M214 220q23 45 100 47 72 0 99-44v20q-24 49-100 50-72-1-99-50Z" fill="#9c567a" opacity=".86"/>
      <ellipse cx="314" cy="207" rx="108" ry="38" fill="#e2b8ac" stroke="#624865" stroke-width="4"/>
      <ellipse cx="314" cy="201" rx="97" ry="28" fill="#f8e3c7" stroke="#c88ba1" stroke-width="3"/>
      <ellipse cx="314" cy="201" rx="60" ry="15" fill="#fff0cd" opacity=".55"/>
      <path d="m228 226 7 34m22-27 5 42m28-37 3 43m42-43-2 43m36-48-5 42m30-46-8 35" fill="none" stroke="#eec5c4" stroke-width="4" stroke-linecap="round" opacity=".88"/>
      <path d="m185 95 123 103m104-105-96 106" fill="none" stroke="#603c5c" stroke-width="12" stroke-linecap="round"/>
      <path d="m184 91 123 103m105-105-97 106" fill="none" stroke="#edaa75" stroke-width="7" stroke-linecap="round"/>
      <path d="m192 95 109 94m107-94-91 94" fill="none" stroke="#f8ce8c" stroke-width="2.2" stroke-linecap="round"/>
      ${star(314, 193, 15, '#fff2be')}${star(334, 163, 8, '#ffda9c')}${star(286, 168, 6, '#ffce96')}`,
  },
  'dap-bong-bong': {
    palette: ['#85c6bd', '#437b9c', '#65a7a1', '#346775', '#ffe28c'],
    art: `
      <path d="M75 67q198 95 475-3" fill="none" stroke="#f1ddaf" stroke-width="2.5" opacity=".82"/>
      <path d="m109 82 1 26 24-17zm55 19 10 26 17-20zm59 13 14 25 14-23zm61 6 17 23 13-25zm62-4 20 21 10-26zm61-8 20 18 9-27zm59-15 23 17 4-27z" fill="#efb77b" opacity=".86"/>
      <path d="m136 92 5 25 21-17zm57 16 13 25 17-19zm59 9 17 24 14-21zm63 1 17 24 13-25zm62-7 21 21 8-25zm58-12 23 17 6-23zm59-19 24 15 6-28z" fill="#ed8f9a" opacity=".86"/>
      <path d="M88 256q104-20 210 17 136-32 250-20v48H87Z" fill="#4e9b91" opacity=".8"/>
      <path d="M94 282q105-16 219 3 155-21 233-7" fill="none" stroke="#b5d7b0" stroke-width="3" opacity=".54"/>
      ${balloon(237, 177, 1.07, '#ed90a4', -12)}
      ${balloon(417, 171, 1.4, '#f6ca71', 9)}
      ${balloon(491, 204, .82, '#cf9ed3', 12)}
      ${balloon(153, 208, .94, '#82c8c2', -15)}
      <g transform="translate(313 169)">
        <path d="M-28-11-39-37l24 12L-4-45l7 25 26-12-8 24 23 8-27 11 14 21-26-9L0 47l-12-25-24 10 10-23-28-7Z" fill="#fbe3a0" stroke="#f7b580" stroke-width="3.2"/>
        <circle r="16" fill="#fff5c6"/>
        <path d="m-53-27-13-6m54-28-3-11m38 23 10-12m20 43 17-5m-12 39 17 8m-45 24 10 12m-36-6-4 15m-37-26-10 12" fill="none" stroke="#e88c92" stroke-width="4" stroke-linecap="round"/>
      </g>
      <path d="M180 199c-12 16 13 24 1 43s5 26-5 38" fill="none" stroke="#dbacb3" stroke-width="2"/>
      <path d="m179 144 10 15 17-2-2 16 14 9-12 11 7 16-17 1-8 15-12-11-17 8-4-17-16-3 6-15-10-14 16-8-1-17 15 6z" fill="#856b9c" stroke="#594e77" stroke-width="3"/>
      <path d="M159 179q3-10 11-13" fill="none" stroke="#e4bada" stroke-width="3" stroke-linecap="round"/>
      ${star(451, 138, 8, '#fff4b9')}${star(359, 226, 8, '#fff1bc')}${star(265, 227, 6, '#ffd88c')}`,
  },
  'doan-mau': {
    palette: ['#e0a674', '#775b76', '#bb846e', '#654f67', '#fff0a7'],
    art: `
      <path d="m131 78 370-5 44 168-45 42-377-22-28-57z" fill="#614858" opacity=".46"/>
      <path d="m115 81 364-23 66 168-45 63-374-24-26-60z" fill="#d5a597" stroke="#a97780" stroke-width="3"/>
      <path d="m117 95 361-26 59 156-43 52-368-18-23-57z" fill="#f1dcca" stroke="#d2ada5" stroke-width="2.5"/>
      <path d="M132 110q121-18 229-19m-222 146q177 17 306 9" stroke="#ab8f97" opacity=".36" fill="none" stroke-width="2" stroke-dasharray="2 5"/>
      <g transform="translate(155 109) rotate(-9)">
        <rect x="4" y="8" width="109" height="136" rx="11" fill="#87697c" opacity=".53"/>
        <rect width="109" height="136" rx="11" fill="#e4d9ce" stroke="#a68795" stroke-width="2.5"/>
        <rect x="10" y="12" width="89" height="88" rx="5" fill="#63aeb2"/>
        <path d="M14 89C16 50 53 43 96 35v62H14Z" fill="#387f91" opacity=".48"/>
        <path d="M22 119h32m13 0h18" stroke="#b59daf" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g transform="translate(381 107) rotate(12)">
        <rect x="4" y="8" width="104" height="133" rx="11" fill="#875f71" opacity=".53"/>
        <rect width="104" height="133" rx="11" fill="#ead8d1" stroke="#a68795" stroke-width="2.5"/>
        <rect x="10" y="11" width="84" height="87" rx="6" fill="#b589c2"/>
        <path d="M14 88c12-32 44-34 78-50v57H14Z" fill="#9564ab" opacity=".51"/>
        <path d="M20 117h32m11 0h18" stroke="#b59daf" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g transform="translate(263 88) rotate(-2)">
        <rect x="-4" y="-4" width="137" height="157" rx="13" fill="#ffde87" stroke="#b78561" stroke-width="2"/>
        <rect width="129" height="149" rx="10" fill="#fff0d7" stroke="#b88470" stroke-width="2"/>
        <rect x="11" y="11" width="107" height="103" rx="6" fill="#e99474"/>
        <path d="M15 87c28-29 67-47 98-44v67H15Z" fill="#de786e"/>
        <path d="M20 92q37-38 75-40m-69 44q31-31 64-39m-58 44q21-13 36-21" fill="none" stroke="#ffd491" stroke-width="4.5" stroke-linecap="round"/>
        <path d="m99 130 6 5 12-12" fill="none" stroke="#b17a54" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <path d="m379 174 146-93q9-5 13 2t-4 12l-145 94Z" fill="#6b4c69" opacity=".45" transform="translate(2 4)"/>
      <path d="m382 169 143-92q9-5 13 2t-4 12l-144 93Z" fill="#b2768f" stroke="#835572" stroke-width="2.5"/>
      <path d="m383 164 30-17 11 16-30 19z" fill="#f1cf9c" stroke="#ad7d74" stroke-width="2.2"/>
      <path d="M387 168q-25 2-37 32 34 3 47-21Z" fill="#e47e72" stroke="#a6616c" stroke-width="2.1"/>
      ${star(138, 104, 8, '#fff2bf')}${star(443, 77, 6, '#ffedb5')}${star(206, 266, 8, '#f7e4b1')}`,
  },
  'xep-bong': {
    palette: ['#519aa4', '#304e72', '#547f8e', '#2b465d', '#f7cd9a'],
    art: `
      <path d="M119 109 523 92v138H117z" fill="#81b9af" opacity=".19"/>
      <path d="M117 111h406m-406 29h406m-406 32h406m-406 32h406" stroke="#bfdad0" opacity=".16" stroke-width="1.5"/>
      <ellipse cx="321" cy="291" rx="225" ry="19" fill="#243c57" opacity=".66"/>
      <rect x="94" y="249" width="455" height="42" rx="10" fill="#936c75" stroke="#533e5e" stroke-width="4"/>
      <rect x="87" y="238" width="468" height="19" rx="6" fill="#cb9c8a" stroke="#7e5c75" stroke-width="3"/>
      <path d="M101 264h441m-424 13h397" stroke="#eac0a5" opacity=".33" stroke-width="2" stroke-linecap="round"/>
      ${tube(136, 106, ['teal', 'violet', 'coral'])}
      ${tube(211, 101, ['coral', 'gold', 'gold', 'teal'])}
      ${tube(285, 105, ['violet', 'coral', 'teal'])}
      ${tube(359, 105, ['gold', 'coral', 'violet'])}
      ${tube(433, 101, ['teal', 'teal', 'teal'])}
      ${tube(507, 106, [])}
      <path d="M218 86q16-60 95-57 75 2 103 51" fill="none" stroke="#dcf4cc" stroke-width="2.7" stroke-linecap="round" stroke-dasharray="5 7"/>
      <path d="m410 77 11 14-1-17" fill="none" stroke="#e3f6d1" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
      ${ellipse(335, 55, 34, 31, '#9aeed0', .19)}${glassBall(335, 55, 21, 'teal')}
      ${star(373, 54, 7, '#e7f6d1')}${star(448, 73, 6, '#fdf0b8')}${star(125, 83, 5, '#c6f3d0')}`,
  },
  'nem-bong-ro': {
    palette: ['#c77b71', '#72546e', '#ad675f', '#684855', '#ffc77d'],
    art: `
      <path d="M83 188q40-29 57-22 19-36 45-20 31-24 57 1 12-9 33-3 37-29 79-10 32-11 51 11l69-22 69 61v61H85Z" fill="#a37179" opacity=".48"/>
      <path d="M85 245 523 225l51 65-452 13Z" fill="#b3776f" stroke="#825767" stroke-width="3"/>
      <path d="m102 256 431-19m-410 58 428-14M301 245l17 43m-115-29q38-16 74-1m163 6q23 13 51 0" fill="none" stroke="#ffce9d" stroke-opacity=".58" stroke-width="2.5"/>
      <path d="M491 139v128h10V137" fill="#776478" stroke="#5d5268" stroke-width="3"/>
      <path d="M487 266h21l13 11h-46z" fill="#6c586c" stroke="#514e68" stroke-width="3"/>
      <path d="m443 71 79 11v66l-79-8z" fill="#c5c1b8" stroke="#625d79" stroke-width="4" stroke-linejoin="round"/>
      <path d="M451 80l61 9v49l-61-5Z" fill="#a7bebc" stroke="#ece2bb" stroke-width="2"/>
      <path d="m462 99 25 3v24l-25-2z" fill="none" stroke="#f0e0bf" stroke-width="2.3"/>
      <path d="m411 127 15 48 40 5 19-45m-71-1 41 45m-20-45 26 44m24-41-48 40m9-43-19 32m43-31-26 46m-21-31 47 20m-41-27 47 20" fill="none" stroke="#eee1c5" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="448" cy="132" rx="38" ry="10" fill="none" stroke="#774651" stroke-width="7" transform="rotate(5 448 132)"/>
      <ellipse cx="448" cy="131" rx="38" ry="10" fill="none" stroke="#f29b6a" stroke-width="4" transform="rotate(5 448 131)"/>
      <path d="M160 218q138-241 284-107" fill="none" stroke="#ffdf9c" stroke-width="3.4" stroke-dasharray="7 9" stroke-linecap="round" opacity=".76"/>
      <path d="M249 113q27-19 49-28" fill="none" stroke="#ffd69a" stroke-width="5" stroke-linecap="round" opacity=".43"/>
      <g transform="translate(314 98) rotate(-19)">
        <circle r="30" fill="#eb976a" stroke="#844a5b" stroke-width="3"/>
        <path d="M-28 8c9 24 46 36 57-9-8 15-34 22-57 9Z" fill="#b96565" opacity=".56"/>
        <path d="M-29-4q26 14 58 3m-32-29q-14 26 2 59m-19-52c13 2 24 13 30 24s5 18 4 25" fill="none" stroke="#9a5260" stroke-width="2.5"/>
        <path d="M-20-10q3-9 14-13" fill="none" stroke="#ffcc94" stroke-width="3" stroke-linecap="round"/>
      </g>
      <path d="M149 263c-4-12-2-26 6-32 5-6 18-9 28 1 8 7 10 18 7 32l-8 18h-14l3-22-10 2-5 20h-14z" fill="#51465d" opacity=".86"/>
      <circle cx="171" cy="221" r="10" fill="#806076"/>
      <path d="m154 236-9-23-4-16m47 36 16-27 9-8" fill="none" stroke="#866174" stroke-width="6" stroke-linecap="round"/>
      ${star(403, 84, 8, '#ffe6aa')}${star(296, 137, 5, '#fff1b8')}`,
  },
  'tim-so-khac': {
    palette: ['#9fb994', '#4e796c', '#789b7c', '#405b60', '#f4d585'],
    art: `
      <path d="m122 68 387 8 26 210-409 29z" fill="#3f685c" opacity=".68"/>
      <path d="M132 36h302q18 0 18 17v239q0 14-18 14H132q-17 0-17-15V53q0-17 17-17Z" fill="#88ad93" stroke="#446b67" stroke-width="5"/>
      <rect x="123" y="41" width="313" height="267" rx="15" fill="none" stroke="#dcdfaa" stroke-width="2.4" opacity=".56"/>
      ${times(25, countCell)}
      <path d="m338 259 69 50" stroke="#3a565d" stroke-width="29" stroke-linecap="round"/>
      <path d="m339 257 65 47" stroke="#b58068" stroke-width="17" stroke-linecap="round"/>
      <path d="m351 267 47 35" stroke="#dfab80" stroke-width="4" stroke-linecap="round"/>
      <circle cx="291" cy="223" r="62" fill="#88c8b8" fill-opacity=".34" stroke="#3e686c" stroke-width="11"/>
      <circle cx="291" cy="223" r="57" fill="none" stroke="#f3df9d" stroke-width="3.5"/>
      <path d="M254 195q8-14 27-19" fill="none" stroke="#fcf3c5" stroke-width="4" stroke-linecap="round"/>
      ${star(456, 148, 10, '#fff3ab')}${star(473, 167, 5, '#fff3ab')}${star(105, 179, 6, '#dbe5a3')}`,
  },
};
