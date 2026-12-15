/**
 * 家务 HUD：任务清单、天黑倒计时、目标提示、交互提示、屏幕方向箭头、手上拿的东西、结算面板。
 * 只在内容变化时改 DOM，避免每帧重排。
 */
const $ = (id) => document.getElementById(id);

const CARRY_TEXT = { bucket: '手上：一桶水', bundle: '手上：一摞衣服' };
const stars = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

/**
 * @param {() => void} onRestart 「再来一次」
 * @param {() => void} onNext    「下一天」
 * @param {() => void} onEnding  「看结局」（五天全部通关后出现）
 */
export function createHud(onRestart, onNext, onEnding) {
  const list = $('tasklist');
  $('again').onclick = onRestart;
  $('next').onclick = onNext;
  $('to-ending').onclick = onEnding;
  let lastKey = '';
  let lastGuide = '';
  let lastArrow = '';

  function showResult(r, fmt, extra) {
    $('rtitle').textContent = r.title;
    $('rgrade').textContent = '评：' + r.grade;
    $('rstars').textContent = stars(r.stars);
    $('rdetail').textContent = `完成 ${r.done}/${r.total} 件 · 用时 ${fmt(r.used)}`;
    $('rbest').textContent = extra.isNew
      ? '新纪录！'
      : (extra.best ? `最佳：${stars(extra.best.stars)} · 用时 ${fmt(extra.best.used)}` : '');
    const notes = [];
    if (extra.allDone) notes.push('五天都过完了，院子收拾利索了。');
    else if (extra.unlockedNext) notes.push(`解锁了第 ${extra.day + 1} 天`);
    $('rnote').textContent = notes.join('　');
    $('next').hidden = !extra.nextDay;
    $('to-ending').hidden = !extra.allDone;
    $('result').hidden = false;
  }

  return {
    /**
     * @param snap tasks.snapshot()
     * @param prompt tasks.promptAt()
     * @param extra { best, isNew, day, unlockedNext, allDone, nextDay }
     */
    render(snap, prompt, fmt, extra = {}) {
      const key = [
        snap.tasks.map(t => t.step).join(','),
        Math.ceil(snap.time),
        snap.holding.join('+'),
        prompt?.text ?? '',
        Math.round((prompt?.t ?? 0) * 100),      // 读条进度（百分比，避免每帧重排）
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
      carry.hidden = !snap.holding.length;
      if (snap.holding.length) carry.textContent = snap.holding.map(k => CARRY_TEXT[k] ?? '').join('　');

      const p = $('prompt');
      p.hidden = !prompt;
      if (prompt) {
        $('prompt-text').textContent = prompt.text;
        $('prompt-fill').style.width = ((prompt.t ?? 0) * 100).toFixed(0) + '%';
      }

      if (snap.finished && snap.result) showResult(snap.result, fmt, extra);
      else $('result').hidden = true;
    },

    /** 目标提示条；text 为空则隐藏 */
    setGuide(text) {
      const el = $('guide');
      if (text === lastGuide) return;
      lastGuide = text;
      el.hidden = !text;
      if (text) el.textContent = text;
    },

    /** 屏幕边缘方向箭头；a 为 null 则隐藏。x/y 为 NDC（-1..1），angle 为弧度 */
    setArrow(a) {
      const el = $('arrow');
      const key = a ? `${a.x.toFixed(2)}|${a.y.toFixed(2)}|${Math.round(a.dist)}` : '';
      if (key === lastArrow) return;
      lastArrow = key;
      el.hidden = !a;
      if (!a) return;
      el.style.left = `${(a.x * 0.5 + 0.5) * 100}%`;
      el.style.top = `${(0.5 - a.y * 0.5) * 100}%`;
      el.firstElementChild.style.transform = `rotate(${(-a.angle * 180 / Math.PI).toFixed(0)}deg)`;
      el.lastElementChild.textContent = `${Math.max(1, Math.round(a.dist))} 米`;
    },

    /** 强制下一帧重绘（重开一局后用） */
    invalidate() { lastKey = ''; lastGuide = ''; lastArrow = ''; }
  };
}
