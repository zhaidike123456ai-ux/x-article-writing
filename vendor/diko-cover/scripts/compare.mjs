import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const width = 2160, margin = 54, header = 232, row = 564, imageHeight = 448
const columns = [
  { file: 'cover.png', x: margin, w: 1120 },
  { file: 'preview.png', x: width - margin - 896, w: 896 },
]
const fonts = new Set(GlobalFonts.families.map((f) => f.family))
const han = [
  'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Noto Sans SC', 'Microsoft YaHei',
  'Source Han Sans SC', 'SimHei', 'WenQuanYi Zen Hei', 'Arial Unicode MS',
].find((name) => fonts.has(name))
const latin = ['Avenir Next', 'Arial', 'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Segoe UI']
  .find((name) => fonts.has(name))

function candidates(args) {
  const labels = new Set(), directories = new Set()
  return args.map((arg) => {
    const split = arg.indexOf('=')
    const raw = arg.slice(0, split)
    const label = raw.trim().normalize()
    const path = arg.slice(split + 1)
    if (split < 1 || !path.trim()) throw Error('Use ID=DIR for each version.')
    if (!label || [...label].length > 24 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(raw))
      throw Error('Use a visible, single-line ID of 1 to 24 characters.')
    if (labels.has(label)) throw Error('Duplicate ID ' + label)
    labels.add(label)
    const dir = realpathSync(path)
    if (directories.has(dir)) throw Error('Duplicate directory for ' + label)
    directories.add(dir)
    return { label, dir }
  })
}

// Check the local PNG dimensions before asking the decoder to allocate an image.
async function source(dir, { file, w }) {
  const path = join(dir, file)
  const info = statSync(path)
  if (!info.isFile() || info.size > 64 * 1024 * 1024)
    throw Error('Expected a local PNG up to 64 MiB at ' + path)
  const data = readFileSync(path)
  if (data.length < 33 || data.toString('hex', 0, 16) !== '89504e470d0a1a0a0000000d49484452')
    throw Error('Invalid PNG at ' + path)
  const x = data.readUInt32BE(16), y = data.readUInt32BE(20)
  if (!x || !y || x * y > 16_777_216) throw Error('Invalid or oversized PNG at ' + path)
  if (x * imageHeight !== y * w) throw Error('Incompatible X aspect ratio at ' + path)
  const image = await loadImage(data)
  if (image.width !== x || image.height !== y) throw Error('Unexpected dimensions at ' + path)
  return image
}

export async function compare(output, args = []) {
  if (!output || args.length < 2 || args.length > 6)
    throw Error('Use 2 to 6 versions. Run node scripts/compare.mjs NEW.png ID=DIR ID=DIR ...')
  if (extname(output).toLowerCase() !== '.png') throw Error('Choose a new .png file.')
  if (existsSync(output)) throw Error('Choose a new output file. Existing files are preserved.')
  const versions = candidates(args)
  const height = header + row * versions.length + margin
  const board = createCanvas(width, height), c = board.getContext('2d')
  c.imageSmoothingQuality = 'high'
  const base = '#0f131c', lime = '#dfff4f', white = '#f7f9ff', gray = '#c3cddb'
  function bar(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function text(s, x, y, size, color, align = 'left') {
    const face = /\p{Script=Han}/u.test(s) ? han : latin || han
    if (!face) throw Error('Install a matching font such as Noto Sans CJK SC or DejaVu Sans.')
    c.font = '700 ' + size + 'px "' + face + '"'
    c.fillStyle = color
    c.textAlign = align
    const m = c.measureText(s)
    if (m.width > width - 2 * margin - 64 || m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= 0)
      throw Error('Use a shorter ID with visible glyphs.')
    c.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
    return m.width
  }
  bar(0, 0, width, height, base)
  bar(margin, 45, 12, 70, lime)
  text(han ? '封面对比' : 'Cover comparison', margin + 40, 80, 76, white)
  text(han ? '仅供选稿 · 非上传稿' : 'For review only', width - margin, 80, 46, lime, 'right')
  bar(margin, 147, width - 2 * margin, 2, '#384150')
  text(han ? '完整封面' : 'Full cover', columns[0].x, 211, 52, gray)
  text(han ? '手机裁切模拟' : 'Mobile crop simulation', columns[1].x, 211, 52, gray)
  for (const [i, { label, dir }] of versions.entries()) {
    const top = header + i * row
    bar(margin, top + 38, 8, 48, lime)
    const end = margin + 30 + text(label, margin + 30, top + 62, 52, white)
    bar(end + 32, top + 62, width - margin - end - 32, 2, '#384150')
    for (const col of columns) {
      const image = await source(dir, col)
      c.drawImage(image, col.x, top + row - imageHeight, col.w, imageHeight)
    }
  }
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, board.toBuffer('image/png'), { flag: 'wx' })
  return { width, height, labels: versions.map((v) => v.label) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await compare(process.argv[2], process.argv.slice(3))))
  } catch (err) {
    console.error(err.message)
    process.exitCode = 1
  }
}
