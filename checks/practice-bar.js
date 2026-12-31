/* Only in the practice preview, never in the planner: a bar to jump to the next reminder, and a banner as an iPhone would show it. Put into the page by checks/phone-helper.mjs. */
(() => {
  const make = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; }, ask = (what) => fetch('practice/' + what, { method: 'POST' }).then((r) => r.json()), FONT = 'font:500 14px/1.3 "Albert Sans",sans-serif;';
  addEventListener('DOMContentLoaded', () => {
    const bar = make('div', `position:fixed;z-index:99;inset:0 0 auto 0;display:flex;align-items:center;gap:8px;padding:6px 10px;background:#0c0f15;color:#c9d3da;${FONT}`), when = make('span', 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'), css = `padding:6px 10px;border-radius:9px;background:#26303a;color:#fff;white-space:nowrap;${FONT}`, next = make('button', css, 'Next reminder'), pc = make('button', css, 'PC on'), room = make('style'); room.textContent = '#view, .cover { top: 44px !important; padding-top: 1rem !important; }';
    bar.dataset.practice = ''; bar.append(when, pc, next); document.body.append(bar); document.head.append(room); const clock = () => { when.textContent = new Date().toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }); }; clock(); setInterval(clock, 1000);
    const hide = (yes) => { Object.defineProperty(document, 'hidden', { configurable: true, value: yes }); document.dispatchEvent(new Event('visibilitychange')); };
    /* what was just ticked is sent first, as if the phone was put away */
    next.onclick = async () => { hide(true); await new Promise((r) => setTimeout(r, 400)); const x = await ask('next'); if (x.by != null) globalThis.practiceShift = x.by; hide(false); clock(); banner(x.note || { title: 'No more reminders', body: 'The plan on this phone has no more.' }); };
    pc.onclick = async () => { const x = await ask('pc'); pc.textContent = x.off ? 'PC off' : 'PC on'; pc.style.opacity = x.off ? '.6' : '1'; };
    let shown = null; function banner(n) {
      shown?.remove(); const b = shown = make('button', `position:fixed;z-index:100;inset:50px 10px auto 10px;max-width:420px;margin:auto;display:flex;gap:10px;text-align:left;padding:12px 14px;border-radius:20px;background:rgba(38,44,52,.97);color:#fff;box-shadow:0 10px 40px rgba(0,0,0,.6);${FONT}`), img = make('img', 'width:38px;height:38px;border-radius:9px;flex:none'), words = make('span', 'min-width:0;white-space:pre-line;font-weight:400;overflow-wrap:anywhere'); img.src = 'icon-192.png'; img.alt = ''; words.append(make('b', 'display:block;font-weight:600', n.title), n.body);
      b.dataset.practice = 'banner'; b.append(img, words); b.onclick = () => { b.remove(); if (n.open) location.hash = n.open; }; document.body.append(b);
    }
  });
})();
