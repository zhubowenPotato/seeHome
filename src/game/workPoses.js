import * as THREE from 'three';
import { clamp } from '../core/util.js';

/**
 * 农夫的程序化劳作姿态：提水、抱衣、添柴。
 *
 * 每帧在动画混合之后调用 update()：
 *   - 手臂用两段骨骼 IK 摆到目标点（肩 → 肘 → 腕）；
 *   - 上身前倾用"绕角色右轴旋转"实现，分摊到 Abdomen / Torso / Chest；
 *   - 所有改动都按权重与动画姿态插值，所以姿态是叠在走路、站立动画上的，
 *     腿和头照常动。
 *
 * 不依赖任何新的动画片段，全部是运行时算出来的。
 */

export function createWorkPoses(player) {
  const model = player.model?.model ?? null;
  const bones = {};
  if (model) model.traverse(o => { if (o.isBone) bones[o.name] = o; });

  const armR = { upper: bones.UpperArmR, lower: bones.LowerArmR, end: bones.WristR };
  const armL = { upper: bones.UpperArmL, lower: bones.LowerArmL, end: bones.WristL };
  const spine = [bones.Abdomen, bones.Torso, bones.Chest].filter(Boolean);
  const hips = bones.Hips;
  const ready = !!(armR.upper && armR.lower && armR.end && armL.upper && armL.lower && armL.end &&
                   spine.length && hips);

  const w = { bucket: 0, bundle: 0, stove: 0 };       // 各姿态的权重（0..1）

  // 复用的临时量（每帧都要用，避免反复分配）
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const tgt = new THREE.Vector3(), pol = new THREE.Vector3();      // 传给 IK 的目标点与肘部方向
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ac = new THREE.Vector3(), ab = new THREE.Vector3(), at = new THREE.Vector3();
  const axis0 = new THREE.Vector3(), axis1 = new THREE.Vector3();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();        // solveArm 内部用的临时量
  const base = new THREE.Vector3();                                // 姿态基准点（胸口等）
  const qU = new THREE.Quaternion(), qL = new THREE.Quaternion(), qInv = new THREE.Quaternion();
  const qU0 = new THREE.Quaternion(), qL0 = new THREE.Quaternion(), qT = new THREE.Quaternion();

  /** 两段骨骼 IK：让 end 尽量到达 tgt，肘部朝 poleDir 方向弯；weight 控制与原动画的混合 */
  function solveArm(arm, tgt, poleDir, weight) {
    const { upper, lower, end } = arm;
    upper.updateWorldMatrix(true, false);
    upper.getWorldPosition(a);
    lower.getWorldPosition(b);
    end.getWorldPosition(c);
    qU0.copy(upper.quaternion);
    qL0.copy(lower.quaternion);

    const lab = a.distanceTo(b), lcb = b.distanceTo(c);
    const lat = clamp(a.distanceTo(tgt), 0.05, lab + lcb - 0.001);
    ac.subVectors(c, a).normalize();
    ab.subVectors(b, a).normalize();
    at.subVectors(tgt, a).normalize();
    const ac_ab_0 = Math.acos(clamp(ac.dot(ab), -1, 1));
    const ba_bc_0 = Math.acos(clamp(
      v1.subVectors(a, b).normalize().dot(v2.subVectors(c, b).normalize()), -1, 1));
    const ac_at_0 = Math.acos(clamp(ac.dot(at), -1, 1));
    const ac_ab_1 = Math.acos(clamp((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
    const ba_bc_1 = Math.acos(clamp((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
    axis0.crossVectors(ac, poleDir).normalize();       // 肘部弯曲的转轴
    axis1.crossVectors(ac, at).normalize();            // 整条手臂指向目标的转轴
    upper.getWorldQuaternion(qU);
    lower.getWorldQuaternion(qL);

    upper.quaternion
      .multiply(qT.setFromAxisAngle(v1.copy(axis0).applyQuaternion(qInv.copy(qU).invert()), ac_ab_1 - ac_ab_0))
      .multiply(qT.setFromAxisAngle(v1.copy(axis1).applyQuaternion(qInv.copy(qU).invert()), ac_at_0));
    lower.quaternion
      .multiply(qT.setFromAxisAngle(v1.copy(axis0).applyQuaternion(qInv.copy(qL).invert()), ba_bc_1 - ba_bc_0));

    // 与动画姿态按权重插值（权重为 0 时等于什么都不做）
    upper.quaternion.copy(qU0.slerp(upper.quaternion, weight));
    lower.quaternion.copy(qL0.slerp(lower.quaternion, weight));
    upper.updateWorldMatrix(false, true);
  }

  /** 上身向前倾 angle 弧度，分摊到几节躯干骨骼上 */
  function bendSpine(angle) {
    const share = [0.35, 0.35, 0.3];
    spine.forEach((bone, i) => {
      bone.updateWorldMatrix(true, false);
      bone.getWorldQuaternion(qU);
      const axisLocal = v1.copy(right).applyQuaternion(qU.invert());
      bone.quaternion.multiply(qT.setFromAxisAngle(axisLocal, -angle * share[i]));
      bone.updateWorldMatrix(false, true);
    });
  }

  /**
   * @param {number} dt
   * @param {{holding: string[], working: string|null, firePos: {x:number,y:number,z:number}}} state
   *        holding：手上拿着什么（['bucket'] / ['bundle'] / 两样都有）；working：正在按住读条的交互点
   */
  function update(dt, state = {}) {
    const held = state.holding ?? [];
    const goal = {
      bucket: held.includes('bucket') ? 1 : 0,
      bundle: held.includes('bundle') ? 1 : 0,
      stove: state.working === 'stove' ? 1 : 0
    };
    const k = Math.min(1, dt * 8);
    for (const key in w) w[key] += (goal[key] - w[key]) * k;
    if (!ready) return;
    if (w.bucket < 0.01 && w.bundle < 0.01 && w.stove < 0.01) return;

    // 手里有活干（添柴）时，手臂归劳作姿态管，携带姿态让位
    const carry = 1 - w.stove;

    // 角色的朝向（世界空间）：前向 = (sin yaw, 0, cos yaw)，右向 = 前向 × 上
    const yaw = player.root.rotation.y;
    fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    right.set(-Math.cos(yaw), 0, Math.sin(yaw));
    player.root.updateWorldMatrix(true, true);

    // 提水：右臂垂在右胯外侧，水桶挂在手下面
    if (w.bucket * carry > 0.01) {
      hips.getWorldPosition(tgt)
        .addScaledVector(right, 0.3).addScaledVector(up, -0.24).addScaledVector(fwd, 0.08);
      pol.copy(fwd).multiplyScalar(-0.7).addScaledVector(right, 0.25).addScaledVector(up, -0.2);
      solveArm(armR, tgt, pol, w.bucket * carry);
    }

    // 抱衣：双臂从两侧托住胸前的衣服卷（按衣服卷的实际位置摆手，手落在它外侧）
    if (w.bundle * carry > 0.01 && state.bundleBox) {
      const both = w.bucket > 0.5;
      state.bundleBox.getCenter(base);
      state.bundleBox.getSize(v2);
      // 衣服卷沿角色右向的半宽（把世界包围盒的半尺寸按方向投影）
      const halfW = Math.abs(right.x) * v2.x / 2 + Math.abs(right.z) * v2.z / 2;
      for (const [arm, side] of [[armR, 1], [armL, -1]]) {
        if (both && arm === armR) continue;          // 右手还提着水桶，只用左臂去托
        tgt.copy(base)
          .addScaledVector(right, (halfW + 0.1) * side)
          .addScaledVector(up, -v2.y * 0.2);
        pol.copy(up).multiplyScalar(-0.8).addScaledVector(right, 0.5 * side);
        solveArm(arm, tgt, pol, w.bundle * carry);
      }
    }

    // 添柴：上身前倾，双臂伸向灶口
    if (w.stove > 0.01) {
      const f = state.firePos;
      bendSpine(0.75 * w.stove);
      for (const [arm, side] of [[armR, 1], [armL, -1]]) {
        tgt.set(f.x, f.y + 0.15, f.z).addScaledVector(right, 0.12 * side);
        pol.copy(up).multiplyScalar(-0.7).addScaledVector(right, 0.4 * side);
        solveArm(arm, tgt, pol, w.stove);
      }
    }
  }

  return {
    update,
    get ready() { return ready; },
    /** 仅供自动化验证读取：当前权重与两只手的实际位置 */
    debug: () => ({
      ready,
      weights: { bucket: +w.bucket.toFixed(2), bundle: +w.bundle.toFixed(2), stove: +w.stove.toFixed(2) },
      handR: armR.end ? armR.end.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) : null,
      handL: armL.end ? armL.end.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) : null,
      hips: hips ? hips.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) : null
    })
  };
}
