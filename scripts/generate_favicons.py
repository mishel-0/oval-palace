#!/usr/bin/env python3
"""Generate dark-background favicons from the existing brand logo.

The logos are pale gold on transparency, so on Google's white SERP they
wash out to near-invisible. This crops the existing emblem (above the
wordmark, which is illegible at favicon sizes), centres it on the site's
own dark background colour, and writes the full icon set.
Usage: generate_favicons.py <logo.png> <bg_hex> <out_dir> <prefix>
  prefix '' -> favicon-16.png etc in out_dir; ico written as favicon.ico
"""
import sys, pathlib
from PIL import Image, ImageEnhance, ImageFilter

def emblem(logo: Image.Image) -> Image.Image:
    im = logo.convert("RGBA")
    w, h = im.size
    alpha = im.getchannel("A")
    # first near-empty row band after 40% height = gap above wordmark
    cut = h
    run = 0
    for y in range(int(h * 0.4), h):
        row = alpha.crop((0, y, w, y + 1))
        occupied = sum(1 for v in row.getdata() if v > 20)
        run = run + 1 if occupied <= max(1, w // 100) else 0
        if run >= max(2, h // 50):
            cut = y - run + 1
            break
    top = im.crop((0, 0, w, cut))
    bbox = top.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    return top.crop(bbox) if bbox else top

def master(logo_path: str, bg_hex: str, size: int = 1024) -> Image.Image:
    mark = emblem(Image.open(logo_path))
    bg = tuple(int(bg_hex[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    canvas = Image.new("RGBA", (size, size), bg)
    fit = int(size * 0.78)
    mark.thumbnail((fit, fit), Image.LANCZOS)
    if mark.width < fit and mark.height < fit:  # small source: upscale
        scale = min(fit / mark.width, fit / mark.height)
        mark = mark.resize((round(mark.width * scale), round(mark.height * scale)), Image.LANCZOS)
    mark = ImageEnhance.Color(mark).enhance(1.18)
    mark = ImageEnhance.Contrast(mark).enhance(1.06)
    mark = mark.filter(ImageFilter.UnsharpMask(radius=2, percent=90, threshold=2))
    canvas.alpha_composite(mark, ((size - mark.width) // 2, (size - mark.height) // 2))
    return canvas

def main() -> None:
    logo, bg, out_dir = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)
    m = master(logo, bg)
    names = {16: "favicon-16.png", 32: "favicon-32.png", 48: "favicon-48.png",
             180: "apple-touch-icon.png", 192: "icon-192.png", 512: "icon-512.png"}
    for px, name in names.items():
        m.resize((px, px), Image.LANCZOS).convert("RGB").save(out_dir / name, optimize=True)
        print("wrote", out_dir / name)
    m.convert("RGB").save(out_dir / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("wrote", out_dir / "favicon.ico")

if __name__ == "__main__":
    main()
