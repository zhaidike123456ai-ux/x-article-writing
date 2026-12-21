import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { render } from '../scripts/render.mjs'

const work = mkdtempSync(join(tmpdir(), 'diko-cover-test-'))
test.after(() => rmSync(work, { recursive: true, force: true }))
const layout = (id, p) => {
  const f = join(work, id + '.json')
  writeFileSync(
    f,
    JSON.stringify({ language: 'en', headline: ['FOCUS'], engine: 'portable', ...p }),
  )
  return f
}
async function read(id, file = 'type') {
  const im = await loadImage(readFileSync(join(work, id, file + '.png')))
  const c = createCanvas(im.width, im.height).getContext('2d')
  c.drawImage(im, 0, 0)
  return c
}
const ink = (c, ...rect) => c.getImageData(...rect).data.some((a, i) => i % 4 === 3 && a > 100)

test('X defaults, real transparent layer, simulated crop and no overwrite', async () => {
  const f = layout('plain', {})
  const out = join(work, 'plain')
  const r = await render(f, out)
  assert.deepEqual([r.width, r.height, r.style, r.languageOffsetY], [3000, 1200, '673', -60])
  const t = await read('plain'),
    cover = await read('plain', 'cover'),
    proof = await read('plain', 'preview')
  assert.equal(proof.canvas.width / proof.canvas.height, 2)
  assert.ok(ink(t, 0, 0, 1600, 780))
  assert.ok(!ink(t, 2300, 810, 450, 300))
  assert.ok(ink(cover, 0, 0, 1, 1))
  await assert.rejects(render(f, out), /new output/)
})
test('automatic layout avoids protected left subject, also with local background', async () => {
  const f = layout('auto', { background: 'plain/cover.png', protect: [[0, 0, 0.5, 1]] })
  const r = await render(f, join(work, 'auto'))
  assert.equal(r.position, 'right')
  assert.ok(!ink(await read('auto'), 0, 0, 1500, 1200))
  assert.equal(r.warnings.length, 0)
})
test('actual title moves 60 pixels once and independent signature does not move', async () => {
  const top = []
  const stamps = []
  for (const language of ['zh', 'en']) {
    const f = layout(language, {
      language,
      topic: 'ABC',
      signature: [2390, 920],
      signatureText: 'TEST',
    })
    await render(f, join(work, language))
    const c = await read(language)
    const row = c.getImageData(0, 0, 1600, 400).data.findIndex((v, i) => i % 4 === 3 && v > 100)
    top.push(Math.floor(row / 6400))
    assert.ok(ink(c, 2300, 830, 440, 250))
    stamps.push(c.getImageData(2300, 830, 440, 250).data)
  }
  assert.equal(top[0] - top[1], 60)
  assert.deepEqual(stamps[0], stamps[1])
})
test('forced clipping, label and protected text produce diagnostics', async () => {
  const f = layout('blocked', {
    position: 'left',
    signature: [430, 1010],
    signatureText: 'TEST',
    protect: [[0, 0, 1, 1]],
  })
  const r = await render(f, join(work, 'blocked'))
  assert.ok(r.warnings.some((s) => s.includes('badge')))
  assert.ok(r.warnings.some((s) => s.includes('protected')))
})
test('shape errors fail before output and invalid sources stay local', async () => {
  for (const bad of [
    { headline: [] },
    { protect: [[0, 0, 2, 1]] },
    { background: 'https://example.invalid/x.png' },
    { style: 'typo' },
  ]) {
    const out = join(work, 'bad')
    await assert.rejects(render(layout('bad', bad), out))
    assert.ok(!existsSync(out))
  }
})
test('portrait and logo, with alternate style', async () => {
  const f = layout('portrait', {
    style: 'tutorial',
    format: 'rednote',
    logo: 'plain/cover.png',
    logoBox: [0.7, 0.8, 0.2, 0.1],
  })
  const r = await render(f, join(work, 'portrait'))
  assert.deepEqual([r.width, r.height, r.position], [1242, 1656, 'top'])
  assert.ok(ink(await read('portrait'), 870, 1325, 248, 165))
})
