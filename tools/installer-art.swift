// Run from the repository root with swift tools/installer-art.swift on macOS.
// Both installers ship the rendered artwork, so packaging needs no graphics tools.
import AppKit
import ImageIO

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let build = root.appendingPathComponent("app/build")
let scenes = ["cars", "towers", "mosaic", "arches"].map {
    NSImage(contentsOf: root.appendingPathComponent("docs/backgrounds/\($0).webp"))!
}
// Reference coordinates from the sprite renderer (origin at the top left).
let layout: [(String, Int, Int, Int, Int)] = [
    ("legL", 153, 494, 66, 87), ("legR", 270, 494, 66, 87),
    ("body", 117, 135, 243, 390),
    ("armL_low", 129, 442, 33, 65), ("armR_low", 320, 442, 33, 65),
    ("armL_up", 107, 385, 72, 75), ("armR_up", 303, 385, 72, 75),
]
let parts: [(NSImage, NSRect)] = layout.map { name, x, y, w, h in
    (NSImage(contentsOf: root.appendingPathComponent("app/assets/sprites/\(name).png"))!,
     NSRect(x: x + 373, y: 639 - y - h, width: w, height: h))
}
let width = 780, height = 560
let bounds = NSRect(x: 0, y: 0, width: width, height: height)

func render(divisor: Int = 1, _ draw: () -> Void) -> NSBitmapImageRep {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: width / divisor, pixelsHigh: height / divisor,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: width / divisor * 4, bitsPerPixel: 32)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    NSGraphicsContext.current!.cgContext.scaleBy(x: 1 / CGFloat(divisor), y: 1 / CGFloat(divisor))
    draw()
    NSGraphicsContext.restoreGraphicsState()
    return bitmap
}

func backdrop(_ image: NSImage, opacity: CGFloat = 1) {
    let w = bounds.height * image.size.width / image.size.height
    image.draw(in: NSRect(x: (bounds.width - w) / 2, y: 0, width: w, height: bounds.height),
               from: .zero, operation: .sourceOver, fraction: opacity)
}

func lettering() {
    let ink = NSColor(red: 0.035, green: 0.04, blue: 0.09, alpha: 1)
    let gold = NSColor(red: 1, green: 0.77, blue: 0.32, alpha: 1)
    NSGradient(colors: [ink, ink.withAlphaComponent(0.65), ink.withAlphaComponent(0)])!
        .draw(in: bounds, angle: 90)
    NSGraphicsContext.current?.imageInterpolation = .none
    for (image, rect) in parts { image.draw(in: rect) }
    for (word, size, y, color) in [("Чекушка", 94.0, 144.0, NSColor.white), ("Меллстрой", 79.0, 61.0, gold)] {
        let font = NSFont.systemFont(ofSize: size, weight: .black)
        (word as NSString).draw(at: NSPoint(x: 32, y: y), withAttributes: [
            .font: font, .foregroundColor: color, .kern: -3
        ])
    }
}

let gif = NSMutableData()
let animation = CGImageDestinationCreateWithData(gif, "com.compuserve.gif" as CFString, 0, nil)!
CGImageDestinationSetProperties(animation, [kCGImagePropertyGIFDictionary:
    [kCGImagePropertyGIFLoopCount: 0]] as CFDictionary)
let steps = 8
for i in scenes.indices {
    for frame in 0..<steps {
        let image = render(divisor: 2) {
            backdrop(scenes[i])
            let t = CGFloat(frame) / CGFloat(steps)
            backdrop(scenes[(i + 1) % scenes.count], opacity: t * t * (3 - 2 * t))
            lettering()
        }
        let delay = frame == 0 ? 2.7 : 0.08
        CGImageDestinationAddImage(animation, image.cgImage!, [kCGImagePropertyGIFDictionary:
            [kCGImagePropertyGIFDelayTime: delay]] as CFDictionary)
    }
}
precondition(CGImageDestinationFinalize(animation))

// A flat RTFD keeps the animation inside the package without external URLs.
let rtf = #"{\rtf1\ansi\qc\sb300{\NeXTGraphic promo.gif \width7800 \height5600 }}"#
let welcome = FileWrapper(directoryWithFileWrappers: [
    "TXT.rtf": FileWrapper(regularFileWithContents: Data(rtf.utf8)),
    "promo.gif": FileWrapper(regularFileWithContents: gif as Data),
])
try welcome.serializedRepresentation!.write(to: build.appendingPathComponent("welcome.rtfd"))

// The one-click NSIS splash takes a single bitmap.
let poster = render {
    for i in scenes.indices {
        NSGraphicsContext.saveGraphicsState()
        let x = CGFloat(i) * bounds.width / 4
        let slice = NSBezierPath()
        slice.move(to: NSPoint(x: x - 60, y: 0))
        slice.line(to: NSPoint(x: x + 135, y: 0))
        slice.line(to: NSPoint(x: x + 255, y: bounds.height))
        slice.line(to: NSPoint(x: x + 60, y: bounds.height))
        slice.close()
        if i > 0 { slice.addClip() }
        backdrop(scenes[i])
        NSGraphicsContext.restoreGraphicsState()
    }
    lettering()
}
try poster.representation(using: .bmp, properties: [:])!.write(to: build.appendingPathComponent("splash.bmp"))
