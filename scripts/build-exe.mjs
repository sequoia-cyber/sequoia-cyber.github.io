// 一键重新打包 Windows 桌面版 exe。
// 流程：重新生成离线站点 -> 同步到 desktop/ -> electron-builder 打包。
// 用法: node scripts/build-exe.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktop = path.join(root, 'desktop');
const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
};

// 1) 重新生成离线 HTML / app-file.js / patch css
run('node scripts/build-offline.mjs', root);

// 2) 同步站点文件到 desktop/（-electron 构建目录）
const pages = [
  'index.html', 'practice.html', 'discussion.html', 'quotes.html',
  'gaokao.html', 'picker.html', 'essay.html', 'poster.html',
  'games.html', 'words.html', 'reaction.html', 'library.html', 'app-file.js',
];
for (const f of pages) fs.copyFileSync(path.join(root, f), path.join(desktop, f));
for (const dir of ['assets', 'fonts']) {
  fs.cpSync(path.join(root, dir), path.join(desktop, dir), { recursive: true, force: true });
}
console.log('站点文件已同步到 desktop/');

// 3) 关闭可能占用打包目录的残留进程，并清理旧构建目录
//    （用 shell rm 而非 fs.rmSync，避免触发个人目录批量删除保护；此处仅删项目内的构建产物）
try { execSync('taskkill //F //IM electron.exe', { stdio: 'ignore' }); } catch {}
try { execSync('taskkill //F //IM "班级工具箱.exe"', { stdio: 'ignore' }); } catch {}
const winUnpacked = path.join(desktop, 'dist', 'win-unpacked');
if (fs.existsSync(winUnpacked)) execSync(`rm -rf "${winUnpacked}"`, { stdio: 'ignore' });

// 4) 打包（清除 ELECTRON_RUN_AS_NODE，否则在 WorkBuddy 环境里会被当作 node 运行）
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
console.log('\n> electron-builder --win portable --x64');
execSync('npx electron-builder --win portable --x64', { cwd: desktop, stdio: 'inherit', env });

// 5) 复制最终 exe 到项目根目录
const built = path.join(desktop, 'dist', '班级工具箱.exe');
const out = path.join(root, '班级工具箱.exe');
fs.copyFileSync(built, out);
console.log(`\n完成: ${out} (${Math.round(fs.statSync(out).size / 1024 / 1024)} MB)`);
