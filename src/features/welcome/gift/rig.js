import { anatomy, liftingChain, supportingChain } from './body-physics.js';
import { artSize, boxOrigin, closedMouthOrigin, ease, figureBounds, giftOpening, lidFrame, liftingArm, supportingArm, supportHandOrigin } from './layout.js';
import { mix, rotation } from './kinematics.js';
import { createSkeleton, face, SKIN_GROUP } from './skeleton.js';
import { grid, WebGLStage } from './webgl-stage.js';

const { grip } = liftingArm;
const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const offset = (point, origin) => ({ x: point.x + origin.x, y: point.y + origin.y });

const chestSkinPatches = [
  { x: 1119, y: 374, rx: 30, ry: 49, edgeX: 1067, edgeY: 345, slope: 0.74, side: 1 },
  { x: 1193, y: 378, rx: 35, ry: 44, edgeX: 1242, edgeY: 357, slope: -0.83, side: -1 },
];

function chestSkinWeight(point, patch) {
  const oval = ((point.x - patch.x) / patch.rx) ** 2 + ((point.y - patch.y) / patch.ry) ** 2;
  const edge = patch.edgeX + (point.y - patch.edgeY) * patch.slope;
  return (1 - ease(0.08, 1, oval)) * ease(6, 18, (point.x - edge) * patch.side);
}

function bindChestSkin(point) {
  const [left, right] = chestSkinPatches.map(patch => chestSkinWeight(point, patch));
  return { ...point, skinSpread: right - left, skinTravel: Math.max(left, right) };
}

function range(from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, index) => mix(from, to, index / steps));
}

function localGrid({ x, y, width, height }) {
  return grid(range(x - width / 2, x + width / 2, 12), range(y - height / 2, y + height / 2, 12));
}

function mouthGrid({ x, y, width, above, below, slope }) {
  return range(-above, below, 14).map(lipY => range(-width / 2, width / 2, 16).map(lipX => ({
    x: x + lipX,
    y: y + lipX * slope + lipY,
    lipX,
    lipY,
  })));
}

function armPose(chain, moveShoulder, moveObject, forearmWeight, handWeight) {
  const { root, end } = chain.rest;
  const contact = moveObject(end);
  const solved = chain.solve(moveShoulder(root), contact);
  const upper = rotation(root, solved.root, solved.upperAngle);
  const lower = rotation(end, solved.end, solved.lowerAngle);
  const correction = { x: solved.end.x - contact.x, y: solved.end.y - contact.y };
  return point => {
    const armPoint = blend(upper(point), lower(point), forearmWeight(point));
    return blend(armPoint, offset(moveObject(point), correction), handWeight(point));
  };
}

function heldGift(pose) {
  const { pelvis, torso } = pose.body;
  const delta = { x: pelvis.position.x - anatomy.pelvis.x + torso.angle * 126, y: pelvis.position.y - anatomy.pelvis.y - torso.angle * 69 };
  return point => offset(point, delta);
}

// Ranh giới vùng cơ thể theo tọa độ y trong artwork.
const HEAD_REGION_Y = 330;
const TORSO_REGION_Y = 766;

function bodyPose(body) {
  const pelvis = rotation(anatomy.pelvis, body.pelvis.position, body.pelvis.angle);
  const torso = rotation(anatomy.pelvis, body.torso.position, body.torso.angle);
  const neck = rotation(anatomy.neck, body.neck.position, body.neck.angle);
  const head = rotation(anatomy.head, body.head.position, body.head.angle);
  const thigh = [anatomy.leftLeg, anatomy.rightLeg].map((leg, index) =>
    rotation(leg.root, body.legs[index].root, body.legs[index].upperAngle));
  return point => {
    const { x, y } = point;
    if (y < HEAD_REGION_Y) {
      const skull = blend(head(point), neck(point), ease(183, 257, y));
      return blend(skull, torso(point), ease(251, HEAD_REGION_Y, y));
    }
    if (y < TORSO_REGION_Y) return blend(torso(point), pelvis(point), ease(568, TORSO_REGION_Y, y));
    const legs = blend(thigh[0](point), thigh[1](point), ease(1120, 1180, x));
    return blend(pelvis(point), legs, ease(TORSO_REGION_Y, 895, y));
  };
}

function supportArmWeight({ x, y }) {
  const innerEdge = y < 470 ? 1030 - (y - 300) * 0.52 : y < 570 ? 942 - (y - 470) * 0.25 : 917 + (y - 570) * 2.1;
  return (1 - ease(innerEdge - 12, innerEdge + 14, x)) * ease(279, 326, y) * (1 - ease(646, 676, y));
}

function facePose(point, feature, strength, drop) {
  const { x, y, width, height } = feature;
  const edges = (1 - ease(width * 0.32, width * 0.5, Math.abs(point.x - x))) * (1 - ease(height * 0.27, height * 0.5, Math.abs(point.y - y)));
  return { x: point.x, y: point.y + (-(point.y - y) * strength + drop) * edges };
}

function mouthPose(point, skinned, pose) {
  const { width, above, below } = face.mouth;
  const { lipX, lipY } = point;
  const band = lipY < 0 ? above : below;
  const edgeWeight = (1 - ease(width * 0.37, width / 2, Math.abs(lipX)))
    * (1 - ease(band * 0.58, band, Math.abs(lipY)));
  const corner = ease(5, width * 0.34, Math.abs(lipX));
  const lipTravel = lipY < 0 ? 0.22 : 1;
  return {
    x: point.x + (skinned.x - point.x + lipX * pose.smile * 0.13) * edgeWeight,
    y: point.y + (skinned.y - point.y + lipY * pose.mouthOpen * lipTravel - 4.1 * pose.smile * corner) * edgeWeight,
  };
}

const LIGHT_TEXTURE_SIZE = 128;

function lightTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LIGHT_TEXTURE_SIZE;
  const c = canvas.getContext('2d');
  const center = LIGHT_TEXTURE_SIZE / 2;
  const gradient = c.createRadialGradient(center, 68, 0, center, 68, 59);
  gradient.addColorStop(0, 'rgba(255, 248, 213, 0.93)');
  gradient.addColorStop(0.26, 'rgba(255, 219, 144, 0.72)');
  gradient.addColorStop(0.73, 'rgba(255, 188, 105, 0.24)');
  gradient.addColorStop(1, 'rgba(255, 177, 87, 0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export class GiftRig {
  constructor(canvas, assets) {
    const { height } = artSize;
    this.stage = new WebGLStage(canvas, figureBounds);
    this.skeleton = createSkeleton();
    const surface = (group, texture, mesh) => this.stage.surface(texture, mesh.map(row => row.map(point => this.skeleton.bind(group, point))));
    const bodyMesh = grid(range(842, 1402, 36), range(0, height, 52));
    this.body = surface(SKIN_GROUP.BODY, assets.body, bodyMesh.map(row => row.map(bindChestSkin)));
    this.arm = surface(SKIN_GROUP.ARM, assets.arm, grid(range(1055, 1390, 40), range(288, 596, 36)));
    this.eyes = face.eyes.map((feature, i) => surface(SKIN_GROUP.eye(i), assets.body, localGrid(feature)));
    this.mouth = surface(SKIN_GROUP.MOUTH, assets.body, mouthGrid(face.mouth));
    this.closedMouth = this.stage.surface(assets.mouthClosed,
      grid(range(0, assets.mouthClosed.width, 10), range(0, assets.mouthClosed.height, 8)));
    this.box = this.stage.surface(assets.box, grid([0, assets.box.width], [0, assets.box.height]));
    const supportMesh = grid(range(0, assets.supportHand.width, 14), range(0, assets.supportHand.height, 8));
    this.supportHand = this.stage.surface(assets.supportHand, supportMesh.map(row => row.map(point => ({
      ...point,
      world: this.skeleton.bind(SKIN_GROUP.BODY, offset(point, supportHandOrigin)),
    }))));
    this.lidWidth = assets.lid.width;
    this.lidHeight = assets.lid.height;
    this.lid = surface(SKIN_GROUP.LID, assets.lid, grid(range(0, assets.lid.width, 26), range(0, assets.lid.height, 16)));
    const light = lightTexture();
    this.light = this.stage.surface(light, grid([0, light.width], [0, light.height]));
  }

  get jointCount() { return this.skeleton.size; }

  draw(pose) {
    this.skeleton.pose(pose);
    const skin = point => this.skeleton.skin(point);
    const moveBox = heldGift(pose);
    const moveBody = bodyPose(pose.body);
    const moveLid = rotation(grip, moveBox({ x: grip.x - 14 * pose.lid, y: grip.y - 122 * pose.lid }), -0.14 * pose.lid);
    const moveArm = armPose(liftingChain, moveBody, moveLid,
      point => ease(434, 550, point.y), point => 1 - ease(1137, 1185, point.x));
    const moveSupport = armPose(supportingChain, moveBody, moveBox,
      point => ease(supportingArm.elbow.y - 42, supportingArm.elbow.y + 14, point.y),
      point => ease(919, 946, point.x) * ease(600, 625, point.y));
    const registration = point => ({
      x: lidFrame.x + point.x / this.lidWidth * lidFrame.width,
      y: lidFrame.y + point.y / this.lidHeight * lidFrame.height,
    });
    this.stage.clear();
    this.body(point => {
      const skinned = skin(point);
      const warped = moveBody({
        x: skinned.x + point.skinSpread * pose.chestBounce * 2.3,
        y: skinned.y + point.skinTravel * pose.chestBounce * 10,
      });
      const support = supportArmWeight(point);
      return support ? blend(warped, moveSupport(skinned), support) : warped;
    });
    face.eyes.forEach((feature, i) => this.eyes[i](point => moveBody(facePose(skin(point), feature, pose.eyes * 0.83, pose.gaze * 3.3))));
    this.mouth(point => moveBody(mouthPose(point, skin(point), pose)));
    this.closedMouth(point => moveBody(offset(point, closedMouthOrigin)), ease(0.27, 0.62, -pose.mouthOpen));
    const opening = moveBox(giftOpening);
    this.box(point => moveBox(offset(point, boxOrigin)));
    this.supportHand(({ world }) => moveSupport(skin(world)));
    this.light(({ x, y }) => ({ x: opening.x + (x - LIGHT_TEXTURE_SIZE / 2) * 2.65, y: opening.y + (y - 70) * 2.3 }), pose.light);
    this.lid(point => moveLid(registration(skin(point))));
    this.arm(point => moveArm(skin(point)));
    return opening;
  }
}
