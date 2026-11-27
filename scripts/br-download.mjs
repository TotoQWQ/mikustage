// BowlRoll 下载工具:匿名可下载文件的自动获取
// 用法: node scripts/br-download.mjs <file_id> <输出文件>
// 机制: curl 拿文件页(TLS 指纹友好)→ 提取 csrf_token → POST download-check → GET 下载
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [fileId, outFile] = process.argv.slice(2);
if (!fileId || !outFile) {
  console.error('用法: node scripts/br-download.mjs <file_id> <输出文件>');
  process.exit(1);
}

const PROXY = process.env.BR_PROXY || 'http://127.0.0.1:7892';
const CURL = 'curl';
const baseArgs = ['-x', PROXY, '-sS', '--max-time', '120', '-L'];

const tmp = mkdtempSync(join(tmpdir(), 'br-'));
const page = join(tmp, 'page.html');
const cookie = join(tmp, 'cookies.txt');
const check = join(tmp, 'check.json');

function curl(args, outFile2) {
  const a = [...baseArgs, ...args];
  if (outFile2) a.push('-o', outFile2);
  execFileSync(CURL, a, { stdio: ['ignore', 'ignore', 'pipe'] });
}

try {
  // 1. 文件页(拿 cookies + csrf)
  curl(['-c', cookie, `https://bowlroll.net/file/${fileId}`, '-o', page]);
  const h = readFileSync(page, 'utf8');
  const csrf = (h.match(/data-csrf_token="([^"]+)"/) || [])[1];
  const needKey = (h.match(/data-download_key="([^"]*)"/) || [])[1];
  const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
  console.log('文件:', title?.trim(), '| 需密码:', needKey, '| csrf:', csrf ? '有' : '无');
  if (!csrf) throw new Error('页面无 csrf_token');
  if (needKey === 'true') throw new Error('该文件需要密码(跳过)');

  // 2. download-check
  const body = `csrf_token=${encodeURIComponent(csrf)}&dlkey=&download_key=`;
  execFileSync(CURL, [
    ...baseArgs, '-b', cookie, '-c', cookie,
    '-X', 'POST', `https://bowlroll.net/api/file/${fileId}/download-check`,
    '-H', 'X-Requested-With: XMLHttpRequest',
    '-H', 'Content-Type: application/x-www-form-urlencoded',
    '-H', 'Referer: ' + `https://bowlroll.net/file/${fileId}`,
    '-H', 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131',
    '--data', body,
    '-o', check
  ]);
  const ck = JSON.parse(readFileSync(check, 'utf8'));
  if (ck.status !== 'success') throw new Error(`download-check 失败: ${ck.error || JSON.stringify(ck.errors || '').slice(0, 100)}`);

  // 3. 下载文件(带 cookies)
  curl(['-b', cookie, `https://bowlroll.net/api/file/${fileId}/download`, '-o', outFile]);

  if (!existsSync(outFile) || existsSync(outFile) === false) throw new Error('下载失败');
  const st = execFileSync(CURL, ['-sI', outFile.replace(/\\/g, '/'), '-x', PROXY], { encoding: 'utf8' });
  console.log('完成 →', outFile);
} catch (err) {
  console.error('✗ 失败:', err.message);
  rmSync(tmp, { recursive: true, force: true });
  process.exit(1);
}
rmSync(tmp, { recursive: true, force: true });
