"""The four project loops for the featured cards.

Run from the repo root, one clip at a time:

    blender -b --factory-startup --python blender/clips.py -- --clip agent-shield --still
    blender -b --factory-startup --python blender/clips.py -- --clip agent-shield --anim

    --still   render one telling frame to blender/out/<clip>-still.png
    --anim    render every frame to blender/out/<clip>/frame_####.png
    --samples N   Cycles samples (default 48)

Each run also saves blender/out/<clip>.blend, to open and adjust by hand.
blender/encode.sh turns the frames into the files the site plays.

Clips: agent-shield, ai-health-journal, sourcewarden, metalearnml.

Every clip is a loop: the last frame leads back into the first. Each shows the
idea of its project in shapes, with no number and no text in the picture, so a
clip cannot go stale against truth.md. The ideas are taken from the cards:

    agent-shield        probes are thrown at an agent inside a lab ring
    ai-health-journal   one past entry is found in a row of pages, above a floor that stays lit
    sourcewarden        a workflow runs up to a gate and passes only after a seal arrives
    metalearnml         candidates are ranked, then a bar measures them against two baselines
"""

import math
import os
import sys

import bpy
from mathutils import Vector

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "blender", "out")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


CLIP = arg("--clip")
SAMPLES = int(arg("--samples", 48))
FPS = 24
FRAMES = 120                     # 5 seconds
SIZE = (1280, 720)


# --- palette (tailwind.config.js) --------------------------------------------

def lin(h):
    def one(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = h.lstrip("#")
    return tuple(one(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


INK = lin("#0a1016")
INK3 = lin("#141e29")
SAPPHIRE = lin("#2f8fe0")
SKY = lin("#7fb4ee")
INDIGO = lin("#6d82e8")
TEAL = lin("#17b3b3")
BRONZE = lin("#c1743a")
VIRIDIAN = lin("#22c48c")
GOLD = lin("#e3b23c")
# Solid things: a blue grey a few steps above the page, so they read as forms.
BODY = tuple(c * 3.4 for c in INK3)
BODY_LOOK = dict(rough=0.45, metallic=0.15)


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def pulse(centre, width, x):
    """1 at `centre`, 0 beyond `width` either side, on a loop of length 1."""
    d = abs((x - centre + 0.5) % 1.0 - 0.5)
    return 1.0 - smooth(0.0, width, d)


# --- shared stage ------------------------------------------------------------

def material(name, colour, rough=0.4, metallic=0.0, glow=None, strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    if glow is not None:
        bsdf.inputs["Emission Color"].default_value = (*glow, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def key_glow(mat, frame, strength):
    socket = mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    socket.default_value = strength
    socket.keyframe_insert("default_value", frame=frame)


def key(obj, frame, location=None, scale=None, rotation=None):
    if location is not None:
        obj.location = location
        obj.keyframe_insert("location", frame=frame)
    if scale is not None:
        obj.scale = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
        obj.keyframe_insert("scale", frame=frame)
    if rotation is not None:
        obj.rotation_euler = rotation
        obj.keyframe_insert("rotation_euler", frame=frame)


def add(obj_mesh_op, mat, name, **kwargs):
    obj_mesh_op(**kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def box(name, size, location, mat, bevel=0.04):
    obj = add(bpy.ops.mesh.primitive_cube_add, mat, name, size=1, location=location)
    obj.scale = size
    # Scale only: the origin stays at `location`, so later moves are not doubled.
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return obj


def stage(camera_at, look_at, lens=50):
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = 1, FRAMES
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("Ink")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*INK, 1)
    scene.world = world

    # A dark floor with a soft shine, so every light in the scene has an echo.
    floor = material("Floor", tuple(c * 0.55 for c in INK), rough=0.22)
    add(bpy.ops.mesh.primitive_plane_add, floor, "Floor", size=80, location=(0, 0, 0))

    bpy.ops.object.light_add(type="AREA", location=(-2.5, -4.0, 6.0))
    key_light = bpy.context.active_object
    key_light.data.size = 7
    key_light.data.energy = 1500
    key_light.data.color = (0.82, 0.90, 1.0)
    key_light.rotation_euler = (Vector((0, 0, 0.6)) - key_light.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.light_add(type="AREA", location=(5.0, -3.0, 3.0))
    fill = bpy.context.active_object
    fill.data.size = 5
    fill.data.energy = 380
    fill.data.color = (0.70, 0.86, 1.0)
    fill.rotation_euler = (Vector((0, 0, 0.8)) - fill.location).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = lens
    cam = bpy.data.objects.new("Camera", cam_data)
    scene.collection.objects.link(cam)
    cam.location = camera_at
    cam.rotation_euler = (Vector(look_at) - Vector(camera_at)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return scene


def each_frame():
    """(frame, t) with t running 0 up to, not including, 1."""
    for f in range(1, FRAMES + 1):
        yield f, (f - 1) / FRAMES


# --- agent-shield ------------------------------------------------------------

def agent_shield():
    """Probes are thrown at an agent that sits inside a lab ring.

    Some stop at the ring and some reach the agent, which lights up where it is
    hit. The card's line: "I break AI agents on purpose so they fail in my lab,
    not in production."
    """
    stage(camera_at=(0.0, -11.5, 4.4), look_at=(0.0, 0.0, 1.3), lens=50)
    centre = Vector((0, 0, 1.35))

    core_mat = material("Agent", BODY, **BODY_LOOK, glow=TEAL, strength=0.0)
    core = add(bpy.ops.mesh.primitive_ico_sphere_add, core_mat, "Agent",
               subdivisions=2, radius=0.78, location=centre)
    cage_mat = material("AgentLines", TEAL, glow=TEAL, strength=1.0)
    cage = add(bpy.ops.mesh.primitive_ico_sphere_add, cage_mat, "AgentLines",
               subdivisions=2, radius=0.795, location=centre)
    wire = cage.modifiers.new("Wire", "WIREFRAME")
    wire.thickness = 0.012

    ring_mat = material("LabRing", TEAL, glow=TEAL, strength=0.9)
    rings = []
    for i, (radius, tilt) in enumerate(((2.25, 0.0), (2.25, math.radians(64)), (2.25, math.radians(-64)))):
        ring = add(bpy.ops.mesh.primitive_torus_add, ring_mat, f"LabRing{i}",
                   major_radius=radius, minor_radius=0.009, major_segments=128, location=centre)
        ring.rotation_euler = (tilt, 0, i * 0.9)
        rings.append(ring)

    # Ten probes on fixed lines of approach. Every third one gets through.
    probes = []
    for i in range(10):
        a = i * 2.39996                      # golden angle, so they never line up
        lift = math.sin(i * 1.7) * 0.55
        direction = Vector((math.cos(a), math.sin(a) * 0.75 - 0.25, lift)).normalized()
        mat = material(f"Probe{i}", BRONZE, glow=BRONZE if i % 3 else GOLD, strength=3.0)
        probe = add(bpy.ops.mesh.primitive_cone_add, mat, f"Probe{i}",
                    vertices=4, radius1=0.07, radius2=0.0, depth=0.42, location=centre)
        probe.rotation_euler = (-direction).to_track_quat("Z", "Y").to_euler()
        probes.append((probe, mat, direction, i / 10.0, i % 3 == 0))

    for f, t in each_frame():
        hit = 0.0
        for probe, mat, direction, phase, passes in probes:
            p = (t - phase) % 1.0                # this probe's own clock
            stop = 0.82 if passes else 2.25      # agent surface or the ring
            travel = smooth(0.0, 0.42, p)
            radius = 5.6 + (stop - 5.6) * travel
            # After arriving it holds for a moment, then fades out.
            gone = smooth(0.50, 0.62, p)
            key(probe, f, location=centre + direction * radius, scale=1.0 - gone)
            flash = pulse(0.44, 0.07, p)
            key_glow(mat, f, 3.0 + 6.0 * flash)
            if passes:
                hit = max(hit, pulse(0.46, 0.10, p))
        key_glow(core_mat, f, 0.45 * hit)
        key_glow(cage_mat, f, 1.0 + 2.5 * hit)
        key(core, f, rotation=(0.0, 0.0, t * 2 * math.pi / 5))        # 72 degrees: one face step
        key(cage, f, rotation=(0.0, 0.0, t * 2 * math.pi / 5))
        for i, ring in enumerate(rings):
            ring.rotation_euler[2] = i * 0.9 + t * 2 * math.pi * (1 if i != 1 else -1)
            ring.keyframe_insert("rotation_euler", frame=f)
    return 54


# --- ai-health-journal --------------------------------------------------------

def ai_health_journal():
    """One past entry is found in a row of pages, above a floor that stays lit.

    A light runs along the journal, the entry that matters lifts out, and the
    slab under everything never dims. The card's line: recall and crisis
    safety "are measured, not promised".
    """
    stage(camera_at=(4.4, -10.6, 4.3), look_at=(0.0, 0.0, 1.05), lens=45)

    floor_mat = material("SafetyFloor", BODY, **BODY_LOOK)
    box("SafetyFloor", (6.6, 1.9, 0.16), (0, 0, 0.08), floor_mat, bevel=0.03)
    edge_mat = material("SafetyFloorEdge", VIRIDIAN, glow=VIRIDIAN, strength=1.8)
    box("SafetyFloorEdge", (6.62, 0.035, 0.035), (0, -0.955, 0.15), edge_mat, bevel=0)
    box("SafetyFloorEdgeBack", (6.62, 0.035, 0.035), (0, 0.955, 0.15), edge_mat, bevel=0)

    count, found = 15, 10
    pages = []
    for i in range(count):
        x = (i - (count - 1) / 2) * 0.40
        mat = material(f"Page{i}", (0.30, 0.35, 0.39), rough=0.7,
                       glow=VIRIDIAN, strength=0.0)
        page = box(f"Page{i}", (0.05, 1.25, 1.55), (x, 0, 0.16 + 0.775), mat, bevel=0.012)
        pages.append((page, mat, x))

    scan_mat = material("Scan", TEAL, glow=TEAL, strength=3.0)
    scan = box("Scan", (0.02, 1.5, 0.02), (0, 0, 1.95), scan_mat, bevel=0)

    left, right = pages[0][2] - 0.3, pages[-1][2] + 0.3
    found_x = pages[found][2]
    for f, t in each_frame():
        # 0.00 to 0.40 the light runs along the row; it stops over the entry.
        run = smooth(0.02, 0.40, t)
        back = smooth(0.84, 0.98, t)
        scan_x = left + (found_x - left) * run + (left - found_x) * back
        seen = 1.0 - smooth(0.42, 0.50, t) + smooth(0.90, 0.98, t)
        key(scan, f, location=(scan_x, 0, 1.95), scale=(1, 1, 1))
        key_glow(scan_mat, f, 3.0 * min(seen, 1.0))
        # 0.40 to 0.55 the entry lifts; it holds; 0.78 to 0.90 it goes back.
        lift = smooth(0.40, 0.55, t) - smooth(0.78, 0.90, t)
        for i, (page, mat, x) in enumerate(pages):
            near = max(0.0, 1.0 - abs(scan_x - x) / 0.5) * min(seen, 1.0)
            if i == found:
                key(page, f, location=(x, 0, 0.935 + 0.95 * lift))
                key_glow(mat, f, 0.3 * near + 1.2 * lift)
            else:
                key(page, f, location=(x, 0, 0.935))
                key_glow(mat, f, 0.3 * near)
    return 76


# --- sourcewarden -------------------------------------------------------------

def sourcewarden():
    """A workflow runs up to a gate and passes only after a seal arrives.

    The signal moves node to node and stops at the bar. A gold seal comes down
    from outside the workflow, the bar lifts, and the last node runs. The
    card's idea: a live change is held behind an approval that the system
    asking for it cannot give itself.
    """
    stage(camera_at=(6.2, -10.4, 4.6), look_at=(0.35, 0.0, 0.95), lens=45)

    xs = [-3.4, -1.9, -0.4, 1.1, 3.5]
    node_mats = []
    for i, x in enumerate(xs):
        mat = material(f"Node{i}", BODY, **BODY_LOOK, glow=SKY, strength=0.0)
        box(f"Node{i}", (0.82, 0.82, 0.82), (x, 0, 0.62), mat, bevel=0.09)
        node_mats.append(mat)
    wire_mat = material("Wire", SKY, glow=SKY, strength=0.7)
    for a, b in zip(xs, xs[1:]):
        box(f"Wire{a}", (b - a - 0.82, 0.03, 0.03), ((a + b) / 2, 0, 0.62), wire_mat, bevel=0)

    gate_x = 2.3
    post_mat = material("GatePost", BODY, **BODY_LOOK)
    for y in (-0.85, 0.85):
        box(f"GatePost{y}", (0.16, 0.16, 1.9), (gate_x, y, 0.95), post_mat, bevel=0.03)
    bar_mat = material("GateBar", BRONZE, glow=BRONZE, strength=2.0)
    bar = box("GateBar", (0.07, 1.54, 0.07), (gate_x, 0, 0.62), bar_mat, bevel=0)
    seal_mat = material("Seal", GOLD, rough=0.3, metallic=0.6, glow=GOLD, strength=0.9)
    seal = add(bpy.ops.mesh.primitive_cylinder_add, seal_mat, "Seal",
               vertices=6, radius=0.30, depth=0.09, location=(gate_x, 0, 4.4))
    cap_mat = material("GateTop", BODY, **BODY_LOOK)
    box("GateTop", (0.22, 1.86, 0.12), (gate_x, 0, 1.96), cap_mat, bevel=0.03)

    signal_mat = material("Signal", SKY, glow=SKY, strength=4.0)
    signal = add(bpy.ops.mesh.primitive_uv_sphere_add, signal_mat, "Signal",
                 radius=0.14, location=(xs[0], 0, 1.2))

    wait_x = gate_x - 0.42
    for f, t in each_frame():
        # 0.00 to 0.40: node to node, up to the bar.
        hop = smooth(0.03, 0.40, t)
        x = xs[0] + (wait_x - xs[0]) * hop
        # 0.62 to 0.78: through the open gate to the last node.
        x += (xs[4] - wait_x) * smooth(0.62, 0.78, t)
        shown = smooth(0.0, 0.03, t) - smooth(0.93, 0.99, t)
        key(signal, f, location=(x, 0, 1.2), scale=max(shown, 0.0))
        for i, node_x in enumerate(xs):
            lit = max(0.0, 1.0 - abs(x - node_x) / 0.75)
            ran = (smooth(0.76, 0.82, t) - smooth(0.93, 0.99, t)) if i == 4 else 0.0
            key_glow(node_mats[i], f, 0.8 * lit * max(shown, 0.0) + 1.2 * ran)
        # 0.40 to 0.56: the seal comes down and sits on the gate.
        drop = smooth(0.40, 0.56, t) - smooth(0.88, 0.98, t)
        key(seal, f, location=(gate_x, 0, 4.4 + (2.07 - 4.4) * drop),
            rotation=(0, 0, t * 2 * math.pi / 6 * 6), scale=smooth(0.36, 0.42, t) - smooth(0.94, 0.99, t))
        # 0.56 to 0.62: the bar lifts; it closes again before the loop restarts.
        lifted = smooth(0.56, 0.62, t) - smooth(0.84, 0.92, t)
        key(bar, f, location=(gate_x, 0, 0.62 + 1.12 * lifted))
        key_glow(bar_mat, f, 2.0 - 1.5 * lifted)
    return 72


# --- metalearnml --------------------------------------------------------------

def metalearnml():
    """Candidates are ranked, then a bar measures them against two baselines.

    Columns of different heights slide into order, tallest first. Then one
    level bar passes over them and over the two baseline posts standing to the
    side. The card's line: "I built an AutoML ranker, then the benchmark".
    The picture says ranking and measuring. It does not say who won.
    """
    stage(camera_at=(1.4, -12.2, 4.8), look_at=(0.1, 0.0, 1.15), lens=45)

    heights = [1.2, 2.3, 0.8, 1.9, 1.5, 2.6, 1.0, 2.1, 1.7]
    order = sorted(range(len(heights)), key=lambda i: -heights[i])
    rank_of = {i: r for r, i in enumerate(order)}
    slot = lambda k: -3.3 + k * 0.62

    columns = []
    for i, h in enumerate(heights):
        mat = material(f"Candidate{i}", BODY, **BODY_LOOK)
        col = box(f"Candidate{i}", (0.42, 0.42, h), (slot(i), 0, h / 2), mat, bevel=0.03)
        cap_mat = material(f"CandidateTop{i}", VIRIDIAN, glow=VIRIDIAN, strength=0.6)
        cap = box(f"CandidateTop{i}", (0.42, 0.42, 0.035), (slot(i), 0, h + 0.02), cap_mat, bevel=0)
        columns.append((col, cap, cap_mat, i, h))

    # Two baselines stand apart from the ranked row and never move.
    for name, x, h, colour in (("BaselineA", 2.9, 1.55, INDIGO), ("BaselineB", 3.55, 1.75, SAPPHIRE)):
        mat = material(name, BODY, **BODY_LOOK)
        box(name, (0.42, 0.42, h), (x, 0, h / 2), mat, bevel=0.03)
        top = material(name + "Top", colour, glow=colour, strength=1.4)
        box(name + "Top", (0.42, 0.42, 0.035), (x, 0, h + 0.02), top, bevel=0)

    level_mat = material("Level", GOLD, glow=GOLD, strength=3.0)
    level = box("Level", (8.2, 0.04, 0.04), (0.1, -0.34, 3.1), level_mat, bevel=0)

    for f, t in each_frame():
        # 0.08 to 0.40 the columns take their ranked places; 0.84 to 0.98 they go back.
        ranked = smooth(0.08, 0.40, t) - smooth(0.84, 0.98, t)
        for col, cap, cap_mat, i, h in columns:
            x = slot(i) + (slot(rank_of[i]) - slot(i)) * ranked
            # Columns pass each other front to back, so none cuts through another.
            y = math.sin(math.pi * ranked) * (0.55 if rank_of[i] < i else -0.55) * (rank_of[i] != i)
            key(col, f, location=(x, y, h / 2))
            key(cap, f, location=(x, y, h + 0.02))
            key_glow(cap_mat, f, 0.6 + 1.2 * ranked * (1.0 - rank_of[i] / len(heights)))
        # 0.46 to 0.78 the level bar comes down through every height.
        down = smooth(0.46, 0.78, t) - smooth(0.86, 0.97, t)
        key(level, f, location=(0.1, -0.34, 3.1 - 2.5 * down))
        key_glow(level_mat, f, 3.0 * (smooth(0.42, 0.47, t) - smooth(0.90, 0.97, t)))
    return 80


CLIPS = {
    "agent-shield": agent_shield,
    "ai-health-journal": ai_health_journal,
    "sourcewarden": sourcewarden,
    "metalearnml": metalearnml,
}


def main():
    if CLIP not in CLIPS:
        raise SystemExit(f"--clip must be one of: {', '.join(CLIPS)}")
    os.makedirs(OUT, exist_ok=True)
    telling_frame = CLIPS[CLIP]()
    scene = bpy.context.scene
    scene.frame_set(telling_frame)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, f"{CLIP}.blend"))

    scene.render.image_settings.file_format = "PNG"
    if "--still" in ARGS:
        scene.render.filepath = os.path.join(OUT, f"{CLIP}-still.png")
        bpy.ops.render.render(write_still=True)
        print("CLIP still", scene.render.filepath)
    if "--anim" in ARGS:
        scene.render.filepath = os.path.join(OUT, CLIP, "frame_")
        bpy.ops.render.render(animation=True)
        print("CLIP frames", os.path.join(OUT, CLIP))


main()
