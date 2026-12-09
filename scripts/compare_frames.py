import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw


def load_rgb(path):
    return Image.open(path).convert("RGB")


def psnr(a, b):
    x = np.asarray(a, dtype=np.float32)
    y = np.asarray(b, dtype=np.float32)
    mse = float(np.mean((x - y) ** 2))
    if mse <= 0:
        return 99.0
    return 10.0 * np.log10((255.0 * 255.0) / mse)


def main():
    if len(sys.argv) < 3:
        print("uso: compare_frames.py <original.jpg> <render.png> [saida.jpg]")
        raise SystemExit(2)

    a = load_rgb(sys.argv[1])
    b = load_rgb(sys.argv[2])
    if a.size != b.size:
        b = b.resize(a.size, Image.LANCZOS)

    score = psnr(a, b)
    diff = ImageChops.difference(a, b)
    diff_arr = np.asarray(diff, dtype=np.float32)
    mean_diff = float(diff_arr.mean())
    max_diff = float(diff_arr.max())

    out_path = Path(sys.argv[3]) if len(sys.argv) > 3 else Path("comparacao.jpg")
    w, h = a.size
    sheet = Image.new("RGB", (w * 2, h + 60), (10, 12, 18))
    sheet.paste(a, (0, 60))
    sheet.paste(b, (w, 60))
    d = ImageDraw.Draw(sheet)
    d.text((16, 20), f"original  |  PSNR {score:.2f} dB  |  diff medio {mean_diff:.2f}  |  max {max_diff:.0f}", fill=(230, 235, 245))
    sheet.save(out_path, quality=92)

    print(f"PSNR {score:.2f} dB")
    print(f"diff medio {mean_diff:.3f} | diff max {max_diff:.0f}")
    print(f"salvo em {out_path}")


if __name__ == "__main__":
    main()
