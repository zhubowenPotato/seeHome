import { POI, TASKS } from './tasks.js';

/**
 * 目标提示：算出"现在该去哪、做什么"，并给出所有可做的下一步（给世界标记用）。
 * 首局会附带按键提示，做完第一次交互后就不再提示。
 */
export function createGuide({ firstRun = false } = {}) {
  let first = firstRun;

  return {
    get firstRun() { return first; },
    finishTutorial() { first = false; },

    /**
     * @param snap chores.snapshot()
     * @param px 角色 x  @param pz 角色 z
     * @returns {{text:string, targets:Array, nearest:object|null}}
     */
    compute(snap, px, pz) {
      const targets = [];
      for (const t of TASKS) {
        const s = snap.tasks.find(x => x.id === t.id);
        if (!s || s.done) continue;
        const step = t.steps[s.step];
        const p = POI[step.poi];
        targets.push({
          x: p.x, z: p.z, label: p.label,
          task: t.name, verb: step.verb,
          d: Math.hypot(px - p.x, pz - p.z)
        });
      }
      targets.sort((a, b) => a.d - b.d);
      const n = targets[0] ?? null;
      let text;
      if (!n) {
        text = '家务都做完了';
      } else {
        const keys = first ? '（WASD 走动，靠近后按住 E）' : '';
        text = `目标：${n.task} —— ${n.verb}（${n.label}，${Math.max(1, Math.round(n.d))} 米）${keys}`;
      }
      return { text, targets, nearest: n };
    }
  };
}
