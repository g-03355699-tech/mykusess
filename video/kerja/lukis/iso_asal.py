"""Lukisan isometrik gaya tangan: garis dakwat sedikit bergetar di atas warna rata, dihasilkan sebagai SVG."""
import base64
import math
import random
from pathlib import Path

from shapely.geometry import MultiPoint

C, S = math.cos(math.radians(30)), 0.5
INK = "#2b2d5b"


def shade(color, k):
    """k < 1 gelapkan, k > 1 cerahkan."""
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    if k <= 1:
        r, g, b = (v * k for v in (r, g, b))
    else:
        r, g, b = (v + (255 - v) * (k - 1) for v in (r, g, b))
    return "#%02x%02x%02x" % tuple(int(max(0, min(255, v))) for v in (r, g, b))


def escape(text):
    return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class Drawing:
    """view 'R': sudut dekat x+ y+.  view 'L': sudut dekat x- y+."""

    def __init__(self, view="R", scale=6.0, origin=(0, 0), seed=7):
        self.view, self.k, self.o = view, scale, origin
        self.rng = random.Random(seed)
        self.items, self.over, self.under = [], [], []
        self.box2 = [1e9, 1e9, -1e9, -1e9]
        self.weight = 1.7

    # ------------------------------------------------ unjuran
    def p(self, x, y, z=0):
        if self.view == "R":
            u, v = (x - y) * C, (x + y) * S - z
        else:
            u, v = (x + y) * C, (y - x) * S - z
        q = self.o[0] + u * self.k, self.o[1] + v * self.k
        self.grow(q)
        return q

    def grow(self, q, pad=0):
        b = self.box2
        b[0], b[1] = min(b[0], q[0] - pad), min(b[1], q[1] - pad)
        b[2], b[3] = max(b[2], q[0] + pad), max(b[3], q[1] + pad)

    # ------------------------------------------------ garis tangan
    def wobble(self, points, closed=False, amount=0.55):
        pts = list(points) + ([points[0]] if closed else [])
        out = []
        f1, f2 = self.rng.uniform(0, 6.3), self.rng.uniform(0, 6.3)
        run = 0
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            length = math.hypot(x1 - x0, y1 - y0) or 1e-6
            nx, ny = -(y1 - y0) / length, (x1 - x0) / length
            n = max(1, min(40, int(length / 13)))
            limit = min(amount, length * 0.05)
            for j in range(n if i < len(pts) - 2 or closed else n + 1):
                t = j / n
                d = run + t * length
                a = limit * (math.sin(d / 17 + f1) + 0.6 * math.sin(d / 7.3 + f2)) if 0 < j < n else limit * self.rng.uniform(-.7, .7)
                out.append((x0 + (x1 - x0) * t + nx * a, y0 + (y1 - y0) * t + ny * a))
            run += length
        return out

    @staticmethod
    def path(points, closed=False):
        return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points) + ("Z" if closed else "")

    def ink(self, points, closed=False, width=None, color=INK, sketch=True, amount=0.55, dash=None):
        width = width or self.weight
        extra = f' stroke-dasharray="{dash}"' if dash else ""
        s = (f'<path d="{self.path(self.wobble(points, closed, amount), closed)}" fill="none" stroke="{color}" '
             f'stroke-width="{width:.2f}" stroke-linecap="round" stroke-linejoin="round"{extra}/>')
        if sketch and not dash:
            # garis kedua yang nipis dan terlajak di bucu, seperti lakaran pen
            loop = list(points) + ([points[0]] if closed else [])
            if len(loop) <= 9:
                for (x0, y0), (x1, y1) in zip(loop, loop[1:]):
                    n = math.hypot(x1 - x0, y1 - y0)
                    if n < 6:
                        continue
                    e = min(3.2, n * .05) * self.rng.uniform(.3, 1.2) / n
                    a, b = (x0 - (x1 - x0) * e, y0 - (y1 - y0) * e), (x1 + (x1 - x0) * e, y1 + (y1 - y0) * e)
                    s += (f'<path d="{self.path(self.wobble([a, b], False, amount * 1.8))}" fill="none" stroke="{color}" '
                          f'stroke-width="{width * .5:.2f}" stroke-opacity=".6" stroke-linecap="round"/>')
            else:
                s += (f'<path d="{self.path(self.wobble(points, closed, amount * 1.9), closed)}" fill="none" stroke="{color}" '
                      f'stroke-width="{width * .45:.2f}" stroke-opacity=".5" stroke-linecap="round"/>')
        return s

    def fill(self, points, color, shift=0.6, opacity=1):
        dx, dy = self.rng.uniform(-shift, shift), self.rng.uniform(-shift, shift)
        extra = f' fill-opacity="{opacity}"' if opacity < 1 else ""
        return f'<path d="{self.path([(x + dx, y + dy) for x, y in points], True)}" fill="{color}"{extra}/>'

    def face(self, points3, color, width=None, hatch=0, outline=True):
        q = [self.p(*a) for a in points3]
        s = self.fill(q, color)
        if hatch:
            s += self.hatch(q, hatch)
        return s + (self.ink(q, True, width) if outline else "")

    def hatch(self, q, gap, color=INK, opacity=.22):
        """arsir condong di dalam poligon"""
        from shapely.geometry import LineString, Polygon
        poly = Polygon(q).buffer(-1.2)
        if poly.is_empty:
            return ""
        x0, y0, x1, y1 = poly.bounds
        s = ""
        h = y1 - y0
        x = x0 - h
        while x < x1:
            x += gap * self.rng.uniform(.8, 1.2)
            cut = poly.intersection(LineString([(x, y1), (x + h * .8, y0)]))
            for g in getattr(cut, "geoms", [cut]):
                if g.length > 4:
                    a, b = g.coords[0], g.coords[-1]
                    s += (f'<path d="{self.path(self.wobble([a, b], False, .5))}" fill="none" stroke="{color}" '
                          f'stroke-width="{self.weight * .42:.2f}" stroke-opacity="{opacity}" stroke-linecap="round"/>')
        return s

    # ------------------------------------------------ bentuk
    def add(self, bounds, svg):
        self.items.append((bounds, svg))

    def box(self, x0, y0, z0, x1, y1, z1, color, hatch=0, width=None, decor="", top=None, side=None):
        """decor: SVG tambahan, atau fungsi yang memulangkannya"""
        side = side or color
        s = ""
        if self.view == "R":
            s += self.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], shade(side, .72), width, hatch)
        else:
            s += self.face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], shade(side, .72), width, hatch)
        s += self.face([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], shade(side, .87), width)
        s += self.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], top or color, width)
        s += decor() if callable(decor) else decor
        self.add((x0, y0, z0, x1, y1, z1), s)

    def extrude(self, ring, vector, color, cap=None, width=None, decor=""):
        """ring: titik 3D sebuah hujung; hujung satu lagi = ring + vector (hujung dekat)."""
        far = [self.p(*a) for a in ring]
        near3 = [tuple(a + b for a, b in zip(q, vector)) for q in ring]
        near = [self.p(*a) for a in near3]
        hull = list(MultiPoint(far + near).convex_hull.exterior.coords)[:-1]
        s = self.fill(hull, color) + self.ink(hull, True, width)
        s += self.fill(near, cap or shade(color, 1.35)) + self.ink(near, True, width)
        s += decor() if callable(decor) else decor
        every = ring + near3
        self.add(tuple(min(a[i] for a in every) for i in range(3)) + tuple(max(a[i] for a in every) for i in range(3)), s)

    @staticmethod
    def ring(cx, cy, cz, r, axis="z", n=36, squash=1):
        out = []
        for i in range(n):
            a = 2 * math.pi * i / n
            u, v = r * math.cos(a), r * math.sin(a) * squash
            out.append({"z": (cx + u, cy + v, cz), "x": (cx, cy + u, cz + v), "y": (cx + u, cy, cz + v)}[axis])
        return out

    def cyl(self, cx, cy, z0, r, h, color, cap=None, width=None, decor=""):
        self.extrude(self.ring(cx, cy, z0, r), (0, 0, h), color, cap, width, decor)

    # ------------------------------------------------ teks dan imej pada satah
    def plane(self, x, y, z, face="top", turn=0):
        """matriks SVG untuk satah: unit = mm"""
        o = self.p(x, y, z)
        if face == "top":
            ax, ay = (1, 0, 0), (0, 1, 0)
            if turn == 90:
                ax, ay = (0, 1, 0), (-1, 0, 0)
            if turn == -90:
                ax, ay = (0, -1, 0), (1, 0, 0)
            if turn == 180:
                ax, ay = (-1, 0, 0), (0, -1, 0)
        elif face == "front":
            ax, ay = (1, 0, 0), (0, 0, -1)
        else:
            ax, ay = ((0, -1, 0) if self.view == "R" else (0, 1, 0)), (0, 0, -1)
        keep = list(self.box2)
        a, b = self.p(x + ax[0], y + ax[1], z + ax[2]), self.p(x + ay[0], y + ay[1], z + ay[2])
        self.box2 = keep
        return f"matrix({a[0] - o[0]:.4f} {a[1] - o[1]:.4f} {b[0] - o[0]:.4f} {b[1] - o[1]:.4f} {o[0]:.2f} {o[1]:.2f})"

    def text3(self, x, y, z, text, size, color="#ffffff", face="top", turn=0, anchor="middle", weight=600, font="Fredoka"):
        return (f'<text transform="{self.plane(x, y, z, face, turn)}" font-family="{font}" font-weight="{weight}" '
                f'font-size="{size}" fill="{color}" text-anchor="{anchor}">{escape(text)}</text>')

    def image3(self, x, y, z, w, h, path, face="top", turn=0):
        data = base64.b64encode(Path(path).read_bytes()).decode()
        kind = "jpeg" if str(path).lower().endswith("jpg") else "png"
        return (f'<image transform="{self.plane(x, y, z, face, turn)}" x="0" y="0" width="{w}" height="{h}" '
                f'preserveAspectRatio="none" href="data:image/{kind};base64,{data}"/>')

    # ------------------------------------------------ kabel dan anotasi 2D
    @staticmethod
    def curve(points, n=18):
        """Catmull-Rom melalui semua titik"""
        p = [points[0]] + list(points) + [points[-1]]
        out = []
        for i in range(1, len(p) - 2):
            for j in range(n):
                t = j / n
                out.append(tuple(.5 * (2 * p[i][k] + (p[i + 1][k] - p[i - 1][k]) * t + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t
                                       + (3 * p[i][k] - p[i - 1][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3) for k in (0, 1)))
        return out + [tuple(points[-1])]

    def cable(self, points, color, width=9, smooth=True):
        q = self.curve(points) if smooth else points
        for a in q:
            self.grow(a, width)
        d = self.path(self.wobble(q, False, .3))
        light = self.path([(x - width * .16, y - width * .2) for x, y in q])
        return (f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width + self.weight * 2:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="{light}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="{max(1, width * .16):.1f}" stroke-linecap="round"/>')

    def text2(self, x, y, text, size=18, color=INK, anchor="start", weight=500, font="Fredoka"):
        wide = len(text) * size * .55
        left = x if anchor == "start" else x - wide if anchor == "end" else x - wide / 2
        self.grow((left, y - size))
        self.grow((left + wide, y + size * .35))
        return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{font}" font-size="{size}" font-weight="{weight}" fill="{color}" '
                f'text-anchor="{anchor}">{escape(text)}</text>')

    def callout(self, target, at, title, sub="", anchor=None, color="#4a67e8", size=19):
        """garis penunjuk dari label ke titik"""
        anchor = anchor or ("start" if at[0] >= target[0] else "end")
        gap = 8 if anchor == "start" else -8
        s = self.text2(at[0], at[1], title, size, anchor=anchor, weight=600)
        for i, line in enumerate([sub] if isinstance(sub, str) else sub):
            if line:
                s += self.text2(at[0], at[1] + size * 1.08 + i * size * 1.02, line, size * .8, "#565a86", anchor, 400, "Poppins")
        start = (at[0] - gap, at[1] - size * .34)
        if anchor == "middle":
            below = target[1] > at[1]
            start = (at[0], at[1] + (size * (.5 + (1.05 * (1 if isinstance(sub, str) else len(sub)) if sub else 0)) if below else -size))
        s += self.ink([start, target], False, 2.4, color, False, .9)
        s += f'<circle cx="{target[0]:.1f}" cy="{target[1]:.1f}" r="4.2" fill="{color}" stroke="#fff" stroke-width="1.4"/>'
        return s

    def card(self, target, at, title, sub=(), color="#4a67e8", size=22):
        """label di atas kad putih supaya boleh dibaca di atas lukisan; at = bucu kiri atas"""
        sub = [sub] if isinstance(sub, str) else list(sub)
        wide = max([len(title) * size * .53] + [len(t) * size * .43 for t in sub]) + size * 1.2
        high = size * (1.55 + 1.02 * len(sub))
        x, y = at
        ring = [(x, y), (x + wide, y), (x + wide, y + high), (x, y + high)]
        s = ""
        if target is not None:
            ex = min(max(target[0], x + 12), x + wide - 12) if not x <= target[0] <= x + wide else target[0]
            ey = y if target[1] < y else y + high if target[1] > y + high else target[1]
            if y <= target[1] <= y + high:
                ex = x if target[0] < x else x + wide
            s += self.ink([(ex, ey), target], False, 3, color, False, .9)
            s += f'<circle cx="{target[0]:.1f}" cy="{target[1]:.1f}" r="6" fill="{color}" stroke="#fff" stroke-width="2"/>'
        s += (f'<rect x="{x:.1f}" y="{y:.1f}" width="{wide:.1f}" height="{high:.1f}" rx="{size * .5:.1f}" fill="#ffffff" '
              f'stroke="{color}" stroke-width="3"/>')
        s += self.text2(x + size * .55, y + size * 1.08, title, size, color, weight=600)
        for i, t in enumerate(sub):
            s += self.text2(x + size * .55, y + size * (2.05 + i), t, size * .74, "#565a86", weight=400, font="Poppins")
        for q in ring:
            self.grow(q, 4)
        return s

    def arrow(self, points, color="#4a67e8", width=4, head=15):
        q = self.curve(points)
        (x0, y0), (x1, y1) = q[-6], q[-1]
        a = math.atan2(y1 - y0, x1 - x0)
        tips = [(x1 - head * math.cos(a + d), y1 - head * math.sin(a + d)) for d in (.5, -.5)]
        for b in q:
            self.grow(b, head)
        return self.ink(q, False, width, color, False, .7) + self.ink([tips[0], (x1, y1), tips[1]], False, width, color, False, .4)

    def badge(self, x, y, text, color="#4a67e8", r=17):
        self.grow((x, y), r)
        ring = [(x + r * math.cos(i / 24 * 2 * math.pi), y + r * math.sin(i / 24 * 2 * math.pi)) for i in range(24)]
        return self.fill(ring, color) + self.ink(ring, True, 1.5) + self.text2(x, y + r * .4, text, r * 1.15, "#ffffff", "middle", 600)

    def waves(self, x, y, direction=0, count=3, gap=13, start=16, color="#4a67e8", spread=.7, width=3.2):
        s = ""
        for i in range(count):
            r = start + i * gap
            arc = [(x + r * math.cos(direction + a), y + r * math.sin(direction + a)) for a in [spread * (j / 10 - 1) for j in range(21)]]
            for q in arc:
                self.grow(q, 3)
            s += self.ink(arc, False, width, color, False, .4)
        return s

    # ------------------------------------------------ susun dan keluarkan
    def behind(self, a, b):
        """a mesti dilukis sebelum b?"""
        e = 1e-6
        x = a[3] <= b[0] + e if self.view == "R" else a[0] >= b[3] - e
        return x or a[4] <= b[1] + e or a[5] <= b[2] + e

    def ordered(self):
        n = len(self.items)
        flat = []
        keep = list(self.box2)
        for b, _ in self.items:
            q = [self.p(x, y, z) for x in (b[0], b[3]) for y in (b[1], b[4]) for z in (b[2], b[5])]
            flat.append((min(a[0] for a in q), min(a[1] for a in q), max(a[0] for a in q), max(a[1] for a in q)))
        self.box2 = keep
        after = [[] for _ in range(n)]
        need = [0] * n
        for i in range(n):
            for j in range(i + 1, n):
                a, b = flat[i], flat[j]
                if a[2] < b[0] or b[2] < a[0] or a[3] < b[1] or b[3] < a[1]:
                    continue
                ij, ji = self.behind(self.items[i][0], self.items[j][0]), self.behind(self.items[j][0], self.items[i][0])
                if ij and not ji:
                    after[i].append(j)
                    need[j] += 1
                elif ji and not ij:
                    after[j].append(i)
                    need[i] += 1
        ready, order, done = [i for i in range(n) if not need[i]], [], set()
        while len(order) < n:
            if not ready:                       # kitaran: ambil yang paling jauh
                ready = [min((i for i in range(n) if i not in done), key=lambda i: need[i])]
            i = ready.pop(0)
            if i in done:
                continue
            done.add(i)
            order.append(i)
            for j in after[i]:
                need[j] -= 1
                if need[j] == 0 and j not in done:
                    ready.append(j)
        return [self.items[i][1] for i in order]

    def body(self):
        return "".join(self.under) + "".join(self.ordered()) + "".join(self.over)

    def svg(self, pad=14, css="width:100%", box=None, wide=0):
        inner = self.body()
        x0, y0, x1, y1 = box or (self.box2[0] - pad, self.box2[1] - pad, self.box2[2] + pad, self.box2[3] + pad)
        if x1 - x0 < wide:                      # lebar tetap supaya saiz huruf sekata antara rajah
            c = (x0 + x1) / 2
            x0, x1 = c - wide / 2, c + wide / 2
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}" style="{css}">{inner}</svg>')
