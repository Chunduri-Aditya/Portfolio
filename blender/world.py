"""The portfolio world: five districts, one station per project.

Run from the repo root:

    blender -b --factory-startup --python blender/world.py -- [--still] [--no-bake] [--samples N]

Writes:
    public/world/world.glb     the districts, light baked into textures. Each district is one
                               object, each station is its own object (station__<project id>)
                               and each working part is its own object (part__<district>__<name>),
                               so the page can move them
    src/world/world.json       where each district and each station stands (site coordinates)
    blender/out/world.blend    the scene before baking, to open and adjust by hand
    blender/out/world-still.png  one Cycles render from the site's camera angle (with --still)

Style: isometric studio. Solid matte blocks under soft studio light, seen from
one fixed three quarter angle. The light is baked here, so the page only shows
pictures on simple shapes and needs no lights of its own.

The world is turned by the visitor, so it has no back: the landmark stands in
the middle of its plate, stations stand at the corners, and the district's
colour runs along all four edges.

The picture carries no text and no number. Names and statuses are live text on
the page, read from src/data/content.ts. The list of projects below has to
match that file; src/world/worldData.test.ts fails when it does not.

Site coordinates (three.js, Y up): x = Blender x, y = Blender z, z = -Blender y.
"""

import json
import math
import os
import sys

import bpy
from mathutils import Vector

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "blender", "out")
WORLD = os.path.join(REPO, "public", "world")
DATA = os.path.join(REPO, "src", "world", "world.json")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 128
BAKE = "--no-bake" not in ARGS
STILL = "--still" in ARGS
BAKE_SIZE = 2048


def lin(h):
    def one(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = h.lstrip("#")
    return tuple(one(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


# Palette: tailwind.config.js for the accents, plus the neutrals of this style.
PORCELAIN = lin("#dfe6ea")
STONE = lin("#8e9daa")
SLATE = lin("#3d4c5a")
PLATE = lin("#1b2733")
PLATE_TOP = lin("#243342")
DARK = lin("#0f1720")
GLASS = lin("#9cc7e6")
GOLD = lin("#e3b23c")

# The five districts. `at` is the centre of the plate on the ground. They form
# a cross with the proving ground in the middle, so each bridge meets the
# middle of a plate's edge, where nothing stands in the rover's way.
DISTRICTS = [
    dict(key="proving-ground", title="Safety and evaluation", accent=lin("#17b3b3"), accent_hex="#17b3b3",
         at=(0.0, 0.0), projects=["agent-shield", "freeze-gate", "blackbox-lab", "metalearnml"]),
    dict(key="gatehouse", title="Agent security", accent=lin("#2f8fe0"), accent_hex="#2f8fe0",
         at=(0.0, 10.4), projects=["taintgate", "traderbot", "sourcewarden", "spectraguard"]),
    dict(key="control-room", title="Agents and orchestration", accent=lin("#6d82e8"), accent_hex="#6d82e8",
         at=(10.4, 0.0), projects=["twin", "company-agents", "akashic-tree"]),
    dict(key="archive", title="Retrieval and memory", accent=lin("#22c48c"), accent_hex="#22c48c",
         at=(-10.4, 0.0), projects=["ai-health-journal", "profile-rag", "persona-rag", "chatdb"]),
    dict(key="studio", title="Vision and audio", accent=lin("#c1743a"), accent_hex="#c1743a",
         at=(0.0, -10.4), projects=["racket-vision", "attention-drift-detector", "ai-remixmate"]),
]
FEATURED = {"agent-shield", "ai-health-journal", "metalearnml", "twin", "taintgate", "racket-vision"}

# Bridges between the middle plate and its four neighbours: (centre, size) on the ground.
BRIDGES = [((0.0, 5.2), (2.0, 1.7)), ((0.0, -5.2), (2.0, 1.7)), ((5.2, 0.0), (1.7, 2.0)), ((-5.2, 0.0), (1.7, 2.0))]
# Where the drone waits when the page opens, over the middle plate.
DRONE_START = (0.0, -3.3)
# The drone is built and baked out here, clear of every shadow, and placed by the page.
DRONE_BAKE_AT = (26.0, -26.0)

# Footprints of what stands on the ground, collected while the world is built.
# The site used them while the visitor drove a rover. The drone flies over
# everything, so they are no longer written to world.json.
BLOCKS = []

PLATE_SIZE = 9.2
PLATE_HEIGHT = 0.5
# Stations stand at the corners of the plate, the landmark in the middle.
# Far enough out that the rover can pass between a pedestal and the landmark.
CORNER = 3.55
STATION_SPOTS = {
    3: [(-CORNER, -CORNER), (CORNER, -CORNER), (CORNER, CORNER)],
    4: [(-CORNER, -CORNER), (CORNER, -CORNER), (CORNER, CORNER), (-CORNER, CORNER)],
}
LANDMARK_AT = (0.0, 0.0)


# --- small modelling kit -----------------------------------------------------

MATERIALS = {}


def material(name, colour, rough=0.75, glow=0.0):
    if name not in MATERIALS:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*colour, 1)
        bsdf.inputs["Roughness"].default_value = rough
        if glow:
            bsdf.inputs["Emission Color"].default_value = (*colour, 1)
            bsdf.inputs["Emission Strength"].default_value = glow
        MATERIALS[name] = mat
    return MATERIALS[name]


def smooth_round_parts():
    """Round sides smooth, flat ends flat."""
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    except AttributeError:
        bpy.ops.object.shade_smooth()


class Kit:
    """Builds shapes relative to one origin and remembers them in named groups.

    Every group becomes one object in the file. "base" is the plate and the
    landmark. A station or a working part gets a group of its own, so the page
    can move it without moving the rest.
    """

    def __init__(self, origin, accent, key):
        self.origin = Vector((origin[0], origin[1], 0.0))
        self.key = key
        self.current = key
        self.blocks = True
        self.groups = {key: []}
        self.parts = self.groups[key]
        self.porcelain = material("Porcelain", PORCELAIN)
        self.stone = material("Stone", STONE)
        self.slate = material("Slate", SLATE)
        self.plate = material("Plate", PLATE)
        self.plate_top = material("PlateTop", PLATE_TOP)
        self.dark = material("Dark", DARK)
        self.glass = material("Glass", GLASS, rough=0.3)
        self.gold = material("Gold", GOLD, glow=0.25)
        self.accent = material(f"Accent-{key}", accent, glow=0.25)

    def use(self, name=None):
        """Send what is built next to the group `name`, or back to the base."""
        self.current = name or self.key
        self.parts = self.groups.setdefault(self.current, [])

    def part(self, name):
        self.use(f"part__{self.key}__{name}")

    def _keep(self, obj, mat, rot):
        obj.data.materials.append(mat)
        if rot:
            obj.rotation_euler = rot
        self.parts.append(obj)
        self._note_block(obj, upright=not rot or (rot[0] == 0 and rot[1] == 0))
        return obj

    def _note_block(self, obj, upright):
        """Remember the footprint of anything that stands on the ground and sticks up.

        Low things (floor strips, pads) can be driven over. Things that hang
        (a lintel, a beam, a roof) can be driven under. Working parts move, so
        they never block: the gate bar is up by the time the rover gets there.
        """
        if not self.blocks or not (self.current == self.key or self.current.startswith("station__")):
            return
        bpy.context.view_layer.update()
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        low, high = min(c.z for c in corners), max(c.z for c in corners)
        if high < TOP + 0.2 or low > TOP + 0.6:
            return
        xs, ys = [c.x for c in corners], [c.y for c in corners]
        if upright and obj.get("is_round"):
            BLOCKS.append(dict(x=(min(xs) + max(xs)) / 2, y=(min(ys) + max(ys)) / 2, r=(max(xs) - min(xs)) / 2))
        else:
            BLOCKS.append(dict(x0=min(xs), x1=max(xs), y0=min(ys), y1=max(ys)))

    def box(self, size, at, mat, bevel=0.05, rot=None):
        bpy.ops.mesh.primitive_cube_add(size=1, location=self.origin + Vector(at))
        obj = bpy.context.active_object
        obj.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel:
            mod = obj.modifiers.new("Bevel", "BEVEL")
            mod.width = min(bevel, min(size) * 0.45)
            mod.segments = 3
        return self._keep(obj, mat, rot)

    def cyl(self, radius, height, at, mat, verts=40, rot=None, bevel=0.03, top_radius=None):
        if top_radius is None:
            bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=height,
                                                location=self.origin + Vector(at))
        else:
            bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius, radius2=top_radius, depth=height,
                                            location=self.origin + Vector(at))
        obj = bpy.context.active_object
        if bevel:
            mod = obj.modifiers.new("Bevel", "BEVEL")
            mod.width = min(bevel, radius * 0.4, height * 0.4)
            mod.segments = 2
            mod.limit_method = "ANGLE"
        smooth_round_parts()
        obj["is_round"] = True
        return self._keep(obj, mat, rot)

    def ring(self, radius, thickness, at, mat, rot=None):
        bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thickness,
                                         major_segments=64, minor_segments=14,
                                         location=self.origin + Vector(at))
        obj = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        return self._keep(obj, mat, rot)

    def ball(self, radius, at, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, segments=32, ring_count=16,
                                             location=self.origin + Vector(at))
        obj = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        return self._keep(obj, mat, None)

    def join(self):
        """One object per group. Each turns and scales about its own middle."""
        joined = []
        for name, parts in self.groups.items():
            bpy.ops.object.select_all(action="DESELECT")
            for obj in parts:
                obj.select_set(True)
            bpy.context.view_layer.objects.active = parts[0]
            bpy.ops.object.convert(target="MESH")          # applies the bevels
            if len(parts) > 1:
                bpy.ops.object.join()
            obj = bpy.context.active_object
            obj.name = name
            obj.data.name = name
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
            joined.append(obj)
        return joined


TOP = PLATE_HEIGHT        # everything stands on the plate


def plate(k):
    k.box((PLATE_SIZE, PLATE_SIZE, PLATE_HEIGHT), (0, 0, PLATE_HEIGHT / 2), k.plate, bevel=0.16)
    k.box((PLATE_SIZE - 0.7, PLATE_SIZE - 0.7, 0.06), (0, 0, TOP + 0.03), k.plate_top, bevel=0.02)
    # The district's colour runs along all four edges: the world has no back.
    edge = PLATE_SIZE / 2 - 0.2
    for side in (-edge, edge):
        k.box((PLATE_SIZE - 1.0, 0.10, 0.07), (0, side, TOP + 0.035), k.accent, bevel=0.02)
        k.box((0.10, PLATE_SIZE - 1.0, 0.07), (side, 0, TOP + 0.035), k.accent, bevel=0.02)


def pedestal(k, x, y, featured):
    k.box((1.7, 1.7, 0.22), (x, y, TOP + 0.11), k.slate, bevel=0.06)
    k.box((1.42, 1.42, 0.10), (x, y, TOP + 0.27), k.stone, bevel=0.04)
    if featured:
        # Featured projects carry a gold corner marker.
        k.box((0.24, 0.24, 0.42), (x + 0.64, y - 0.64, TOP + 0.43), k.gold, bevel=0.05)
    return TOP + 0.32


# --- landmarks: one per district ---------------------------------------------

def proving_ground(k):
    """A test gantry with a target ring, and a measured track in front of it."""
    x, y = LANDMARK_AT
    for side in (-1.7, 1.7):
        k.box((0.55, 0.55, 3.7), (x + side, y, TOP + 1.85), k.porcelain, bevel=0.07)
        k.box((0.85, 0.85, 0.22), (x + side, y, TOP + 0.11), k.stone, bevel=0.05)
    k.box((4.4, 0.6, 0.5), (x, y, TOP + 3.9), k.porcelain, bevel=0.08)
    # The target turns on its hanger when a visitor comes to this district.
    k.part("target")
    k.ring(0.95, 0.075, (x, y, TOP + 2.05), k.accent, rot=(math.pi / 2, 0, 0))
    k.cyl(0.42, 0.08, (x, y, TOP + 2.05), k.porcelain, rot=(math.pi / 2, 0, 0))
    k.cyl(0.14, 0.14, (x, y, TOP + 2.05), k.accent, rot=(math.pi / 2, 0, 0))
    k.use()
    k.box((0.07, 0.07, 0.75), (x, y, TOP + 3.3), k.slate, bevel=0)
    # The track: a strip with posts of rising height, the things being measured.
    k.box((4.6, 1.1, 0.08), (x, y - 1.9, TOP + 0.04), k.slate, bevel=0.03)
    for i, h in enumerate((0.5, 0.8, 1.15, 1.5)):
        px = x - 1.65 + i * 1.1
        k.cyl(0.16, h, (px, y - 1.9, TOP + 0.08 + h / 2), k.porcelain)
        k.cyl(0.19, 0.08, (px, y - 1.9, TOP + 0.12 + h), k.accent)
    # A small booth for whoever reads the result.
    k.box((1.3, 1.1, 1.1), (x, y + 2.3, TOP + 0.55), k.stone, bevel=0.07)
    k.box((1.0, 0.06, 0.45), (x, y + 1.74, TOP + 0.72), k.glass, bevel=0.02)
    k.box((1.5, 1.3, 0.12), (x, y + 2.3, TOP + 1.16), k.porcelain, bevel=0.04)


def gatehouse(k):
    """Two towers, a wall, and one way through with a bar across it."""
    x, y = LANDMARK_AT
    for side in (-1.95, 1.95):
        k.box((1.4, 1.4, 3.5), (x + side, y, TOP + 1.75), k.porcelain, bevel=0.08)
        k.box((1.65, 1.65, 0.3), (x + side, y, TOP + 3.65), k.stone, bevel=0.06)
        for cx in (-0.55, 0.55):
            for cy in (-0.55, 0.55):
                k.box((0.4, 0.4, 0.38), (x + side + cx, y + cy, TOP + 3.99), k.porcelain, bevel=0.05)
        k.box((0.3, 0.06, 0.7), (x + side, y - 0.71, TOP + 2.4), k.glass, bevel=0.02)
    k.box((2.5, 0.95, 0.95), (x, y, TOP + 2.75), k.porcelain, bevel=0.08)
    k.box((2.5, 1.15, 0.16), (x, y, TOP + 3.3), k.stone, bevel=0.05)
    # The bar lifts while a visitor is at the gatehouse.
    k.part("bar")
    k.box((2.44, 0.13, 0.13), (x, y - 0.3, TOP + 0.95), k.accent, bevel=0.03)
    k.use()
    k.box((0.16, 0.16, 1.0), (x - 1.2, y - 0.3, TOP + 0.5), k.slate, bevel=0.03)
    # Walls run back from the towers, so the gate is the only opening.
    for side in (-1.95, 1.95):
        k.box((0.8, 1.6, 2.2), (x + side, y + 1.45, TOP + 1.1), k.stone, bevel=0.07)
    k.box((2.6, 1.0, 0.07), (x, y - 1.4, TOP + 0.035), k.slate, bevel=0.02)


def control_room(k):
    """A stepped tower with a lit band, wired to three smaller nodes."""
    x, y = LANDMARK_AT
    k.box((2.7, 2.7, 1.5), (x, y, TOP + 0.75), k.porcelain, bevel=0.1)
    k.box((2.78, 2.78, 0.28), (x, y, TOP + 1.05), k.glass, bevel=0.04)
    k.box((2.0, 2.0, 1.3), (x, y, TOP + 2.15), k.porcelain, bevel=0.09)
    k.box((2.08, 2.08, 0.22), (x, y, TOP + 2.35), k.accent, bevel=0.04)
    k.box((1.25, 1.25, 1.0), (x, y, TOP + 3.3), k.stone, bevel=0.08)
    k.cyl(0.05, 1.3, (x, y, TOP + 4.45), k.slate, bevel=0)
    # The beacon grows while a visitor is at the control room.
    k.part("beacon")
    k.ball(0.17, (x, y, TOP + 5.15), k.accent)
    k.use()
    for nx, ny in ((3.1, 0.0), (0.0, -3.1), (-3.0, 3.0)):
        k.box((0.95, 0.95, 0.85), (x + nx, y + ny, TOP + 0.425), k.stone, bevel=0.08)
        k.box((0.7, 0.7, 0.1), (x + nx, y + ny, TOP + 0.9), k.accent, bevel=0.03)
        length = math.hypot(nx, ny) - 1.6
        angle = math.atan2(ny, nx)
        mid = (x + nx * 0.5 + math.cos(angle) * 0.45, y + ny * 0.5 + math.sin(angle) * 0.45, TOP + 0.06)
        k.box((length, 0.12, 0.08), mid, k.accent, bevel=0.02, rot=(0, 0, angle))


def archive(k):
    """A columned hall, with stacks of records outside it."""
    x, y = LANDMARK_AT
    k.box((4.4, 3.4, 0.28), (x, y, TOP + 0.14), k.stone, bevel=0.06)
    k.box((4.0, 3.0, 0.26), (x, y, TOP + 0.41), k.porcelain, bevel=0.06)
    k.box((3.3, 1.9, 2.1), (x, y + 0.35, TOP + 1.59), k.slate, bevel=0.06)
    for i in range(6):
        cx = x - 1.65 + i * 0.66
        k.cyl(0.17, 2.1, (cx, y - 1.1, TOP + 1.59), k.porcelain, verts=24)
        k.box((0.46, 0.46, 0.1), (cx, y - 1.1, TOP + 0.59), k.porcelain, bevel=0.03)
    k.box((4.2, 3.2, 0.34), (x, y, TOP + 2.81), k.porcelain, bevel=0.07)
    k.box((3.6, 2.6, 0.3), (x, y, TOP + 3.13), k.stone, bevel=0.07)
    k.box((2.6, 1.7, 0.26), (x, y, TOP + 3.41), k.porcelain, bevel=0.07)
    k.box((0.7, 0.06, 1.3), (x, y - 0.61, TOP + 1.19), k.accent, bevel=0.02)
    # Records: stacks of slabs, some of them marked.
    for sx, sy, n in ((-3.3, -0.5, 5), (-3.3, 0.7, 3), (-0.4, -2.9, 4)):
        for j in range(n):
            marked = j == n - 2
            mat = k.accent if marked else (k.porcelain if j % 2 == 0 else k.stone)
            if marked and n == 5:
                # One record slides out while a visitor is at the archive.
                k.part("record")
            k.box((0.95 - 0.03 * (j % 2), 0.7, 0.16), (x + sx, y + sy, TOP + 0.08 + j * 0.17), mat, bevel=0.03)
            k.use()


def studio(k):
    """A round stage with a backdrop, a camera, speakers and a lamp."""
    x, y = LANDMARK_AT
    k.cyl(2.25, 0.3, (x, y, TOP + 0.15), k.stone, verts=64, bevel=0.06)
    k.cyl(1.95, 0.1, (x, y, TOP + 0.35), k.porcelain, verts=64, bevel=0.03)
    k.box((4.0, 0.28, 2.9), (x, y + 1.9, TOP + 1.45), k.porcelain, bevel=0.1)
    k.box((3.3, 0.06, 1.9), (x, y + 1.74, TOP + 1.6), k.slate, bevel=0.03)
    # Camera on a post.
    k.cyl(0.07, 1.2, (x - 0.7, y - 0.5, TOP + 1.0), k.slate, bevel=0)
    k.cyl(0.32, 0.07, (x - 0.7, y - 0.5, TOP + 0.43), k.slate, bevel=0.02)
    k.box((0.75, 0.5, 0.5), (x - 0.7, y - 0.5, TOP + 1.82), k.porcelain, bevel=0.07)
    k.cyl(0.19, 0.4, (x - 0.7, y - 0.92, TOP + 1.82), k.accent, rot=(math.pi / 2, 0, 0))
    k.cyl(0.13, 0.06, (x - 0.7, y - 1.13, TOP + 1.82), k.dark, rot=(math.pi / 2, 0, 0), bevel=0)
    # Speakers.
    for j, h in enumerate((1.0, 0.7)):
        z = TOP + 0.4 + (h / 2 if j == 0 else 1.0 + h / 2)
        k.box((0.8, 0.7, h), (x + 1.0, y + 0.5, z), k.stone, bevel=0.06)
        k.cyl(0.22 if j == 0 else 0.16, 0.05, (x + 1.0, y + 0.14, z), k.dark, rot=(math.pi / 2, 0, 0), bevel=0)
        k.cyl(0.08, 0.06, (x + 1.0, y + 0.13, z), k.accent, rot=(math.pi / 2, 0, 0), bevel=0)
    # A lamp on a tall post.
    k.cyl(0.06, 3.0, (x + 2.6, y + 1.0, TOP + 1.5), k.slate, bevel=0)
    k.box((0.6, 0.45, 0.4), (x + 2.45, y + 0.85, TOP + 3.1), k.porcelain, bevel=0.06, rot=(0.35, 0, 0.5))
    k.box((0.5, 0.05, 0.3), (x + 2.34, y + 0.66, TOP + 3.02), k.gold, bevel=0.01, rot=(0.35, 0, 0.5))


# --- stations: one per project -----------------------------------------------

def station_proving(k, x, y, z, i):
    """A small test rig: a frame with a weight hanging in it."""
    h = 1.25 + 0.22 * (i % 3)
    for side in (-0.5, 0.5):
        k.box((0.16, 0.16, h), (x + side, y, z + h / 2), k.porcelain, bevel=0.03)
    k.box((1.3, 0.2, 0.16), (x, y, z + h + 0.08), k.porcelain, bevel=0.04)
    k.box((0.04, 0.04, h * 0.42), (x, y, z + h * 0.79), k.slate, bevel=0)
    k.box((0.36, 0.36, 0.36), (x, y, z + h * 0.44), k.accent, bevel=0.06)
    return z + h + 0.16


def station_gate(k, x, y, z, i):
    """A checkpoint booth with its own bar."""
    h = 1.0 + 0.15 * (i % 2)
    k.box((0.85, 0.85, h), (x - 0.25, y + 0.2, z + h / 2), k.porcelain, bevel=0.07)
    k.box((1.05, 1.05, 0.12), (x - 0.25, y + 0.2, z + h + 0.06), k.stone, bevel=0.04)
    k.box((0.5, 0.05, 0.32), (x - 0.25, y - 0.24, z + h * 0.62), k.glass, bevel=0.02)
    k.box((0.12, 0.12, 0.62), (x + 0.5, y - 0.45, z + 0.31), k.slate, bevel=0.03)
    k.box((1.15, 0.09, 0.09), (x + 0.02, y - 0.45, z + 0.58), k.accent, bevel=0.02)
    return z + h + 0.12


def station_control(k, x, y, z, i):
    """A console: a desk and a screen."""
    k.box((1.15, 0.6, 0.5), (x, y + 0.1, z + 0.25), k.porcelain, bevel=0.06)
    k.box((1.0, 0.36, 0.05), (x, y - 0.02, z + 0.53), k.slate, bevel=0.02, rot=(0.25, 0, 0))
    h = 0.75 + 0.15 * (i % 3)
    k.box((1.1, 0.1, h), (x, y + 0.42, z + 0.5 + h / 2), k.stone, bevel=0.04)
    k.box((0.92, 0.03, h - 0.2), (x, y + 0.36, z + 0.5 + h / 2), k.accent, bevel=0.01)
    return z + 0.5 + h


def station_archive(k, x, y, z, i):
    """A stack of records."""
    n = 5 + (i % 3)
    for j in range(n):
        mat = k.accent if j in (n - 2, 1 + i % 2) else (k.porcelain if j % 2 == 0 else k.stone)
        k.box((1.05 - 0.05 * (j % 2), 0.8 - 0.04 * ((j + 1) % 2), 0.15), (x, y, z + 0.075 + j * 0.16), mat, bevel=0.03)
    return z + n * 0.16


def station_studio(k, x, y, z, i):
    """Three different props: a court, a watched screen, a turntable."""
    if i == 0:      # racket-vision: a court with a net and a ball
        k.box((1.3, 1.0, 0.07), (x, y, z + 0.035), k.accent, bevel=0.02)
        k.box((1.1, 0.03, 0.01), (x, y, z + 0.075), k.porcelain, bevel=0)
        k.box((0.04, 1.06, 0.34), (x, y, z + 0.24), k.porcelain, bevel=0.01)
        k.ball(0.11, (x + 0.38, y - 0.2, z + 0.52), k.gold)
        return z + 0.7
    if i == 1:      # attention-drift-detector: a screen with a camera eye above it
        k.box((0.5, 0.3, 0.07), (x, y + 0.1, z + 0.035), k.slate, bevel=0.02)
        k.box((0.1, 0.1, 0.4), (x, y + 0.14, z + 0.27), k.slate, bevel=0.02)
        k.box((1.15, 0.09, 0.75), (x, y + 0.1, z + 0.84), k.porcelain, bevel=0.04)
        k.box((0.98, 0.03, 0.58), (x, y + 0.045, z + 0.84), k.slate, bevel=0.01)
        k.cyl(0.09, 0.1, (x, y + 0.03, z + 1.3), k.accent, rot=(math.pi / 2, 0, 0), bevel=0)
        return z + 1.4
    # ai-remixmate: a deck with two platters
    k.box((1.35, 0.85, 0.34), (x, y, z + 0.17), k.porcelain, bevel=0.06)
    station = k.parts
    for name, side in (("platter-a", -0.36), ("platter-b", 0.36)):
        # The platters spin while a visitor points at the deck. The mark near
        # the rim is what makes a spinning disc look like it spins.
        k.part(name)
        k.cyl(0.26, 0.05, (x + side, y + 0.05, z + 0.365), k.dark, bevel=0)
        k.cyl(0.08, 0.06, (x + side, y + 0.05, z + 0.375), k.accent, bevel=0)
        k.box((0.05, 0.12, 0.012), (x + side, y + 0.23, z + 0.392), k.porcelain, bevel=0)
    k.parts = station
    k.box((0.1, 0.34, 0.05), (x, y - 0.2, z + 0.365), k.slate, bevel=0.01)
    return z + 0.5


def ground():
    """The bridges between the plates, and the drone the visitor flies."""
    k = Kit((0.0, 0.0), GOLD, "ground")
    k.blocks = False
    for (x, y), (w, d) in BRIDGES:
        k.box((w, d, 0.34), (x, y, TOP - 0.19), k.plate, bevel=0.08)
        k.box((w - 0.25, d - 0.25, 0.05), (x, y, TOP), k.plate_top, bevel=0.02)
        # A rail along each side, low enough to read as a kerb.
        along_x = w < d
        for side in (-1, 1):
            if along_x:
                k.box((w, 0.08, 0.1), (x, y + side * (d / 2 - 0.1), TOP + 0.05), k.slate, bevel=0.02)
            else:
                k.box((0.08, d, 0.1), (x + side * (w / 2 - 0.1), y, TOP + 0.05), k.slate, bevel=0.02)

    # The drone: a small porcelain body with a camera at the nose, four arms,
    # a guard ring at the end of each, two skids and a gold light on its back.
    # Its nose points along +X here; the page turns it. The four rotors are
    # parts of their own, so the page can turn them while the drone flies.
    x, y = DRONE_BAKE_AT
    z = TOP + 1.0
    reach = 0.37
    k.use("drone")
    k.box((0.5, 0.3, 0.13), (x, y, z), k.porcelain, bevel=0.05)
    k.box((0.24, 0.22, 0.08), (x - 0.05, y, z + 0.09), k.stone, bevel=0.035)
    k.box((0.05, 0.2, 0.08), (x + 0.26, y, z - 0.005), k.glass, bevel=0.02)
    k.ball(0.045, (x - 0.14, y, z + 0.15), k.gold)
    for side in (-1, 1):
        k.box((0.4, 0.035, 0.03), (x, y + side * 0.13, z - 0.14), k.slate, bevel=0.012)
        for end in (-0.14, 0.14):
            k.cyl(0.012, 0.1, (x + end, y + side * 0.13, z - 0.09), k.slate, verts=8, bevel=0)
    for ax in (-1, 1):
        for ay in (-1, 1):
            k.box((0.4, 0.05, 0.035), (x + ax * reach / 2, y + ay * reach / 2, z + 0.01), k.slate,
                  bevel=0.014, rot=(0, 0, math.atan2(ay, ax)))
            k.cyl(0.04, 0.09, (x + ax * reach, y + ay * reach, z + 0.045), k.dark, verts=12, bevel=0.01)
            k.ring(0.2, 0.016, (x + ax * reach, y + ay * reach, z + 0.1), k.stone)
    for name, ax, ay in (("a", 1, 1), ("b", 1, -1), ("c", -1, -1), ("d", -1, 1)):
        k.part(f"rotor-{name}")
        for turn in (0.0, math.pi / 2):
            k.box((0.36, 0.04, 0.008), (x + ax * reach, y + ay * reach, z + 0.1), k.dark, bevel=0, rot=(0, 0, turn))
    k.use()
    return k.join()


LANDMARKS = {"proving-ground": proving_ground, "gatehouse": gatehouse, "control-room": control_room,
             "archive": archive, "studio": studio}
STATIONS = {"proving-ground": station_proving, "gatehouse": station_gate, "control-room": station_control,
            "archive": station_archive, "studio": station_studio}


# --- scene, light, camera ----------------------------------------------------

def setup():
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"

    # Studio light: a soft cool sky all around, and one big warm lamp high on the left.
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.66, 0.80, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    scene.world = world

    bpy.ops.object.light_add(type="SUN", location=(0, 0, 20))
    sun = bpy.context.active_object
    sun.name = "Key"
    sun.data.energy = 2.6
    sun.data.angle = math.radians(18)           # a wide lamp gives soft shadow edges
    sun.data.color = (1.0, 0.96, 0.90)
    sun.rotation_euler = (math.radians(42), 0, math.radians(-38))
    return scene


def camera(scene):
    """The site's view: true isometric, looking from the front right."""
    data = bpy.data.cameras.new("Iso")
    data.type = "ORTHO"
    data.ortho_scale = 44
    cam = bpy.data.objects.new("Iso", data)
    scene.collection.objects.link(cam)
    direction = Vector((1, -1, 0.8165)).normalized()       # 35.26 degrees above the ground
    target = Vector((0, 0, 1.0))
    cam.location = target + direction * 60
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return cam


def site(p):
    """Blender (x, y, z) to the page's (x, y, z), rounded for a small file."""
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


WALK = []        # where there is ground to drive on: the plates and the bridges


def build():
    districts, data = [], []
    for d in DISTRICTS:
        k = Kit(d["at"], d["accent"], d["key"])
        plate(k)
        LANDMARKS[d["key"]](k)
        stations = []
        spots = STATION_SPOTS[len(d["projects"])]
        for i, (project, (x, y)) in enumerate(zip(d["projects"], spots)):
            k.use(f"station__{project}")
            z = pedestal(k, x, y, project in FEATURED)
            top = STATIONS[d["key"]](k, x, y, z, i)
            k.use()
            stations.append(dict(
                id=project,
                at=site((d["at"][0] + x, d["at"][1] + y, TOP)),
                top=round(top, 3),
                radius=1.0,
            ))
        districts.append(k.join())
        half = PLATE_SIZE / 2
        WALK.append(dict(x0=d["at"][0] - half, x1=d["at"][0] + half, y0=d["at"][1] - half, y1=d["at"][1] + half))
        data.append(dict(
            key=d["key"], title=d["title"], accent=d["accent_hex"],
            at=site((d["at"][0], d["at"][1], 0.0)),
            size=PLATE_SIZE,
            # The name floats over the landmark, so it is in view from every side.
            label=site((d["at"][0], d["at"][1], 6.2)),
            stations=stations,
        ))
    for (x, y), (w, d) in BRIDGES:
        WALK.append(dict(x0=x - w / 2, x1=x + w / 2, y0=y - d / 2, y1=y + d / 2))
    return districts, data


def site_rect(r):
    """A footprint on the ground in the page's coordinates: z is minus Blender's y."""
    if "r" in r:
        return dict(x=round(r["x"], 2), z=round(-r["y"], 2), r=round(r["r"], 2))
    return dict(x0=round(r["x0"], 2), x1=round(r["x1"], 2), z0=round(-r["y1"], 2), z1=round(-r["y0"], 2))


def bake(scene, key, objects, size=BAKE_SIZE):
    """Light, shadow and colour of one district into one picture.

    The district, its stations and its working parts are separate objects that
    share the picture: they are unwrapped together, so no two of them use the
    same patch of it.
    """
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")

    image = bpy.data.images.new(f"light-{key}", size, size, alpha=False)
    for obj in objects:
        for slot in obj.material_slots:
            nodes = slot.material.node_tree.nodes
            node = nodes.get("BakeTarget") or nodes.new("ShaderNodeTexImage")
            node.name = "BakeTarget"
            node.image = image
            nodes.active = node

    settings = scene.render.bake
    settings.use_pass_direct = True
    settings.use_pass_indirect = True
    settings.use_pass_diffuse = True
    settings.use_pass_emit = True
    settings.use_pass_glossy = False
    settings.use_pass_transmission = False
    settings.margin = 6
    settings.use_clear = False          # every object adds to the same picture
    bpy.ops.object.bake(type="COMBINED")

    path = os.path.join(OUT, f"light-{key}.png")
    image.filepath_raw = path
    image.file_format = "PNG"
    image.save()
    print("WORLD baked", key, len(objects), "objects")
    return image


def use_baked(obj, image):
    name = f"Baked-{image.name}"
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        bsdf = nodes["Principled BSDF"]
        bsdf.inputs["Roughness"].default_value = 1.0
        mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.data.polygons.foreach_set("material_index", [0] * len(obj.data.polygons))


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORLD, exist_ok=True)
    scene = setup()
    districts, data = build()
    extras = ground()
    drone = next(o for o in extras if o.name == "drone")
    cam = camera(scene)
    everything = [obj for group in districts for obj in group] + extras
    print("WORLD verts", sum(len(o.data.vertices) for o in everything), "objects", len(everything))

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "world.blend"))

    if STILL:
        scene.render.resolution_x, scene.render.resolution_y = 1920, 1200
        scene.render.film_transparent = True
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        scene.render.filepath = os.path.join(OUT, "world-still.png")
        bpy.ops.render.render(write_still=True)
        print("WORLD still", scene.render.filepath)

    os.makedirs(os.path.dirname(DATA), exist_ok=True)
    with open(DATA, "w") as f:
        json.dump(dict(
            camera=dict(direction=site(Vector((1, -1, 0.8165)).normalized()), target=site((0, 0, 1.0)), span=44),
            districts=data,
            walk=[site_rect(r) for r in WALK],
            drone=dict(
                # The point on the ground it waits over when the page opens.
                start=site((DRONE_START[0], DRONE_START[1], TOP)),
                # Height of its own middle above its skids. The page keeps it clear of what is under it.
                middle=round(drone.dimensions.z / 2, 3),
            ),
        ), f, indent=1)
        f.write("\n")

    if not BAKE:
        return
    for d, group in zip(DISTRICTS, districts):
        image = bake(scene, d["key"], group)
        for obj in group:
            use_baked(obj, image)
    image = bake(scene, "ground", extras, size=1024)
    for obj in extras:
        use_baked(obj, image)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in everything:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = everything[0]
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(WORLD, "world.glb"),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_normals=False,
        export_tangents=False,
        export_texcoords=True,
        export_vertex_color="NONE",
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_meshopt_compression_enable=True,
        export_meshopt_extension="EXT_meshopt_compression",
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    print("WORLD glb bytes", os.path.getsize(os.path.join(WORLD, "world.glb")))


main()
