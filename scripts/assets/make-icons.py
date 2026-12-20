# Kullanım: python3 scripts/assets/make-icons.py .   (Pillow gerekir)
"""Uygulama ikonlarını (assets/images) altın kalkan logosundan üretir."""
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

img = os.path.join(root, "assets/images")
# Ana ikon (1024): tam dolu altın zemin; Android/iOS kendi köşe yuvarlamasını uygular.
full = Image.new("RGBA", (1024, 1024), GOLD); full.alpha_composite(shield(1024, 0.62, DARK, (0, 0, 0, 0)))
save(full, f"{img}/icon.png")
# Android uyarlanabilir ikon: ön plan güvenli alanda (%66 içinde), arka plan altın, tek renk sürüm.
save(shield(1024, 0.42, DARK, (0, 0, 0, 0)), f"{img}/android-icon-foreground.png")
save(Image.new("RGBA", (1024, 1024), GOLD), f"{img}/android-icon-background.png")
save(shield(1024, 0.42, (255, 255, 255, 255), (0, 0, 0, 0)), f"{img}/android-icon-monochrome.png")
# Açılış ekranı: koyu zemin üstünde altın kalkan.
save(shield(512, 0.9, GOLD, (0, 0, 0, 0)), f"{img}/splash-icon.png")
save(rounded(64), f"{img}/favicon.png")
print("ok")
