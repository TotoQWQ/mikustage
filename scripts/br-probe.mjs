// BowlRoll 下载机制验证:download-check + auth_post,curl 全浏览器头
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';

const fileId = process.argv[2] || '65025';
const PROXY = 'http://127.0.0.1:7892';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function curl(args) {
  return execFileSync('curl', ['-x', PROXY, '-sS', '--max-time', '60', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

// 1. 拿文件页(csrf + cookies)
const page = curl(['-c', join2(process.env.TEMP || '/tmp', 'br_pg.txt'), '-L', `https://bowlroll.net/file/${fileId}`, '-A', UA]);
function join2(a, b) { return a.endsWith('/') ? a + b : a + '\\' + b; }
const csrf = (page.match(/data-csrf_token="([^"]+)"/) || [])[1];
console.log('csrf:', csrf ? '有' : '无');

const common = ['-b', join2(process.env.TEMP || '/tmp', 'br_pg.txt'), '-A', UA, '-H', 'X-Requested-With: XMLHttpRequest', '-H', 'Referer: https://bowlroll.net/file/' + fileId, '-H', 'Origin: https://bowlroll.net', '-H', 'Accept: application/json, text/javascript, */*; q=0.01'];

// 2. download-check
const checkRes = curl(['-X', 'POST', 'https://bowlroll.net/api/file/' + fileId + '/download-check', '-H', 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8', '--data', `csrf_token=${encodeURIComponent(csrf)}&dlkey=`, ...common, '-w', '\n%{http_code}']);
console.log('download-check:', checkRes.split('\n').pop(), '|', checkRes.slice(0, 200).replace(/\s+/g, ' '));

// 3. auth_post
const authRes = curl(['-X', 'POST', 'https://bowlroll.net/api/auth_post/', '-H', 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8', '--data', `file_id=${fileId}&dlkey=`, ...common, '-w', '\n%{http_code}']);
console.log('auth_post:', authRes.split('\n').pop(), '|', authRes.slice(0, 300).replace(/\s+/g, ' '));
