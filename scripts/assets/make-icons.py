# Kullanım: python3 scripts/assets/make-icons.py .   (Pillow gerekir)
"""Logo'dan web (PWA) ve Android ikonlarını üretir. Kalkan şekli logo.tsx'teki SVG path ile aynı."""
import os, sys
from PIL import Image, ImageDraw

root = sys.argv[1]
GOLD = (240, 180, 60, 255)
DARK = (26, 18, 3, 255)
BG = (11, 13, 18, 255)

# SVG path: "M12 2 4 5v6c0 5 3.4 9.6 8 11 4.6-1.4 8-6 8-11V5l-8-3Zm0 4.2 4 1.5V11c0 3-1.8 5.8-4 6.9-2.2-1.1-4-3.9-4-6.9V7.7l4-1.5Z"
def cubic(p0, p1, p2, p3, n=24):
    return [tuple((1-t)**3*p0[i] + 3*(1-t)**2*t*p1[i] + 3*(1-t)*t**2*p2[i] + t**3*p3[i] for i in range(2)) for t in [k/n for k in range(1, n+1)]]

outer = [(12, 2), (4, 5), (4, 11)]
outer += cubic((4, 11), (4, 16), (7.4, 20.6), (12, 22))
outer += cubic((12, 22), (16.6, 20.6), (20, 16), (20, 11))
outer += [(20, 5), (12, 2)]
inner = [(12, 6.2), (16, 7.7), (16, 11)]
inner += cubic((16, 11), (16, 14), (14.2, 16.8), (12, 17.9))
inner += cubic((12, 17.9), (9.8, 16.8), (8, 14), (8, 11))
inner += [(8, 7.7), (12, 6.2)]

def shield(size, scale, color, bg_fill):
    """size: tuval; scale: kalkanın tuvale oranı (24 birimlik kutu)."""
    ss = 4  # süper örnekleme → kenar yumuşatma
    S = size * ss
    img = Image.new("RGBA", (S, S), bg_fill)
    d = ImageDraw.Draw(img)
    box = S * scale
    off = (S - box) / 2
    tr = lambda pts: [(off + x / 24 * box, off + y / 24 * box) for x, y in pts]
    d.polygon(tr(outer), fill=color)
    d.polygon(tr(inner), fill=bg_fill if bg_fill[3] else (0, 0, 0, 0))
    return img.resize((size, size), Image.LANCZOS)

def rounded(size, radius_ratio=0.22, scale=0.62):
    ss = 4; S = size * ss
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(base).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * radius_ratio), fill=GOLD)
    base = base.resize((size, size), Image.LANCZOS)
    mark = shield(size, scale, DARK, (0, 0, 0, 0))
    base.alpha_composite(mark)
    return base

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)

web = os.path.join(root, "src/app")
save(rounded(512), os.path.join(root, "public/icons/icon-512.png"))
save(rounded(192), os.path.join(root, "public/icons/icon-192.png"))
# maskable: tam dolu altın zemin, kalkan güvenli bölgede (%80 içinde)
m = Image.new("RGBA", (512, 512), GOLD); m.alpha_composite(shield(512, 0.5, DARK, (0, 0, 0, 0)))
save(m, os.path.join(root, "public/icons/maskable-512.png"))
save(rounded(180, 0.0, 0.6).convert("RGB") if False else Image.alpha_composite(Image.new("RGBA", (180, 180), GOLD), shield(180, 0.6, DARK, (0, 0, 0, 0))), os.path.join(web, "apple-icon.png"))
save(rounded(64), os.path.join(web, "icon.png"))

# Android: eski tip launcher (rounded) + uyarlanabilir ön plan (108dp, güvenli alan 66dp)
res = os.path.join(root, "android/app/src/main/res")
for name, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    save(rounded(px), f"{res}/mipmap-{name}/ic_launcher.png")
    fg = px * 108 // 48
    save(shield(fg, 0.5, DARK, (0, 0, 0, 0)), f"{res}/mipmap-{name}/ic_launcher_foreground.png")
    save(shield(px * 2, 0.5, GOLD, (0, 0, 0, 0)), f"{res}/drawable-{name}/splash.png")
print("ok")
