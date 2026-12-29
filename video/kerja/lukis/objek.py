"""Objek 2.5D untuk ilustrasi manual Murai. Diambil daripada manual MANIS HAT (manual/sumber-hat/objek.py). Ukuran mm."""
import math

from shapely.geometry import Polygon

from iso import C, INK, Drawing, mix, paint, shade, stroke

def lead(d, x, y, z):
    """tiga titik pertama kabel: keluar dari tengah hujung palam, lurus ikut paksi palam"""
    return [d.p(x + a, y, z) for a in (0, 5, 11)]


def usb_plug(d, x, y, z, gap=0, color="#5d659c"):
    """palam USB-C menghala ke -x. Memulangkan titik permulaan kabel; lukis kabel di hadapan palam."""
    a, cz = x + gap, z + 1.65
    shell = 6 if gap > 0 else 1.4
    d.loft_x([(a, y, cz, 4.2, 1.35, 1.35), (a + shell, y, cz, 4.2, 1.35, 1.35)], "#e3e8f7", 1.5)
    b = a + shell
    d.loft_x([(b, y, cz, 6, 3.3, 2.5), (b + 15, y, cz, 6, 3.3, 2.5), (b + 17.5, y, cz, 2.9, 2.5, 2.4)], color)
    ribs = [(b + 17.5 + k, y, cz, 2.2 - k * .05, 2.2 - k * .05, 2.2) for k in (2, 4, 6)]
    d.loft_x([(b + 17.5, y, cz, 2.2, 2.2, 2.2), (b + 25, y, cz, 1.75, 1.75, 1.75)], color, 2.1, ribs)
    return lead(d, b + 25, y, cz)


def router(d, x, y, z=0, w=95, h=62):
    d.box(x, y, z, x + w, y + h, z + 14, "#f4f6fa", hatch=12, decor=lambda: d.text3(x + w / 2, y + h / 2 + 4, z + 14, "ROUTER", 10, "#8f96c4"))
    for k in (.12, .5, .88):
        d.cyl(x + w * k, y + 3, z + 14, 2.4, 42, "#565d92", "#7f87bd", width=1.3)

    def ports():
        s = ""
        for k in range(4):
            u = x + 16 + k * 17
            s += d.face([(u, y + h, z + 3), (u + 11, y + h, z + 3), (u + 11, y + h, z + 11), (u, y + h, z + 11)], "#3b3f73", 1)
        return s
    d.add((x, y + h, z, x + w, y + h + .01, z + 14), ports())
    return [d.p(x + 21.5 + k * 17, y + h, z + 7) for k in range(4)]


def laptop(d, x, y, z=0, image=None, w=150, dep=98, tall=100):
    """komputer riba menghadap y+ ; skrin tegak pada tepi belakang"""
    d.box(x, y, z, x + w, y + dep, z + 5, "#d9dfe9", hatch=14, decor=lambda: keys(d, x, y, z + 5, w, dep))

    def screen():
        s = d.image3(x + 4, y + 3, z + 5 + tall - 4, w - 8, tall - 10, image, "front") if image else ""
        a = [d.p(*b) for b in ((x + 4, y + 3, z + tall + 1), (x + w - 4, y + 3, z + tall + 1), (x + w - 4, y + 3, z + 11), (x + 4, y + 3, z + 11))]
        return s + d.ink(a, True, 1, sketch=False)
    d.box(x, y - 1, z + 5, x + w, y + 3, z + 5 + tall, "#565d92", decor=screen)


def keys(d, x, y, z, w, dep):
    s = ""
    for r in range(4):
        for k in range(12):
            u, v = x + 9 + k * (w - 18) / 12, y + 12 + r * 10
            s += d.face([(u, v, z), (u + (w - 18) / 12 - 2, v, z), (u + (w - 18) / 12 - 2, v + 8, z), (u, v + 8, z)], "#6d74a8", .7)
    return s + d.face([(x + w * .34, y + 60, z), (x + w * .66, y + 60, z), (x + w * .66, y + dep - 8, z), (x + w * .34, y + dep - 8, z)], "#c3cbd9", 1)


def handheld(d, x, y, z=0, ptt=False, lcd="433.000", lcd2="145.500", color="#ff9f63"):
    """radio tangan berbentuk UV-5R Mini, menghadap y+. PTT pada sisi x-, jadi gunakan view 'L' untuk menunjukkannya."""
    dark, key = "#50568c", "#3b3f73"
    dep, split = 30, 12
    body = Polygon([(2.5, 0), (53.5, 0), (56, 14), (56, 104), (51.5, 112), (4.5, 112), (0, 104), (0, 14)]).buffer(-6).buffer(6, 7)
    outline = list(body.exterior.coords)[:-1]
    f = lambda a, b: d.p(x + a, y + dep, z + b)
    flat = lambda shape: Polygon([f(a, b) for a, b in shape.exterior.coords])

    def plate(a0, b0, a1, b1, tint, r=1.4, line=None):
        shape = flat(Polygon([(a0, b0), (a1, b0), (a1, b1), (a0, b1)]).buffer(-r).buffer(r, 5))
        return paint(shape, tint) + (stroke(shape, d.thick(line, 2)) if line else "")

    def word(a, b, text, size, tint="#ffffff", anchor="middle", weight=600):
        return d.text3(x + a, y + dep, z + b, text, size, tint, "front", anchor=anchor, weight=weight)

    def front():
        rim, panel = flat(body.buffer(-2.6)), flat(body.buffer(-5))
        s = paint(rim, mix(color, "#ffffff", .38)) + paint(panel, shade(color, .93)) + stroke(panel, d.thick(.7, 2))
        # skrin warna
        s += plate(7, 63, 49, 102.5, "#dfe5f8", 2.6, 1) + plate(8.6, 66, 47.4, 101, "#1d2148", 1.4)
        s += plate(8.6, 95.6, 47.4, 101, "#6f9bff", 1.2) + plate(10.4, 97, 15.6, 99.6, "#ffffff", .5)
        s += plate(10.4, 90.9, 20, 94, "#ff6f91", .7) + word(45.6, 83.2, lcd, 8.6, "#ffffff", "end")
        s += plate(10.4, 80.9, 45.6, 81.5, "#8f96c4", .1)
        s += plate(10.4, 76.2, 20, 79.3, "#ff6f91", .7) + word(45.6, 68.4, lcd2, 8.6, "#8fb3ff", "end")
        # baris kekunci atas, plat nama, dan pad kekunci
        s += plate(8, 52, 17.5, 58.4, key) + plate(20, 52, 36, 58.4, key) + plate(38.5, 52, 48, 58.4, key)
        s += word(12.7, 53.8, "V/M", 4.1) + word(43.3, 53.8, "A/B", 4.1)
        s += plate(26, 53.7, 30, 56.7, "#8fb3ff", .8) + plate(27, 54.5, 29, 55.9, key, .4)
        s += plate(9.5, 41, 46.5, 48, shade(color, .74), 1.6) + word(28, 42.7, "VHF / UHF", 5.2)
        s += plate(8, 31.6, 17.5, 38, key) + plate(19.5, 31.6, 36.5, 38, key) + plate(38.5, 31.6, 48, 38, key)
        s += word(12.7, 33.7, "MENU", 2.9) + word(43.3, 33.7, "EXIT", 3.2)
        for a, up in ((24, 1), (32, -1)):
            tri = Polygon([f(a - 2, 34.8 - up * 1.1), f(a + 2, 34.8 - up * 1.1), f(a, 34.8 + up * 1.3)])
            s += paint(tri, "#ffffff")
        for r, row in enumerate(("123*", "4560", "789#")):
            for c, label in enumerate(row):
                a, b = 8 + c * 10.3, 23.4 - r * 7.3
                s += plate(a, b, a + 9.1, b + 6, key)
                s += word(a + 4.5, b + (1.2 if label != "*" else -.2), label, 5.8)
        return s

    d.slab(outline, x, y, y + split, z, dark)                       # bateri dan rangka belakang
    d.slab(outline, x, y + split, y + dep, z, color, front)         # cangkerang hadapan
    push = .9 if ptt else 2.2
    if d.view == "L":
        d.box(x - push, y + 8, z + 70, x, y + 20, z + 94, "#ff5f6d" if ptt else dark, width=1.2, side="#ff8f94" if ptt else dark)
        for low in (57, 45):
            d.box(x - 1.8, y + 8, z + low, x, y + 20, z + low + 9.5, dark, width=1)
    else:
        d.box(x + 56, y + 8, z + 58, x + 57.8, y + 20, z + 94, dark, width=1.1)

    def ribs():
        s = ""
        for k in range(-3, 4):
            t = math.radians(k * 24 + (135 if d.view == "L" else 45))
            u, v = x + 43.5 + 6 * math.cos(t), y + 15 + 6 * math.sin(t)
            s += d.ink([d.p(u, v, z + 115), d.p(u, v, z + 125)], False, d.thick(.65, 2))
        return s
    d.revolve(x + 43.5, y + 15, z + 112, [(5.2, 0), (5.2, 1.6), (6.2, 1.7), (6.2, 15), (5.2, 16.4)], "#5d659c", 2.2, ribs)
    d.revolve(x + 28.5, y + 15, z + 112, [(4.4, 0), (4.1, 1.7), (2.9, 3.4), (.4, 4.2)], "#fff0b8", 1.5)
    d.revolve(x + 12.5, y + 15, z + 112, [(8, 0), (8, 4), (7.6, 12), (6.7, 24), (6.1, 38), (5.6, 100), (4.7, 103.4), (2.6, 105.2), (.3, 105.6)], "#5a61a0")
    return d.p(x + 12.5, y + 15, z + 216)


def adapter(d, x, y, z=0):
    """penyesuai kuasa putih berbucu bulat dengan palam UK 3 pin pada sisi x+.
    Kabel keluar dari bawah; memulangkan titik permulaan kabel di dalam pelindung lentur.
    Lukis kabel DI BELAKANG penyesuai supaya ia nampak keluar dari pelindung."""
    from shapely.geometry import Polygon as Shape
    white = "#fbfbff"
    bx, by = x + 19, y + 27
    d.revolve(bx, by, z - 19, [(3.0, 0), (4.4, 13), (4.4, 19)], "#eef0fa", 2.4)
    # badan: bucu depan dan belakang ikut suku bulatan
    cy, cz, soft = y + 21, z + 23, 5
    turn = [math.radians(a) for a in range(0, 91, 15)]
    trim = [(soft * (1 - math.sin(a)), soft * (1 - math.cos(a))) for a in turn]
    back = [(x + u, cy, cz, 21 - v, 23 - v, 11.5 - v * .6) for u, v in ((q, p) for p, q in trim)]
    front = [(x + 39 - (a[0] - x), *a[1:]) for a in reversed(back)]
    d.loft_x(sorted(back) + sorted(front), white, cap=shade(white, .84), rim=False,
             decor=lambda: (d.text3(x + 18, y + 42, z + 25, "5\u2009V", 9.5, INK, "front")
                            + d.text3(x + 18, y + 42, z + 14.5, "3\u2009A", 9.5, INK, "front")))
    # tapak palam: sempit di atas (pin bumi), lebar di bawah (L dan N), kekal di dalam muka badan
    plan = Shape([(-7.5, 16.5), (7.5, 16.5), (14.5, 3), (14.5, -14.5), (-14.5, -14.5), (-14.5, 3)]).buffer(-3.5).buffer(3.5, 12)
    ring = [(x + 39, cy + a, cz + b) for a, b in plan.exterior.coords[:-1]]
    d.extrude(ring, (3, 0, 0), "#f1f3fc", cap="#ffffff", width=1.8)
    face = x + 42
    d.box(face, cy - 1.9, cz + 5, face + 9.5, cy + 1.9, cz + 11, "#ffffff", width=1.4)
    for side in (-1, 1):
        a = cy + side * 8.2
        d.box(face, a - 2.9, cz - 9.6, face + 5.5, a + 2.9, cz - 6, "#ffffff", width=1.4)
        d.box(face + 5.5, a - 2.9, cz - 9.6, face + 11, a + 2.9, cz - 6, "#ffd97a", width=1.4)
    return [d.p(bx, by, z - k) for k in (14, 20, 27)]
