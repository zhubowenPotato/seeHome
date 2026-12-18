import { TASKS } from '../game/tasks.js';
import { $, stars, mmss } from '../core/util.js';

/**
 * 菜单：标题 / 操作说明 / 设置 / 暂停 / 当天日记。
 * 只管 DOM 与交互，游戏状态由 main.js 通过回调驱动。
 */
const taskName = (id) => TASKS.find(t => t.id === id)?.name ?? id;

export function createMenus({
  settings, best, pinned = null, campaign,
  onStart, onResume, onRestart, onBegin, onSelectDay,
  onQuality, onVolume, onMuted, onMusic, onAmbient
}) {
  const root = $('menus');
  const screens = [...root.querySelectorAll('.screen')];
  let current = null;
  let backTo = 'title';
  let urlPinned = pinned;      // 由 ?q= 指定的画质，用户改过设置后清空

  function show(name, from = null) {
    if (from) backTo = from;
    current = name;
    root.hidden = false;
    for (const s of screens) s.hidden = s.dataset.screen !== name;
  }

  function hide() {
    current = null;
    root.hidden = true;
  }

  function sync() {
    root.querySelectorAll('#set-q button').forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
    $('set-vol').value = Math.round(settings.volume * 100);
    $('set-mus').value = Math.round(settings.music * 100);
    $('set-amb').checked = settings.ambient;
    $('set-mute').checked = settings.muted;
    const note = $('set-note');
    note.hidden = !urlPinned;
    if (urlPinned) note.textContent = `当前画质由 URL 参数 ?q=${urlPinned} 指定；在这里切换会覆盖它并存档。`;
    $('best').textContent = best
      ? `最佳成绩：${stars(best.stars)} · 用时 ${mmss(best.used)}`
      : '还没有成绩，做完一局来看看';
    // 天数按钮：已解锁可点并显示星级，未解锁置灰
    $('days').innerHTML = Array.from({ length: campaign.total }, (_, i) => {
      const n = i + 1;
      const locked = !campaign.isUnlocked(n);
      const label = locked ? `第${n}天 未解锁` : `第${n}天 ${stars(campaign.starsOf(n))}`;
      return `<button data-day="${n}" class="${n === campaign.current ? 'on' : ''}"${locked ? ' disabled' : ''}>${label}</button>`;
    }).join('');
    const d = campaign.day(campaign.current);
    $('day-title').textContent = `第 ${d.day} 天 · ${d.title}`;
  }

  root.addEventListener('click', (e) => {
    const t = e.target;
    const act = t.closest('button[data-act]');
    if (act) {
      const acts = {
        start: onStart, resume: onResume, restart: onRestart, begin: onBegin,
        help: () => show('help', current), settings: () => show('settings', current), back: () => show(backTo)
      };
      acts[act.dataset.act]?.();
      return;
    }
    const dayBtn = t.closest('#days button[data-day]');
    if (dayBtn && !dayBtn.disabled) { onSelectDay(Number(dayBtn.dataset.day)); return; }
    const q = t.closest('#set-q button[data-q]');
    if (q) { onQuality(q.dataset.q); sync(); }
  });

  $('set-vol').addEventListener('input', (e) => onVolume(Number(e.target.value) / 100));
  $('set-mus').addEventListener('input', (e) => onMusic(Number(e.target.value) / 100));
  $('set-amb').addEventListener('change', (e) => onAmbient(e.target.checked));
  $('set-mute').addEventListener('change', (e) => onMuted(e.target.checked));

  sync();

  return {
    show, hide, sync,
    get current() { return current; },
    setBest(b) { best = b; sync(); },
    /** 刷新当天日记面板的内容；resume 为 true 时提示"进度已保留" */
    setDay(d, { resume = false } = {}) {
      $('day-head').textContent = `第 ${d.day} 天 · ${d.title}`;
      $('day-diary').textContent = d.diary;
      $('day-tasks').textContent = `今天的家务：${d.tasks.map(taskName).join('、')}　·　限时 ${mmss(d.time)}`;
      $('day-resume').hidden = !resume;
    },
    /** 用户手动改过画质后，URL 参数的临时指定就不再适用 */
    clearPinned() { urlPinned = null; sync(); }
  };
}
