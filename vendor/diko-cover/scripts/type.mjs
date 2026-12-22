import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const themes = {
  673: ['#05091e', '#e0ff32', '#39efff', '#ffffff'],
  minimal: ['#f1f0eb', '#171a1f', '#015a58', '#272933'],
  cinematic: ['#100f17', '#ffdfae', '#e88646', '#fff3e7'],
  editorial: ['#f5eddf', '#201f1b', '#bc321a', '#201f1b'],
  tutorial: ['#071732', '#ffffff', '#55eeca', '#d1e7ff'],
  compare: ['#141126', '#ffd448', '#83f7ff', '#ffffff'],
}
export function palette(p) {
  const name = p.style,
    [base, primary, secondary, text] = themes[name]
  return { name, base, primary: p.accent || primary, secondary, text }
}

// The original macOS glyph paths are used for complete 673 layouts.
function nativeLayer(p) {
  const dir = mkdtempSync(join(tmpdir(), 'diko-type-'))
  try {
    const layout = join(dir, 'input.json'),
      out = join(dir, 'type.png')
    writeFileSync(layout, JSON.stringify(p))
    execFileSync(
      'swift',
      [fileURLToPath(new URL('cover_type.swift', import.meta.url)), layout, out],
      { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 },
    )
    return loadImage(readFileSync(out))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const families = GlobalFonts.families.map((f) => f.family)
function pick(...names) {
  return names.find((n) => families.includes(n))
}
const han = pick(
  'PingFang SC',
  'Hiragino Sans GB',
  'Noto Sans CJK SC',
  'Noto Sans SC',
  'Microsoft YaHei',
  'Source Han Sans SC',
  'SimHei',
  'WenQuanYi Zen Hei',
  'Arial Unicode MS',
)
const latin = pick(
  'Avenir Next',
  'Arial',
  'Liberation Sans',
  'DejaVu Sans',
  'Noto Sans',
  'Segoe UI',
)
const condensed = pick('Avenir Next Condensed', 'Arial Narrow', 'DejaVu Sans Condensed') || latin
const serif = pick('Georgia', 'Times New Roman', 'Liberation Serif', 'DejaVu Serif') || latin

// Flexible type for short covers, custom colors, and non-macOS systems.
// Coordinates use the same unshifted 3000 x 1200 artboard as the Swift renderer.
function portable(p, style, warnings, stampOnly = false) {
  const out = createCanvas(3000, 1200),
    c = out.getContext('2d')
  const { name, primary, secondary, text, base } = style
  const en = p.language === 'en',
    neon = name === '673',
    ink = '#090c1c'
  const book = ['editorial', 'cinematic'].includes(name)
  function bar(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(
    s,
    x,
    y,
    w,
    h,
    col,
    { weight = 900, stroke = 0, italic = false, heading = false } = {},
  ) {
    if (!s) return 0
    const chinese = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/u.test(s)
    if (chinese && !han) throw Error('Install Noto Sans CJK SC or a supported Chinese font.')
    const face = chinese ? han : heading && book ? serif : heading && en ? condensed : latin
    if (!face) throw Error('Install a supported Latin font such as DejaVu Sans.')
    c.font = (italic ? 'italic ' : '') + weight + ' 180px "' + face + '"'
    const m = c.measureText(s),
      tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
      th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    if (!(tw > 0 && th > 0)) throw Error('No visible glyphs: ' + s)
    const width = Math.min(w, ((h * tw) / th) * 1.12),
      height = Math.min(h, ((width * th) / tw) * 1.18)
    if (height < h * 0.68 && h >= 55) warnings.add('Shorten or reflow: ' + s)
    c.save()
    c.translate(x, y + (h - height) / 2)
    c.scale(width / tw, height / th)
    c.lineJoin = 'round'
    const args = [s, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent]
    if (stroke) {
      c.strokeStyle = ink
      c.lineWidth = (stroke * 2 * th) / height
      c.strokeText(...args)
    }
    c.fillStyle = col
    c.fillText(...args)
    if (chinese && weight >= 800) {
      c.strokeStyle = col
      c.lineWidth = 3.6
      c.strokeText(...args)
    }
    c.restore()
    return width
  }
  c.save()
  if (!stampOnly) {
    c.translate(p.anchorX, p.anchorY - (en ? 60 : 0))
    c.rotate((p.angle * Math.PI) / 180)
    c.transform(1, 0, p.slant, 1, 0, 0)
    c.scale(p.scale * 1.5, p.scale * 1.5)
    const topic = [p.topic, p.version].filter(Boolean).join(' ')
    if (topic) {
      let x = 0
      if (neon) {
        for (let i = 0; i < 3; i++) bar(i * 29, -34, 18, 81, primary)
        x = 107
      }
      if (name === 'editorial') bar(0, 73, 1090, 6, secondary)
      if (name === 'tutorial') {
        bar(0, -44, 11, 95, secondary)
        x = 38
      }
      if (name === 'minimal') bar(0, 64, 75, 6, secondary)
      x += label(topic, x, -45, 610, neon ? 94 : 78, text, { weight: 800 }) + 32
      if (p.badge) {
        bar(x, -32, 248, 62, neon ? primary : secondary)
        label(p.badge, x + 14, -20, 220, 38, base, { weight: 900 })
      }
    }
    const two = p.headline.length === 2,
      h = two ? 119 : 177
    let y = two ? 82 : 84
    for (const [i, line] of p.headline.entries()) {
      const w = two ? 1090 : 1075
      const color = i && name === 'compare' ? secondary : primary
      if (neon) label(line, 4, y + 11, w, h, '#142d86', { stroke: 12, heading: true })
      label(line, 0, y, w, h, color, {
        stroke: neon ? 9 : 0,
        heading: true,
        weight: book ? 700 : 900,
      })
      y += h + 25
    }
    y += two ? 5 : 6
    const subHeight = two ? 92 : 171
    const subWidth = p.highlight
      ? Math.min(760, (1090 * p.lead.length) / (p.lead.length + p.highlight.length))
      : 1100
    const sub = { stroke: neon ? 8 : 0, heading: true, weight: 800 }
    const x = p.lead ? label(p.lead, 0, y, subWidth, subHeight, text, sub) + 24 : 0
    if (p.highlight) {
      // Grow from the left edge and vertical center without reflowing the lead.
      c.save()
      if (p.highlightScale !== 1) {
        c.translate(x, y + subHeight / 2)
        c.scale(p.highlightScale, p.highlightScale)
        c.translate(-x, -y - subHeight / 2)
      }
      label(p.highlight, x, y, 1115 - x, subHeight, p.highlightColor ?? secondary, sub)
      c.restore()
    }
    if (p.details?.length) {
      if (neon) {
        c.beginPath()
        c.moveTo(-115, 500)
        c.lineTo(1165, 479)
        c.lineTo(227, 510)
        c.closePath()
        c.fillStyle = text
        c.fill()
        bar(-34, 514, 448, 5, secondary)
      } else bar(0, 510, name === 'cinematic' ? 120 : 1090, 4, secondary)
      const step = 1120 / p.details.length
      for (const [i, d] of p.details.entries()) {
        if (i) bar(step * i - 24, 541, 4, 40, secondary)
        label(d, step * i, 539, step - 45, 43, text, { stroke: neon ? 3 : 0, weight: 700 })
      }
    }
    c.restore()
  }
  if (p.signature) {
    c.save()
    c.translate(...p.signature)
    c.rotate((-4 * Math.PI) / 180)
    const width = label(p.signatureText ?? 'Diko', 0, 0, 320, 78, text, {
      italic: true,
      stroke: neon ? 6 : 0,
    })
    if (neon) {
      c.fillStyle = secondary
      c.beginPath()
      c.moveTo(-10, 101)
      c.lineTo(width + 15, 84)
      c.lineTo(width * 0.62, 95)
      c.lineTo(0, 108)
      c.fill()
    }
    c.restore()
  }
  return out
}

export async function typeLayer(p, style, warnings) {
  const classic =
    p.style === '673' &&
    !p.accent &&
    p.topic &&
    p.lead &&
    p.highlight &&
    p.headline.length === (p.language === 'en' ? 2 : 1) &&
    (!p.details || p.details.length === 3 || (p.language === 'zh' && p.details.length === 4))
  if (p.engine === 'native' && (!classic || process.platform !== 'darwin'))
    throw Error('Native requires macOS and a complete 673 layout. Try engine "auto".')
  if (classic && p.engine !== 'portable' && process.platform === 'darwin') {
    try {
      const nativeParams =
        p.language === 'en' && p.version ? { ...p, topic: p.topic + ' ' + p.version } : p
      const image = await nativeLayer(nativeParams)
      return { image, engine: 'native' }
    } catch (err) {
      if (p.engine === 'native') throw err
      warnings.add('macOS type unavailable. Used portable fonts. Check the proof.')
    }
  }
  return { image: portable(p, style, warnings), engine: 'portable' }
}

export const stampLayer = (p, style, warnings) => portable(p, style, warnings, true)
