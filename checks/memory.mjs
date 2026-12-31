/* How much memory the planner uses with its window open and closed: node checks/memory.mjs. The limit with the window closed is 200 MB.
   Counted as Windows' Task Manager does: the memory that belongs to these programs alone. */
import { execFileSync } from 'node:child_process';
import { openApp } from './open.mjs';
import { practicePlanner } from './practice.mjs';
import dates from '../shared/dates.js';

const o = await openApp('.', { PLANNER_STAYS: 'yes' }, practicePlanner(dates.at(new Date()).today)); await o.page.waitForFunction(() => window.WP?.app?.lightUp && !document.getElementById('app').hidden); const pid = await o.app.evaluate(() => process.pid);
const all = () => { const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', `$p = @{}; Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | ForEach-Object { $p[[int]$_.ProcessId] = $_ }; $mine = $p.Values | Where-Object { $_.ProcessId -eq ${pid} -or $_.ParentProcessId -eq ${pid} }; $perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process; foreach ($m in $mine) { $w = ($perf | Where-Object IDProcess -eq $m.ProcessId).WorkingSetPrivate; $kind = if ($m.CommandLine -match '--type=([a-z-]+)') { $Matches[1] } else { 'planner' }; "$kind $([math]::Round($w / 1MB))" }`], { windowsHide: true }).toString().trim().split(/\r?\n/); return { list: out.join(', '), sum: out.reduce((n, l) => n + +l.split(' ').at(-1), 0) }; };
/* with the box for quick capture kept ready, as in real use */
await o.app.evaluate(() => { globalThis.planner.quick.ready(); }); await new Promise((r) => setTimeout(r, 4000)); const open = all(); await o.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().find((w) => w !== globalThis.planner.quick.box).close(); }); await new Promise((r) => setTimeout(r, 12000)); const closed = all();
console.log(`window open:   ${open.sum} MB (${open.list})`); console.log(`window closed: ${closed.sum} MB (${closed.list})`); if (closed.sum > 200) process.exitCode = 1; await o.close();
