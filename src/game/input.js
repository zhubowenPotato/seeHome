/**
 * 键盘输入：WASD / 方向键移动，Shift 快走，E / 空格 交互，R 重开。
 * 用 code 而不是 key，避开中文输入法与大小写问题。
 */
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  interact: ['KeyE', 'Space'],
  restart: ['KeyR']
};

const HANDLED = new Set(Object.values(KEYS).flat());

export function createInput(target = window) {
  const down = new Set();
  const pressed = new Set();          // 本帧新按下的键

  const onDown = (e) => {
    if (HANDLED.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    pressed.add(e.code);
  };
  const onUp = (e) => down.delete(e.code);
  const onBlur = () => { down.clear(); pressed.clear(); };

  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);

  const any = (codes) => codes.some(c => down.has(c));

  return {
    /** 返回 {x, z}：x 右为正，z 前为正（未归一） */
    axis() {
      return {
        x: (any(KEYS.right) ? 1 : 0) - (any(KEYS.left) ? 1 : 0),
        z: (any(KEYS.forward) ? 1 : 0) - (any(KEYS.back) ? 1 : 0)
      };
    },
    get running() { return any(KEYS.run); },
    /** 本帧是否刚按下（交互 / 重开） */
    wasPressed(action) { return KEYS[action].some(c => pressed.has(c)); },
    /** 每帧末尾调用，清掉"刚按下"状态 */
    endFrame() { pressed.clear(); },
    dispose() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    }
  };
}
