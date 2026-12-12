// Matching landmarks on the front, pivot and walking paintings.
const landmarks = [
  [[0,0], [0,0], [0,0]], // top left
  [[510,0], [510,0], [510,0]], // top right
  [[0,930], [0,930], [0,930]], // bottom left
  [[510,930], [510,930], [510,930]], // bottom right
  [[255,0], [255,0], [255,0]], // top center
  [[255,930], [255,930], [255,930]], // bottom center
  [[0,465], [0,465], [0,465]], // left center
  [[510,465], [510,465], [510,465]], // right center
  [[264,102], [241,90], [226,83]], // hair crown
  [[196,170], [138,165], [121,159]], // hair left
  [[376,189], [330,174], [319,158]], // hair right
  [[199,233], [146,271], [131,268]], // hair lower left
  [[360,271], [355,274], [342,261]], // hair lower right
  [[251,176], [260,176], [252,166]], // near eye
  [[288,176], [293,164], [285,152]], // far eye
  [[270,201], [283,195], [275,181]], // mouth
  [[270,221], [281,215], [272,199]], // chin
  [[213,239], [238,237], [233,224]], // near shoulder
  [[323,257], [308,253], [306,245]], // far shoulder
  [[281,293], [302,292], [297,280]], // chest
  [[221,302], [221,309], [215,304]], // near elbow
  [[202,332], [178,362], [173,351]], // near wrist
  [[177,371], [145,414], [138,397]], // fingers
  [[225,362], [242,362], [240,353]], // left waist
  [[318,363], [321,359], [321,348]], // right waist
  [[187,429], [193,429], [187,426]], // shorts left
  [[283,395], [305,394], [310,382]], // shorts button
  [[333,430], [326,427], [328,419]], // shorts right
  [[190,489], [211,496], [204,490]], // shorts left hem
  [[258,481], [279,489], [252,481]], // shorts center hem
  [[331,494], [322,496], [330,480]], // shorts right hem
  [[354,498], [349,495], [363,476]], // far hand
  [[189,596], [227,603], [230,603]], // rear knee outer
  [[228,601], [263,604], [273,606]], // rear knee inner
  [[263,601], [267,605], [288,604]], // lead knee inner
  [[310,600], [304,597], [338,596]], // lead knee outer
  [[183,773], [219,774], [234,787]], // rear ankle
  [[294,770], [289,769], [282,783]], // lead ankle
  [[177,841], [197,844], [211,850]], // rear heel
  [[209,844], [251,844], [266,846]], // rear toe
  [[274,841], [263,837], [270,845]], // lead heel
  [[316,842], [319,835], [350,833]], // lead toe
];

const triangles = [
  [7,12,1], [9,8,13], [4,8,0], [8,9,0], [38,5,2], [5,41,3],
  [32,28,29], [28,32,6], [35,41,37], [35,7,3], [41,35,3], [12,10,1],
  [10,4,1], [10,8,4], [17,9,13], [22,28,6], [36,38,2], [6,36,2],
  [32,36,6], [40,41,5], [41,40,37], [40,36,37], [34,35,37], [35,34,29],
  [8,14,13], [10,14,8], [24,12,7], [27,24,7], [35,31,7], [31,27,7],
  [17,11,9], [22,11,21], [11,22,6], [11,6,0], [9,11,0], [28,25,29],
  [22,25,28], [25,22,21], [38,39,5], [39,40,5], [36,39,38], [40,39,36],
  [36,33,37], [33,34,37], [33,36,32], [33,32,29], [34,33,29], [16,17,13],
  [18,10,12], [18,16,10], [11,20,21], [20,11,17], [27,30,29], [31,30,27],
  [30,35,29], [30,31,35], [26,24,27], [26,27,29], [25,26,29], [15,14,10],
  [16,15,10], [14,15,13], [15,16,13], [24,19,12], [19,18,12], [19,20,17],
  [16,19,17], [18,19,16], [26,23,24], [23,19,24], [19,23,20], [20,23,21],
  [23,25,21], [23,26,25],
];

export function turnRegistration(figureScale) {
  const ratio = figureScale / .345;
  // The eight boundary pins stay fixed. Register the art relative to the
  // floor so the same landmarks work when a wide viewport needs a smaller Lisa.
  return landmarks.map((poses,index) => index < 8 ? poses : poses.map(([x,y]) => [
    240 + (x-240)*ratio, 855 + (y-855)*ratio,
  ]));
}

export function paintTurnPose(ctx, image, marks, target, pose) {
  for (const [i,j,k] of triangles) {
    const [x,y] = marks[i][pose];
    const [u,v] = marks[j][pose];
    const [s,t] = marks[k][pose];
    const [a,b] = target[i];
    const [c,d] = target[j];
    const [e,f] = target[k];
    const det = (u-x)*(t-y)-(s-x)*(v-y);
    const xx = ((c-a)*(t-y)-(e-a)*(v-y))/det;
    const xy = ((e-a)*(u-x)-(c-a)*(s-x))/det;
    const yx = ((d-b)*(t-y)-(f-b)*(v-y))/det;
    const yy = ((f-b)*(u-x)-(d-b)*(s-x))/det;
    const cx = (a+c+e)/3;
    const cy = (b+d+f)/3;
    const left = Math.max(0,Math.floor(Math.min(x,u,s))-2);
    const top = Math.max(0,Math.floor(Math.min(y,v,t))-2);
    const width = Math.min(image.width,Math.ceil(Math.max(x,u,s))+2)-left;
    const height = Math.min(image.height,Math.ceil(Math.max(y,v,t))+2)-top;

    // A slight overlap covers the subpixel antialiasing at shared edges.
    ctx.save();
    ctx.beginPath();
    for (const [px,py] of [target[i],target[j],target[k]]) {
      const radius = Math.hypot(px-cx,py-cy) || 1;
      ctx.lineTo(px + .7*(px-cx)/radius,py + .7*(py-cy)/radius);
    }
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(xx,yx,xy,yy,a-xx*x-xy*y,b-yx*x-yy*y);
    ctx.drawImage(image,left,top,width,height,left,top,width,height);
    ctx.restore();
  }
}
