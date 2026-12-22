// macOS. Render an editable layout's text layer only. Supply the subject and background separately.
import AppKit
import Foundation

enum Language: String, Decodable { case zh, en }
struct Layout: Decodable {
  let language: Language
  // Anchor on a 3000 x 1200 artboard BEFORE the language adjustment.
  let anchorX, anchorY, scale, angle, slant: CGFloat
  let topic: String
  let version, badge: String?
  let headline: [String]
  let lead, highlight: String
  let highlightScale: CGFloat?
  let highlightColor: String?
  let details: [String]?
  let signature: [CGFloat]?
  let signatureText: String?
}
func stop(_ message: String) -> Never {
  FileHandle.standardError.write(Data((message + "\n").utf8))
  exit(1)
}
let args = CommandLine.arguments
guard args.count == 3, args[2].lowercased().hasSuffix(".png") else {
  stop("swift cover_type.swift <layout.json> <new-layer.png>")
}
let output = URL(fileURLWithPath: args[2])
let p: Layout
do {
  p = try JSONDecoder().decode(Layout.self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
} catch { stop(String(describing: error)) }
guard p.scale > 0, p.headline.count == (p.language == .zh ? 1 : 2),
  p.details.map({ $0.count == 3 || (p.language == .zh && $0.count == 4) }) ?? true,
  p.signature.map({ $0.count == 2 }) ?? true
else { stop("Check headline, details, signature, and scale against the sample for this language.") }
typealias D = CGFloat
typealias Col = NSColor
let ink = "090C1C"
let white = "FFFFFF"
let cyan = "39EFFF"
let zoom = p.highlightScale ?? 1
let color = p.highlightColor ?? ("#" + cyan)
guard (0.75...1.25).contains(zoom),
  color.range(of: "^#[0-9A-Fa-f]{6}$", options: .regularExpression) != nil, color.count == 7
else { stop("Use highlightScale from 0.75 to 1.25 and highlightColor in #RRGGBB.") }
let highlightInk = String(color.dropFirst())
let acid = "E0FF32"
let ch = "PingFangSC-Semibold"
let bold = "AvenirNext-Heavy"
let boldIt = "AvenirNext-HeavyItalic"
let titleFont = "AvenirNextCondensed-Heavy"
func col(_ h: String, _ a: D = 1) -> Col {
  let n = Int(h, radix: 16)!
  return Col(
    srgbRed: D(n >> 16) / 255, green: D((n >> 8) & 255) / 255, blue: D(n & 255) / 255, alpha: a)
}
var cx: CGContext { NSGraphicsContext.current!.cgContext }
func rect(_ x: D, _ y: D, _ w: D, _ h: D, _ c: String, _ a: D = 1) {
  cx.setFillColor(col(c, a).cgColor)
  cx.fill(CGRect(x: x, y: y, width: w, height: h))
}
func shape(_ pts: [D]) {
  cx.beginPath()
  cx.move(to: .init(x: pts[0], y: pts[1]))
  for i in stride(from: 2, to: pts.count, by: 2) { cx.addLine(to: .init(x: pts[i], y: pts[i + 1])) }
  cx.closePath()
}
func poly(_ pts: [D], _ c: String, _ a: D = 1) {
  shape(pts)
  cx.setFillColor(col(c, a).cgColor)
  cx.fillPath()
}
func group(_ x: D, _ y: D, _ angle: D = 0, _ shear: D = 0, _ fn: () -> Void) {
  cx.saveGState()
  cx.translateBy(x: x, y: y)
  cx.rotate(by: angle * D.pi / 180)
  cx.concatenate(CGAffineTransform(a: 1, b: 0, c: shear, d: 1, tx: 0, ty: 0))
  fn()
  cx.restoreGState()
}
func txt(
  _ s: String, _ x: D, _ y: D, _ w: D, _ h: D, _ font: String, _ c: String, _ stroke: D = 0,
  _ kern: D = 0, _ outer: String? = nil, _ out: D = 0
) {
  guard !s.isEmpty else { return }
  guard let f = NSFont(name: font, size: 180) else { stop("Font unavailable: " + font) }
  let at = NSAttributedString(string: s, attributes: [.font: f, .kern: kern])
  let line = CTLineCreateWithAttributedString(at)
  let path = CGMutablePath()
  for r in CTLineGetGlyphRuns(line) as! [CTRun] {
    let k = CTRunGetGlyphCount(r)
    var gl = [CGGlyph](repeating: 0, count: k)
    var ps = [CGPoint](repeating: .zero, count: k)
    CTRunGetGlyphs(r, CFRangeMake(0, k), &gl)
    CTRunGetPositions(r, CFRangeMake(0, k), &ps)
    let ff = (CTRunGetAttributes(r) as NSDictionary)[kCTFontAttributeName] as! CTFont
    for i in 0..<k {
      if let p = CTFontCreatePathForGlyph(ff, gl[i], nil) {
        path.addPath(p, transform: CGAffineTransform(translationX: ps[i].x, y: ps[i].y))
      }
    }
  }
  let b = path.boundingBoxOfPath
  guard !b.isEmpty else { stop("Missing visible glyphs for " + s) }
  cx.saveGState()
  cx.translateBy(x: x, y: y + h)
  cx.scaleBy(x: w / b.width, y: -h / b.height)
  cx.translateBy(x: -b.minX, y: -b.minY)
  cx.setLineJoin(.round)
  if let o = outer {
    cx.addPath(path)
    cx.setStrokeColor(col(o).cgColor)
    cx.setLineWidth(2 * out * b.height / h)
    cx.strokePath()
  }
  cx.addPath(path)
  cx.setFillColor(col(c).cgColor)
  cx.setStrokeColor(col(c).cgColor)
  cx.setLineWidth(stroke * b.height / h)
  cx.drawPath(using: stroke == 0 ? .fill : .fillStroke)
  cx.restoreGState()
}
func artwork() {
  // 673 uses a 2000 x 800 drawing grid at 1.5x. Move the group in page space, before tilt and scale.
  let lift: CGFloat = p.language == .en ? 60 : 0
  group(p.anchorX / 1.5, (p.anchorY - lift) / 1.5, p.angle, p.slant) {
    cx.scaleBy(x: p.scale, y: p.scale)
    for i in 0..<3 {
      let x = D(i * 29)
      poly([x, -34, x + 18, -34, x + 18, 47, x, 47], acid)
    }
    if p.language == .zh {
      txt(p.topic, 107, -47, 203, 98, ch, white, 4)
      txt(p.version ?? "", 331, -43, 214, 92, bold, white)
      if p.badge?.isEmpty == false {
        rect(568, -27, 247, 58, acid)
        txt(p.badge ?? "", 586, -15, 211, 34, bold, ink, 0, 7)
      }
      txt(p.headline[0], 4, 95, 942, 177, ch, "142D86", 8, 4, ink, 13)
      txt(p.headline[0], 0, 84, 942, 177, ch, acid, 8, 4, ink, 10)
      txt(p.lead, 0, 293, 646, 178, ch, white, 7, 4, ink, 9)
      txt(p.highlight, 666, 293 + 89 * (1 - zoom), 446 * zoom, 178 * zoom, ch, highlightInk, 7, 4, ink, 9)
    } else {
      txt(p.topic, 105, -45, 485, 94, bold, white, 0, 1)
      if p.badge?.isEmpty == false {
        rect(619, -30, 281, 66, acid)
        txt(p.badge ?? "", 637, -15, 245, 36, bold, ink, 0, 6)
      }
      txt(p.headline[0], 4, 95, 868, 113, titleFont, "142D86", 2, 1, ink, 10)
      txt(p.headline[0], 0, 86, 868, 113, titleFont, acid, 2, 1, ink, 8)
      txt(p.headline[1], 4, 237, 1070, 111, titleFont, "142D86", 2, 0, ink, 10)
      txt(p.headline[1], 0, 228, 1070, 111, titleFont, acid, 2, 0, ink, 8)
      txt(p.lead, 0, 376, 360, 93, titleFont, white, 1, 1, ink, 6)
      txt(p.highlight, 385, 376 + 46.5 * (1 - zoom), 735 * zoom, 93 * zoom, titleFont, highlightInk, 1, 1, ink, 6)
    }
    if let d = p.details {
      group(0, -30) {
        poly([-120, 530, 1170, 508, 225, 539], white)
        poly([-40, 541, 610, 533, -5, 551], cyan)
        if p.language == .zh {
          group(244, -72) {
            cx.scaleBy(x: 1.12, y: 1.12)
            txt(d[0], 4, 568, 233, 44, ch, white, 1.7)
            rect(267, 570, 5, 38, cyan)
            txt(d[1], 304, 568, 241, 44, ch, white, 1.5, 6)
            rect(574, 570, 5, 38, cyan)
            txt(d[2], 611, 568, d.count == 4 ? 94 : 223, 44, ch, white, 1.5, 6, ink, 3)
            txt(d.count == 4 ? d[3] : "", 722, 568, 112, 43, bold, white, 0, 0, ink, 3)
          }
        } else {
          txt(d[0], 61, 563, 320, 43, titleFont, white, 0, 2, ink, 4)
          rect(413, 566, 5, 38, cyan)
          txt(d[1], 450, 563, 282, 43, titleFont, white, 0, 1, ink, 4)
          rect(763, 566, 5, 38, cyan)
          txt(d[2], 802, 563, 366, 43, titleFont, white, 0, 1, ink, 4)
        }
      }
    }
  }
  // The signature is independent of the title. Omit it when already present.
  if let pos = p.signature {
    group(pos[0] / 1.5, pos[1] / 1.5, -4) {
      txt(p.signatureText ?? "Diko", 0, 0, 137, 52, boldIt, white, 0, 0, ink, 4)
      poly([-9, 65, 57, 56, 147, 58, 90, 61, -2, 70], cyan)
      poly([51, 69, 131, 63, 108, 67], white)
    }
  }
}
guard
  let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: 3000, pixelsHigh: 1200, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
  let gc = NSGraphicsContext(bitmapImageRep: rep)
else { stop("Cannot create canvas") }
NSGraphicsContext.current = gc
cx.clear(CGRect(x: 0, y: 0, width: 3000, height: 1200))
cx.translateBy(x: 0, y: 1200)
cx.scaleBy(x: 1.5, y: -1.5)
artwork()
gc.flushGraphics()
guard let data = rep.representation(using: .png, properties: [:]) else { stop("Cannot encode PNG") }
do { try data.write(to: output, options: .withoutOverwriting) } catch {
  stop(String(describing: error))
}
