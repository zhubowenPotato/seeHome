/**
 * 菜单：标题 / 操作说明 / 设置 / 暂停。
 * 只管 DOM 与交互，游戏状态由 main.js 通过回调驱动。
 */
const $ = (id) => document.getElementById(id);

const stars = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createMenus({ settings, best, pinned = null, onStart, onResume, onRestart, onQuality, onVolume, onMuted }) {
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
    $('set-mute').checked = settings.muted;
    const note = $('set-note');
    note.hidden = !urlPinned;
    if (urlPinned) note.textContent = `当前画质由 URL 参数 ?q=${urlPinned} 指定；在这里切换会覆盖它并存档。`;
    $('best').textContent = best
      ? `最佳成绩：${stars(best.stars)} · 用时 ${mmss(best.used)}`
      : '还没有成绩，做完一局来看看';
  }

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (btn) {
      switch (btn.dataset.act) {
        case 'start':   onStart(); break;
        case 'resume':  onResume(); break;
        case 'restart': onRestart(); break;
        case 'help':    show('help', current); break;
        case 'settings':show('settings', current); break;
        case 'back':    show(backTo); break;
      }
      return;
    }
    const q = e.target.closest('#set-q button[data-q]');
    if (q) { onQuality(q.dataset.q); sync(); }
  });

  $('set-vol').addEventListener('input', (e) => { onVolume(Number(e.target.value) / 100); });
  $('set-mute').addEventListener('change', (e) => { onMuted(e.target.checked); });

  sync();

  return {
    show, hide, sync,
    get current() { return current; },
    setBest(b) { best = b; sync(); },
    /** 用户手动改过画质后，URL 参数的临时指定就不再适用 */
    clearPinned() { urlPinned = null; sync(); }
  };
}
