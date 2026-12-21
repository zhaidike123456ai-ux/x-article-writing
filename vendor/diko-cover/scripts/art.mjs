// Original abstract illustration for the sample. No remote assets or fonts.
import { createCanvas } from '@napi-rs/canvas'

export function artwork(w, h, style, side) {
  const canvas = createCanvas(w, h),
    c = canvas.getContext('2d')
  c.fillStyle = style.base
  c.fillRect(0, 0, w, h)
  const flip = side === 'right'
  if (flip) {
    c.translate(w, 0)
    c.scale(-1, 1)
  }
  const x = w * (side === 'top' || side === 'bottom' ? 0.5 : 0.78)
  const y = h * (side === 'top' ? 0.71 : side === 'bottom' ? 0.29 : 0.47)
  const scale = Math.min(h / 1200, w / 2500) * 0.86
  c.translate(x, y)
  c.scale(scale, scale)
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  glow(-340, -150, 1160, style.secondary + '46')
  glow(425, 390, 960, style.primary + '2c')
  if (style.name !== '673') return canvas
  glow(170, 90, 1050, '#202ed0ed')
  glow(340, -150, 660, '#ba38ee8e')
  glow(-205, 200, 570, '#009affe7')
  c.save()
  c.transform(1, -0.13, -0.08, 1, 0, 0)
  for (let i = -42; i < 29; i++) {
    for (let j = -20; j < 22; j++) {
      if ((i * 73 + j * 37) % 7 === 0) continue
      c.fillStyle = (i + j) % 4 === 0 ? '#6e9bfa27' : '#729afe0f'
      c.fillRect(i * 66, j * 66, 3, 3)
    }
  }
  c.restore()
  for (const r of [730, 880, 1140]) {
    c.beginPath()
    c.ellipse(0, 40, r, r * 0.48, -0.47, 0, 2 * Math.PI)
    c.strokeStyle = '#88d6ff56'
    c.lineWidth = 2
    c.stroke()
  }
  // Three sheets of glass, seen from above.
  function panel(d, color, edge) {
    c.save()
    c.translate(0, d)
    c.transform(0.88, -0.39, 0.68, 0.45, 0, 0)
    const outline = () => {
      c.beginPath()
      c.roundRect(-330, -330, 660, 660, 68)
    }
    c.save()
    c.translate(-14, 18)
    outline()
    c.fillStyle = '#080f4e'
    c.fill()
    c.shadowColor = edge
    c.shadowBlur = 55
    c.strokeStyle = edge
    c.lineWidth = 10
    c.stroke()
    c.restore()
    const g = c.createLinearGradient(-330, -270, 260, 310)
    for (const [offset, ink] of color) g.addColorStop(offset, ink)
    outline()
    c.fillStyle = g
    c.fill()
    c.strokeStyle = '#f2ffffff'
    c.lineWidth = 4
    c.stroke()
    c.clip()
    c.beginPath()
    c.roundRect(-304, -304, 608, 608, 49)
    c.lineWidth = 2
    c.strokeStyle = '#ffffff85'
    c.stroke()
    const shine = c.createLinearGradient(-330, -120, 230, -90)
    ;['#ffffff00', '#ffffff27', '#ffffff00', '#ffffff00', '#ffffff1c'].forEach((a, i) =>
      shine.addColorStop(i / 4, a),
    )
    c.fillStyle = shine
    c.fillRect(-330, -330, 660, 660)
    c.restore()
  }
  panel(
    230,
    [
      [0, '#1d84ff'],
      [0.5, '#240a7d'],
      [1, '#c11ce4'],
    ],
    '#b940ff',
  )
  panel(
    12,
    [
      [0, '#a7fffd'],
      [0.47, '#1c85f8d9'],
      [1, '#3542fabf'],
    ],
    '#03eaff',
  )
  panel(
    -209,
    [
      [0, '#ffffff'],
      [0.13, '#4bfff8'],
      [0.63, '#1082ffed'],
      [1, '#3332d8df'],
    ],
    '#48eeff',
  )
  function spark(x, y, r, color) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.moveTo(0, -r)
    for (let t = 0; t < 4; t++) {
      c.bezierCurveTo(r * 0.07, -r * 0.13, r * 0.11, -r * 0.05, r * 0.85, 0)
      c.rotate(Math.PI / 2)
    }
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.restore()
  }
  c.save()
  c.translate(0, -210)
  c.transform(0.88, -0.39, 0.68, 0.45, 0, 0)
  spark(-20, 25, 237, '#ffffff')
  spark(142, -145, 80, '#e0ff32')
  c.restore()
  for (const [a, b, r] of [
    [-536, -300, 37],
    [478, 292, 44],
    [515, -330, 17],
    [-370, 442, 24],
  ]) {
    glow(a, b, r * 3, '#90ebff97')
    spark(a, b, r, '#ffffff')
  }
  return canvas
}
