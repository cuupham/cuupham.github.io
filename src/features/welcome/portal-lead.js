import {paintTriangle} from './portal-pivot.js?v=3d1a1491cb2c';

const clamp = value => Math.max(0,Math.min(1,value));
const ease = value => { const t=clamp(value); return t*t*(3-2*t); };
const mix = (a,b,t) => a+(b-a)*t;
const at = (a,b,t) => [mix(a[0],b[0],t),mix(a[1],b[1],t)];

export const leadStart = 1.12;
export const leadSteps = [
  {foot:1,start:0,end:.64,point:[906,786]},
  {foot:0,start:.64,end:1.30,point:[965,753]},
  {foot:1,start:1.30,end:1.99,point:[1026,721]},
  {foot:0,start:1.99,end:2.62,point:[1067,697]},
];
export const leadEnd = leadStart + leadSteps.at(-1).end;

const floor = [508,1470];
const pelvis = [515,750];
const neck = [509,234];
const ponytail = [421,102];
const hips = [[448,787],[523,795]];
const knees = [[440,1009],[515,1024]];
const ankles = [[390,1306],[526,1343]];
const soles = [[440,1425],[579,1489]];
const legShape = knees.map(([x,y],i)=>{
  const [hx,hy]=hips[i], [ax,ay]=ankles[i];
  const thigh=Math.hypot(x-hx,y-hy);
  const shin=Math.hypot(ax-x,ay-y);
  const fraction=thigh/(thigh+shin);
  return {fraction,restBend:x-mix(hx,ax,fraction)};
});
const farLegJoints = [[408,791],[390,1002],[332,1311],[409,1447]];
const footArt = [
  {cuff:farLegJoints[2],sole:farLegJoints[3],heel:[302,1461]},
  {cuff:ankles[1],sole:soles[1],heel:[498,1504]},
];
const guideShoulder = [522,310];
const guideElbow = [499,419];
const guideWrist = [444,510];
const guidePalm = [432,553];
const freeShoulder = [446,345];
const freeWrist = [417,615];

function polygon(points) {
  const path = new Path2D();
  for (const [x,y] of points) path.lineTo(x,y);
  path.closePath();
  return path;
}

const hair = polygon([[130,0],[497,0],[514,126],[472,180],[441,223],[428,279],[395,368],[322,449],[115,449]]);
const head = polygon([[362,0],[650,0],[645,233],[567,234],[548,263],[470,280],[460,241],[439,196],[396,130]]);
// The source is a single painting. Follow the contours where the palm
// overlaps the back arm and waistband so only the wrist carries the fingers.
const body = polygon([[426,315],[471,250],[552,248],[600,286],[672,353],[659,451],[634,506],
  [625,575],[550,556],[487,552],[497,526],[499,489],[512,478],[463,419],[430,385]]);
const heldArm = polygon([[484,270],[547,251],[581,286],[588,327],[560,391],[536,432],
  [526,463],[507,486],[489,508],[480,527],[482,548],[479,567],[488,569],
  [487,578],[468,596],[449,605],[431,605],[424,602],[421,597],[403,594],[396,589],[394,579],
  [402,550],[412,534],[377,537],[378,502],[415,508],[442,500],[453,480],
  [460,441],[470,420],[481,404],[490,370]]);
const freeArm = polygon([[426,312],[469,302],[474,429],[455,478],[444,500],[414,504],[418,471]]);
const freeHand = polygon([[401,612],[435,612],[424,644],[416,660],
  [411,673],[412,700],[419,732],[417,754],[409,756],[414,788],[399,802],[363,754],[370,695]]);
const shortHem = [[380,744],[420,772],[449,780],[451,786],[480,793],[540,792],[585,788],[615,782],[640,776]];
const shorts = polygon([[452,607],[472,596],[489,577],[486,550],[524,535],[661,546],
  ...shortHem.slice(1).reverse(),[418,751],[419,732],[412,702],[411,675],[417,649],[432,624]]);
const legTop = polygon([...shortHem.map(([x,y])=>[x,y-5]),[695,770],[695,1536],[311,1536],[311,764]]);
const farLeg = polygon([[390,772],[413,774],[448,781],[452,804],[453,856],[465,908],[454,950],[446,980],
  [421,1025],[398,1110],[361,1225],[381,1320],[448,1415],[447,1476],[255,1476],[254,1305],
  [267,1020],[347,963],[366,820],[376,791],[388,773]]);
// Follow the overlap in the source drawing at the thigh and the pumps. Between
// those points, stay in the transparent gap so no pixels of the far calf travel
// with the near knee when the two legs separate.
const nearLeg = polygon([[451,777],[638,761],[638,960],[594,1063],[559,1168],[568,1295],[579,1373],[664,1448],
  [672,1529],[474,1529],[470,1432],[479,1421],[479,1397],[466,1388],[459,1340],[446,1220],[435,1175],
  [441,1131],[447,1102],[452,1082],[458,1059],[466,1035],[476,1009],[479,991],[477,961],[474,940],
  [469,918],[460,894],[454,871],[452,850],[451,826],[452,797]]);

function limbPoint([x,y], [cx,cy], [ax,ay], angle) {
  return [ax+(x-cx)*Math.cos(angle)-(y-cy)*Math.sin(angle), ay+(x-cx)*Math.sin(angle)+(y-cy)*Math.cos(angle)];
}

export function leadProgress(elapsed) {
  return clamp((elapsed-leadStart)/(leadEnd-leadStart));
}

export function leadPose(elapsed, standingScale, idle) {
  const progress=leadProgress(elapsed);
  const turn=ease((elapsed-.12)/.70);
  const hipsTurn=ease((elapsed-.28)/.59);
  const lookBack=ease((elapsed-.34)/.53);
  const travel=ease(progress);
  const scale=standingScale*(1-.22*travel);
  const start=[836,817];
  const feet=soles.map((sole,index)=>{
    let contact=[start[0]+(sole[0]-floor[0])*standingScale,start[1]+(sole[1]-floor[1])*standingScale];
    let lift=0;
    let pitch=0;
    for (const step of leadSteps) {
      if (step.foot!==index || elapsed<=leadStart+step.start) continue;
      const phase=clamp((elapsed-leadStart-step.start)/(step.end-step.start));
      contact=at(contact,step.point,ease(phase));
      lift=12*Math.sin(Math.PI*phase)**2;
      pitch=.16*Math.sin(2*Math.PI*phase)*Math.sin(Math.PI*phase)**2;
    }
    return {contact,lift,pitch};
  });
  // Follow the midpoint of the actual footsteps, so the pelvis advances
  // with the planted foot and never races ahead of the other leg.
  const midpoint=at(feet[0].contact,feet[1].contact,.5);
  const rest=at(soles[0],soles[1],.5);
  const base=[midpoint[0]-(rest[0]-floor[0])*standingScale+5*turn,
    midpoint[1]-(rest[1]-floor[1])*standingScale];
  // One half-cycle per actual step keeps the weight shift on each landing.
  const time=elapsed-leadStart;
  const stepIndex=leadSteps.findIndex(step=>time<=step.end);
  const step=leadSteps[stepIndex];
  const beat=Math.PI*(step ? stepIndex+clamp((time-step.start)/(step.end-step.start)) : leadSteps.length);
  const gait=ease(progress/.10)*(1-ease((progress-.88)/.12));
  const stillness=1-turn;
  const rock=Math.sin(idle*1.7);
  const hipRoll=stillness*.012*rock+.019*hipsTurn+.029*gait*Math.sin(beat);
  // Settle through the shoulders, then let the head and ponytail follow.
  const settle = elapsed-leadEnd;
  const shoulderEase = ease((settle+.18)/.62)-ease((settle-.44)/.92);
  const nod = ease((settle+.1)/.64)-ease((settle-.54)/.91);
  const hairSwing = ease((settle-.05)/.65)-ease((settle-.7)/.97);
  const chestRoll=-.053*stillness+.065*turn+.025*gait*Math.sin(beat-.6)-.009*shoulderEase;
  const hipAt=[pelvis[0]+9*stillness*rock+11*gait*Math.sin(beat),pelvis[1]+gait*(8+8*Math.cos(2*beat))];
  const neckAt=limbPoint(neck,pelvis,hipAt,chestRoll);
  const headRoll=.032*stillness*rock+.043*turn*(1-lookBack)-.047*lookBack
    + .025*gait*Math.sin(beat-.9)+.038*nod;
  const face=limbPoint([553,158],neck,neckAt,headRoll);
  const tail=stillness*.032*Math.sin(idle*2.15-.7)+.065*Math.sin(Math.PI*turn)
    +.055*gait*Math.sin(beat-1.1)-.052*hairSwing;
  const toWorld=([x,y])=>[base[0]+(x-floor[0])*scale,base[1]+(y-floor[1])*scale];
  const headArea=[[145,0],[646,0],[145,285],[646,285]].map(point=>toWorld(limbPoint(point,neck,neckAt,headRoll)));
  return {base,scale,feet,beat,gait,turn,hipAt,hipRoll,chestRoll,neckAt,headRoll,tail,face:toWorld(face),headArea};
}

export function createLeadRig(ctx, art, shoeContact, shadow) {
  let legs;

  function legTextures() {
    const rear = art.leadFarLeg;
    return [
      {x:250,y:747,width:rear.width,height:rear.height,mask:farLeg,sheet:rear,
        joints:farLegJoints,offset:[250,747]},
      {x:430,y:750,width:253,height:786,mask:nearLeg,sheet:art.leadLisa,
        joints:[hips[1],knees[1],ankles[1],soles[1]],offset:[0,0]},
    ].map(({x,y,width,height,mask,sheet,joints,offset},index)=>{
      const image = document.createElement('canvas');
      image.width = width;
      image.height = height;
      const layer = image.getContext('2d', {willReadFrequently:true});
      layer.translate(-x,-y);
      layer.clip(mask);
      if (index === 1) layer.clip(legTop);
      layer.drawImage(sheet,...offset);
      return {image,x,y,joints};
    });
  }

  function part(mask, pivot, at, angle, crop) {
    ctx.save();
    ctx.translate(...at);
    ctx.rotate(angle);
    ctx.translate(-pivot[0],-pivot[1]);
    ctx.clip(mask);
    if (crop) {
      const [x,y,w,h]=crop;
      ctx.drawImage(art.leadLisa,x,y,w,h,x,y,w,h);
    } else ctx.drawImage(art.leadLisa,0,0);
    ctx.restore();
  }

  function drawFreeArm(shoulderAt, angle, wristRoll) {
    part(freeArm,freeShoulder,shoulderAt,angle);
    // Continue the occluded forearm behind the moving palm. Sampling the
    // original pixels here would also copy the thumb and fingertips.
    ctx.save();
    ctx.translate(...shoulderAt);
    ctx.rotate(angle);
    ctx.translate(-freeShoulder[0],-freeShoulder[1]);
    const skin=ctx.createLinearGradient(415,524,448,528);
    skin.addColorStop(0,'#f9ad88');
    skin.addColorStop(.18,'#d68563');
    skin.addColorStop(.5,'#dc8b68');
    skin.addColorStop(1,'#c47554');
    ctx.fillStyle=skin;
    ctx.beginPath();
    ctx.moveTo(418,497);
    ctx.quadraticCurveTo(412,525,405,618);
    ctx.lineTo(434,618);
    ctx.lineTo(445,495);
    ctx.fill();
    ctx.restore();
    const wristAt=limbPoint(freeWrist,freeShoulder,shoulderAt,angle);
    part(freeHand,freeWrist,wristAt,angle+wristRoll);
  }

  function paintLeg(index, hip, knee, ankle, sole, hipRoll, pitch) {
    legs ??= legTextures();
    const {image,x,y,joints:[root,joint,cuff,rest]}=legs[index];
    const cap=[root[0],root[1]-34];
    const shoeTop=[cuff[0],cuff[1]+34];
    const shoeBottom=[rest[0],rest[1]+62];
    const source=[cap,root,joint,cuff,shoeTop,shoeBottom];
    const target=[limbPoint(cap,root,hip,hipRoll),hip,knee,ankle,
      limbPoint(shoeTop,rest,sole,pitch),limbPoint(shoeBottom,rest,sole,pitch)];
    const tilt=([ax,ay],[bx,by])=>Math.atan2(ax-bx,by-ay);
    const upper=tilt(hip,knee)-tilt(root,joint);
    const lower=tilt(knee,ankle)-tilt(joint,cuff);
    const angles=[hipRoll,hipRoll,mix(upper,lower,.5),mix(lower,pitch,.7),pitch,pitch];
    const span=155;
    // The thigh, knee and calf share the same pixels at each joint. This
    // leaves no cut edge to slide out when two parts bend at different rates.
    const input=source.map(([sx,sy])=>[[sx-span-x,sy-y],[sx+span-x,sy-y]]);
    const output=target.map(([tx,ty],i)=>{
      const dx=span*Math.cos(angles[i]),dy=span*Math.sin(angles[i]);
      return [[tx-dx,ty-dy],[tx+dx,ty+dy]];
    });
    const transform=ctx.getTransform();
    const overlap=1.4/Math.hypot(transform.a,transform.b);
    for (let i=1;i<input.length;i++) {
      const [a,b]=input[i-1], [c,d]=input[i];
      const [u,v]=output[i-1], [w,z]=output[i];
      paintTriangle(ctx,image,[a,b,c],[u,v,w],overlap);
      paintTriangle(ctx,image,[b,d,c],[v,z,w],overlap);
    }
  }

  function draw(pose, elapsed) {
    const {base,scale,feet,beat,gait,turn,hipAt,hipRoll,chestRoll,neckAt,headRoll,tail}=pose;
    shadow(base[0]-13,base[1]+11,90,19,.45,-.2);
    for (const [index,{contact:[x,y],lift}] of feet.entries()) {
      const {heel:[hx,hy],sole:[sx,sy]}=footArt[index];
      shoeContact(x+(hx-sx)*scale,y+(hy-sy)*scale,scale,lift);
      shoeContact(x,y,scale,lift,true);
    }

    ctx.save();
    ctx.translate(...base);
    ctx.scale(scale,scale);
    ctx.translate(-floor[0],-floor[1]);
    const hairAt=limbPoint(ponytail,neck,neckAt,headRoll);
    part(hair,ponytail,hairAt,headRoll+tail);
    const freeAt=limbPoint(freeShoulder,pelvis,hipAt,chestRoll);
    const swing=.06*gait*Math.sin(beat-.5);
    drawFreeArm(freeAt,chestRoll+swing,.03*gait*Math.sin(beat-.9));

    for (const [i,{contact,lift,pitch}] of feet.entries()) {
      const sole=[floor[0]+(contact[0]-base[0])/scale,floor[1]+(contact[1]-base[1]-lift)/scale];
      const hip=limbPoint(hips[i],pelvis,hipAt,hipRoll);
      const {cuff,sole:rest}=footArt[i];
      const ankle=limbPoint(cuff,rest,sole,pitch);
      // Keep the painted thigh/shin split along the projected leg. Both
      // knees flex towards the doorway as the ankle lifts, in local units.
      const {fraction,restBend}=legShape[i];
      const knee=at(hip,ankle,fraction);
      const bend=mix(restBend,12,gait)+.55*lift/scale;
      const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1];
      const length=Math.hypot(dx,dy);
      knee[0]+=bend*dy/length;
      knee[1]-=bend*dx/length;
      paintLeg(i,hip,knee,ankle,sole,hipRoll,pitch);
    }

    part(shorts,pelvis,hipAt,hipRoll,[392,529,265,302]);
    part(body,pelvis,hipAt,chestRoll);
    const holdAt=limbPoint(guideShoulder,pelvis,hipAt,chestRoll);
    const grip=ease(elapsed/.16)*(1-ease((elapsed-.17)/.36));
    const give=.035*(1-turn)-.075*grip+.035*gait*Math.sin(beat-1);
    const upper=chestRoll+give;
    const lower=upper-.055*turn;
    const elbowAt=limbPoint(guideElbow,guideShoulder,holdAt,upper);
    const wristAt=limbPoint(guideWrist,guideElbow,elbowAt,lower);
    const wristRoll=lower-.03*turn;
    part(heldArm,guideShoulder,holdAt,upper,[421,245,185,210]);
    part(heldArm,guideElbow,elbowAt,lower,[404,398,179,110]);
    part(heldArm,guideWrist,wristAt,wristRoll,[367,486,130,128]);
    const hand=limbPoint(guidePalm,guideWrist,wristAt,wristRoll);
    part(head,neck,neckAt,headRoll);
    const smile=ease((elapsed-leadEnd+.29)/.31);
    if (art.leadSmile && smile > 0) {
      ctx.save();
      ctx.translate(...neckAt);
      ctx.rotate(headRoll);
      ctx.globalAlpha=smile;
      ctx.drawImage(art.leadSmile,486-neck[0],112-neck[1]);
      ctx.restore();
    }
    ctx.restore();
    return [base[0]+(hand[0]-floor[0])*scale,base[1]+(hand[1]-floor[1])*scale];
  }

  return {draw};
}
