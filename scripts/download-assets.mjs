// 下载 three.js r171 时期的官方 MMD 示例资源(Miku 模型/舞蹈/镜头/音乐/姿势),
// 与 takahirox/three-mmd-loader 的 examples 资源来源一致。
// 资源清单(含 git blob SHA-1 校验值)直接从该仓库拉取,以官方清单为唯一数据源。
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MANIFEST_URL =
  'https://raw.githubusercontent.com/takahirox/three-mmd-loader/main/examples/assets-manifest.json';
const DEST = join(fileURLToPath(new URL('../public/assets/mmd/', import.meta.url)));

async function main() {
  console.log('拉取资源清单...');
  const res = await fetch(MANIFEST_URL, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`清单下载失败: HTTP ${res.status}`);
  const manifest = await res.json();
  const BASE = `https://raw.githubusercontent.com/mrdoob/three.js/${manifest.commit}/examples/models/mmd/`;
  console.log(`清单版本 commit: ${manifest.commit},共 ${manifest.files.length} 个文件\n`);

  function gitHash(bytes) {
    return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  }

  let failed = 0;
  for (const { path, sha } of manifest.files) {
    // 已存在且校验通过的文件直接跳过(支持断点续传/重跑)
    const existing = await readFile(join(DEST, path)).catch(() => null);
    if (existing && gitHash(existing) === sha) {
      console.log(`↺ ${path} (已存在,校验通过,跳过)`);
      continue;
    }
    try {
      const r = await fetch(BASE + path, { signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const bytes = Buffer.from(await r.arrayBuffer());
      const h = gitHash(bytes);
      if (h !== sha) throw new Error(`sha 校验失败: 得到 ${h}, 期望 ${sha}`);
      const target = join(DEST, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes);
      console.log(`✓ ${path} (${bytes.length} bytes)`);
    } catch (err) {
      failed++;
      console.error(`✗ ${path}: ${err.message}`);
    }
  }

  if (failed > 0) {
    console.error(`\n${failed} 个文件失败`);
    process.exit(1);
  }
  console.log('\n全部资源下载完成,存放在 public/assets/mmd/ (含 LICENSE 与作者授权说明)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
