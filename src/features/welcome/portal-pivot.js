const landmarks = [
  [[0,0],[0,0],[0,0]], // boundary top left
  [[350,0],[350,0],[350,0]], // boundary top right
  [[0,590],[0,590],[0,590]], // boundary bottom left
  [[350,590],[350,590],[350,590]], // boundary bottom right
  [[175,0],[175,0],[175,0]], // boundary top center
  [[175,590],[175,590],[175,590]], // boundary bottom center
  [[0,290],[0,290],[0,290]], // boundary left
  [[350,290],[350,290],[350,290]], // boundary right
  [[169,41],[161,38],[171,48]], // hair crown
  [[119,82],[89,70],[83,110]], // hair outer left
  [[240,112],[213,82],[229,95]], // hair outer right
  [[123,124],[95,154],[101,161]], // hair lower left
  [[158,85],[168,95],[197,95]], // near eye
  [[180,86],[189,92],[215,87]], // far eye
  [[172,103],[182,110],[210,112]], // mouth
  [[175,117],[184,121],[210,127]], // jaw
  [[137,139],[152,148],[190,147]], // near shoulder
  [[213,145],[206,148],[222,152]], // far shoulder
  [[125,172],[133,200],[179,193]], // near elbow
  [[111,190],[114,221],[169,215]], // near wrist
  [[92,210],[97,232],[157,235]], // palm
  [[186,178],[192,180],[211,179]], // chest
  [[152,218],[160,228],[172,224]], // waist left
  [[213,216],[218,221],[225,220]], // waist right
  [[131,258],[135,267],[151,267]], // hip left
  [[191,237],[204,245],[198,243]], // hip center
  [[231,259],[225,268],[217,265]], // hip right
  [[125,306],[135,314],[149,309]], // shorts left
  [[181,305],[190,315],[172,310]], // shorts center
  [[232,307],[226,313],[216,310]], // shorts right
  [[145,387],[151,383],[150,372]], // far knee
  [[206,388],[202,385],[181,386]], // near knee
  [[131,495],[129,496],[137,487]], // far ankle
  [[211,501],[202,494],[179,504]], // near ankle
  [[127,540],[119,545],[127,534]], // far heel
  [[145,549],[159,551],[155,533]], // far toe
  [[202,540],[191,543],[173,550]], // near heel
  [[220,550],[235,546],[212,555]], // near toe
];

const triangles = [
  [11,6,0], [6,32,2], [32,31,33], [33,31,3], [31,7,3], [37,33,3],
  [5,37,3], [35,32,33], [29,31,28], [31,29,7], [11,20,6], [30,32,6],
  [30,31,32], [31,30,28], [13,10,14], [7,10,1], [10,4,1], [4,9,0],
  [9,11,0], [36,37,5], [35,36,5], [37,36,33], [36,35,33], [32,34,2],
  [35,34,32], [34,5,2], [34,35,5], [26,23,7], [29,26,7], [26,25,23],
  [26,29,28], [25,26,28], [19,20,11], [18,19,11], [27,30,6], [30,27,28],
  [8,9,4], [10,8,4], [8,10,13], [16,21,18], [16,18,11], [9,16,11],
  [16,17,21], [21,17,23], [23,17,7], [17,10,7], [22,19,18], [21,22,18],
  [19,22,20], [25,22,23], [22,21,23], [12,13,14], [12,8,13], [8,12,9],
  [16,12,14], [12,16,9], [15,16,14], [15,17,16], [10,15,14], [17,15,10],
  [22,24,20], [20,24,6], [24,27,6], [27,24,28], [24,25,28], [24,22,25],
];

export function pivotRegistration(figureScale) {
  const ratio=figureScale/.345;
  return landmarks.map((poses,index)=>index<8 ? poses : poses.map(([x,y])=>[
    176+(x-176)*ratio,553+(y-553)*ratio,
  ]));
}
export function paintPivotPose(ctx, image, marks, target, pose) {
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
