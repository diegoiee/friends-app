#!/usr/bin/env python3
"""Generate PWA icons (no external deps — pure stdlib zlib/struct).

Draws a vertical indigo→purple gradient square with a white "two friends"
glyph, supersampled 4x for smooth edges. Run from repo root:

    python3 tools/gen_icons.py
"""
import math
import struct
import zlib
import os

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "icons")

# Gradient endpoints (top -> bottom)
TOP = (99, 102, 241)     # indigo-500
BOT = (139, 92, 246)     # violet-500
WHITE = (255, 255, 255)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def in_disc(px, py, cx, cy, r):
    return (px - cx) ** 2 + (py - cy) ** 2 <= r * r


def person_alpha(u, v, head_c, head_r, body_c, body_r):
    """Return True if point (u,v) in unit space is inside this person glyph."""
    if in_disc(u, v, head_c[0], head_c[1], head_r):
        return True
    # Shoulders: lower half of a wide disc, clipped to v above its center.
    if v >= body_c[1] and in_disc(u, v, body_c[0], body_c[1], body_r):
        return True
    return False


def render(size, ss=4):
    """Render an icon of `size`x`size`, supersampled by `ss`."""
    S = size * ss
    px = bytearray(S * S * 4)

    # Two people in unit coords [0,1]. Back person up-left, front down-right.
    back = dict(head_c=(0.38, 0.40), head_r=0.135,
                body_c=(0.38, 0.78), body_r=0.30)
    front = dict(head_c=(0.62, 0.46), head_r=0.135,
                 body_c=(0.62, 0.84), body_r=0.30)
    ring = 0.022  # white separation ring around the front person

    for y in range(S):
        v = y / (S - 1)
        bg = lerp(TOP, BOT, v)
        for x in range(S):
            u = x / (S - 1)
            r, g, b = bg

            front_in = person_alpha(u, v, **front)
            back_in = person_alpha(u, v, **back)

            # Carve a thin gradient ring between front person and back person
            near_front = (
                person_alpha(u, v, front["head_c"], front["head_r"] + ring,
                             front["body_c"], front["body_r"] + ring)
            )
            if front_in:
                r, g, b = WHITE
            elif back_in and not near_front:
                r, g, b = WHITE
            # else background

            o = (y * S + x) * 4
            px[o] = r
            px[o + 1] = g
            px[o + 2] = b
            px[o + 3] = 255

    # Downsample ss x ss box filter -> size
    out = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            tr = tg = tb = ta = 0
            for dy in range(ss):
                for dx in range(ss):
                    o = ((y * ss + dy) * S + (x * ss + dx)) * 4
                    tr += px[o]; tg += px[o + 1]; tb += px[o + 2]; ta += px[o + 3]
            n = ss * ss
            oo = (y * size + x) * 4
            out[oo] = tr // n
            out[oo + 1] = tg // n
            out[oo + 2] = tb // n
            out[oo + 3] = ta // n
    return bytes(out)


def write_png(path, size, rgba):
    def chunk(typ, data):
        c = typ + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw.append(0)  # no filter
        raw += rgba[y * stride:(y + 1) * stride]

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for size in (32, 180, 192, 512):
        rgba = render(size)
        path = os.path.join(OUT_DIR, f"icon-{size}.png")
        write_png(path, size, rgba)
        print("wrote", os.path.relpath(path))


if __name__ == "__main__":
    main()
