const landmarks = [
  [[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]], // boundary top left
  [[350,0],[350,0],[350,0],[350,0],[350,0],[350,0]], // boundary top right
  [[0,590],[0,590],[0,590],[0,590],[0,590],[0,590]], // boundary bottom left
  [[350,590],[350,590],[350,590],[350,590],[350,590],[350,590]], // boundary bottom right
  [[175,0],[175,0],[175,0],[175,0],[175,0],[175,0]], // boundary top center
  [[175,590],[175,590],[175,590],[175,590],[175,590],[175,590]], // boundary bottom center
  [[0,290],[0,290],[0,290],[0,290],[0,290],[0,290]], // boundary left
  [[350,290],[350,290],[350,290],[350,290],[350,290],[350,290]], // boundary right
  [[169,41],[176,41],[161,38],[147,40],[149,40],[171,48]], // hair crown
  [[119,82],[118,89],[89,70],[81,105],[79,105],[83,110]], // hair outer left
  [[240,112],[225,99],[213,82],[207,90],[217,85],[229,95]], // hair outer right
  [[123,124],[115,147],[95,154],[72,153],[76,155],[101,161]], // hair lower left
  [[158,85],[167,95],[168,95],[174,94],[184,93],[197,95]], // near eye
  [[180,86],[188,92],[189,92],[193,90],[202,86],[215,87]], // far eye
  [[172,103],[179,111],[182,110],[187,109],[198,107],[210,112]], // mouth
  [[175,117],[180,123],[184,121],[188,120],[196,116],[210,127]], // jaw
  [[137,139],[150,146],[152,148],[177,148],[181,144],[190,147]], // near shoulder
  [[213,145],[210,151],[206,148],[200,152],[207,149],[222,152]], // far shoulder
  [[125,172],[125,192],[133,200],[160,196],[166,190],[179,193]], // near elbow
  [[111,190],[110,214],[114,221],[142,218],[152,213],[169,215]], // near wrist
  [[92,210],[93,223],[97,232],[131,227],[143,225],[157,235]], // palm
  [[186,178],[188,180],[192,180],[199,180],[204,179],[211,179]], // chest
  [[152,218],[156,225],[160,228],[161,224],[165,224],[172,224]], // waist left
  [[213,216],[217,224],[218,221],[210,221],[216,222],[225,220]], // waist right
  [[131,258],[130,271],[135,267],[134,269],[142,267],[151,267]], // hip left
  [[191,237],[199,247],[204,245],[192,248],[188,241],[198,243]], // hip center
  [[231,259],[228,269],[225,268],[217,269],[217,270],[217,265]], // hip right
  [[125,306],[124,314],[135,314],[138,311],[146,305],[149,309]], // shorts left
  [[181,305],[182,314],[190,315],[198,312],[165,310],[172,310]], // shorts center
  [[232,307],[231,313],[226,313],[218,311],[217,307],[216,310]], // shorts right
  [[145,387],[144,388],[151,383],[148,382],[150,382],[150,372]], // far knee
  [[206,388],[204,384],[202,385],[196,385],[183,387],[181,386]], // near knee
  [[131,495],[132,496],[129,496],[132,496],[133,486],[137,487]], // far ankle
  [[211,501],[202,495],[202,494],[196,494],[182,499],[179,504]], // near ankle
  [[127,540],[124,543],[119,545],[120,549],[123,534],[127,534]], // far heel
  [[145,549],[145,550],[159,551],[163,551],[156,528],[155,533]], // far toe
  [[202,540],[192,540],[191,543],[186,545],[174,552],[173,550]], // near heel
  [[220,550],[220,549],[235,546],[231,546],[215,550],[212,555]], // near toe
];

const triangles = [
  [11,6,0], [6,32,2], [32,31,33], [33,31,3], [31,7,3], [9,11,0],
  [37,33,3], [5,37,3], [35,32,33], [29,31,28], [31,29,7], [30,32,6],
  [30,31,32], [31,30,28], [13,10,14], [7,10,1], [10,4,1], [10,8,4],
  [8,10,13], [4,8,0], [8,9,0], [36,37,5], [35,36,5], [37,36,33],
  [36,35,33], [32,34,2], [35,34,32], [34,5,2], [34,35,5], [24,25,28],
  [26,23,7], [29,26,7], [26,25,23], [26,29,28], [25,26,28], [11,20,6],
  [20,24,6], [24,27,6], [27,30,6], [27,24,28], [30,27,28], [12,13,14],
  [12,8,13], [8,12,9], [16,21,18], [16,18,11], [9,16,11], [12,16,9],
  [16,17,21], [21,17,23], [23,17,7], [17,10,7], [18,19,11], [19,20,11],
  [15,17,16], [15,12,14], [15,16,12], [10,15,14], [17,15,10], [22,19,18],
  [21,22,18], [22,25,24], [25,22,23], [22,21,23], [20,22,24], [19,22,20],
];

export function pivotRegistration(figureScale) {
  const ratio=figureScale/.345;
  return landmarks.map((poses,index)=>index<8 ? poses : poses.map(([x,y])=>[
    176+(x-176)*ratio,553+(y-553)*ratio,
  ]));
}
// Monotone tangents keep the position and velocity continuous while
// passing through each painted pose without overshooting its landmarks.
export function pivotPoint(points, phase) {
  const index = Math.min(points.length-2,Math.floor(phase));
  const t = phase-index;
  const before = points[Math.max(0,index-1)];
  const a = points[index];
  const b = points[index+1];
  const after = points[Math.min(index+2,points.length-1)];
  const slope = (x,y) => x*y <= 0 ? 0 : 2*x*y/(x+y);
  return a.map((start,axis)=>{
    const end = b[axis];
    const delta = end-start;
    const m0 = slope(start-before[axis],delta);
    const m1 = slope(delta,after[axis]-end);
    return start + t*(m0+t*(3*delta-2*m0-m1+t*(m0+m1-2*delta)));
  });
}

export function paintPivotPose(ctx, image, marks, target, pose, area) {
  for (const [i,j,k] of triangles) {
    const corners = [target[i],target[j],target[k]];
    if (area && (corners.every(([x])=>x<area.left) || corners.every(([x])=>x>area.right)
      || corners.every(([,y])=>y<area.top) || corners.every(([,y])=>y>area.bottom))) continue;
    paintTriangle(ctx,image,[marks[i][pose],marks[j][pose],marks[k][pose]],corners);
  }
}

export function paintPivotFace(ctx,image,marks,target,pose) {
  const [nearEye,farEye,mouth]=target.slice(12,15);
  const eyeWidth=Math.hypot(farEye[0]-nearEye[0],farEye[1]-nearEye[1]);
  const centerX=(nearEye[0]+farEye[0])/2;
  const eyeY=(nearEye[1]+farEye[1])/2;
  const depth=mouth[1]-eyeY;
  const centerY=eyeY+.40*depth;
  const radius=Math.max(.91*eyeWidth,.95*depth);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(centerX,centerY,.91*eyeWidth,.95*depth,
    Math.atan2(farEye[1]-nearEye[1],farEye[0]-nearEye[0]),0,2*Math.PI);
  ctx.clip();
  paintPivotPose(ctx,image,marks,target,pose,{left:centerX-radius,right:centerX+radius,top:centerY-radius,bottom:centerY+radius});
  ctx.restore();
}

function offsetCorner(previous,current,next,padding,winding) {
  const normal = (a,b) => {
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const length=Math.hypot(dx,dy);
    return [winding*dy/length,-winding*dx/length];
  };
  const [ax,ay]=normal(previous,current), [bx,by]=normal(current,next);
  const miter=padding/Math.max(.18,1+ax*bx+ay*by);
  return [current[0]+(ax+bx)*miter,current[1]+(ay+by)*miter];
}

export function paintTriangle(ctx,image,[[x,y],[u,v],[s,t]],destination,seamOverlap=0) {
  const [[a,b],[c,d],[e,f]]=destination;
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
  if (width <= 0 || height <= 0) return;

  // A slight overlap covers the subpixel antialiasing at shared edges.
  ctx.save();
  ctx.beginPath();
  if (seamOverlap) {
    // Move the edges out by a fixed distance. Expanding along rays from
    // the centre barely moves the long edges of a narrow limb triangle.
    const winding = Math.sign((c-a)*(f-b)-(e-a)*(d-b));
    for (const [index,corner] of destination.entries()) {
      ctx.lineTo(...offsetCorner(destination[(index+2)%3],corner,destination[(index+1)%3],seamOverlap,winding));
    }
  } else {
    for (const [px,py] of destination) {
      const radius = Math.hypot(px-cx,py-cy) || 1;
      ctx.lineTo(px + .7*(px-cx)/radius,py + .7*(py-cy)/radius);
    }
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(xx,yx,xy,yy,a-xx*x-xy*y,b-yx*x-yy*y);
  if (seamOverlap) ctx.drawImage(image,0,0);
  else ctx.drawImage(image,left,top,width,height,left,top,width,height);
  ctx.restore();
}
