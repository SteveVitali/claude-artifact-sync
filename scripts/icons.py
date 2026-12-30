#!/usr/bin/env python3
"""Draws extension/icons/*.png: two overlapping pages, one per account. Standard library only."""
import pathlib
import struct
import zlib


def rounded(x, y, x0, y0, x1, y1, r):
    if not (x0 <= x <= x1 and y0 <= y <= y1):
        return False
    cx, cy = min(max(x, x0 + r), x1 - r), min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def pixel(x, y):
    """Colour at a point of the 128 x 128 design"""
    if rounded(x, y, 46, 40, 112, 116, 9):
        for i, w in enumerate((46, 46, 28)):
            if 56 <= x <= 56 + w and 58 + i * 17 <= y <= 65 + i * 17:
                return (11, 107, 98, 255)
        return (255, 255, 255, 255) if rounded(x, y, 51, 45, 107, 111, 5) else (11, 107, 98, 255)
    if rounded(x, y, 40, 34, 118, 122, 13):
        return (0, 0, 0, 0)
    if rounded(x, y, 16, 12, 82, 88, 9):
        return (95, 208, 195, 255)
    return (0, 0, 0, 0)


def png(size, n=4):
    raw = b''
    for j in range(size):
        raw += b'\0'
        for i in range(size):
            px = [pixel((i + (a + .5) / n) * 128 / size, (j + (b + .5) / n) * 128 / size) for a in range(n) for b in range(n)]
            alpha = sum(p[3] for p in px)
            raw += bytes([sum(p[c] * p[3] for p in px) // alpha if alpha else 0 for c in range(3)] + [alpha // len(px)])

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>2I5B', size, size, 8, 6, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


for s in (16, 48, 128):
    (pathlib.Path(__file__).parent.parent / f'extension/icons/{s}.png').write_bytes(png(s))
