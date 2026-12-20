# -*- coding: utf-8 -*-
"""生成 app.ico（墨夜底 + 金边 + 楷体「清」+ 朱红小印「夜」）。仅构建时用，依赖 Pillow。"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'app.ico')


def pick_font(size, bold=False):
    cands = [
        r'C:\Windows\Fonts\STKAITI.TTF',
        r'C:\Windows\Fonts\simkai.ttf',
        r'C:\Windows\Fonts\simhei.ttf',
        r'C:\Windows\Fonts\msyhbd.ttc' if bold else r'C:\Windows\Fonts\msyh.ttc',
    ]
    for p in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_icon(out_path=OUT):
    S = 1024
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    r = int(S * 0.19)

    # 圆角底：纵向渐变（墨绿夜 → 略亮）
    bg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bg)
    for y in range(S):
        t = y / (S - 1)
        bd.line([(0, y), (S, y)], fill=(int(12 + 12 * t), int(26 + 15 * t), int(23 + 13 * t), 255))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=255)
    img.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(img)

    # 金色双线边
    pad = int(S * 0.055)
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=int(r * 0.82),
                        outline=(201, 162, 90, 255), width=int(S * 0.020))
    pad2 = int(S * 0.098)
    d.rounded_rectangle([pad2, pad2, S - pad2, S - pad2], radius=int(r * 0.66),
                        outline=(122, 98, 56, 190), width=max(2, int(S * 0.006)))

    # 中央「清」
    font = pick_font(int(S * 0.55))
    txt = '清'
    bb = d.textbbox((0, 0), txt, font=font)
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    x = (S - w) // 2 - bb[0]
    y = (S - h) // 2 - bb[1] - int(S * 0.015)
    d.text((x, y + int(S * 0.014)), txt, font=font, fill=(0, 0, 0, 170))
    d.text((x, y), txt, font=font, fill=(240, 207, 148, 255))

    # 右下朱红小印「夜」
    seal = int(S * 0.185)
    sx = S - pad2 - seal - int(S * 0.045)
    sy = S - pad2 - seal - int(S * 0.045)
    d.rounded_rectangle([sx, sy, sx + seal, sy + seal], radius=int(S * 0.028),
                        fill=(178, 62, 46, 255), outline=(236, 130, 104, 230), width=max(2, S // 150))
    f2 = pick_font(int(seal * 0.76))
    t2 = '夜'
    b2 = d.textbbox((0, 0), t2, font=f2)
    w2, h2 = b2[2] - b2[0], b2[3] - b2[1]
    d.text((sx + (seal - w2) // 2 - b2[0], sy + (seal - h2) // 2 - b2[1]), t2, font=f2, fill=(250, 236, 214, 255))

    base = img.resize((256, 256), Image.LANCZOS)
    base.save(out_path, format='ICO', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)])
    return out_path


if __name__ == '__main__':
    out = build_icon()
    print('icon ->', out, os.path.getsize(out), 'bytes')
    if len(sys.argv) > 1:
        Image.open(out).convert('RGBA').resize((256, 256), Image.LANCZOS).save(sys.argv[1])
        print('preview ->', sys.argv[1])
