import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve, dirname, join } from 'node:path'
import { artwork } from './art.mjs'
import { themes, palette, typeLayer, stampLayer } from './type.mjs'

const formats = {
  x: [3000, 1200],
  video: [1920, 1080],
  youtube: [1920, 1080],
  bilibili: [1920, 1080],
  wechat: [2700, 1150],
  rednote: [1242, 1656],
  square: [1600, 1600],
}
const sides = ['left', 'right', 'center', 'top', 'bottom']
function check(ok, msg) {
  if (!ok) throw Error(msg)
}
const list = (x, n) => Array.isArray(x) && x.length === n && x.every(Number.isFinite)
const text = (s) => typeof s === 'string' && s.trim() && s.length <= 200 && !/[\r\n]/.test(s)
const unit = (x) => x >= 0 && x <= 1
function layout(source, defaults) {
  const raw = JSON.parse(readFileSync(source, 'utf8'))
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'Layout must be an object')
  const wide = (raw.format ?? 'x') === 'x'
  const neon = !raw.style || raw.style === '673'
  const p = {
    style: '673',
    format: 'x',
    position: 'auto',
    protect: [],
    engine: 'auto',
    anchorX: wide ? 530 : 358.5,
    anchorY: wide ? 240 : 222,
    angle: neon ? -4 : 0,
    slant: neon ? -0.13 : 0,
    scale: wide ? 0.785 : 0.9,
    lead: '',
    highlight: '',
    highlightScale: 1,
    focus: [0.5, 0.5],
    ...defaults,
    ...raw,
  }
  check(
    Object.hasOwn(themes, p.style) && Object.hasOwn(formats, p.format),
    'Unknown style or format',
  )
  check(['native', 'auto', 'portable'].includes(p.engine), 'Invalid engine')
  check(['zh', 'en'].includes(p.language), 'Use language zh or en')
  check([...sides, 'auto'].includes(p.position), 'Unknown position')
  check(
    Array.isArray(p.headline) && [1, 2].includes(p.headline.length) && p.headline.every(text),
    'Provide 1 or 2 headline strings',
  )
  for (const key of [
    'topic',
    'version',
    'badge',
    'lead',
    'highlight',
    'signatureText',
    'background',
    'logo',
  ])
    if (p[key] !== undefined && p[key] !== '') check(text(p[key]), 'Invalid ' + key)
  if (p.details !== undefined)
    check(
      Array.isArray(p.details) &&
        p.details.length >= 1 &&
        p.details.length <= 4 &&
        p.details.every(text),
      'Use 1 to 4 details or omit the field',
    )
  if (p.logo) {
    p.logoBox ??= [0.78, 0.08, 0.1, 0.12]
    const r = p.logoBox
    check(
      list(r, 4) && r.every(unit) && r[2] * r[3] > 0 && r[0] + r[2] <= 1 && r[1] + r[3] <= 1,
      'Invalid logoBox',
    )
  }
  if (p.signature != null)
    check(list(p.signature, 2) && p.signatureText !== '', 'Invalid signature')
  if (p.accent !== undefined) check(/^#[\da-fA-F]{6}$/.test(p.accent), 'Use a six-digit hex accent')
  if (p.highlightColor !== undefined)
    check(typeof p.highlightColor === 'string' && /^#[\da-fA-F]{6}$/.test(p.highlightColor),
      'Use a six-digit hex highlightColor')
  check(Number.isFinite(p.highlightScale) && p.highlightScale >= 0.75 && p.highlightScale <= 1.25,
    'Use a highlightScale from 0.75 to 1.25')
  check(p.highlight || (p.highlightScale === 1 && p.highlightColor === undefined),
    'Set highlight before styling it')
  check(
    list([p.anchorX, p.anchorY, p.angle, p.slant, p.scale], 5) && p.scale > 0 && p.scale <= 4,
    'Invalid anchor, scale or tilt',
  )
  check(list(p.focus, 2) && p.focus.every(unit), 'Invalid focus')
  check(
    Array.isArray(p.protect) &&
      p.protect.every(
        (r) =>
          list(r, 4) &&
          r.every(unit) &&
          r[2] * r[3] > 0 &&
          r[0] + r[2] <= 1.00001 &&
          r[1] + r[3] <= 1.00001,
      ),
    'Protect rectangles use normalized x,y,width,height',
  )
  return p
}
function crowded(rect, protect) {
  const [x, y, w, h] = rect
  return protect.reduce(
    (sum, [a, b, c, d]) =>
      sum +
      Math.max(0, Math.min(x + w, a + c) - Math.max(x, a)) *
        Math.max(0, Math.min(y + h, b + d) - Math.max(y, b)),
    0,
  )
}
function placement(p, w, h) {
  if (p.position !== 'auto') return p.position
  const portrait = h > w
  const hints = {
    left: [0.08, 0.08, 0.55, 0.78],
    right: [0.37, 0.08, 0.55, 0.78],
    top: [0.1, 0.04, 0.8, 0.41],
    bottom: [0.1, 0.55, 0.8, 0.41],
    center: [0.21, 0.09, 0.58, 0.78],
  }
  const choices = portrait ? ['top', 'bottom'] : ['left', 'right', 'top', 'bottom', 'center']
  return choices.sort((a, b) => crowded(hints[a], p.protect) - crowded(hints[b], p.protect))[0]
}
function hasInk(c, x, y, w, h) {
  if (w < 1 || h < 1) return false
  const bytes = c.getImageData(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h)).data
  for (let i = 3; i < bytes.length; i += 4) if (bytes[i] > 75) return true
  return false
}
function edge(c, w, h) {
  return (
    hasInk(c, 0, 0, 2, h) ||
    hasInk(c, w - 2, 0, 2, h) ||
    hasInk(c, 0, 0, w, 2) ||
    hasInk(c, 0, h - 2, w, 2)
  )
}
// Fit the real ink into an open side when protected subjects take half the frame.
function fitSide(ctx, p, side, w, k, x) {
  if (p.position !== 'auto' || !p.protect.length || !['left', 'right'].includes(side))
    return { k, x }
  const pad = p.format === 'x' ? 0.12 : 0.055
  const start = side === 'right' ? Math.max(pad, ...p.protect.map(([a, , b]) => a + b + 0.02)) : pad
  const end = side === 'left' ? Math.min(1 - pad, ...p.protect.map(([a]) => a - 0.02)) : 1 - pad
  if (end - start < 0.3) return { k, x }
  const mask = ctx.getImageData(0, 0, 3000, 1200).data
  let lo = 3000,
    hi = 0
  for (let j = 3; j < mask.length; j += 4)
    if (mask[j] > 75) {
      const col = (j >> 2) % 3000
      lo = Math.min(lo, col)
      hi = Math.max(hi, col)
    }
  k = Math.min(k, (w * (end - start)) / (hi - lo + 1))
  x = Math.max(w * start - k * lo, Math.min(x, w * end - k * (hi + 1)))
  return { k, x }
}
async function drawType(p, style, w, h, side, warnings, source) {
  const out = createCanvas(w, h),
    c = out.getContext('2d')
  const keep = side === 'left' && p.format === 'x' && !p.protect.length
  const draft = { ...p }
  if (!keep) delete draft.signature
  const { image, engine } = await typeLayer(draft, style, warnings)
  const probe = createCanvas(3000, 1200).getContext('2d')
  probe.drawImage(image, 0, 0)
  check(hasInk(probe, 0, 0, 3000, 1200), 'Type is outside the canvas. Check the anchor.')
  if (edge(probe, 3000, 1200)) warnings.add('Type touches the master edge. Check clipping.')
  const stacked = ['top', 'bottom'].includes(side)
  let k = stacked ? Math.min((h * 0.53) / 1200, w / 2220) : w / 3000
  let x = stacked || side === 'center' ? w / 2 - 1100 * k : side === 'right' ? w - 2180 * k : 0
  ;({ k, x } = fitSide(probe, p, side, w, k, x))
  const y = side === 'top' ? h * 0.04 : side === 'bottom' ? h * 0.96 - 1200 * k : (h - 1200 * k) / 2
  // The artboard has already shifted English by 60. Only apply the scale difference.
  const dy = p.language === 'en' ? 0.05 * (h - 1200 * k) : 0
  c.drawImage(image, x, y - dy, 3000 * k, 1200 * k)
  if (!keep && p.signature) {
    const layer = stampLayer(p, style, warnings),
      s = Math.min(w / 3000, h / 1200)
    c.drawImage(layer, 0, h - 1200 * s, 3000 * s, 1200 * s)
  }
  if (p.logo) {
    const logo = await localImage(source, p.logo)
    const [left, top, bw, bh] = p.logoBox
    const factor = Math.min((w * bw) / logo.width, (h * bh) / logo.height)
    const lw = factor * logo.width,
      lh = factor * logo.height
    const lx = (left + bw / 2) * w - lw / 2,
      ly = (top + bh / 2) * h - lh / 2
    if (hasInk(c, lx, ly, lw, lh)) warnings.add('Logo box overlaps type. Move the logo or title.')
    c.drawImage(logo, lx, ly, lw, lh)
  }
  check(hasInk(c, 0, 0, w, h), 'Empty output')
  if (edge(c, w, h)) warnings.add('Type touches the output edge. Check clipping.')
  for (const [i, r] of p.protect.entries()) {
    if (hasInk(c, r[0] * w, r[1] * h, r[2] * w, r[3] * h))
      warnings.add('Type overlaps protected area ' + (i + 1))
  }
  return { out, engine }
}
async function localImage(source, file) {
  const path = resolve(dirname(source), file)
  const bytes = readFileSync(path)
  check(
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
      bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ||
      (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'),
    'Use a local PNG, JPEG or WebP',
  )
  return loadImage(bytes)
}
async function compose(p, style, side, w, h, source, type) {
  const canvas = createCanvas(w, h),
    c = canvas.getContext('2d')
  c.fillStyle = style.base
  c.fillRect(0, 0, w, h)
  if (p.background) {
    const bg = await localImage(source, p.background)
    const s = Math.max(w / bg.width, h / bg.height)
    c.drawImage(
      bg,
      (w - bg.width * s) * p.focus[0],
      (h - bg.height * s) * p.focus[1],
      bg.width * s,
      bg.height * s,
    )
    const axis = {
      left: [0, 0, w, 0],
      right: [w, 0, 0, 0],
      top: [0, 0, 0, h],
      bottom: [0, h, 0, 0],
      center: [0, 0, w, 0],
    }
    const shade = c.createLinearGradient(...axis[side])
    if (side === 'center') {
      shade.addColorStop(0, style.base + '55')
      shade.addColorStop(0.5, style.base + 'd9')
      shade.addColorStop(1, style.base + '55')
    } else {
      shade.addColorStop(0, style.base + 'e6')
      shade.addColorStop(0.44, style.base + '96')
      shade.addColorStop(0.78, style.base + '00')
    }
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
  } else c.drawImage(artwork(w, h, style, side), 0, 0)
  c.drawImage(type, 0, 0)
  return canvas
}
function proof(p, cover, type, warnings) {
  const { width: w, height: h } = cover,
    xCard = p.format === 'x'
  const crop = xCard ? (w - h * 2) / 2 : 0
  const out = createCanvas(736, Math.round((736 * h) / (w - 2 * crop))),
    c = out.getContext('2d')
  c.drawImage(cover, crop, 0, w - 2 * crop, h, 0, 0, out.width, out.height)
  if (xCard) {
    const t = type.getContext('2d')
    if (hasInk(t, 0, 0, crop, h) || hasInk(t, w - crop, 0, crop, h))
      warnings.add('X simulation crops type at the sides. Check the thumbnail.')
    const g = c.createLinearGradient(0, 228, 0, 368)
    g.addColorStop(0, '#03071800')
    g.addColorStop(1, '#030718d8')
    c.fillStyle = g
    c.fillRect(0, 228, 736, 140)
    c.fillStyle = '#070b1adb'
    c.beginPath()
    c.roundRect(20, 300, 170, 52, 12)
    c.fill()
    c.fillStyle = '#ffffff'
    c.font = '700 29px "Arial", "DejaVu Sans", sans-serif'
    c.fillText('X Article', 41, 336)
    const m = h / 368
    if (hasInk(t, crop + 20 * m, 300 * m, 170 * m, 52 * m))
      warnings.add('X Article badge overlaps type in the simulation.')
  }
  return out
}
export async function render(source, dir, defaults = {}) {
  check(source && dir, 'Provide a layout and a new output folder.')
  check(!existsSync(dir), 'Choose a new output directory. Existing files are preserved.')
  const p = layout(source, defaults),
    [w, h] = formats[p.format],
    style = palette(p)
  const side = placement(p, w, h),
    warnings = new Set()
  if (p.highlightScale > 1 && p.details?.length)
    warnings.add('Enlarged highlight. Check the gap above the detail line in the mobile preview.')
  const { out: type, engine } = await drawType(p, style, w, h, side, warnings, source)
  const cover = await compose(p, style, side, w, h, source, type)
  const preview = proof(p, cover, type, warnings)
  const report = {
    width: w,
    height: h,
    style: p.style,
    position: side,
    engine,
    languageOffsetY: p.language === 'en' ? -0.05 * h : 0,
    preview: p.format === 'x' ? 'X card simulation' : 'scaled proof',
    warnings: [...warnings],
  }
  const outputs = [
    ['type.png', type],
    ['cover.png', cover],
    ['preview.png', preview],
  ].map(([file, canvas]) => [file, canvas.toBuffer('image/png')])
  mkdirSync(dirname(resolve(dir)), { recursive: true })
  mkdirSync(dir)
  for (const [file, bytes] of outputs) writeFileSync(join(dir, file), bytes, { flag: 'wx' })
  writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  return report
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    check(process.argv.length === 4, 'Usage: node scripts/render.mjs layout.json NEW_FOLDER')
    console.log(JSON.stringify(await render(process.argv[2], process.argv[3])))
  } catch (err) {
    console.error(err.message)
    process.exitCode = 1
  }
}
