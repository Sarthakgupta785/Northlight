/* Every script can be read by the computer, and every shared or own file that one asks for is there. A window would otherwise stay empty. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
test('every script is complete', () => {
  let n = 0; for (const dir of ['shared', 'window', 'phone', 'background', 'tools']) for (const f of fs.readdirSync(path.join(ROOT, dir), { recursive: true })) {
    if (!/\.m?js$/.test(f)) continue; const file = path.join(ROOT, dir, f), text = fs.readFileSync(file, 'utf8'); n++;
    /* as a module: only read, never run. import and export are looked at apart, as nothing is loaded here */
    const body = text.replace(/^import\s+(?:[^'"]*?\s+from\s+)?['"][^'"]+['"];?/gm, '').replace(/^export\s+default\s+/gm, 'void ').replace(/^export\s+\{[^}]*\}(\s+from\s+'[^']+')?;?/gm, '').replace(/^export\s+\*\s+(as\s+\w+\s+)?from\s+'[^']+';?/gm, '').replace(/^export\s+(?=async|const|let|function|class)/gm, '').replace(/import\.meta/g, '({})');
    assert.doesNotThrow(() => new vm.Script(`(async () => {${body}\n})`, { filename: `${dir}/${f}` }), `${dir}/${f}`);
    if (dir === 'tools') continue; for (const [, u] of text.matchAll(/^import\s+(?:[^'"]*?\s+from\s+)?['"]((?:\/shared|\.)[^'"]+)['"]/gm)) { if (dir === 'phone' && /^\.\.?\/(shared|look)\//.test(u)) continue; assert.ok(fs.existsSync(u.startsWith('/') ? path.join(ROOT, u) : path.resolve(path.dirname(file), u)), `${dir}/${f} asks for ${u}`); }
  } assert.ok(n > 60, `${n} scripts`);
});
