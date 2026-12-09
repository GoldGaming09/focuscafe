"""Describe a screenshot numerically and as a coarse ASCII luminance map."""
import sys

from PIL import Image

CHARS = " .:-=+*#%@"


def main():
    path = sys.argv[1]
    cols = int(sys.argv[2]) if len(sys.argv) > 2 else 60
    im = Image.open(path).convert("RGB")
    w, h = im.size
    rows = max(1, int(cols * h / w * 0.5))
    small = im.resize((cols, rows))

    print(f"{path}  {w}x{h}")
    lum = []
    for y in range(rows):
        line = []
        for x in range(cols):
            r, g, b = small.getpixel((x, y))
            v = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
            line.append(CHARS[min(len(CHARS) - 1, int(v * len(CHARS)))])
            lum.append(v)
        print("".join(line))
    print(f"mean luminance {sum(lum)/len(lum):.3f}  min {min(lum):.3f}  max {max(lum):.3f}")

    # dominant colors (quantised)
    q = im.resize((160, 100)).quantize(colors=8)
    pal = q.getpalette()
    counts = sorted(q.getcolors(), reverse=True)
    print("dominant colours:")
    for count, idx in counts[:6]:
        r, g, b = pal[idx * 3 : idx * 3 + 3]
        print(f"  #{r:02x}{g:02x}{b:02x}  {count/16000*100:5.1f}%")

    # brightest / darkest regions (thirds)
    for name, box in {
        "top-left": (0, 0, w // 2, h // 2),
        "top-right": (w // 2, 0, w, h // 2),
        "bottom-left": (0, h // 2, w // 2, h),
        "bottom-right": (w // 2, h // 2, w, h),
        "centre": (w // 4, h // 4, 3 * w // 4, 3 * h // 4),
    }.items():
        reg = im.crop(box).resize((16, 16))
        px = list(reg.getdata())
        m = sum((0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) for p in px) / len(px) / 255
        print(f"  {name:14s} {m:.3f}")


if __name__ == "__main__":
    main()
