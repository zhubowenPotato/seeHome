/**
 * 家务 HUD：任务清单、天黑倒计时、交互提示、手上拿的东西、结算面板。
 * 只在内容变化时改 DOM，避免每帧重排。
 */
const $ = (id) => document.getElementById(id);

const CARRY_TEXT = { bucket: '手上：一桶水', bundle: '手上：一摞衣服' };

export function createHud(onRestart) {
  const list = $('tasklist');
  $('again').onclick = onRestart;
  let lastKey = '';

  function showResult(r, fmt) {
    $('rtitle').textContent = r.title;
    $('rgrade').textContent = '评：' + r.grade;
    $('rdetail').textContent = `完成 ${r.done}/${r.total} 件 · 用时 ${fmt(r.used)}`;
    $('result').hidden = false;
  }

  return {
    /** @param snap tasks.snapshot() 的结果  @param prompt tasks.promptAt() 的结果 */
    render(snap, prompt, fmt) {
      const key = [
        snap.tasks.map(t => t.step).join(','),
        Math.ceil(snap.time),
        snap.carrying ?? '',
        prompt?.text ?? '',
        snap.finished
      ].join('|');
      if (key === lastKey) return;
      lastKey = key;

      list.innerHTML = snap.tasks.map(t =>
        `<li class="${t.done ? 'ok' : ''}">${t.done ? '✔' : '○'} ${t.name}` +
        (t.done ? '' : `<em>${t.hint}</em>`) + '</li>'
      ).join('');

      $('clocktext').textContent = `${fmt(snap.time)} 后天黑`;
      $('clockbar').style.width = (snap.time / snap.total * 100).toFixed(1) + '%';

      const carry = $('carry');
      carry.hidden = !snap.carrying;
      if (snap.carrying) carry.textContent = CARRY_TEXT[snap.carrying] ?? '';

      const p = $('prompt');
      p.hidden = !prompt;
      if (prompt) p.textContent = prompt.text;

      if (snap.finished && snap.result) showResult(snap.result, fmt);
      else $('result').hidden = true;
    },
    /** 强制下一帧重绘（重开一局后用） */
    invalidate() { lastKey = ''; }
  };
}
