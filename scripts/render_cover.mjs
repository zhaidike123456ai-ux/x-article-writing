// Article defaults. The renderer and all cover design rules live in Diko Cover.
import { existsSync } from 'node:fs'
const renderer = new URL('../vendor/diko-cover/scripts/render.mjs', import.meta.url)
try {
  if (process.argv.length !== 4)
    throw Error('用法  node scripts/render_cover.mjs 本篇.json 新输出目录')
  if (!existsSync(renderer))
    throw Error('缺少内置封面模块，请检查 x-article-writing 是否下载完整。')
  const { render } = await import(renderer.href)
  const report = await render(process.argv[2], process.argv[3], {
    signature: [2390, 920],
    signatureText: 'Diko',
  })
  console.log(JSON.stringify(report))
} catch (error) {
  console.error(
    error.code === 'ERR_MODULE_NOT_FOUND'
      ? '请在 vendor/diko-cover 目录执行 npm ci --ignore-scripts 后重试。'
      : error.message,
  )
  process.exitCode = 1
}
