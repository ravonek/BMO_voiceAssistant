"""Approximate component models in millimetres, with +Z facing the user."""

from collections import defaultdict

import numpy as np
import trimesh


class Component:
    def __init__(self, name, add):
        self.name = name
        self.add = add
        self.meshes = defaultdict(list)

    def put(self, shape, at, color, axis="z"):
        if axis != "z":
            rotation = np.pi / 2 if axis == "y" else -np.pi / 2
            about = [1, 0, 0] if axis == "y" else [0, 1, 0]
            shape.apply_transform(trimesh.transformations.rotation_matrix(rotation, about))
        shape.apply_translation(at)
        self.meshes[color].append(shape)

    def box(self, size, at, color):
        self.put(trimesh.creation.box(extents=size), at, color)

    def cylinder(self, radius, height, at, color, axis="z", sections=32):
        self.put(trimesh.creation.cylinder(radius=radius, height=height, sections=sections), at, color, axis)

    def ring(self, inner, outer, height, at, color, axis="z"):
        self.put(trimesh.creation.annulus(r_min=inner, r_max=outer, height=height, sections=32), at, color, axis)

    def profile(self, points, height, at, color):
        # All outlines passed here are convex and ordered counter-clockwise.
        count = len(points)
        vertices = [[x, y, z] for z in [-height / 2, height / 2] for x, y in points]
        faces = []
        for i in range(1, count - 1):
            faces.extend([[0, i + 1, i], [count, count + i, count + i + 1]])
        for i in range(count):
            j = (i + 1) % count
            faces.extend([[i, j, count + j], [i, count + j, count + i]])
        self.put(trimesh.Trimesh(vertices=vertices, faces=faces), at, color)

    def rounded(self, size, radius, at, color, bevel=0):
        width, height, depth = size
        outline = self.rounded_outline(width, height, radius)
        if bevel <= 0:
            self.profile(outline, depth, at, color)
            return
        inset = self.rounded_outline(width - 2 * bevel, height - 2 * bevel, max(.04, radius - bevel))
        layers = [(inset, -depth / 2), (outline, -depth / 2 + bevel),
                  (outline, depth / 2 - bevel), (inset, depth / 2)]
        count = len(outline)
        vertices = [[x, y, z] for points, z in layers for x, y in points]
        faces = [[0, i + 1, i] for i in range(1, count - 1)]
        top = (len(layers) - 1) * count
        faces.extend([top, top + i, top + i + 1] for i in range(1, count - 1))
        for layer in range(len(layers) - 1):
            base = layer * count
            for i in range(count):
                j = (i + 1) % count
                faces.extend([[base + i, base + j, base + j + count],
                              [base + i, base + j + count, base + i + count]])
        self.put(trimesh.Trimesh(vertices=vertices, faces=faces), at, color)

    @staticmethod
    def rounded_outline(width, height, radius):
        corners = [(width / 2 - radius, height / 2 - radius), (-width / 2 + radius, height / 2 - radius),
                   (-width / 2 + radius, -height / 2 + radius), (width / 2 - radius, -height / 2 + radius)]
        return [(cx + radius * np.cos(t), cy + radius * np.sin(t))
                for i, (cx, cy) in enumerate(corners)
                for t in np.linspace(i * np.pi / 2, (i + 1) * np.pi / 2, 7)]

    def smd_row(self, count, at, pitch, direction="x"):
        x, y, z = at
        for index in range(count):
            offset = (index - (count - 1) / 2) * pitch
            px, py = (x + offset, y) if direction == "x" else (x, y + offset)
            self.box((.78, 1.5, .28), (px, py, z), "steel")
            self.box((.79, .84, .33), (px, py, z), "ceramic" if index % 3 else "chip")

    def screw(self, x, y, z):
        self.cylinder(1.25, .5, (x, y, z), "steel", sections=20)
        self.box((1.45, .26, .06), (x, y, z - .26), "gunmetal")
        self.box((.26, 1.45, .06), (x, y, z - .26), "gunmetal")

    def cable(self, points, radius, color="black"):
        for start, end in zip(points, points[1:]):
            self.meshes[color].append(trimesh.creation.cylinder(radius=radius, segment=[start, end], sections=8))

    def finish(self):
        # One mesh per material and component keeps WebGL draw calls low.
        for color, meshes in self.meshes.items():
            self.add(f"detail-{color}", trimesh.util.concatenate(meshes), color, self.name)


def display(add):
    part = Component("display", add)
    part.rounded((164, 100, 5.6), 3, (0, 62, -9.1), "bezel", bevel=.55)
    part.rounded((162.8, 98.8, .67), 2.5, (0, 62, -6.28), "panel-glass", bevel=.18)
    part.rounded((151, 90, .44), 1.1, (0, 62, -5.85), "screen", bevel=.08)
    for x in [-30, 30]:
        part.cylinder(4, .2, (x, 69, -5.5), "black")
    part.cable([(x, 51.5 + 2 * (x / 9) ** 2, -5.48) for x in np.linspace(-9, 9, 16)], .95, "black")
    part.rounded((155, 90, 1.65), 1.6, (0, 62, -12.7), "lcd-pcb")
    part.rounded((99, 54, 1.1), 1, (0, 62, -13.8), "steel")
    for x in [-67, 67]:
        for y in [25, 99]:
            part.ring(1.35, 2.7, .45, (x, y, -13.8), "gold")
    part.box((21, 6, 2), (-25, 90, -14.2), "cream")
    part.box((20, 2, 2.2), (-25, 91.8, -14.2), "black")
    part.box((18, 24, .35), (-25, 103.5, -15.3), "ribbon")
    part.box((18, 3.5, .45), (-25, 115.5, -15.3), "blue")
    for x in np.linspace(-32.5, -17.5, 15):
        part.box((.45, 19, .08), (x, 102, -15.52), "gold")
    part.box((10, 9, 1.7), (55, 77, -14.4), "chip")
    part.box((6, 6, 1.3), (55, 37, -14.2), "chip")
    part.smd_row(13, (50, 70, -13.75), 1.2)
    part.smd_row(11, (65, 45, -13.75), 1.25, "y")
    for x in range(46, 60, 2):
        part.cable([(x, 68.5, -13.6), (x, 64, -13.6), (x + 4, 59, -13.6)], .095, "pcb-trace")
    part.finish()


def pi_and_cooler(add):
    part = Component("pi", add)
    part.rounded((85, 56, 1.65), 1.9, (1, 64, -28), "board", bevel=.12)
    for x in [-38, 20]:
        for y in [39.5, 88.5]:
            part.ring(1.4, 2.6, .24, (x, y, -28.95), "gold")
            part.cylinder(1.41, .18, (x, y, -28.99), "socket", sections=24)
    part.rounded((15.4, 15.4, 1.4), .42, (-5, 60, -29.48), "chip", bevel=.17)
    part.rounded((13.4, 13.4, .58), .45, (-5, 60, -30.45), "steel", bevel=.18)
    for x, y, w, h in [(14, 69, 11, 11), (-21, 71.5, 9, 10), (-28, 52, 6, 6)]:
        part.rounded((w, h, 1.1), .35, (x, y, -29.44), "chip", bevel=.16)
        part.cylinder(.57, .06, (x - w / 2 + 1.1, y + h / 2 - 1.1, -30.01), "silkscreen", sections=12)
    # Port shells and dark mouths sit along the outer board edges.
    for y, width, depth, insert in [(47, 15.8, 13.5, "black"), (65, 14.6, 14.5, "blue"), (82, 14.6, 14.5, "black")]:
        z = -28.8 - depth / 2
        part.rounded((16, width, depth), .52, (37, y, z), "steel", bevel=.32)
        for dy in [-5, 5]:
            part.box((5.4, .66, .14), (38, y + dy, z - depth / 2 - .04), "gunmetal")
        if y == 47:
            part.box((.25, 11.4, 9), (45.03, y, -35.8), insert)
            for index in range(8):
                part.box((.28, .43, 1.4), (45.1, y - 3.4 + index * .97, -38.8), "gold")
        else:
            for z in [-32.8, -39.9]:
                part.box((.25, 10.8, 4.7), (45.03, y, z), "socket")
                part.box((.32, 9.3, 1), (45.07, y, z - .7), insert)
    for x, w in [(-29, 9.2), (-14, 6.5), (-3.3, 6.5)]:
        part.rounded((w, 7, 3), .52, (x, 37.9, -30.4), "steel", bevel=.23)
        part.box((w - 2, .25, 1.55), (x, 34.36, -30.4), "socket")
        part.box((w - 2.7, .32, .42), (x, 34.24, -30.42), "cream")
    part.box((51, 5.1, 2.7), (-6, 88, -30), "black")
    for row in range(2):
        for index in range(20):
            part.box((.65, .65, 4.4), (-30 + 2.54 * index, 86.8 + 2.54 * row, -32.05), "gold")
    for x in [5, 12]:
        part.rounded((4.4, 14, 2), .38, (x, 45, -29.8), "cream", bevel=.2)
        part.box((.65, 12.5, .4), (x + 1.65, 45, -31), "bezel")
        for y in np.linspace(39.4, 50.6, 18):
            part.box((1.3, .3, .1), (x - .65, y, -30.85), "gold")
    part.box((13.7, 12.4, 1.05), (-36, 62, -26.55), "steel")
    part.rounded((10.3, 7.5, 1.5), .45, (-35, 80, -29.55), "steel", bevel=.19)
    for count, x, y, axis in [(16, -6, 79, "x"), (9, -30, 60, "y"),
                               (8, 16, 61, "x"), (9, -15, 48, "x"), (9, 23, 76, "y")]:
        part.smd_row(count, (x, y, -29.02), 1.27, axis)
    for i in range(12):
        x = -32 + i * 2.5
        part.cable([(x, 84.5, -28.87), (x, 82.2, -28.87), (x + 1.3, 80.8, -28.87)], .085, "pcb-trace")
    for x, y, length in [(-31, 75.5, 5), (-21, 77.7, 7), (13, 75.5, 5), (-5, 52, 11), (16, 82.8, 6)]:
        part.box((length, .30, .05), (x, y, -28.87), "silkscreen")
    part.rounded((4.5, 4.2, 2.3), .52, (24.8, 87.7, -29.95), "cream", bevel=.28)
    part.finish()

    part = Component("cooler", add)
    part.rounded((56, 36, 2.3), 2.5, (-8, 65, -32.15), "fins", bevel=.42)
    for i in range(8):
        for j in range(13):
            part.rounded((1.2, 1.3, 8), .17, (-34 + 2.6 * i, 50 + 2.5 * j, -37.15), "steel", bevel=.10)
    part.rounded((34, 35, 7.1), 2.4, (3, 65, -36.7), "black", bevel=.76)
    # The metal cover is a rectangular plate with a circular blower inlet.
    fan_x, fan_y = 3, 65
    angles = np.sort(np.r_[np.linspace(0, 2 * np.pi, 64, endpoint=False),
                           [np.arctan2(y, x) % (2 * np.pi) for x in [-16, 16] for y in [-16.5, 16.5]]])
    unit = np.column_stack([np.cos(angles), np.sin(angles)])
    outer = unit / np.max(np.abs(unit) / [16, 16.5], axis=1)[:, None]
    inner = unit * 11.9
    for i in range(len(unit)):
        j = (i + 1) % len(unit)
        part.profile([inner[i], outer[i], outer[j], inner[j]], .6, (fan_x, fan_y, -41.3), "steel")
    part.cylinder(6.6, 1.2, (fan_x, fan_y, -41.43), "chip", sections=48)
    part.ring(5.75, 6.15, .16, (fan_x, fan_y, -42.1), "gunmetal")
    for angle in np.linspace(0, 2 * np.pi, 26, endpoint=False):
        blade = trimesh.creation.box(extents=[.76, 4.7, 1.25])
        blade.apply_transform(trimesh.transformations.rotation_matrix(angle + .30, [0, 0, 1]))
        part.put(blade, (fan_x - 8.85 * np.sin(angle), fan_y + 8.85 * np.cos(angle), -40.92), "gunmetal")
    for x, y in [(-9.5, 52.6), (-9.5, 77.3), (15.8, 77.3)]:
        part.screw(x, y, -42)
    for x, y in [(-36, 49.5), (19.5, 81.5)]:
        part.cylinder(2.45, 3.5, (x, y, -35.6), "cream")
        part.cylinder(1.1, 4.2, (x, y, -34.1), "steel", sections=16)
    for i, color in enumerate(["black", "red", "gold", "blue"]):
        part.cable([(17 + i * .58, 71, -40.5), (21 + i * .58, 73, -42),
                    (23 + i * .58, 77, -37), (24 + i * .58, 83, -31)], .26, color)
    part.finish()

    part = Component("sd", add)
    part.profile([(-5.5, -7.5), (3.3, -7.5), (5.5, -5), (5.5, 7.5),
                  (-3.5, 7.5), (-5.5, 5)], 1, (-44.6, 62, -26), "black")
    part.box((8.8, 5.1, .15), (-44.6, 58.6, -26.57), "red")
    part.box((8.8, 1.4, .16), (-44.6, 61.4, -26.57), "cream")
    part.rounded((8.5, 2.3, .13), .25, (-44.6, 64.05, -26.56), "blue")
    for index in range(8):
        part.box((.68, 3.45, .14), (-48.25 + 1.04 * index, 66.5, -25.45), "gold")
    part.finish()


def camera(add):
    part = Component("camera", add)
    part.rounded((25, 24, 1.65), .75, (62, -22, -22.8), "board", bevel=.12)
    for x in [52.4, 71.6]:
        for y in [-31.2, -12.8]:
            part.ring(.8, 1.6, .22, (x, y, -21.9), "gold")
            part.cylinder(.82, .14, (x, y, -21.8), "socket", sections=20)
    part.rounded((16, 16, 4.7), 1.1, (62, -22, -19.5), "bezel", bevel=.36)
    part.cylinder(7.45, 20.8, (62, -22, -7.4), "black", sections=48)
    for z in np.linspace(-1.6, 2.66, 8):
        part.ring(5.8, 7.48, .22, (62, -22, z), "gunmetal")
    part.ring(5.2, 7.49, .45, (62, -22, 3.04), "bezel")
    part.cylinder(5.22, .41, (62, -22, 2.93), "lens", sections=48)
    optic = trimesh.creation.uv_sphere(count=[16, 24])
    optic.apply_scale([3.7, 3.7, .79])
    part.put(optic, (62, -22, 2.95), "glass")
    part.smd_row(6, (62, -31.3, -21.9), 1.23)
    part.smd_row(6, (52.1, -22, -21.9), 1.23, "y")
    part.box((7, 3.2, 2.1), (62, -32.2, -24.05), "cream")
    part.cable([(62, -33.8, -24.2), (61, -39, -24.6), (57, -43, -27), (53, -44, -31)], 1.05)
    part.finish()


def audio(add):
    part = Component("speaker", add)
    part.rounded((55, 72, 56), 4, (63, -89, -54.5), "bezel", bevel=1.6)
    part.rounded((52.5, 69, 3), 3.2, (63, -89, -82.3), "black", bevel=.8)
    part.ring(20, 23, 1.2, (63, -87, -84.1), "gunmetal")
    part.ring(19.15, 20.3, .6, (63, -87, -84.75), "rubber")
    part.cylinder(19.45, .65, (63, -87, -84.51), "speaker-mesh", sections=64)
    for j in range(-9, 10):
        y = j * 2
        for i in range(-9, 10):
            x = 2 * i + (j % 2)
            if x*x + y*y < 18.7**2:
                part.cylinder(.48, .09, (63 + x, -87 + y, -84.91), "socket", sections=8)
    part.rounded((15, 3, .22), .45, (63, -116, -83.89), "gunmetal", bevel=.08)
    part.cylinder(4.5, 3, (63, -112, -25.2), "gunmetal")
    part.cable([(66, -118, -28), (69, -124, -28), (74, -127, -32), (81, -129, -34)], 1.05)
    part.finish()

    part = Component("audio", add)
    part.rounded((52, 33, 10.5), 4, (-48, -68, -47), "black", bevel=1.15)
    part.rounded((50, 31, 1.1), 3.4, (-48, -68, -41.2), "gunmetal", bevel=.3)
    for i, color in enumerate(["green", "socket", "red"]):
        y = -78 + i * 10
        part.ring(1.7, 3.1, 1.2, (-22.1, y, -47), color, axis="x")
        part.cylinder(1.72, .7, (-22.55, y, -47), "socket", axis="x")
    part.cylinder(6.9, 2.4, (-52, -66, -39.95), "bezel", sections=64)
    part.ring(5.5, 6.7, .35, (-52, -66, -38.65), "steel")
    for angle in np.linspace(0, 2 * np.pi, 46, endpoint=False):
        part.cylinder(.25, 1.4, (-52 + 6.88 * np.cos(angle), -66 + 6.88 * np.sin(angle), -39.9),
                      "rubber", sections=8)
    part.box((3.6, .45, .07), (-51, -67.0, -38.72), "silkscreen")
    for y in [-74, -62]:
        part.rounded((6.6, 4.2, 1.05), .7, (-36, y, -40.2), "chip")
    part.cylinder(.9, .45, (-31, -64, -39.6), "green", sections=12)
    part.cable([(-75, -68, -47), (-82, -69, -47), (-89, -66, -47),
                (-93, -57, -47), (-92, -49, -47), (-86, -44, -47)], 1.3)
    part.rounded((12, 10, 7), 1.38, (-80, -43.8, -47), "black", bevel=.65)
    part.box((10, 10.8, 4.5), (-69, -43.8, -47), "steel")
    part.box((.3, 6.8, 2.15), (-63.9, -43.8, -47), "socket")
    part.finish()

    part = Component("mic", add)
    part.cylinder(4.05, 13.5, (-64, -9, -42), "black", axis="y")
    foam = trimesh.creation.uv_sphere(count=[26, 36])
    foam.apply_scale([6.7, 8.8, 6.7])
    part.put(foam, (-64, .05, -42), "foam")
    part.box((6, 14, 1.6), (-64, -8.8, -46.4), "gunmetal")
    part.rounded((7, 12, 1.65), 1.3, (-64, -10.7, -49.3), "black")
    part.cylinder(.85, 7.8, (-64, -4.4, -48), "steel", axis="x", sections=16)
    for y in np.linspace(-16, -12, 5):
        part.ring(2.7, 3.35, .39, (-64, y, -42), "rubber", axis="y")
    part.cable([(-64, -15.8, -42), (-64, -21, -42), (-61, -27, -42),
                (-54, -29, -42), (-48, -26, -42), (-45, -20, -42)], 1)
    part.cylinder(3.05, 8, (-45, -15.6, -42), "black", axis="y")
    part.cylinder(1.75, 10, (-45, -6.4, -42), "gold", axis="y")
    for y in [-9, -6.3, -3.75]:
        part.ring(1.35, 1.77, .62, (-45, y, -42), "black", axis="y")
    part.finish()


def power(add):
    part = Component("power", add)
    # Model coordinates are outside the shell, beside the robot's feet.
    part.rounded((47, 47, 30), 5, (195, -128, -40), "porcelain", bevel=2.3)
    part.rounded((45.1, 45.1, 1.45), 4.7, (195, -128, -25.18), "cream", bevel=.43)
    for x in [185.5, 204.5]:
        part.cylinder(2.2, 16, (x, -128, -62.7), "steel", sections=48)
        part.cylinder(2.22, 6.8, (x, -128, -58.25), "rubber")
    part.cylinder(3.6, 5.2, (195, -103, -39), "porcelain", axis="y")
    part.cable([(195, -101, -39), (194, -93, -38), (190, -85, -36),
                (183, -79, -35), (173, -78, -35), (163, -80, -35),
                (153, -83, -35), (146, -83, -35)], 1.65, "cream")
    part.rounded((11.6, 8, 5.2), 1.6, (140.2, -83, -35), "porcelain", bevel=.7)
    part.box((5.4, 8.2, 2.65), (132, -83, -35), "steel")
    part.box((.18, 6.2, 1.3), (129.22, -83, -35), "socket")
    part.finish()


def magnets(add):
    front_holes = [(-103.168, -111.152), (-103.168, 111.152), (103.168, -111.152), (103.168, 111.152),
                   (-80.752, -133.552), (-80.752, 133.552), (80.752, -133.552), (80.752, 133.552)]
    rear_holes = [(0, -107.2), (0, -16.47), (-44.82, -107.21), (44.8, -107.2)]
    for name, holes, z in [
        ("magnet-front", front_holes, -2.8), ("magnet-body", front_holes, -6.84),
        ("magnet-hatch", rear_holes, -94.34), ("magnet-frame", rear_holes, -89.44),
    ]:
        part = Component(name, add)
        for x, y in holes:
            part.cylinder(4, 2.8, (x, y, z), "magnet", sections=48)
            part.cylinder(3.9, 3, (x, y, z), "steel", sections=48)
        part.finish()


def add_hardware(add):
    display(add)
    pi_and_cooler(add)
    camera(add)
    audio(add)
    power(add)
    magnets(add)
