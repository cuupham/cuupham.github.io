const rect = (x,y,w,h,fill,r=0,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (x,y,r,fill,extra='') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const ellipse = (x,y,a,b,fill,extra='') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}" ${extra}/>`;
const path = (d,fill,extra='') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d,stroke,w=4,extra='') => path(d,'none',`stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const group = (body,extra='') => `<g ${extra}>${body}</g>`;
const gradient = (id,start,end,diagonal=false) => `<linearGradient id="${id}" x2="${diagonal?'100%':'0%'}" y2="100%"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient>`;
const defs = (...items) => `<defs>${items.join('')}</defs>`;
const url = (id) => `url(#${id})`;
const glyph = (x,y,value,size,fill,extra='') => `<text x="${x}" y="${y}" dy=".34em" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="${size}" fill="${fill}" ${extra}>${value}</text>`;
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const star = (x,y,s,c) => path(`M${x} ${y-s}q2 ${s-2} ${s} ${s}q-${s-2} 2 -${s} ${s}q-2 -${s-2} -${s} -${s}q${s-2} -2 ${s} -${s}Z`,c);
const shadow = (content) => group(content,'filter="url(#shadow)"');

const mazeWalls = [
  'M0 0H460',
  'M46 43H92 M230 43H368',
  'M46 86H138 M322 86H414',
  'M138 129H184 M276 129H322 M414 129H460',
  'M46 172H276 M322 172H368',
  'M0 215H46 M92 215H368 M414 215H460',
  'M0 0V215',
  'M46 86V129 M46 172V215',
  'M92 0V43 M92 86V172',
  'M138 43V86',
  'M184 0V129',
  'M230 43V129',
  'M276 43V172',
  'M322 172V215',
  'M368 86V172',
  'M414 43V86 M414 129V172',
  'M460 0V215',
];
const maze = defs(gradient('hedgeLight','#9bd879','#397c57',true),gradient('mazeFloor','#f5cb89','#c99053'))
  + shadow(group(rect(-13,-12,486,245,'#244849',19)+rect(-13,-17,486,241,'#66a284',19)
    +rect(-3,-3,466,223,url('mazeFloor'),8)
    +mazeWalls.map(d=>line(d,'#345d3c',15,'transform="translate(0 4)"')).join('')
    +mazeWalls.map(d=>line(d,url('hedgeLight'),9)).join('')
    +line('M69 217L69 193L115 193L161 193L207 193L253 193L299 193L299 150L345 150L345 107L299 107L299 64L345 64L391 64L391 21L437 21L437 64L437 107L391 107L391 150L391 193L391 217','#fff1a6',4,'stroke-dasharray="2 9"')
    +circle(69,207,10,'#f5a564')+circle(69,207,5,'#ffe2a0')+star(391,207,14,'#fff1a0'),
  'transform="translate(100 60) matrix(.94 0 -.16 1 22 0)"'))
  +path('M82 267c-11-19-4-28 9-27 12 1 12 22 9 33m412-9c9-28 23-38 39-31s8 26-8 42','#396d53','opacity=".85"')
  +ellipse(315,320,224,8,'#252535','opacity=".24"');

const towerColors = [
  ['#fec983','#bd744b','#e79358'],['#f3b278','#a45243','#d26955'],['#89c9a2','#538977','#5ea28f'],
  ['#fae5a2','#bb895a','#dcab6e'],['#efa1a1','#af546e','#d46f82'],['#9bd4dd','#4e8098','#70a7b8'],
];
function block(x,y,w,[top,side,front]) {
  return group(path(`M${x} ${y}l19-13h${w}l-19 13Z`,top)
    +path(`M${x+w} ${y}l19-13v29l-19 13Z`,side)
    +rect(x,y,w,29,front,2)+line(`M${x+4} ${y+6}h${w-13}`,'#fff5cb',2,'opacity=".36"'));
}
const tower = shadow(path('M184 288l61-24h166l59 25-39 27H225Z','#5d5072')+path('M184 286l61-24h166l59 24-39 17H224Z','#9b87a1')
  +block(219,261,189,towerColors[0])+block(236,232,163,towerColors[1])+block(251,202,151,towerColors[2])
  +block(267,173,132,towerColors[3])+block(285,145,105,towerColors[4])+block(299,117,86,towerColors[5]))
  +line('M135 66h104m-88 13h92m-61 13h52','#f5d3a5',3,'opacity=".62"')
  +shadow(group(block(258,66,82,towerColors[0]),'transform="rotate(-10 300 75)"'))
  +line('M308 102l15 11 17-11','#ffe2a4',4)
  +star(435,146,14,'#ffd69f')+star(211,117,9,'#fceab8')+star(451,199,8,'#dab7cf');

function simonPad(angle,color,id) {
  return group(path('M318 75v76a42 42 0 0 0-37 37h-76A121 121 0 0 1 318 75Z',url(id),'stroke="#291d42" stroke-width="4"')
    +line('M213 174a108 108 0 0 1 91-91','#f9f2d5',4,'opacity=".55"')
    +path('M226 151q11-41 72-63l-10 19q-31 12-47 43Z',color,'opacity=".45"'),`transform="rotate(${angle} 320 190)"`);
}
const simon = defs(gradient('simonRed','#ff8d88','#9e4566',true),gradient('simonYellow','#fff1a6','#d69950',true),
    gradient('simonBlue','#83e7fc','#5279bd',true),gradient('simonGreen','#acffa0','#59ab73',true),
    gradient('simonBody','#76567f','#342548'))
  +shadow(ellipse(320,204,144,133,'#281d42')+circle(320,190,140,url('simonBody'))+circle(320,190,125,'#24213a')
  +simonPad(0,'#fff8c2','simonYellow')+simonPad(90,'#fbc4a7','simonRed')
  +simonPad(180,'#d4f5ff','simonBlue')+simonPad(270,'#f2ffd6','simonGreen')
  +circle(320,190,48,'#745779')+circle(320,190,39,'#30233f')
  +circle(306,190,4,'#f3947e')+circle(320,190,4,'#ffdd8a')+circle(334,190,4,'#a2e895'))
  +line('M476 111q23 14 22 41m-31-24q11 6 12 17m-302 79q-16 17-13 31','#ffd792',4,'opacity=".66"')
  +star(473,90,11,'#ffe8a8')+star(159,176,9,'#e1a8bc');

function mole(x,y,s,awake=true) {
  const body=ellipse(0,4,65,27,'#8b4c42')+ellipse(0,2,59,23,'#603541')+ellipse(0,-1,48,18,'#362638')
    +(awake ? path('M-48-3c-4-27 2-55 24-69C-9-83 25-77 37-61c13 18 14 41 10 58C19 21-20 19-48-3Z',url('moleCoat'))
    +ellipse(-28,-64,13,12,'#98615d')+ellipse(29,-62,13,11,'#98615d')+ellipse(-28,-64,7,6,'#d5968a')
    +ellipse(29,-62,7,6,'#d5968a')+ellipse(0,-25,36,25,'#e0a58c')
    +ellipse(-18,-42,5,8,'#372735')+ellipse(19,-42,5,8,'#372735')
    +circle(-17,-45,1.6,'#fff3dd')+circle(21,-45,1.6,'#fff3dd')
    +ellipse(0,-31,9,6,'#5d3b49')
    +line('M-10-19q10 8 20 0','#5d3b49',2.4)+rect(-4,-16,9,7,'#fff5df',2)
    +ellipse(-37,-4,15,10,'#ca8e7e')+ellipse(36,-4,15,10,'#ca8e7e') : '');
  return group(body,`transform="translate(${x} ${y}) scale(${s})"`);
}
const moles = defs(gradient('moleCoat','#d69a79','#9a5d5a',true))
  +path('M54 231Q86 115 237 100c112-14 233 7 322 89l-30 98c-140 44-334 55-477-12Z','#b66d50')
  +path('M59 229q40-107 181-120c122-7 234 6 313 83l-39 75c-165 47-322 48-447 0Z','#dc9a61')
  +mole(208,162,.76,false)+mole(401,164,.78,true)+mole(146,238,.88,true)+mole(322,243,1.28,true)+mole(477,244,.91,false)
  +path('M71 234q15-18 18-52 13 9 10 30 12-17 32-14-9 9-14 23Zm417 60q13-23 22-51 9 4 8 25 12-12 34-15-2 14-27 29Z','#6b926e')
  +star(303,108,12,'#fff1a4')+star(340,90,10,'#ffe2a1')+star(354,125,7,'#f8c988');

const slantedBoard = (content, x=197, y=50, a=1, b=-.063, c=-.16, d=1) =>
  shadow(group(content,`transform="translate(${x} ${y}) matrix(${a} ${b} ${c} ${d} 0 0)"`));
const plus = (x,y,s,c,w) => line(`M${x-s} ${y-s}l${2*s} ${2*s}m0 -${2*s}l-${2*s} ${2*s}`,c,w);
const caro = defs(gradient('caroWood','#f6d69b','#bf875e',true))
  +slantedBoard(rect(-12,-10,315,290,'#825a61',14)+rect(-12,-17,315,287,'#eeb082',14)
    +rect(0,0,291,255,url('caroWood'),6)+repeat(16,i=>line(`M${6+i*18.5} 6v241M6 ${6+i*16}h277`,'#9b6d62',.8,'opacity=".66"'))
    +path('M86 184l84-73','none','stroke="#ffd27d" stroke-width="26" opacity=".75" stroke-linecap="round"')
    +[[86,182],[106,164],[127,146],[147,128],[167,110],[91,122],[196,170],[215,79],[65,214],[186,217]].map(([x,y],i)=>plus(x,y,8,i<5?'#ad4868':'#b6767e',4)).join('')
    +[[91,146],[107,180],[145,149],[165,146],[199,110],[85,98],[125,110],[179,95],[211,181],[146,80],[68,161]].map(([x,y])=>circle(x,y,8,'none','stroke="#357278" stroke-width="3.5"')).join('')
    ,192,53)
  +group(path('M-19 44l10-34 22 12Z','#e8b084')+path('M-19 44l4-14 7 6Z','#463448')
    +rect(-9,-96,22,120,'#8a5571',4)+rect(-7,-96,7,120,'#bc7c8f',3)+rect(-9,-103,22,11,'#fde6b8',4),
    'transform="translate(492 244) rotate(40)"')
  +star(512,95,13,'#ffe09b')+star(126,225,10,'#ffdeb4');

const sudoku = defs(gradient('sudokuPage','#fff6dd','#e5d8c4'))
  +shadow(group(path('M0 22 186 4q47-3 65 16Q292-2 354 8l98 19-10 230-170-11Q249 250 231 244L0 255Z','#1e4c5d')
  +path('M0 6 194-6q40 0 57 22Q295-7 345-2l109 18-4 225-163 0q-31 0-53-8L0 246Z',url('sudokuPage'))
  +path('M251 16q-23 101-17 217l17 5q-7-123 11-223Z','#c9b9ac','opacity=".72"')
  +rect(21,19,201,201,'#f7f0dc',3,'stroke="#276779" stroke-width="3"')
  +rect(89,87,65,65,'#b7deda',3)+rect(112,110,20,20,'#f8d591',3)
  +repeat(10,i=>line(`M${21+i*22.3} 19v201M21 ${19+i*22.3}h201`,'#28677a',i%3===0?2.3:.8))
  +repeat(81,i=>{
    const r=Math.floor(i/9), c=i%9;
    if ((c*13+r*7+r*c)%7>2 && i!==40 || i===13 || i===42) return '';
    const n=(r*3+Math.floor(r/3)+c)%9+1;
    return glyph(32+c*22.3,30+r*22.3,n,15,i===40?'#984e5b':'#304d68');
  })
  +line('M291 61h92m-92 21h68m-69 20h104m-104 50h65m-65 22h100m-100 22h89','#68aaa3',3,'opacity=".63"')
  +circle(397,58,13,'#8ab69f','opacity=".63"')
  +rect(365,89,13,128,'#3f8189',4,'transform="rotate(19 370 145)"')
  +path('M348 225l2-17 13 5Z','#b88f78'),
  'transform="translate(99 67) rotate(-6 250 122)"'))
  +star(535,119,11,'#e4f2ba');

const brickColors = [['#ff986c','#c55a57'],['#f9cf80','#ba8059'],['#85c8bd','#4d8b95'],['#91ade6','#515985']];
const brick = (x,y,[light,dark]) => rect(x,y,44,18,dark,4)+rect(x,y-3,44,15,light,4)+line(`M${x+5} ${y+1}h34`,'#fff7cf',1,'opacity=".62"');
const breakout = defs(gradient('breakFace','#314b7b','#191f48'),gradient('breakCase','#b395ac','#5b537d'))
  + shadow(rect(110,45,424,283,url('breakCase'),31)+rect(130,64,386,246,'#322d53',23)
  +rect(142,76,362,218,url('breakFace'),16)
  +repeat(11,i=>line(`M148 ${98+i*16}h350`,'#a9c1f0',.7,'opacity=".16"'))
  +repeat(7,i=>line(`M${166+i*52} 81v209`,'#a9c1f0',.7,'opacity=".16"'))
  +repeat(28,i=>{
    if ([9,18,23,24,25].includes(i)) return '';
    return brick(152+(i%7)*49,91+Math.floor(i/7)*25,brickColors[Math.floor(i/7)]);
  })
  +line('M217 258q24-16 50-71c13-28 28-33 43-39','#a9cff7',7,'opacity=".22"')
  +line('M230 247q17-19 40-66','#bde6ff',3,'opacity=".78"')
  +circle(265,196,26,'#acd6fa','opacity=".14"')+circle(265,196,12,'#ffebad')+circle(262,192,5,'#fff6dc')
  +rect(197,265,92,14,'#4c719f',7)+rect(197,260,92,11,'#97e2df',6)
  +path('M314 138l8-8 10 5-6 12ZM344 152l13-4 3 10-12 6ZM352 174l7 3-3 8-9-2Z','#eaaa8a')
  +star(330,154,13,'#fff0ac'));

const flappy = defs(gradient('pipeGreen','#b9d99c','#4a9975',true),gradient('birdBody','#ffeeb1','#e7ae75',true))
  + path('M0 178q88-41 170-18t137 2 120-9 213 21v186H0Z','#76b3a8','opacity=".52"')
  + path('M0 216q84-26 166-8t144-4q122-29 218 3t112 4v149H0Z','#3e8993','opacity=".59"')
  + ellipse(167,80,60,15,'#f8e3be','opacity=".7"')+ellipse(131,85,53,10,'#f8e3be','opacity=".65"')
  + ellipse(524,125,64,13,'#f8e3be','opacity=".67"')
  + path('M0 337q38-25 58-8 26-30 60-10 38-15 67 1 45-1 72 20v20H0Zm339 8q46-26 78-12 32-21 65-10 14-11 49 0 28-13 57 7 33-11 52 4v26H339Z','#317d7c','opacity=".73"')
  + shadow(rect(90,-30,83,173,url('pipeGreen'),7)+rect(78,111,108,32,'#72b182',6,'stroke="#3d8a76" stroke-width="4"')
  +rect(104,-5,13,111,'#e2e3aa',5,'opacity=".48"')+line('M93 120h75','#dbedab',4)
  +rect(472,242,88,140,url('pipeGreen'),8)+rect(458,229,116,30,'#71b486',6,'stroke="#3d8a76" stroke-width="4"')
  +rect(486,265,14,100,'#d9e5a8',5,'opacity=".6"')+line('M472 239h84','#dbedab',4))
  +line('M177 229h57m-37-20h53m-12 45h31','#f8deb0',4,'opacity=".7"')
  +shadow(group(path('M-40 11l-39-7 16 27 30-9Z','#637da2')
    +ellipse(0,0,54,35,url('birdBody'))+path('M-4-25q22-22 47-9 12 9 9 26l-42 0Z','#e7ba82')
    +path('M-49 13q8-28 38-26 21 3 34 19-14 21-48 18Z','#769db6')
    +path('M-42 12q9-14 22-15m-16 21q11-13 23-13','#b5d2c6','stroke="#b5d2c6" stroke-width="3"')
    +ellipse(33,-13,14,16,'#fff2cd')+circle(39,-12,6,'#384562')+circle(42,-15,2,'#fff0d2')
    +path('M48-1l33 5-25 12-10-5Z','#b96356')+ellipse(14,10,8,4,'#de8d83'),
    'transform="translate(327 174) rotate(-13)"'))
  +star(407,138,11,'#fff0bc')+star(238,121,8,'#fff0bc');

const flag = (x,y,c='#e57872') => line(`M${x-4} ${y+8}v-22`,'#664852',2.7)
  +path(`M${x-3} ${y-13}l18 7-18 8Z`,c)+ellipse(x-3,y+8,10,3,'#6c5965');
const mines = defs(gradient('diggerBoard','#5f9f96','#396c79'))
  +slantedBoard(rect(-12,-10,340,246,'#254d60',15)+rect(-12,-17,340,241,url('diggerBoard'),15)
    +repeat(48,i=>{
      const x=(i%8)*40,y=Math.floor(i/8)*36;
      const open=[0,1,2,3,8,9,10,11,16,17,18,19,20,24,25,26,27,28,32,33,34,40,41,42].includes(i);
      const numbers={2:1,3:2,9:1,10:2,11:2,18:1,19:2,20:2,26:1,27:2,28:1,34:2,42:1};
      return rect(x+1,y+1,37,33,open?'#dfdfbc':'#345568',4)
        +(open?line(`M${x+4} ${y+4}h30`,'#fef2d3',.8):rect(x+1,y,37,29,'#8cb8aa',4)+line(`M${x+4} ${y+5}h30`,'#bad8ba',1.3))
        +([12,21,35,47].includes(i)?flag(x+18,y+17):numbers[i]?glyph(x+19,y+17,numbers[i],18,numbers[i]===1?'#3e7a99':'#935569'):'');
    }),171,61,1,-.045,-.13,1)
  +path('M440 268l18 36 8-13 15-4Z','#fcdf9f','stroke="#566075" stroke-width="3"')+star(511,239,12,'#fae2a5')
  +star(111,132,8,'#e1ecb4');

const snakeTrail='M35 157V50q0-15 15-15h72q15 0 15 15v75q0 16 16 16h62q14 0 14-14V77q0-14 14-14h48';
const snake = defs(gradient('snakeScale','#d9e79d','#67b591',true),gradient('snakeBoard','#46577d','#293656'))
  +slantedBoard(rect(-10,-12,355,251,'#24314f',19)+rect(-10,-17,355,246,'#8991a4',19)+rect(0,-6,335,225,url('snakeBoard'),12)
    +repeat(13,i=>line(`M${9+i*26} 3v206`,'#9ca9c3',.7,'opacity=".3"'))
    +repeat(9,i=>line(`M7 ${3+i*26}h320`,'#9ca9c3',.7,'opacity=".3"'))
    +line(snakeTrail,'#273b57',34,'transform="translate(0 5)"')
    +line(snakeTrail,url('snakeScale'),31)+line(snakeTrail,'#faf7bb',4,'stroke-dasharray="3 14" opacity=".68" transform="translate(-4 -5)"')
    +ellipse(293,63,22,19,'#c8de96')+ellipse(301,57,5,6,'#364961')+ellipse(303,68,4,5,'#364961')
    +circle(302,55,1.6,'#fff3c5')+circle(304,66,1.6,'#fff3c5')+line('M316 65l9 0 6-4m-6 4 5 3','#ed9c95',2.7)
    +ellipse(298,125,16,7,'#24314f')+path('M299 112c-19-10-26 17-10 25q9 2 14-1c15-9 8-29-4-24Z','#ed938a')
    +path('M297 113q-2-13 12-14 1 10-12 14Z','#c8db9e')+ellipse(291,118,4,3,'#ffc3a0')
  ,169,72,1,-.09,-.14,1)
  +star(519,113,12,'#fbe5a2')+star(94,224,10,'#c5ddb1');

function crest(x,y,palette,type) {
  const [face,depth,mark]=palette;
  let pattern;
  if(type==='shell') pattern = path('M-24 4c5-25 47-27 48 0 0 16-18 24-25 23C-12 27-26 20-24 4Z',mark)
    +line('M0 20V-10m-4 29l-10-23m18 23L15-4',face,1.6,'opacity=".72"');
  else if(type==='leaf') pattern = path('M-19 16q-15-22 5-32t37-8q-2 19-13 33t-29 7Z',mark)
    +line('M-21 22 11-12m-14 15l-10-4m18-6 7 0',face,1.8);
  else pattern = path('M-24-37H24v74H-24Z','none',`stroke="${mark}" stroke-width="1.2" opacity=".65"`)
    +path('M0-24 21 0 0 24-21 0Z','none',`stroke="${mark}" stroke-width="2.2"`)+star(0,0,16,mark);
  return group(rect(-45,-58,90,124,depth,11)+rect(-45,-63,90,124,face,11)
    +rect(-37,-54,74,104,'none',9,`stroke="${mark}" stroke-width="2" opacity=".56"`)+pattern
    +circle(-29,-46,3,mark)+circle(29,42,3,mark),`transform="translate(${x} ${y})"`);
}
const cards = defs(gradient('seaCard','#c8dfc7','#9bc9b2'),gradient('leafCard','#f3d4a1','#e9ba9b'))
  +shadow(group(crest(194,114,['#9d7fa6','#614a7b','#f1c79f'],'back'),'transform="rotate(-10 194 114)"')
    +group(crest(302,99,[url('leafCard'),'#97636d','#a45c70'],'leaf'),'transform="rotate(-7 301 99)"')
    +group(crest(430,122,['#ab85a6','#695381','#f3d0a6'],'back'),'transform="rotate(15 430 122)"')
    +group(crest(184,247,[url('seaCard'),'#5d9691','#518b91'],'shell'),'transform="rotate(5 184 248)"')
    +group(crest(296,239,[url('seaCard'),'#59928f','#518b91'],'shell'),'transform="rotate(-7 296 239)"')
    +group(crest(421,251,['#9b7ba1','#604c76','#f5d2af'],'back'),'transform="rotate(13 421 251)"'))
  +path('M229 230q10-25 22-5','none','stroke="#f5e4b0" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 4"')
  +star(235,188,12,'#fff1b6')+star(367,247,9,'#fce5ad')+star(517,168,9,'#f0cee2');

function tile(x,y,n,[face,edge,text],scale=1) {
  return group(rect(0,5,55,55,edge,8)+rect(0,0,55,55,face,8)
    +line('M7 6h35','#fff3ca',1.4,'opacity=".55"')
    +(n ? glyph(27.5,28,n,String(n).length>3?19:String(n).length>2?24:28,text) : ''),
    `transform="translate(${x} ${y}) scale(${scale})"`);
}
const numberTiles = {
  0:['#c68f78','#a3756d','#654e54'],2:['#ecc3a0','#cf9179','#764c57'],
  4:['#f2d4a4','#cf9b77','#87585d'], 8:['#e9a987','#c37870','#713f54'],
  16:['#e88e84','#bc6d78','#633e54'], 32:['#afd2b0','#6d9d9c','#375c65'],
  64:['#a0cad8','#6399ad','#405780'],128:['#c0aed6','#8f78ab','#54466d'],
  2048:['#ffdf8b','#d49465','#805162']
};
const values=[2,4,0,0,4,8,16,0,8,16,64,0,32,64,128,0];
const merge = slantedBoard(rect(-10,-8,263,265,'#97687c',18)+rect(-10,-16,263,265,'#d39589',18)
  +values.map((n,i)=>tile(i%4*61,Math.floor(i/4)*61,n||'',numberTiles[n])).join(''),168,66,.87,-.075,-.13,.94)
  +line('M398 248q20-68 68-74','#ffdfa2',3,'stroke-dasharray="4 9" opacity=".72"')
  +shadow(group(tile(0,0,2048,numberTiles[2048],1.72),'transform="translate(422 136) rotate(12)"'))
  +star(520,114,16,'#fff0aa')+star(552,185,9,'#fff2c8')+star(420,111,12,'#fbcea2');

export default {
  'me-cung': {palette:['#d8daa0','#426d66','#96ad71','#416760','#f6d68d'],art:maze},
  'xay-thap': {palette:['#e8ba9c','#745a80','#ae858a','#65567b','#f6d79a'],art:tower},
  'simon': {palette:['#ba83a6','#4d3c68','#a8768c','#54446d','#f9d79d'],art:simon},
  'dap-chuot': {palette:['#e8ba84','#9b725f','#d29b69','#96665f','#f8d397'],art:moles},
  'co-caro': {palette:['#e4b28d','#7d737a','#c59779','#8b6674','#ffe1ac'],art:caro},
  'sudoku': {palette:['#accdba','#3c7180','#86aa9e','#466b77','#fbe0a2'],art:sudoku},
  'ban-gach': {palette:['#909bc8','#4a527e','#7e86ad','#515c81','#fcdeb2'],art:breakout},
  'flappy': {palette:['#d5dfb1','#5b9bae','#87b8aa','#588b91','#f5dfad'],art:flappy},
  'do-min': {palette:['#b7d1a9','#497781','#82ae9d','#476c7c','#f8d7a4'],art:mines},
  'snake': {palette:['#b4bed0','#576481','#869aa9','#495c74','#f8dda7'],art:snake},
  'memory': {palette:['#dcb9c9','#8a7092','#b29aad','#765c84','#ffe2ae'],art:cards},
  '2048': {palette:['#ecc4a6','#ac7887','#d3a294','#966f81','#f9e0a2'],art:merge},
};
