import { idlePose, liftingArm, supportingArm } from './layout.js';
import { clamp, rotation, TwoLinkChain } from './kinematics.js';

const stepMs = 1000 / 120;
const catchUpMs = 250;
export const anatomy = {
  pelvis: { x: 1146, y: 733 },
  chest: { x: 1156, y: 376 },
  neck: { x: 1157, y: 255 },
  head: { x: 1132, y: 151 },
  leftLeg: { root: { x: 1063, y: 754 }, joint: { x: 1025, y: 1008 }, end: { x: 1035, y: 1276 } },
  rightLeg: { root: { x: 1223, y: 754 }, joint: { x: 1268, y: 1010 }, end: { x: 1261, y: 1282 } },
};

const dt = stepMs / 1000;
const chestLoadResponse = 1 - Math.exp(-dt * 20);
const legs = [new TwoLinkChain(anatomy.leftLeg, 50, 177), new TwoLinkChain(anatomy.rightLeg, 50, 177)];

// A motor supplies a target angle or position. The spring carries velocity through pose changes.
class Spring {
  constructor(frequency, damping, min, max) {
    const omega = Math.PI * 2 * frequency;
    this.stiffness = omega * omega;
    this.drag = 2 * omega * damping;
    this.min = min;
    this.max = max;
    this.value = 0;
    this.velocity = 0;
    this.acceleration = 0;
  }

  step(target, force = 0) {
    this.acceleration = this.stiffness * (target - this.value) - this.drag * this.velocity + force;
    this.velocity += this.acceleration * dt;
    const next = this.value + this.velocity * dt;
    this.value = clamp(next, this.min, this.max);
    if (next !== this.value) this.velocity = 0;
  }
}

export class BodyPhysics {
  #drive = idlePose;
  #time = 0;
  #pelvisX = new Spring(3.0, 0.92, -13, 13);
  #pelvisY = new Spring(3.4, 0.96, -2, 12);
  #hipAngle = new Spring(3.1, 0.88, -0.06, 0.06);
  #spine = new Spring(3.7, 0.85, -0.15, 0.10);
  #neck = new Spring(3.0, 0.77, -0.12, 0.12);
  #head = new Spring(3.3, 0.81, -0.11, 0.11);
  #chest = new Spring(2.10, 0.72, -1.12, 1.12);
  #chestLoad = 0;
  #hairRoot = new Spring(2.6, 0.53, -8, 8);
  #hairTips = new Spring(1.7, 0.46, -10, 10);
  #cloth = new Spring(5.1, 0.70, -0.67, 0.67);
  #lid = new Spring(5.2, 0.93, 0, 1);

  begin(drive) {
    this.#drive = drive;
    this.#time = 0;
  }

  advance(time) {
    this.#time = Math.max(this.#time, time - catchUpMs);
    while (this.#time + stepMs <= time + 1e-6) {
      this.#time += stepMs;
      this.#step(this.#drive(this.#time));
    }
    return this.#snapshot(this.#drive(time));
  }

  #step(pose) {
    this.#pelvisX.step(pose.shift * 0.34 + pose.weight * 4);
    this.#pelvisY.step(pose.bend * 76 - pose.rise * 0.36);
    this.#hipAngle.step(pose.weight * 0.034 + pose.tilt * 0.21);
    this.#spine.step(pose.tilt - pose.bend * 0.82, -this.#pelvisX.acceleration * 0.085);
    this.#neck.step(pose.head * 0.50 - pose.bend * 0.20, -this.#spine.acceleration * 0.34);
    this.#head.step(pose.head * 0.45 - pose.bend * 0.38, -this.#neck.acceleration * 0.27);

    const forwardAcceleration = this.#pelvisX.acceleration + 390 * this.#spine.acceleration;
    const headAcceleration = forwardAcceleration + 115 * (this.#neck.acceleration + this.#head.acceleration);
    const torsoAngle = this.#hipAngle.value + this.#spine.value;
    const torsoVelocity = this.#hipAngle.velocity + this.#spine.velocity;
    const torsoAcceleration = this.#hipAngle.acceleration + this.#spine.acceleration;
    const chest = rotation(anatomy.pelvis, { x: 0, y: 0 }, torsoAngle)(anatomy.chest);
    const chestAcceleration = this.#pelvisY.acceleration + chest.x * torsoAcceleration - chest.y * torsoVelocity ** 2;
    this.#chestLoad += (chestAcceleration - this.#chestLoad) * chestLoadResponse;
    this.#chest.step(pose.inhale * 0.22, -this.#chestLoad * 1.55);
    this.#hairRoot.step(0, -headAcceleration * 0.65);
    this.#hairTips.step(this.#hairRoot.value * 0.91, -headAcceleration * 0.95);
    this.#cloth.step(0, -(this.#chestLoad + this.#hipAngle.acceleration * 69) * 1.05);
    this.#lid.step(pose.lid);
  }

  #snapshot(pose) {
    const { pelvis, neck, head } = anatomy;
    const pelvisPosition = { x: pelvis.x + this.#pelvisX.value, y: pelvis.y + this.#pelvisY.value };
    const pelvisAngle = this.#hipAngle.value;
    const torsoAngle = pelvisAngle + this.#spine.value;
    const neckAngle = torsoAngle + this.#neck.value;
    const headAngle = neckAngle + this.#head.value;
    const pelvisMap = rotation(pelvis, pelvisPosition, pelvisAngle);
    const torsoMap = rotation(pelvis, pelvisPosition, torsoAngle);
    const neckPosition = torsoMap(neck);
    const headPosition = rotation(neck, neckPosition, neckAngle)(head);
    return {
      ...pose,
      weight: this.#hipAngle.value / 0.034,
      chestBounce: this.#chest.value,
      hair: this.#hairRoot.value,
      hairSweep: this.#hairTips.value,
      cloth: this.#cloth.value,
      lid: this.#lid.value,
      body: {
        pelvis: { position: pelvisPosition, angle: pelvisAngle },
        torso: { position: pelvisPosition, angle: torsoAngle },
        neck: { position: neckPosition, angle: neckAngle },
        head: { position: headPosition, angle: headAngle },
        legs: legs.map(leg => leg.solve(pelvisMap(leg.rest.root), leg.rest.end)),
      },
    };
  }
}

export const liftingChain = new TwoLinkChain({ root: liftingArm.shoulder, joint: liftingArm.elbow, end: liftingArm.wrist }, 22, 171);
export const supportingChain = new TwoLinkChain({ root: supportingArm.shoulder, joint: supportingArm.elbow, end: supportingArm.wrist }, 28, 173);
