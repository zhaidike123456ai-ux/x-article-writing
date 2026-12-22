import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { compare } from '../scripts/compare.mjs'

const work = mkdtempSync(join(tmpdir(), 'diko-compare-'))
test.after(() => rmSync(work, { recursive: true, force: true }))
function png(w, h, color) {
  const canvas = createCanvas(w, h)
  const c = canvas.getContext('2d')
  c.fillStyle = color
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, w / 20, h)
  c.fillRect(w - w / 20, 0, w / 20, h)
  return canvas.toBuffer('image/png')
}
function version(name, left, right) {
  const dir = join(work, name)
  mkdirSync(dir)
  if (left) writeFileSync(join(dir, 'cover.png'), left)
  if (right) writeFileSync(join(dir, 'preview.png'), right)
  return dir
}
const cover = png(250, 100, '#ff0000'), preview = png(200, 100, '#00ff00')
const first = version('version = 1', cover, preview)
const second = version('version 2', png(500, 200, '#0000ff'), png(100, 50, '#ff00ff'))
const pair = ['Z=' + first, 'A=' + second]

test('CLI lays out both originals in argument order, with spaces and equals signs in paths', async () => {
  const output = join(work, 'new folder', '对比 1.png')
  const cli = fileURLToPath(new URL('../scripts/compare.mjs', import.meta.url))
  const status = JSON.parse(
    execFileSync(process.execPath, [cli, output, ...pair], { encoding: 'utf8' }),
  )
  assert.deepEqual(status.labels, ['Z', 'A'])
  const image = await loadImage(readFileSync(output))
  assert.deepEqual([image.width, image.height], [2160, 1414])
  const c = createCanvas(image.width, image.height).getContext('2d')
  c.drawImage(image, 0, 0)
  const pixel = (x, y) => [...c.getImageData(x, y, 1, 1).data]
  for (const [top, left, right] of [
    [348, [255, 0, 0, 255], [0, 255, 0, 255]],
    [912, [0, 0, 255, 255], [255, 0, 255, 255]],
  ]) {
    for (const y of [top + 2, top + 445]) {
      assert.deepEqual(pixel(614, y), left)
      assert.deepEqual(pixel(1658, y), right)
      for (const x of [56, 1171, 1212, 2103]) assert.deepEqual(pixel(x, y), [255, 255, 255, 255])
    }
  }
  assert.deepEqual(readFileSync(join(first, 'cover.png')), cover)
  assert.deepEqual(readFileSync(join(first, 'preview.png')), preview)
})

test('six versions fit, existing boards and source files cannot be overwritten', async () => {
  const more = ['B', 'C', 'D', 'E'].map((id) => id + '=' + version(id, cover, preview))
  const output = join(work, 'six.png')
  const result = await compare(output, [...pair, ...more])
  assert.deepEqual(result, { width: 2160, height: 3670, labels: ['Z', 'A', 'B', 'C', 'D', 'E'] })
  const original = readFileSync(output)
  await assert.rejects(compare(output, pair), /new output/)
  assert.deepEqual(readFileSync(output), original)
  await assert.rejects(compare(join(first, 'cover.png'), pair), /new output/)
  assert.deepEqual(readFileSync(join(first, 'cover.png')), cover)
})

test('invalid counts, IDs, directories and extensions fail without an output', async () => {
  const output = join(work, 'invalid.png')
  for (const args of [[pair[0]], Array(7).fill(pair[0])])
    await assert.rejects(compare(output, args), /2 to 6/)
  const badIds = ['', '  ', 'X\nY', 'X\r', '\u200b', 'X'.repeat(25)]
  for (const bad of ['Z', 'Z=', 'Z=  ', ...badIds.map((id) => id + '=' + first)])
    await assert.rejects(compare(output, [bad, pair[1]]), /ID/)
  await assert.rejects(compare(output, [pair[0], ' Z =' + second]), /Duplicate ID/)
  await assert.rejects(compare(output, [pair[0], 'B=' + first + '/.']), /Duplicate directory/)
  await assert.rejects(compare(output + '.jpg', pair), /\.png/)
  assert.ok(!existsSync(output) && !existsSync(output + '.jpg'))
})

test('missing, corrupt, oversized or incompatible images leave no partial output', async () => {
  const output = join(work, 'missing', 'board.png')
  const huge = Buffer.from(cover)
  huge.writeUInt32BE(10000, 16)
  huge.writeUInt32BE(4000, 20)
  for (const [id, left, right, error] of [
    ['missing-left', null, preview, /cover\.png/],
    ['missing-right', cover, null, /preview\.png/],
    ['corrupt', cover, Buffer.from('invalid data'), /Invalid PNG/],
    ['oversized', huge, preview, /oversized/],
    ['bad-left', preview, preview, /aspect ratio/],
    ['bad-right', cover, cover, /aspect ratio/],
  ]) {
    await assert.rejects(compare(output, [pair[0], 'B=' + version(id, left, right)]), error)
    assert.ok(!existsSync(join(work, 'missing')))
  }
})
