#!/usr/bin/env python3
"""Generate FitTrack icon assets.

The mark is deliberately a sibling of PaceForge's: the same lightning bolt
geometry (taken from PaceForge's own icon so the two never drift apart) in
FitTrack's aurora palette, with a progress ring that hints at tracking.

Outputs (all in assets/):
  icon.png              1024x1024  app icon, full bleed dark background
  adaptive-icon.png     1024x1024  Android foreground, glyph in the safe zone
  favicon.png              64x64   web favicon, bolt only (no ring, it muddles)
  splash.png         1242x2436     splash screen, centred mark
  notification-icon.png    96x96   white silhouette for push notifications

Usage: python3 scripts/generate-icons.py
Requires: pillow
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASSETS = os.path.join(ROOT, "assets")
PACEFORGE_ICON = os.path.join(os.path.dirname(ROOT), "paceforge", "assets", "icon.png")

# Aurora palette, matching src/theme/palettes.js
BG = (11, 11, 20)
VIOLET = (168, 85, 247)
CYAN = (34, 211, 238)
WHITE = (245, 243, 255)

SS = 4  # supersampling factor


def bolt_mask(size, fill=1.0):
    """Alpha mask of PaceForge's bolt, normalised and centred on a size canvas.

    PaceForge's icon is fully opaque (dark background, orange bolt), so the mask
    is derived from the red-blue channel difference, which also keeps the
    anti-aliased edges smooth. `fill` is the fraction of the canvas the bolt
    occupies on its longest side.
    """
    source = Image.open(PACEFORGE_ICON).convert("RGB")
    r_ch, _, b_ch = source.split()
    # orange (#FF6B35) vs background (#0A0E13): R-B is ~202 vs ~-9
    mask = Image.new("L", source.size)
    mask.putdata([
        max(0, min(255, int((rv - bv) * 255 / 150)))
        for rv, bv in zip(r_ch.getdata(), b_ch.getdata())
    ])

    bbox = mask.getbbox()
    bolt = mask.crop(bbox)

    # Fit inside the canvas keeping the aspect ratio.
    target = int(size * fill)
    ratio = min(target / bolt.width, target / bolt.height)
    new_size = (max(1, int(bolt.width * ratio)), max(1, int(bolt.height * ratio)))
    bolt = bolt.resize(new_size, Image.LANCZOS)

    canvas = Image.new("L", (size, size), 0)
    canvas.paste(bolt, ((size - new_size[0]) // 2, (size - new_size[1]) // 2))
    return canvas


def gradient(size):
    """Diagonal violet -> cyan gradient, weighted towards violet."""
    grad = Image.new("RGB", (size, size))
    px = grad.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size - 2)
            t = t ** 0.75
            px[x, y] = (
                int(VIOLET[0] + (CYAN[0] - VIOLET[0]) * t),
                int(VIOLET[1] + (CYAN[1] - VIOLET[1]) * t),
                int(VIOLET[2] + (CYAN[2] - VIOLET[2]) * t),
            )
    return grad


def glyph(size, with_ring=True):
    """RGBA glyph: gradient bolt plus an optional progress ring."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    if with_ring:
        ring = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(ring)
        inset = int(size * 0.185)
        stroke = max(2, int(size * 0.028))
        box = [inset, inset, size - inset, size - inset]
        # Track
        draw.arc(box, 0, 360, fill=(255, 255, 255, 34), width=stroke)
        # Accent segment, a little over a third of the circle, with round caps.
        start, end = -95, 45
        draw.arc(box, start, end, fill=CYAN + (255,), width=stroke)
        radius = (size - 2 * inset) / 2
        for angle in (start, end):
            rad = math.radians(angle)
            cx = size / 2 + radius * math.cos(rad)
            cy = size / 2 + radius * math.sin(rad)
            draw.ellipse([cx - stroke / 2, cy - stroke / 2,
                          cx + stroke / 2, cy + stroke / 2], fill=CYAN + (255,))
        layer = Image.alpha_composite(layer, ring.filter(ImageFilter.GaussianBlur(size * 0.0012)))

    bolt = bolt_mask(int(size * (0.50 if with_ring else 0.92)))
    pad = (size - bolt.width) // 2
    bolt_canvas = Image.new("L", (size, size), 0)
    bolt_canvas.paste(bolt, (pad, pad))

    colored = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    colored.paste(gradient(size), (0, 0), bolt_canvas)
    return Image.alpha_composite(layer, colored)


def background(size):
    """Dark background with a soft violet glow behind the mark."""
    bg = Image.new("RGB", (size, size), BG)
    glow = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(glow)
    radius = int(size * 0.42)
    cx = cy = size // 2
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.09))
    tint = Image.new("RGB", (size, size), VIOLET)
    return Image.composite(tint, bg, glow.point(lambda v: int(v * 0.55)))


def save(image, name):
    path = os.path.join(ASSETS, name)
    image.save(path, "PNG", optimize=True)
    print(f"  {name}: {image.size[0]}x{image.size[1]}")


def tile(size):
    """The rounded dark tile with the bolt: the favicon / touch icon mark."""
    canvas = size * SS
    base = background(canvas).convert("RGBA")
    rounded = Image.new("L", (canvas, canvas), 0)
    ImageDraw.Draw(rounded).rounded_rectangle(
        [0, 0, canvas - 1, canvas - 1], radius=int(canvas * 0.22), fill=255)
    base.putalpha(rounded)

    bolt = bolt_mask(int(canvas * 0.68))
    mask = Image.new("L", (canvas, canvas), 0)
    mask.paste(bolt, ((canvas - bolt.width) // 2, (canvas - bolt.height) // 2))
    colored = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    colored.paste(gradient(canvas), (0, 0), mask)

    return Image.alpha_composite(base, colored).resize((size, size), Image.LANCZOS)


def save_web_icons():
    """Write the browser icons into public/, which Expo copies verbatim.

    A favicon in `public/` wins over the one Expo derives from app.json, and
    Expo's own ICO only contains 16/32/48 px: too small for pinned tabs, bookmarks
    and high-DPI screens. This ICO carries up to 256 px and the PNGs cover the
    iOS home screen and Android/PWA installs.
    """
    public_dir = os.path.join(ROOT, "public")
    os.makedirs(public_dir, exist_ok=True)

    # One master render, downscaled by Pillow for every size.
    master = tile(256)
    ico_path = os.path.join(public_dir, "favicon.ico")
    master.save(ico_path, format="ICO",
                sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print(f"  public/favicon.ico: 16-256 px ({os.path.getsize(ico_path)} bytes)")

    for size, name in (
        (180, "apple-touch-icon.png"),   # iOS home screen, auto-detected
        (192, "icon-192.png"),           # Android / PWA
        (512, "icon-512.png"),           # PWA splash / store listings
    ):
        image = master.resize((size, size), Image.LANCZOS)
        path = os.path.join(public_dir, name)
        image.save(path, "PNG", optimize=True)
        print(f"  public/{name}: {size}x{size}")

    # Modern browsers accept a PNG icon declared in the document; keeping it in
    # public/ means it is served at /favicon.png as well.
    png_path = os.path.join(public_dir, "favicon.png")
    master.resize((64, 64), Image.LANCZOS).save(png_path, "PNG", optimize=True)
    print("  public/favicon.png: 64x64")


def main():
    if not os.path.exists(PACEFORGE_ICON):
        raise SystemExit(f"PaceForge icon not found at {PACEFORGE_ICON}")

    print("Generating FitTrack icons")

    # App icon: full bleed so iOS applies its own mask.
    size = 1024 * SS
    icon = background(size)
    icon = Image.alpha_composite(icon.convert("RGBA"), glyph(size))
    save(icon.resize((1024, 1024), Image.LANCZOS).convert("RGB"), "icon.png")

    # Android adaptive foreground: transparent, glyph inside the 66% safe zone.
    safe = int(1024 * SS * 0.66)
    fg = Image.new("RGBA", (1024 * SS, 1024 * SS), (0, 0, 0, 0))
    small = glyph(safe)
    offset = (fg.width - safe) // 2
    fg.alpha_composite(small, (offset, offset))
    save(fg.resize((1024, 1024), Image.LANCZOS), "adaptive-icon.png")

    # Favicon: dark rounded tile so the mark reads on light and dark tabs.
    save(tile(196), "favicon.png")

    # Splash: centred mark on the app background.
    splash = Image.new("RGB", (1242 * 2, 2436 * 2), BG)
    mark = glyph(int(1242 * 2 * 0.52))
    splash.paste(mark, ((splash.width - mark.width) // 2, (splash.height - mark.height) // 2), mark)
    save(splash.resize((1242, 2436), Image.LANCZOS), "splash.png")

    # Notification icon: white silhouette, Android tints it.
    notif_size = 96 * SS
    notif = Image.new("RGBA", (notif_size, notif_size), (0, 0, 0, 0))
    small_mask = bolt_mask(int(notif_size * 0.86))
    mask = Image.new("L", (notif_size, notif_size), 0)
    mask.paste(small_mask, ((notif_size - small_mask.width) // 2,
                            (notif_size - small_mask.height) // 2))
    white = Image.new("RGBA", (notif_size, notif_size), WHITE + (255,))
    notif.paste(white, (0, 0), mask)
    save(notif.resize((96, 96), Image.LANCZOS), "notification-icon.png")

    # Browser assets live in public/ so Expo copies them into the build.
    save_web_icons()


if __name__ == "__main__":
    main()
