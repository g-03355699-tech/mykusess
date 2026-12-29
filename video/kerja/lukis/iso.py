"""Gaya v2: warna pastel rata, garis luar tebal, bucu lembut, tanpa arsir. Unjuran sama seperti v1."""
import math

from shapely.affinity import translate
from shapely.geometry import MultiPoint, Polygon

import iso_asal
from iso_asal import C, S, escape

INK = "#2b2d5b"
OUTER, INNER = 3.4, 2.0


def mix(a, b, t):
    p, q = ([int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (a, b))
    return "#%02x%02x%02x" % tuple(round(u + (v - u) * t) for u, v in zip(p, q))


def shade(color, k):
    """bayang condong ke ungu, bukan ke hitam, supaya kekal lembut"""
    return mix(color, "#4b4a9c", (1 - k) * .95) if k <= 1 else mix(color, "#ffffff", min(1, k - 1))


iso_asal.INK, iso_asal.shade = INK, shade


def soften(points, r):
    """bulatkan bucu poligon"""
    poly = Polygon(points)
    if not poly.is_valid or poly.area < 1:
        return poly.convex_hull if poly.area else poly
    r = min(r, math.sqrt(poly.area) * .16)
    out = poly.buffer(-r).buffer(r, 8)
    return out if out.geom_type == "Polygon" and not out.is_empty else poly


def d_of(shape):
    parts = [g for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon" and not g.is_empty]
    return "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in g.exterior.coords[:-1]) + "Z" for g in parts)


def paint(shape, color, opacity=1):
    d = d_of(shape)
    return f'<path d="{d}" fill="{color}" fill-opacity="{opacity}"/>' if d else ""


def stroke(shape, width, color=INK):
    return f'<path d="{d_of(shape)}" fill="none" stroke="{color}" stroke-width="{width:.2f}" stroke-linejoin="round"/>'


class Drawing(iso_asal.Drawing):
    def wobble(self, points, closed=False, amount=0):
        return list(points)

    def hatch(self, *a, **k):
        return ""

    def thick(self, width, base):
        zoom = max(.72, min(1.1, (self.k / 5) ** .5))          # garis kekal jelas walaupun objek kecil
        return base * zoom if width is None else width * 1.3 * zoom

    def ink(self, points, closed=False, width=None, color=INK, sketch=False, amount=0, dash=None):
        return super().ink(points, closed, width or INNER, color, False, 0, dash)

    def fill(self, points, color, shift=0, opacity=1):
        return super().fill(points, color, 0, opacity)

    def face(self, points3, color, width=None, hatch=0, outline=True):
        shape = soften([self.p(*a) for a in points3], 3)
        return paint(shape, color) + (stroke(shape, self.thick(width, INNER)) if outline else "")

    def box(self, x0, y0, z0, x1, y1, z1, color, hatch=0, width=None, decor="", top=None, side=None):
        side = side or color
        nx = x1 if self.view == "R" else x0                     # sisi dekat pada paksi x
        fx = x0 if self.view == "R" else x1
        P = lambda *a: self.p(*a)
        right = [P(nx, y0, z0), P(nx, y1, z0), P(nx, y1, z1), P(nx, y0, z1)]
        front = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]
        lid = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]
        hull = MultiPoint(right + front + lid).convex_hull
        size = min(math.dist(front[0], front[1]), math.dist(right[0], right[1]))
        r = min(5 * self.k / 6.6, size * .16)
        body = hull.buffer(-r).buffer(r, 8) if r > .4 else hull
        if body.is_empty:
            body = hull
        s = paint(body, shade(side, .86))
        s += paint(body.intersection(Polygon(right).buffer(.3)), shade(side, .66))
        s += paint(body.intersection(Polygon(lid).buffer(.3)), top or color)
        near = P(nx, y1, z1)
        w = self.thick(width, INNER)
        for other in (P(nx, y1, z0), P(nx, y0, z1), P(fx, y1, z1)):
            ex, ey = near[0] + (other[0] - near[0]) * .985, near[1] + (other[1] - near[1]) * .985
            s += f'<path d="M{near[0]:.1f} {near[1]:.1f}L{ex:.1f} {ey:.1f}" stroke="{INK}" stroke-width="{w * .8:.2f}" stroke-linecap="round"/>'
        s += stroke(body, self.thick(width, OUTER))
        s += decor() if callable(decor) else decor
        self.add((x0, y0, z0, x1, y1, z1), s)

    def extrude(self, ring, vector, color, cap=None, width=None, decor=""):
        far = [self.p(*a) for a in ring]
        near3 = [tuple(a + b for a, b in zip(q, vector)) for q in ring]
        near = [self.p(*a) for a in near3]
        hull = MultiPoint(far + near).convex_hull
        s = paint(hull, shade(color, .92))
        ax, ay = near[0][0] - far[0][0], near[0][1] - far[0][1]
        length = math.hypot(ax, ay) or 1
        px, py = -ay / length, ax / length                      # arah merentas silinder
        if px + py < 0:
            px, py = -px, -py
        across = [a * px + b * py for a, b in hull.exterior.coords]
        wide = max(across) - min(across)
        if len(ring) >= 30 and length > 6:
            s += paint(hull.difference(translate(hull, -px * wide * .34, -py * wide * .34)), shade(color, .7))
            slim = translate(hull, px * wide * .16, py * wide * .16).difference(translate(hull, px * wide * .30, py * wide * .30))
            s += paint(slim.intersection(hull.buffer(-wide * .06)), "#ffffff", .42)
        s += paint(Polygon(near), cap or shade(color, 1.35)) + stroke(Polygon(near), self.thick(width, INNER))
        s += stroke(hull, self.thick(width, OUTER))
        s += decor() if callable(decor) else decor
        every = ring + near3
        self.add(tuple(min(a[i] for a in every) for i in range(3)) + tuple(max(a[i] for a in every) for i in range(3)), s)

    def rounded_tone(self, hull, axis, color):
        """bayang dan kilau memanjang untuk bentuk bulat; axis = arah paksi pada kertas"""
        length = math.hypot(*axis) or 1
        px, py = -axis[1] / length, axis[0] / length
        if px + py < 0:
            px, py = -px, -py
        across = [a * px + b * py for a, b in hull.exterior.coords]
        wide = max(across) - min(across)
        s = paint(hull, shade(color, .92))
        s += paint(hull.difference(translate(hull, -px * wide * .34, -py * wide * .34)), shade(color, .7))
        slim = translate(hull, px * wide * .16, py * wide * .16).difference(translate(hull, px * wide * .28, py * wide * .28))
        return s + paint(slim.intersection(hull.buffer(-wide * .07)), "#ffffff", .38)

    def revolve(self, cx, cy, z0, profile, color, width=None, decor=""):
        """bentuk larik tegak; profile = [(jejari, tinggi), ...] dari bawah ke atas"""
        from shapely.ops import unary_union
        discs = [[self.p(*a) for a in self.ring(cx, cy, z0 + h, max(r, .05))] for r, h in profile]
        hull = unary_union([MultiPoint(a + b).convex_hull for a, b in zip(discs, discs[1:])])
        s = self.rounded_tone(hull, (0, -1), color) + stroke(hull, self.thick(width, OUTER))
        s += decor() if callable(decor) else decor
        big = max(r for r, _ in profile)
        self.add((cx - big, cy - big, z0, cx + big, cy + big, z0 + profile[-1][1]), s)

    def slab(self, outline, x, y0, y1, z, color, decor="", front=None):
        """badan berprofil bulat pada satah x-z, dari y0 ke y1 (hadapan). Warna sisi ikut arah permukaan."""
        far = [self.p(x + a, y0, z + b) for a, b in outline]
        near = [self.p(x + a, y1, z + b) for a, b in outline]
        hull = MultiPoint(far + near).convex_hull
        s = paint(hull, shade(color, .7))
        n = len(outline)
        turn = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n))
        for i in range(n):
            j = (i + 1) % n
            du, dv = outline[j][0] - outline[i][0], outline[j][1] - outline[i][1]
            size = math.hypot(du, dv) or 1
            up = (-du if turn > 0 else du) / size          # komponen normal ke atas
            out = (dv if turn > 0 else -dv) / size              # komponen normal ke x+
            if up + (out if self.view == 'R' else -out) <= .02:  # permukaan yang membelakangi penonton
                continue
            quad = Polygon([far[i], far[j], near[j], near[i]])
            if quad.is_valid and quad.area > .01:
                s += paint(quad.buffer(.35).intersection(hull), shade(color, .7 + .5 * max(0, up)))
        s += paint(Polygon(near), front or color) + stroke(Polygon(near), self.thick(None, INNER))
        s += stroke(hull, self.thick(None, OUTER)) + (decor() if callable(decor) else decor)
        us = [a for a, _ in outline]
        vs = [b for _, b in outline]
        self.add((x + min(us), y0, z + min(vs), x + max(us), y1, z + max(vs)), s)

    @staticmethod
    def section(x, cy, cz, hw, hh, r, n=8):
        """keratan segi empat bulat pada satah y-z"""
        r = min(r, hw, hh)
        out = []
        for sy, sz, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(n + 1):
                t = math.radians(a + 90 * i / n)
                out.append((x, cy + sy * (hw - r) + r * math.cos(t), cz + sz * (hh - r) + r * math.sin(t)))
        return out

    def seen(self, i, n=36):
        """adakah titik keratan ini pada sisi yang nampak?"""
        t = math.radians((i // 9) * 90 + (i % 9) * 90 / 8)
        return math.cos(t) + math.sin(t) > -.02

    @staticmethod
    def curve(points, n=22):
        """Catmull-Rom sentripetal: licin walaupun jarak antara titik tidak sekata"""
        q = [tuple(a) for a in points]
        ends = [tuple(2 * q[0][i] - q[1][i] for i in (0, 1))] + q + [tuple(2 * q[-1][i] - q[-2][i] for i in (0, 1))]
        out = []
        for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
            t = [0]
            for u, v in ((a, b), (b, c), (c, d)):
                t.append(t[-1] + max(1e-3, math.dist(u, v)) ** .5)
            blend = lambda u, v, lo, hi, s: tuple(((hi - s) * u[i] + (s - lo) * v[i]) / (hi - lo) for i in (0, 1))
            for j in range(n):
                s = t[1] + (t[2] - t[1]) * j / n
                e, f, g = blend(a, b, t[0], t[1], s), blend(b, c, t[1], t[2], s), blend(c, d, t[2], t[3], s)
                out.append(blend(blend(e, f, t[0], t[2], s), blend(f, g, t[1], t[3], s), t[1], t[2], s))
        return out + [q[-1]]

    def loft_x(self, sections, color, width=None, ribs=(), cap=None, decor="", rim=True):
        """badan bulat sepanjang paksi x; sections = [(x, cy, cz, separuh lebar, separuh tinggi, jejari bucu), ...]"""
        from shapely.ops import unary_union
        rings = [self.section(*a) for a in sections]
        flat = [[self.p(*q) for q in ring] for ring in rings]
        hull = unary_union([MultiPoint(a + b).convex_hull for a, b in zip(flat, flat[1:])])
        near_end = max(sections)[0] if self.view == "R" else min(sections)[0]
        order = range(len(rings) - 1) if self.view == "R" else range(len(rings) - 2, -1, -1)
        s = paint(hull, shade(color, .8))
        n = len(rings[0])
        for k in order:
            for i in range(n):
                j = (i + 1) % n
                t = math.radians((i // 9) * 90 + ((i % 9) + .5) * 90 / 8) if i % 9 < 8 else math.radians((i // 9 + 1) * 90)
                ny, nz = math.cos(t), math.sin(t)
                if ny + nz <= -.05:
                    continue
                quad = MultiPoint([flat[k][i], flat[k][j], flat[k + 1][j], flat[k + 1][i]]).convex_hull
                if quad.geom_type == "Polygon":
                    nx = max(0, (max(sections[k][3:5]) - max(sections[k + 1][3:5])) * (1 if self.view == 'R' else -1))
                    tone = (1.04 if nz > .999 else .74 + .30 * max(0, nz) ** 1.6) - (.10 if nx > .8 else 0)
                    s += paint(quad.buffer(.35).intersection(hull), shade(color, tone))
        end = Polygon(flat[[a[0] for a in sections].index(near_end)])
        s += paint(end, cap or shade(color, .66)) + (stroke(end, self.thick(width, INNER)) if rim else "")
        for spec in ribs:
            ring = self.section(*spec)
            line = [self.p(*ring[i % 36]) for i in range(32, 32 + 17) if self.seen(i % 36)]
            s += self.ink(line, False, self.thick(.95, INNER))
        s += stroke(hull, self.thick(width, OUTER)) + (decor() if callable(decor) else decor)
        every = [q for ring in rings for q in ring]
        self.add(tuple(min(a[i] for a in every) for i in range(3)) + tuple(max(a[i] for a in every) for i in range(3)), s)

    bends = []                                                  # (jejari bengkok paling kecil / tebal kabel) setiap kabel

    def smooth(self, points, width, least=3.2):
        """Licinkan laluan kabel sehingga jejari bengkok paling kecil >= least x tebal kabel. Hujung kekal di tempatnya."""
        import numpy as np
        from scipy.ndimage import gaussian_filter1d
        raw = np.array(self.curve(points, 30))
        along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(raw, axis=0).T))])
        count = max(24, int(along[-1] / 1.5))
        t = np.linspace(0, along[-1], count)
        step = along[-1] / (count - 1)
        line = np.stack([np.interp(t, along, raw[:, i]) for i in (0, 1)], 1)

        def radius(q):
            v = np.gradient(q, step, axis=0)
            a = np.gradient(v, step, axis=0)
            bend = np.abs(v[:, 0] * a[:, 1] - v[:, 1] * a[:, 0]) / np.maximum(np.hypot(*v.T), 1e-6) ** 3
            return 1 / max(bend[3:-3].max(), 1e-6)
        best = line
        for times in (1, 1.6, 2.4, 3.4, 4.6, 6, 8):
            sigma = times * width / step
            pad = min(count - 1, int(sigma * 3.5) + 2)
            # pantulan titik mengekalkan kedudukan dan arah di kedua-dua hujung
            wide = np.concatenate([2 * line[0] - line[pad:0:-1], line, 2 * line[-1] - line[-2:-pad - 2:-1]])
            best = gaussian_filter1d(wide, sigma, axis=0)[pad:pad + count]
            best[0], best[-1] = line[0], line[-1]
            if radius(best) >= least * width:
                break
        Drawing.bends.append(radius(best) / width)
        return best

    def cable(self, points, color, width=9, smooth=True):
        import numpy as np
        q = self.smooth(points, width)
        for a in q[::4]:
            self.grow(a, width)
        keep = np.unique(np.linspace(0, len(q) - 1, max(4, len(q) // 6)).astype(int))
        slope = np.gradient(q, axis=0)

        def bezier(dx=0, dy=0):
            s = f"M{q[0][0] + dx:.2f} {q[0][1] + dy:.2f}"
            for i, j in zip(keep, keep[1:]):
                a, b = q[i] + slope[i] * (j - i) / 3, q[j] - slope[j] * (j - i) / 3
                s += "C" + " ".join(f"{u + dx:.2f} {v + dy:.2f}" for u, v in (a, b, q[j]))
            return s
        line = lambda path, c, w, o=1: (f'<path d="{path}" fill="none" stroke="{c}" stroke-width="{w:.1f}" stroke-opacity="{o}" '
                                        f'stroke-linecap="round" stroke-linejoin="round"/>')
        edge = min(6.4, 2.4 + width * .3)
        return (line(bezier(), INK, width + edge) + line(bezier(), color, width)
                + line(bezier(-width * .1, -width * .2), "#ffffff", max(1.2, width * .2), .5))


def blob(cx, cy, r, color, seed=1, squash=1.0, turn=0.0, lobes=3, depth=.10, opacity=1):
    """latar berbentuk lembut"""
    pts = []
    for i in range(120):
        a = 2 * math.pi * i / 120
        k = 1 + depth * math.sin(lobes * a + seed) + depth * .6 * math.sin((lobes - 1) * a + seed * 2.3)
        x, y = r * k * math.cos(a), r * k * squash * math.sin(a)
        pts.append((cx + x * math.cos(turn) - y * math.sin(turn), cy + x * math.sin(turn) + y * math.cos(turn)))
    d = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + "Z"
    return f'<path d="{d}" fill="{color}" fill-opacity="{opacity}"/>'
