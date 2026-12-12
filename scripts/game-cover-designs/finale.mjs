const block = (x, y, color, shine) =>
  `<g transform="translate(${x} ${y})"><rect width="43" height="43" rx="7" fill="${color}" stroke="#182336" stroke-width="3"/><path d="M7 37V8h30" fill="none" stroke="${shine}" stroke-opacity=".7" stroke-width="2.5"/><path d="M10 37h25" stroke="#182336" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/></g>`;

const track = (x, y, color, pale, scale) =>
  `<g transform="translate(${x} ${y}) scale(${scale})" filter="url(#shadow)">
  <path d="M-48 37q-5-37 3-67l16-17h58l16 17q8 30 3 67l-11 11h-74z" fill="${color}" stroke="#232945" stroke-width="4"/>
  <path d="M-32-24 -24-37h48l8 13-7 19h-50z" fill="#242f50" stroke="${pale}" stroke-width="3"/>
  <path d="M-31 5h62l-5 24h-52z" fill="#283244" opacity=".7"/><path d="M-38 33h14m48 0h14" stroke="#f9d59a" stroke-width="5" stroke-linecap="round"/>
  <path d="M-41-6v22m82-22v22" stroke="${pale}" stroke-width="3" opacity=".7"/>
  <path d="M-37-44h74" stroke="#374860" stroke-width="4" stroke-linecap="round"/>
  </g>`;

export default {
  'dao-vang': { raster: true, palette: ['#f8c487','#624455','#a96f55','#513049','#ffd46b'], art: `
    <path d="M0 105l74-36 48 23 66-45 65 56 87-48 82 41 66-60 84 60 68-38v103H0Z" fill="#9c6370" opacity=".59"/>
    <path d="M0 136q61-9 106-29t121 3q67 20 121-6t150 14q54 18 142-9v57H0Z" fill="#985b57"/>
    <path d="M0 141h640v219H0z" fill="#b47e5b"/><path d="M0 180q116-24 235 7t183 12 222-4v161H0z" fill="#9b6255"/><path d="M0 252q134-37 245 13t180 7 215 7v75H0z" fill="#774756"/><path d="M0 142H640" stroke="#f5ba78" stroke-width="6"/>
    <path d="M194 132h166l22 14H186z" fill="#604351" stroke="#4e3441" stroke-width="3"/>
    <g filter="url(#shadow)" stroke="#533641" stroke-width="3" stroke-linejoin="round">
      <path d="M220 132v-32q0-18 23-20 24 0 24 26v26z" fill="#49a29d"/>
      <circle cx="243" cy="77" r="18" fill="#f3b87f"/>
      <path d="M224 72q-1-20 17-22 17-2 24 22l-1 5h-44z" fill="#edb356"/><path d="M224 67h39m-17-15v11" stroke="#fff1ab"/>
      <path d="M240 111l38 7" stroke="#e3a369" stroke-width="8" stroke-linecap="round"/>
      <path d="M279 133l17-30h28l17 30z" fill="#537975"/>
      <circle cx="312" cy="109" r="23" fill="#75b9b1"/><circle cx="312" cy="109" r="14" fill="#41696e"/><circle cx="312" cy="109" r="5" fill="#f6c782"/>
      <path d="M334 123q21 45 83 120" fill="none" stroke="#eec68e" stroke-width="2"/>
      <path d="M411 238q-18 9-7 26m10-25q18-1 24 18" fill="none" stroke="#f5cd8c" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g filter="url(#shadow)" stroke="#834752" stroke-width="3" stroke-linejoin="round">
      <path d="M383 272l18-18 27-2 24 20-9 24-34 12-33-15Z" fill="#ffc250"/><path d="M385 271l16-17 27-2 18 14-38 11Z" fill="#ffe58b" stroke="none"/>
      <path d="M161 257l21-17 27 9 7 19-21 16-29-6z" fill="#ecab50"/><path d="M165 256l17-14 22 6-15 13z" fill="#ffe19b" stroke="none"/>
      <path d="M492 199l14-17h22l15 17-25 30z" fill="#89ded6"/><path d="M493 199h49m-24 29-9-30 9-16" stroke="#e2fff3" stroke-width="2"/>
      <path d="M248 200l16-16 30 9 14 20-18 17-33-4z" fill="#83718a"/><path d="m248 200 16-16 30 9-27 11z" fill="#bba2a9" stroke="none"/>
    </g>
    <path d="M461 246l2 8 8 2-8 2-2 8-2-8-8-2 8-2zM148 228l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff1b2"/>` },
  'dua-xe': { palette: ['#91d9d4','#293c62','#ffb27c','#56507b','#ffe2ac'], art: `
    <path d="M0 118q82-61 162-5l48-43 79 49 79-70 58 47 39-19 175 49v118H0z" fill="#326681" opacity=".6"/>
    <path d="M179 360h282L354 106h-70Z" fill="#464c6d"/><path d="M179 360 284 106m177 254L354 106" fill="none" stroke="#fee2b1" stroke-width="6"/>
    <path d="M274 350l37-244m57 244-34-244" fill="none" stroke="#f9ddc9" stroke-width="5" stroke-dasharray="28 18" opacity=".73"/>
    <path d="M0 333q90-29 150-99m490 92q-82-20-138-88" fill="none" stroke="#ffe0a0" stroke-width="2" opacity=".48"/>
    ${track(335,153,'#3e98ad','#a4ebdf',.6)}
    ${track(254,216,'#e3a54c','#ffe6a0',.82)}
    ${track(373,256,'#ed6577','#fdd7bf',1.05)}
    <path d="M207 220l-16 36m22-27-15 34m228-28 19 34m-16-22 18 36" stroke="#fff1bf" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
    <path d="M109 171v77m-30-54h57m401-25v79m-30-57h56" stroke="#362f57" stroke-width="5"/><path d="M80 170h55l-9 14H81zm428-3h54l-9 14h-45z" fill="#fbce8d"/>` },
  'tetris': { palette: ['#625db4','#282348','#526acc','#382b58','#f3db90'], art: `
    <g filter="url(#shadow)">
      <path d="M183 40h274l18 17v249l-15 13H181l-16-15V55z" fill="#292743" stroke="#8f80ce" stroke-width="4"/>
      <rect x="178" y="53" width="284" height="251" rx="13" fill="#211e37" stroke="#7971b3" stroke-width="2"/>
      <path d="M199 61v237m45-237v237m45-237v237m45-237v237m45-237v237m45-237v237M181 76h277m-277 44h277m-277 44h277m-277 44h277m-277 44h277" stroke="#8273b7" opacity=".18"/>
      ${[ [199,252,'#6c98e4','#d3effb'],[244,252,'#6c98e4','#d3effb'],[289,252,'#fb8a71','#ffecc5'],[334,252,'#f7bc68','#ffedb1'],[379,252,'#f7bc68','#ffedb1'],[424,252,'#21bcb4','#c3fff2'], [199,207,'#6c98e4','#d3effb'],[199,162,'#6c98e4','#d3effb'],[244,207,'#fb8a71','#ffecc5'],[289,207,'#fb8a71','#ffecc5'],[334,207,'#f7bc68','#ffedb1'],[379,207,'#f7bc68','#ffedb1'],[424,207,'#21bcb4','#c3fff2'],[424,162,'#21bcb4','#c3fff2'],[424,117,'#21bcb4','#c3fff2'], [289,73,'#cb6dde','#fac8ff'],[244,118,'#cb6dde','#fac8ff'],[289,118,'#cb6dde','#fac8ff'],[334,118,'#cb6dde','#fac8ff'] ].map(args=>block(...args)).join('')}
      <path d="M309 67V57m-15 7-6-11m34 10 6-9" stroke="#ffd8fd" stroke-width="2" opacity=".8" stroke-linecap="round"/>
    </g>
    <path d="M117 144l5 13 13 5-13 5-5 13-5-13-13-5 13-5zM514 211l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="#ffe1ae"/>` }
};
