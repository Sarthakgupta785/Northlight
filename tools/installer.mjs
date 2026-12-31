/* Makes the installer: node tools/installer.mjs. It ends up in the folder out.
   node tools/installer.mjs trial 0.1.1 [folder] makes a trial version for the checks: another name, and its own folders for practice data. */
import fs from 'node:fs';
import path from 'node:path';
import { build, Platform, Arch } from 'electron-builder';
import { online } from './online.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), own = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), [kind, version = own.version, where] = process.argv.slice(2), trial = kind === 'trial', loose = trial && process.env.PLANNER_AS_RELEASE !== 'yes';   /* as release: a trial that is made exactly like the real one */
const now = new Date(), two = (n) => String(n).padStart(2, '0'), made = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, home = process.env.PLANNER_TRIAL_HOME === 'yes' ? '~/Planner Trial check' : path.resolve(where || path.join(ROOT, 'out/trial'));
/* the real one brings along where your helper is and the pass to it, so nothing has to be typed. A trial gets it only when it is asked for by name, to try that very path (PLANNER_TRIAL_PHONE=yes) */
const there = trial && process.env.PLANNER_TRIAL_PHONE !== 'yes' ? null : online(), helper = there?.address ? { address: there.address, pass: there.pc } : null; if (!trial) console.log(helper ? 'with the way to your phone' : 'without a phone: nothing is online yet');
const planner = { ...own.planner, made, ...(helper ? { helper } : {}), ...(trial ? { trial: true, id: 'PlannerTrial', data: path.join(home, 'data'), backups: path.join(home, 'backups') } : {}) }, productName = trial ? process.env.PLANNER_TRIAL_NAME || 'Planner Trial' : own.productName, output = path.join(ROOT, 'out', trial ? 'trial-' + version : 'installer');

const place = (p) => p.replace(/^~(?=[\\/])/, () => '$PROFILE').replaceAll('/', '\\');   /* the same folders, in the installer's language */
/* the program's own files, so that uninstalling removes exactly these and nothing else */
function ownFiles(dir) {
  const lines = []; for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) { if (!['locales', 'resources'].includes(e.name)) throw new Error('a new folder in the program: ' + e.name); lines.push(`RMDir /r "$INSTDIR\\${e.name}"`); } else lines.push(`Delete "$INSTDIR\\${e.name}"`);
  fs.writeFileSync(path.join(ROOT, 'out/own-files.nsh'), `!define PLANNER_DATA "${place(planner.data)}"\n!define PLANNER_BACKUPS "${place(planner.backups)}"\n!macro removeOwnFiles\n  ${lines.join('\n  ')}\n  Delete "$INSTDIR\\\${UNINSTALL_FILENAME}"\n  Delete "$INSTDIR\\uninstallerIcon.ico"\n  RMDir "$INSTDIR"\n!macroend\n`);
}
if (!loose) process.env.ELECTRON_BUILDER_COMPRESSION_LEVEL ||= '3';   /* the strongest level takes minutes and saves little */
fs.rmSync(output, { recursive: true, force: true }); fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const files = await build({ projectDir: ROOT, targets: Platform.WINDOWS.createTarget('nsis', Arch.x64), publish: 'never', config: {
  appId: planner.id, productName, extraMetadata: { version, productName, planner }, directories: { output, buildResources: 'build' }, files: ['background/**', 'shared/**', 'window/**', 'package.json', 'LICENCES.md', 'LICENSE', 'licences/**'], asar: true, npmRebuild: false, compression: loose ? 'store' : 'normal',
  electronDist: path.join(ROOT, 'node_modules/electron/dist'), electronLanguages: ['en-US'], afterPack: (c) => ownFiles(c.appOutDir),
  /* closes doors in the engine that this app does not use. The trial keeps one open, for the program that clicks through it */
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: loose, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true, grantFileProtocolExtraPrivileges: false },
  win: { icon: 'window/icon/planner.ico' },
  nsis: { oneClick: false, perMachine: false, allowElevation: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: productName, packElevateHelper: false, deleteAppDataOnUninstall: false, runAfterFinish: true, differentialPackage: false, include: 'build/installer.nsh', installerIcon: 'window/icon/planner.ico', uninstallerIcon: 'window/icon/planner.ico', installerSidebar: 'build/sidebar.bmp', uninstallerSidebar: 'build/sidebar.bmp', artifactName: `${productName} ${version} installer.\${ext}` },
} });
for (const f of files) console.log('made', path.relative(ROOT, f), Math.round(fs.statSync(f).size / 1e6) + ' MB');
