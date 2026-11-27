// BowlRoll 下载流程测试:download-check 与 auth_post 双端点
import { readFileSync } from 'node:fs';
const html = readFileSync(process.argv[2], 'utf8');
const csrf = (html.match(/data-csrf_token="([^"]+)"/) || [])[1];
const id = (html.match(/data-id="(\d+)"/) || [])[1];
const r18 = (html.match(/data-r18_flag="([^"]*)"/) || [])[1];
console.log('id:', id, '| csrf:', csrf ? '有' : '无', '| r18:', r18);

const proxy = 'http://127.0.0.1:7892';
const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/javascript, */*; q=0.01',
  'X-Requested-With': 'XMLHttpRequest',
  'Referer': `https://bowlroll.net/file/${id}`,
  'Origin': 'https://bowlroll.net',
  'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
};

async function tryPost(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(30000)
  });
  const text = await res.text();
  return { code: res.status, text: text.slice(0, 300) };
}

// download-check(带 dlkey 空字段,模拟表单序列化)
const check = await tryPost(`https://bowlroll.net/api/file/${id}/download-check`, `csrf_token=${encodeURIComponent(csrf)}&dlkey=`);
console.log('download-check:', check.code, JSON.stringify(check.text).slice(0, 200));

// auth_post(旧端点)
const auth = await tryPost('https://bowlroll.net/api/auth_post/', `file_id=${id}&dlkey=`);
console.log('auth_post:', auth.code, JSON.stringify(auth.text).slice(0, 200));
