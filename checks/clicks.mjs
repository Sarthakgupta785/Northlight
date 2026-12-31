/* Gives the original and the moved planner the same clicks and keys and compares everything after each one: node checks/clicks.mjs [share] [seed]
   Shares: menus, editing, windows, and random (any button or key, in a repeatable order; then also [seconds] [first step]). */
import { spawn } from 'node:child_process';
import { twoPlanners, report, TODAY } from './two-planners.mjs';
import { dice } from './compare.mjs';

const share = process.argv[2], started = Date.now(), SHARES = ['menus', 'editing', 'windows', 'random'];
/* one after another: several pairs of windows at once compete for the graphics chip and take far longer */
if (!share) { let bad = 0; for (const s of SHARES) bad += await new Promise((r) => spawn(process.execPath, [import.meta.filename, s], { stdio: 'inherit' }).on('exit', (c) => r(c ? 1 : 0))); process.exit(bad ? 1 : 0); }

const fk = (name) => `[data-fk="${name}"]`, on = (kind, id, day = TODAY) => fk(`${kind}-${id}-${day}`), S = { still: true };
const t = await twoPlanners(), { press, keys, type, wait, fresh, reload, size } = t;
const chip = (text) => ({ sel: '.chip, .flip', text }), pop = (text, sel = '.pop button') => ({ sel, text });

const runs = {
  async menus() {
    await fresh();
    for (const v of ['week', 'goals', 'habits', 'workout', 'focus', 'journal', 'settings', 'today']) await press('menu ' + v, `#rail [data-view="${v}"]`);
    for (const k of ['2', '3', '4', '5', '6', '7', '1']) await keys('key ' + k, k);
    await keys('key 0 does nothing', '0', S);
    await keys('N goes to the sentence box', 'n'); await type('letters and numbers stay in the box', 'gym 2 at 7'); await keys('Esc empties it', 'Escape'); await type('more', 'gym'); await t.both((p) => p.evaluate(() => document.activeElement.blur())); await t.compare('leave the box');
    await keys('a number right after typing does nothing', '3', S); await wait('almost 1.2 seconds', 900, S); await keys('still nothing', '4', S); await keys('and then it does', '3'); await keys('N again', 'n'); await type('words', 'a'); await keys('Esc', 'Escape'); await keys('Esc leaves it', 'Escape'); await keys('after Esc a number works at once', '4');
    await keys('slash opens search in Week', '/'); await type('search', 'gym'); await keys('Esc in search', 'Escape'); await press('leave search', 'h1.title'); await wait('pause', 1300, { still: undefined }); await keys('Settings has no number', '0', S); await press('Settings', '#rail [data-view="settings"]'); await keys('Ctrl+K comes to the sentence box', 'Control+k'); await keys('capital N in the box is a letter', 'Shift+N'); await keys('Ctrl+A', 'Control+a'); await keys('Delete', 'Delete'); await keys('leave the box', 'Escape'); await wait('pause', 1300);
    await press('open Team meeting', on('item', 'p3')); await t.both((p) => p.focus('#sheet button[type=submit]')); await t.compare('on the Save button'); await wait('pause', 1300, { still: undefined }); await keys('numbers do nothing while a window is open', '2', S); await keys('Ctrl+K closes an unchanged window', 'Control+k');
    await keys('out', 'Escape'); await wait('pause', 1300, { still: undefined });
    await press('rename', on('ed-t', 'p2')); await type('new name', 'Call Mike tonight'); await keys('Enter saves', 'Enter'); await keys('Ctrl+Z takes it back', 'Control+z'); await keys('nothing left to take back', 'Control+z', { still: undefined });
    await press('rename again', on('ed-t', 'p2')); await type('other name', 'Call Ana'); await keys('Enter', 'Enter'); await wait('the message is still there just before 8 seconds', 7840, { still: undefined }); await wait('and then it goes', 40); await keys('then Ctrl+Z does nothing', 'Control+z', { still: undefined });
    for (let i = 0; i < 12; i++) await keys('Tab ' + i, 'Tab'); for (let i = 0; i < 3; i++) await keys('Shift+Tab ' + i, 'Shift+Tab'); await keys('Space presses it', 'Space'); await keys('close what opened', 'Escape', { still: undefined }); await keys('really', 'Escape', { still: undefined });
    await size('phone size', 390, 844); for (const v of ['week', 'goals', 'workout', 'today']) await press('phone menu ' + v, `#rail [data-view="${v}"]`); await size('small window', 1024, 700); await size('large window', 1920, 1080);
    await press('type a plan', '#say'); await type('half a sentence', 'call Sam tomorrow at 5'); await reload('words are still there after a reload'); await keys('go on', 'n'); await keys('add it', 'Enter');
    await wait('the day turns', 20 * 3600e3); await keys('2 the next morning', '2');
    await fresh({ empty: true });
  },
  async editing() {
    await fresh();
    /* click to edit: names */
    await press('press a name', on('ed-t', 'p2')); await type('type over it', 'Call Mike'); await keys('Esc puts it back', 'Escape');
    await press('press it again', on('ed-t', 'p2')); await keys('empty it', ['Control+a', 'Delete']); await keys('a name is needed', 'Enter'); await type('give one', 'Ring Mike'); await press('press somewhere else to save', '.head h2'); await press('Undo', '[data-undo]');
    await press('a repeating name', on('ed-t', 'p7')); await type('new', 'Read a chapter'); await keys('only this one', 'Enter'); await press('all of them', { sel: '.toast button', text: 'All of them' }); await press('undo that', '[data-undo]');
    /* times */
    await press('press a time', on('ed-w', 'p2')); await press('3 PM', pop('3:00 PM')); await press('half past', pop(':30')); await keys('Enter keeps it', 'Enter');
    await press('time again', on('ed-w', 'p2')); await keys('type a time', ['Control+a']); await type('typed', '8'); await keys('Enter', 'Enter'); await press('and again', on('ed-w', 'p2')); await type('nonsense', 'soon'); await keys('is refused', 'Enter'); await keys('Esc', 'Escape');
    await press('and again', on('ed-w', 'p2')); await press('no time', pop('No time')); await press('a part of the day', on('ed-w', 'p6')); await type('with a day', 'tomorrow 4pm'); await keys('Enter', 'Enter'); await press('Undo', '[data-undo]');
    await press('repeating time', on('ed-w', 'p15')); await press('7 PM', pop('7:00 PM')); await press('elsewhere', '.head h2'); await press('all of them', { sel: '.toast button', text: 'All of them' });
    /* water and goal numbers use the same boxes */
    await press('water today', fk('ed-wamt')); await type('amount', '900'); await keys('Enter', 'Enter'); await press('target', fk('ed-wtgt')); await type('too much', '999999'); await keys('Enter', 'Enter'); await keys('Esc', 'Escape'); await press('name', fk('ed-name')); await type('Someone', 'Someone'); await keys('Enter', 'Enter');
    /* the sentence box reads while you type, and every guess can be changed */
    for (const words of ['gym at 8, call Sam tomorrow', 'dentist fri 3', 'meditate every day', 'trip fri to sun', 'move dentist to friday 4pm', 'gym done', 'delete lunch with sam', 'rename dentist to doctor', 'drank 2 glasses', 'bench 60 x 8', 'read 20 pages every weekday at 9pm', 'pay rent on the 1st', 'buy milk', 'meet at 12 tomorrow night']) { await press('box', '#say', { still: undefined }); await type(words, words); await keys('add: ' + words, 'Enter'); await t.both((p) => p.focus('#say')); await keys('clear', ['Control+a', 'Delete'], { still: undefined }); }
    await type('two of them', 'move dentist to monday 9am'); await press('this one', { sel: '.ask-which .chip', n: 1 }); await press('no, another one', chip('Another one')); await press('that one', { sel: '.ask-which .chip', n: 0 }); await press('add', '.add'); await press('Undo', '[data-undo]');
    await type('one with guesses', 'lunch with Ana friday at 1'); await press('its day', '.readings .chip'); await press('next month', { sel: '.pop button', text: 'Next month' }); await press('pick a day', '.pop [data-d="2027-02-10"]'); await press('its time', { sel: '.readings .chip', n: 1 }); await press('2 PM', pop('2:00 PM')); await press('quarter', pop(':15')); await keys('Esc closes it', 'Escape'); await press('add', '.add');
    await press('box', '#say'); await type('repeats', 'stretch every day at 7am'); await press('put it in the plan instead', '.flip'); await press('and back', '.flip'); await press('add', '.add'); await press('Undo', '[data-undo]');
    /* the small add boxes in Week, with day and time pickers used by keys */
    await wait('the message goes', 8100); await press('Week', '#rail [data-view="week"]'); await press('add to Thursday', fk('addbtn-2027-01-14')); await type('words', 'haircut 5pm'); await keys('Enter', 'Enter'); await type('goes elsewhere', 'party sat 8pm'); await keys('to the day', ['Shift+Tab']); await keys('Tab', 'Tab'); await keys('Tab', 'Tab'); await keys('open by key', 'Enter');
    for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Tab', 'Shift+Tab']) await keys('in the picker ' + k, k, { still: undefined }); await keys('Esc', 'Escape'); await keys('Esc again', 'Escape', { still: undefined });
    await press('go to a week', fk('weekjump')); await press('month before', { sel: '.pop button', text: 'Month before' }); await press('a day', '.pop [data-d="2026-12-16"]'); await press('this week', fk('thisweek')); await press('press the day again', fk('weekjump')); await press('closes the picker', fk('weekjump'));
    for (const m of ['modeh', 'modem', 'modew']) await press(m, fk(m));
  },
  async windows() {
    await fresh();
    const field = (label) => ({ sel: `#sheet [aria-label="${label}"]` }), button = (text) => ({ sel: '#sheet button', text });
    /* the item window */
    await press('open Team meeting', on('item', 'p3')); await type('new name', 'Team planning'); await press('tomorrow', button('Tomorrow')); await press('time', field('Time')); await press('no time', button('No time')); await press('note', field('Note')); await keys('end', 'Control+End', { still: undefined }); await type('a link', ' see https://example.com/plan and www.example.org.'); await press('step', field('Add a step')); await type('one', 'Book the room'); await keys('Enter', 'Enter'); await type('half typed step', 'Invite Ana'); await press('Save', button('Save')); await press('Undo', '[data-undo]');
    await press('steps', on('mk', 'p6')); await press('tick a saved step', { sel: '#sheet .tick', n: 1 }); await press('rename a step', { sel: '#sheet .steptext', n: 0 }); await type('more', ' and taxes'); await press('remove a step', { sel: '#sheet [aria-label^="Remove step"]', n: 1 });
    await keys('Esc asks first', 'Escape'); await keys('Esc again keeps asking', 'Escape', { still: undefined }); await press('keep editing', button('Keep editing')); await keys('Esc asks again', 'Escape'); await press('do not save', button('Don\u2019t save'));
    await press('open once more', on('item', 'p6')); await t.both((p) => p.evaluate(() => { const d = new DataTransfer(); d.setData('text', '- eggs\n- milk\n- bread'); document.querySelector('[aria-label="Add a step"]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })); await t.compare('three pasted lines become steps'); await reload('unsaved words come back after a reload'); await press('Save', button('Save'));
    await press('open and press outside', on('item', 'p2')); await t.both((p) => p.mouse.click(20, 450)); await t.compare('pressing outside closes it');
    await press('repeats', on('item', 'p2')); await t.both((p) => p.focus('#sheet [aria-label="Repeats"]')); for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) await keys('repeats ' + k, k); await press('also Friday', button('Fri')); await press('next week', button('Next week')); await press('Save', button('Save'));
    await press('a repeating one', on('item', 'p7')); await type('name', 'Read 30 pages'); await press('Save', button('Save')); await press('Back', button('Back')); await press('Save', button('Save')); await press('just this one', button('Just this one')); await press('Undo', '[data-undo]');
    await press('a repeating one', on('item', 'p15')); await press('Delete', button('Delete')); await press('all of them', button('All of them')); await press('Undo', '[data-undo]'); await press('delete a single one', on('item', 'p3')); await press('Delete', button('Delete')); await press('Undo', '[data-undo]');
    await press('no name', on('item', 'p3')); await keys('empty', ['Control+a', 'Delete']); await press('Save is refused', button('Save')); await press('Cancel', button('Cancel'));
    /* the day window */
    await press('Week', '#rail [data-view="week"]'); await press('open Friday', fk('col-2027-01-15')); await type('add here', 'dinner 8pm'); await keys('Enter', 'Enter'); await type('half', 'shop'); await press('tick', { sel: '#sheet .tick' }); await press('rename inside', { sel: '#sheet .item-title .ed-b' }); await type('name', 'New name'); await keys('Enter', 'Enter'); await press('time inside', { sel: '#sheet .etime .ed-b' }); await press('6 AM', pop('6:00 AM')); await keys('Enter', 'Enter');
    await press('open an item from here', { sel: '#sheet .item-open' }); await press('Cancel comes back', button('Cancel')); await press('other day', fk('day-pick')); await press('tomorrow', pop('Tomorrow')); await press('close', fk('day-close')); await press('words are kept for Friday', fk('col-2027-01-15')); await keys('Esc', 'Escape');
    await size('phone size', 390, 844); await press('Today', '#rail [data-view="today"]'); await press('item on a phone size', on('item', 'p3')); await keys('Esc', 'Escape');
  },
  async random() {
    /* a page scrolled by a key glides on real time, not on the stopped clock. Until both have come to rest, a click would land on different things */
    const pressed = [], where = () => t.both((p) => p.evaluate(() => [scrollY, ...[...document.querySelectorAll('main, #sheet, .pop')].map((x) => x.scrollTop)].join())), settled = async () => { for (let k = 0, was = ''; k < 40; k++) { const now = JSON.stringify(await where()); if (now === was) return; was = now; await new Promise((r) => setTimeout(r, 60)); } };
    const seed = +process.argv[3] || 1, d = dice(seed), END = Date.now() + (+process.argv[4] || 20) * 1000; let n = 0, presses = 0; const kinds = {}, before = [];
    /* starts again at a step that begins afresh (60, 120, ...): what is drawn before it is only skipped, so the same steps follow */
    const first = +process.argv[5] || 0; while (n < first - 1) { n++; if (n % 60) d.upTo(10); d.pick([0]); }
    await fresh();
    while (Date.now() < END && !t.log.faults.length) {
      n++; if (n % 60 === 0) { await fresh({ size: d.pick([[1440, 900], [390, 844], [1024, 700]]) }); continue; }
      const what = d.upTo(10); before.push(what); if (process.env.PLANNER_GLIDE !== 'ignore') await settled();
      if (what < 7) {
        const list = await t.pages[0].evaluate(() => { const root = document.getElementById('sheet').open ? document.getElementById('sheet') : document; window.around = [...root.querySelectorAll('button, input, textarea, [role=dialog] button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.y >= 0 && r.bottom <= innerHeight && !x.matches('.mic, :disabled, [type=file]') && !/speak|backup|calendar file|download|choose a file|remind/i.test(x.textContent + x.getAttribute('aria-label')) && x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }); return window.around.map((x) => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, x.getAttribute('data-fk') || x.getAttribute('aria-label') || x.textContent.trim().slice(0, 30)]; }); });
        const [x, y, name] = d.pick(list); presses++; kinds[name.replace(/[-\d].*/, '')] = 1; await t.both((p) => p.mouse.click(x, y)); await t.compare(`seed ${seed}, action ${n}: press ${name}`, { still: undefined });
      } else if (what === 7) { const w = d.pick(['gym at 7', 'call Ana tomorrow', '30', '11pm', 'done', 'x', 'read every day', 'move gym to friday', '1h30']); await type(`seed ${seed}, action ${n}: type ${w}`, w, { still: undefined }); }
      else if (what === 8) { const k = d.pick(['Enter', 'Escape', 'Tab', 'Shift+Tab', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'PageDown', 'Space', 'Backspace', 'Control+k', 'Control+z', 'Control+a', 'n', '/', '2', '5', 'Delete']); pressed.push(k); await keys(`seed ${seed}, action ${n}: key ${k}`, k, { still: undefined }); }
      else await wait(`seed ${seed}, action ${n}: wait`, d.pick([50, 700, 1300, 4000, 9000]), { still: undefined });
    }
    if (t.log.faults.length) console.log('the actions before it (7 types, 8 is a key, 9 waits, less is a press): ' + before.slice(-5).join(' ') + ', last keys: ' + pressed.slice(-3).join(', '));
    console.log(`[random, seed ${seed}] ${n} actions, ${presses} presses on ${Object.keys(kinds).length} kinds of buttons`);
  },
};
let broke = null; try { await runs[share](); } catch (e) { broke = e; }
await t.close(); report(share, t.log, started, broke); process.exitCode = broke || t.log.faults.length || t.log.crashes.length ? 1 : 0;
