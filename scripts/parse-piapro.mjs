// 深挖 piapro 内容页的下载机制
import { readFileSync } from 'node:fs';
const h = readFileSync(process.argv[2], 'utf8');

// 所有含 download 的行(不限于 href)
const lines = h.split(/\r?\n/);
console.log('=== 含 download 的行 ===');
lines.forEach((l, i) => {
  if (/download/i.test(l)) console.log(`L${i + 1}: ${l.trim().slice(0, 160)}`);
});

// 内容 id(当前页面的 content id)
const id = (h.match(/\/content\/([a-z0-9]{10,20})/) || [])[1];
console.log('\n内容 id:', id || '未找到');

// 表单
const forms = [...h.matchAll(/<form[^>]*>/gi)].map(m => m[0]);
console.log('\n表单:', forms);
