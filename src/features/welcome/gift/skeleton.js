import { liftingArm, supportingArm } from './layout.js';
import { mix } from './kinematics.js';

// Tên nhóm da — hợp đồng chuỗi với rig.js (bind/pose theo tên nhóm).
// Đổi tên nhóm phải đổi cả hai phía; chỉ khai báo ở đây.
export const SKIN_GROUP = {
  BODY: 'body',
  ARM: 'arm',
  MOUTH: 'mouth',
  LID: 'lid',
  eye: (index) => `eye-${index}`,
};

export class Skeleton {
  #joints = [];
  #offsets = [];
  #groups = new Map();

  chain(group, name, anchors, count, radius, motion) {
    const first = this.#joints.length;
    const joints = this.#groups.get(group) ?? [];
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const position = t * (anchors.length - 1);
      const segment = Math.min(anchors.length - 2, Math.floor(position));
      const [x1, y1] = anchors[segment];
      const [x2, y2] = anchors[segment + 1];
      const x = mix(x1, x2, position - segment);
      const y = mix(y1, y2, position - segment);
      const id = first + i;
      const parent = i ? id - 1 : -1;
      const response = i ? 1 / count : 0.35 / count;
      this.#joints.push({ name: `${name}-${i + 1}`, parent, motion, response, t });
      this.#offsets.push({ x: 0, y: 0 });
      joints.push({ id, x, y, radius });
    }
    this.#groups.set(group, joints);
  }

  get size() { return this.#joints.length; }

  bind(group, position) {
    let total = 0;
    const influences = [];
    for (const { id, x, y, radius } of this.#groups.get(group)) {
      const proximity = Math.max(0, 1 - Math.hypot(position.x - x, position.y - y) / radius);
      const weight = proximity * proximity;
      if (weight > 0) influences.push({ id, weight });
      total += weight;
    }
    const normalizer = Math.max(1, total);
    for (const influence of influences) influence.weight /= normalizer;
    return { ...position, influences };
  }

  pose(pose) {
    this.#joints.forEach(({ parent, motion, response, t }, index) => {
      const [x, y] = motion(pose, t);
      const inherited = this.#offsets[parent];
      this.#offsets[index].x = (inherited?.x ?? 0) + x * response;
      this.#offsets[index].y = (inherited?.y ?? 0) + y * response;
    });
  }

  skin({ x, y, influences }) {
    for (const { id, weight } of influences) {
      const offset = this.#offsets[id];
      x += offset.x * weight;
      y += offset.y * weight;
    }
    return { x, y };
  }
}

export const face = {
  eyes: [{ x: 1085, y: 154, width: 43, height: 36 }, { x: 1151, y: 136, width: 43, height: 35 }],
  mouth: { x: 1131, y: 195, width: 66, above: 9, below: 26, slope: -0.28 },
};

const hairStrands = [
  [[1109, 18], [1060, 44], [1020, 107], [1009, 139]],
  [[1104, 32], [1065, 71], [1034, 118], [1005, 159]],
  [[1079, 49], [1035, 109], [1021, 170], [1044, 230]],
  [[1046, 133], [1030, 208], [1064, 265], [1068, 290]],
  [[1109, 34], [1111, 76], [1105, 108], [1100, 129]],
  [[1135, 23], [1180, 52], [1202, 109], [1176, 179]],
  [[1180, 18], [1235, 44], [1248, 106], [1235, 190]],
  [[1215, 25], [1271, 60], [1292, 118], [1341, 145]],
  [[1237, 58], [1304, 96], [1320, 157], [1375, 207]],
  [[1233, 128], [1289, 163], [1323, 215], [1360, 251]],
  [[1219, 155], [1253, 206], [1326, 249], [1342, 310]],
  [[1207, 174], [1231, 234], [1276, 293], [1314, 346]],
];

const fingers = [
  [[1150, 537], [1124, 529], [1113, 522]],
  [[1138, 524], [1116, 505], [1094, 511], [1070, 521]],
  [[1140, 527], [1115, 515], [1094, 519], [1067, 530]],
  [[1141, 530], [1116, 523], [1096, 528], [1081, 537]],
  [[1144, 532], [1120, 528], [1106, 535], [1099, 539]],
];

export function createSkeleton() {
  const rig = new Skeleton();
  const chain = (...parameters) => rig.chain(...parameters);
  // Các lọn tóc xếp theo thứ tự ngắn -> dài: từ sợi thứ 7 trở đi là tóc dài.
  const LONG_HAIR_STRAND_INDEX = 7;
  hairStrands.forEach((anchors, strand) => {
    const longLock = strand >= LONG_HAIR_STRAND_INDEX;
    const sweep = longLock ? 2.1 : 0.65;
    chain(SKIN_GROUP.BODY, `hair-${strand + 1}`, anchors, 7, longLock ? 35 : 25,
      (pose, t) => [
        (pose.hair * Math.cos(strand * 0.61 + t) + pose.hairSweep * sweep) * t,
        (pose.hair * Math.sin(strand + t) * 0.56 - pose.hairSweep * sweep * 0.27) * t,
      ]);
  });
  chain(SKIN_GROUP.BODY, 'spine', [[1149, 870], [1135, 640], [1127, 428], [1160, 262]], 8, 88,
    (pose, t) => [pose.shift * t * 0.18, -pose.rise * t * 0.25]);
  for (const [side, direction, x, ribs, vertical] of [
    ['left', -1, 1059, [[1118, 356], [1067, 376], [1038, 425], [1050, 474]], 5],
    ['right', 1, 1212, [[1142, 354], [1190, 377], [1240, 419], [1246, 466]], -4],
  ]) {
    chain(SKIN_GROUP.BODY, `ribs-${side}`, ribs, 9, 54,
      (pose, t) => [direction * pose.inhale * (5 + 2 * t), pose.bend * 44 * t - pose.inhale * (7 + 2 * t) + pose.chestBounce * 1.9 * t]);
    chain(SKIN_GROUP.BODY, `abdomen-${side}`, [[x, 638], [x - 9, 574], [x + 9, 500]], 7, 58,
      (pose, t) => [direction * (pose.inhale * 5.1 - pose.bend * 38) + pose.bend * 57 * t, (pose.bend * 90 - pose.inhale * 5.5) * t]);
    chain(SKIN_GROUP.BODY, `thigh-${side}`, [[x, 727], [x - 8, 845], [x + 8, 1018]], 8, 77,
      (pose, t) => [pose.weight * (1 - t) * 9, pose.weight * t * vertical]);
    chain(SKIN_GROUP.BODY, `inner-thigh-${side}`, [[1144 + direction * 12, 820], [1144 + direction * 22, 909], [1144 + direction * 28, 1016]], 7, 42,
      (pose, t) => [pose.weight * (2.7 + direction * 4.5 * t), direction * pose.weight * 5 * t]);
  }
  for (const [side, direction, cup, strap, hem] of [
    ['left', -1, [[1108, 426], [1071, 405], [1031, 455]], [[1083, 268], [1060, 322], [1039, 393]], [[1116, 887], [1030, 866], [949, 909]]],
    ['right', 1, [[1142, 430], [1204, 405], [1249, 454]], [[1190, 280], [1214, 332], [1233, 390]], [[1158, 907], [1225, 913], [1340, 868]]],
  ]) {
    chain(SKIN_GROUP.BODY, `bikini-cup-${side}`, cup, 7, 39,
      (pose, t) => [direction * (pose.soft * 6 + pose.cloth * 2 + pose.chestBounce) * t, (-pose.soft * 8 + pose.cloth * 5 + pose.bend * 45 + pose.chestBounce * 2.3) * t]);
    chain(SKIN_GROUP.BODY, `bikini-strap-${side}`, strap, 6, 18,
      (pose, t) => [direction * pose.cloth * 4 * t, (-pose.inhale * 4 + pose.cloth * 3 + pose.chestBounce * 1.2) * t]);
    chain(SKIN_GROUP.BODY, `shorts-hem-${side}`, hem, 8, 34,
      (pose, t) => [direction * (pose.weight * 5 + pose.cloth * 4) * t, (pose.weight * 6 + pose.cloth * 4) * t]);
  }
  chain(SKIN_GROUP.BODY, 'shorts-waistband', [[977, 655], [1072, 661], [1173, 670], [1258, 642]], 10, 37,
    (pose, t) => [pose.weight * 3.5 * t, pose.bend * 44 * t + pose.cloth * 2.1 * t]);
  chain(SKIN_GROUP.BODY, 'pelvic-base', [[1134, 725], [1143, 766], [1148, 807], [1144, 849]], 8, 55,
    (pose, t) => [pose.weight * 7 * (0.4 + 0.6 * t), (pose.bend * 56 - pose.inhale * 2.4) * (1 - t * 0.7)]);
  chain(SKIN_GROUP.BODY, 'shorts-fly', [[1128, 670], [1131, 726], [1141, 783], [1147, 814]], 8, 39,
    (pose, t) => [pose.weight * 6 + pose.cloth * 2 * t, pose.bend * 63 * (1 - t) + pose.cloth * 3]);
  chain(SKIN_GROUP.BODY, 'shorts-inner-seam', [[1147, 808], [1139, 845], [1131, 889], [1136, 920]], 8, 37,
    (pose, t) => [pose.weight * 7 * (1 - t) - pose.cloth * 4 * t, pose.bend * 51 * (1 - t) + pose.weight * 4 * t]);
  chain(SKIN_GROUP.BODY, 'supporting-arm', [[supportingArm.shoulder.x, supportingArm.shoulder.y], [904, 478], [896, 583], [1001, 634]], 9, 52,
    (pose, t) => [pose.rise * (1 - t) * 0.4, pose.shift * (1 - t) * 0.2]);
  chain(SKIN_GROUP.BODY, 'supporting-fingers', [[945, 647], [1001, 655], [1055, 647], [1070, 636]], 7, 24,
    (pose, t) => [0, -pose.lid * t * 1.8]);
  face.eyes.forEach(({ x, y }, side) => {
    const group = SKIN_GROUP.eye(side);
    for (const [label, dy, direction] of [['upper', -9, 1], ['lower', 8, -1]]) {
      chain(group, `${group}-${label}`, [[x - 18, y + 2], [x, y + dy], [x + 17, y - 3]], 8, 9,
        (pose, t) => [pose.gaze * t * -1.5, (pose.gaze * 1.5 + pose.eyes * direction * 2) * t]);
    }
    chain(group, `${group}-brow`, [[x - 17, y - 21], [x + 1, y - 24], [x + 15, y - 23]], 5, 10,
      (pose, t) => [0, -(pose.smile * 1.8 + pose.gaze) * t]);
  });
  const { x, y } = face.mouth;
  for (const [label, depth, direction] of [['upper', -4, -1], ['lower', 12, 1]]) {
    chain(SKIN_GROUP.MOUTH, `lip-${label}`, [[x - 25, y + 6], [x + 2, y + depth], [x + 25, y - 7]], 9, 13,
      (pose, t) => {
        const center = Math.sin(Math.PI * t);
        const lipTravel = direction < 0 ? 0.5 : 2;
        return [pose.smile * (t - 0.5) * 2, pose.mouthOpen * direction * center * lipTravel - pose.smile * (1 - center) * 2.5];
      });
  }
  const { shoulder, elbow, wrist } = liftingArm;
  const armAnchors = [shoulder, elbow, wrist].map(({ x, y }) => [x, y]);
  chain(SKIN_GROUP.ARM, 'lifting-arm', armAnchors, 10, 48,
    (pose, t) => [pose.rise * t * 0.23, pose.shift * t * 0.33]);
  fingers.forEach((anchors, index) => {
    chain(SKIN_GROUP.ARM, `lifting-finger-${index + 1}`, anchors, 4, 10,
      (pose, t) => [pose.lid * t * (index - 2) * 0.45, pose.lid * t * -2.4]);
  });
  const ribbonCenter = { x: 201, y: 54 };
  for (const direction of [-1, 1]) {
    const { x, y } = ribbonCenter;
    chain(SKIN_GROUP.LID, `bow-${direction}`, [[x, y], [x + 56 * direction, y - 14], [x + 97 * direction, y - 26]], 7, 36,
      (pose, t) => [pose.lid * t * direction * 3, (pose.hair - pose.lid * 4) * t * 2]);
  }
  return rig;
}
