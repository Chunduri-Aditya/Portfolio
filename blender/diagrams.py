"""Architecture pictures for the six featured projects, one still per project.

Run from the repo root:

    blender -b --factory-startup --python blender/diagrams.py -- [--only <id>] [--samples N]

Writes:
    blender/out/diagrams/<id>.png   the Cycles render
    public/diagrams/<id>.webp       the same picture for the site, 1600 by 1000 (needs ffmpeg)
    src/diagrams/diagrams.json      where the page puts each label, and what flows into what

Every picture follows the text diagram of the project's card in src/data/content.ts:
one object per box, one strip on the ground per arrow. The picture carries no text.
Materials, shapes, light and camera angle come from world.py, so both stay one style.

Parts stand on a grid: column i runs along Blender x (down to the right in the
picture), row j along Blender y (up to the right).
"""

import json
import math
import os
import subprocess
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
PNG = os.path.join(HERE, "out", "diagrams")
WEBP = os.path.join(REPO, "public", "diagrams")
DATA = os.path.join(REPO, "src", "diagrams", "diagrams.json")

# world.py builds the world as soon as it is imported, so take everything but its last line.
with open(os.path.join(HERE, "world.py")) as f:
    _source, _, _tail = f.read().rpartition("\nmain()")
assert _source and not _tail.strip(), "world.py no longer ends with main()"
world = {"__name__": "world", "__file__": os.path.join(HERE, "world.py")}
exec(compile(_source, "world.py", "exec"), world)
Kit, lin, material = world["Kit"], world["lin"], world["material"]

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 96

WIDTH, HEIGHT = 1600, 1000
INK = lin("#0a1016")            # the page's background, --ink in src/index.css
STEP = 5.6                      # distance between two neighbours on the grid
PAD = 2.7                       # side of the plate under each part
BASE = 0.34                     # height of that plate
UP = math.sin(math.atan(0.8165 / math.sqrt(2)))     # how much a ground distance shrinks upward


# --- the parts ---------------------------------------------------------------
# Each stands on its plate at (x, y), from height z. Fronts face -y and +x, the
# two sides the camera sees. Everything stays within 1.0 of the middle and
# under 2.2 high, so no part hides its neighbour's label.

FACE = (math.pi / 2, 0, 0)      # turns a cylinder to face the front


def slabs(k, x, y, z, n=6, marked=(1, 4), w=1.5, d=1.15):
    for j in range(n):
        mat = k.accent if j in marked else (k.porcelain if j % 2 == 0 else k.stone)
        k.box((w - 0.06 * (j % 2), d - 0.06 * (j % 2), 0.2), (x, y, z + 0.1 + j * 0.215), mat, bevel=0.04)


def tower(k, x, y, z, s=1.0):
    k.box((1.5 * s, 1.5 * s, 0.8 * s), (x, y, z + 0.4 * s), k.porcelain, bevel=0.07)
    k.box((1.55 * s, 1.55 * s, 0.16 * s), (x, y, z + 0.52 * s), k.glass, bevel=0.03)
    k.box((1.08 * s, 1.08 * s, 0.7 * s), (x, y, z + 1.15 * s), k.porcelain, bevel=0.06)
    k.box((1.13 * s, 1.13 * s, 0.14 * s), (x, y, z + 1.25 * s), k.accent, bevel=0.03)
    k.box((0.64 * s, 0.64 * s, 0.45 * s), (x, y, z + 1.72 * s), k.stone, bevel=0.05)


def attack_crates(k, x, y, z):
    """Six modules on one tray."""
    k.box((1.9, 1.35, 0.14), (x, y, z + 0.07), k.slate, bevel=0.04)
    for i in range(3):
        for j in range(2):
            h = 0.5 + 0.22 * ((i + 2 * j) % 3)
            k.box((0.48, 0.48, h), (x - 0.6 + i * 0.6, y - 0.31 + j * 0.62, z + 0.14 + h / 2),
                  k.accent if (i + j) % 2 == 0 else k.porcelain, bevel=0.05)


def harness(k, x, y, z):
    """The world's test rig: a frame with a weight hanging in it."""
    for side in (-0.75, 0.75):
        k.box((0.24, 0.24, 1.75), (x + side, y, z + 0.875), k.porcelain, bevel=0.04)
        k.box((0.42, 0.7, 0.14), (x + side, y, z + 0.07), k.stone, bevel=0.03)
    k.box((1.9, 0.32, 0.26), (x, y, z + 1.86), k.porcelain, bevel=0.05)
    k.box((0.06, 0.06, 0.7), (x, y, z + 1.4), k.slate, bevel=0)
    k.box((0.58, 0.58, 0.58), (x, y, z + 0.8), k.accent, bevel=0.08)


def agent_and_trace(k, x, y, z):
    tower(k, x - 0.22, y + 0.22, z, 0.95)
    for j in range(3):
        k.box((0.62, 0.42, 0.12), (x + 0.62, y - 0.82, z + 0.06 + j * 0.13),
              k.accent if j == 1 else k.porcelain, bevel=0.02)


def three_scores(k, x, y, z):
    """Three measures side by side."""
    k.box((1.95, 0.95, 0.14), (x, y, z + 0.07), k.slate, bevel=0.04)
    for i, h in enumerate((1.3, 0.85, 0.5)):
        px = x - 0.62 + i * 0.62
        k.cyl(0.2, h, (px, y, z + 0.14 + h / 2), k.porcelain)
        k.cyl(0.24, 0.12, (px, y, z + 0.2 + h), k.accent)


def loose_pages(k, x, y, z):
    k.box((1.15, 1.45, 0.1), (x - 0.12, y + 0.08, z + 0.05), k.stone, bevel=0.02, rot=(0, 0, 0.22))
    k.box((1.15, 1.45, 0.1), (x + 0.1, y - 0.02, z + 0.16), k.porcelain, bevel=0.02, rot=(0, 0, -0.12))
    k.box((1.15, 1.45, 0.1), (x, y, z + 0.27), k.porcelain, bevel=0.02, rot=(0, 0, 0.08))
    k.box((0.5, 0.5, 0.42), (x, y + 0.05, z + 0.53), k.accent, bevel=0.06, rot=(0, 0, 0.3))


def booth(k, x, y, z):
    """A checkpoint booth with its own bar."""
    k.box((1.05, 1.05, 1.35), (x - 0.35, y + 0.35, z + 0.675), k.porcelain, bevel=0.07)
    k.box((1.3, 1.3, 0.16), (x - 0.35, y + 0.35, z + 1.43), k.stone, bevel=0.05)
    k.box((0.66, 0.06, 0.42), (x - 0.35, y - 0.19, z + 0.88), k.glass, bevel=0.02)
    k.box((0.06, 0.66, 0.42), (x + 0.19, y + 0.35, z + 0.88), k.glass, bevel=0.02)
    k.box((0.18, 0.18, 0.8), (x + 0.82, y - 0.72, z + 0.4), k.slate, bevel=0.03)
    k.box((1.85, 0.14, 0.14), (x, y - 0.72, z + 0.72), k.accent, bevel=0.03)


def arch(k, x, y, z, bar):
    """A way through, with a bar across it or open."""
    for side in (-0.78, 0.78):
        k.box((0.4, 0.7, 1.5), (x + side, y, z + 0.75), k.porcelain, bevel=0.06)
    k.box((2.0, 0.8, 0.34), (x, y, z + 1.66), k.porcelain, bevel=0.06)
    k.box((1.2, 1.7, 0.05), (x, y, z + 0.025), k.slate, bevel=0.01)
    if bar:
        k.box((1.2, 0.14, 0.16), (x, y - 0.28, z + 0.62), k.accent, bevel=0.03)
    else:
        k.box((2.04, 0.84, 0.1), (x, y, z + 1.7), k.accent, bevel=0.02)


def gatehouse(k, x, y, z):
    """The world's gatehouse, small: two towers and a bar that is down."""
    for side in (-0.68, 0.68):
        k.box((0.62, 0.72, 1.6), (x + side, y, z + 0.8), k.porcelain, bevel=0.05)
        k.box((0.76, 0.86, 0.14), (x + side, y, z + 1.67), k.stone, bevel=0.04)
        for cx in (-0.24, 0.24):
            for cy in (-0.28, 0.28):
                k.box((0.2, 0.2, 0.2), (x + side + cx, y + cy, z + 1.84), k.porcelain, bevel=0.03)
    k.box((0.8, 0.5, 0.42), (x, y, z + 1.3), k.porcelain, bevel=0.04)
    k.box((1.9, 0.14, 0.17), (x, y - 0.5, z + 0.6), k.accent, bevel=0.03)
    k.box((0.72, 1.7, 0.05), (x, y - 0.05, z + 0.025), k.slate, bevel=0.01)


def quarantine(k, x, y, z):
    """One parcel behind bars, one free to go."""
    k.box((1.15, 1.15, 0.1), (x - 0.35, y + 0.2, z + 0.05), k.slate, bevel=0.02)
    k.box((0.56, 0.56, 0.56), (x - 0.35, y + 0.2, z + 0.4), k.accent, bevel=0.06)
    for i in range(4):
        for px, py in ((-0.5 + i / 3, -0.5), (-0.5 + i / 3, 0.5), (0.5, -0.5 + i / 3), (-0.5, -0.5 + i / 3)):
            k.cyl(0.04, 1.2, (x - 0.35 + px, y + 0.2 + py, z + 0.65), k.porcelain, verts=12, bevel=0)
    k.box((1.2, 1.2, 0.12), (x - 0.35, y + 0.2, z + 1.3), k.stone, bevel=0.03)
    k.box((0.46, 0.46, 0.46), (x + 0.75, y - 0.72, z + 0.23), k.porcelain, bevel=0.05)


def siren(k, x, y, z):
    k.cyl(0.75, 0.3, (x, y, z + 0.15), k.stone)
    k.cyl(0.55, 0.5, (x, y, z + 0.55), k.porcelain)
    k.cyl(0.4, 0.45, (x, y, z + 1.0), k.accent)
    k.ball(0.4, (x, y, z + 1.22), k.accent)


def table(k, x, y, z):
    """Rows of data with one marked column beside them."""
    k.box((1.9, 1.5, 0.1), (x, y, z + 0.05), k.slate, bevel=0.02)
    for i in range(4):
        for j in range(4):
            k.box((0.36, 0.28, 0.14 if i < 3 else 0.34), (x - 0.66 + i * 0.44, y - 0.52 + j * 0.35, z + (0.17 if i < 3 else 0.27)),
                  k.accent if i == 3 else k.porcelain, bevel=0.03)


def funnel(k, x, y, z):
    k.box((1.15, 1.15, 0.7), (x, y, z + 0.35), k.stone, bevel=0.07)
    k.box((0.5, 0.06, 0.3), (x, y - 0.58, z + 0.35), k.accent, bevel=0.02)
    k.box((0.06, 0.5, 0.3), (x + 0.58, y, z + 0.35), k.accent, bevel=0.02)
    k.cyl(0.24, 0.75, (x, y, z + 1.1), k.porcelain, top_radius=0.85)
    k.cyl(0.86, 0.12, (x, y, z + 1.52), k.porcelain)
    k.cyl(0.7, 0.02, (x, y, z + 1.59), k.dark, bevel=0)


def universe(k, x, y, z):
    """A grid of choices: one way per axis."""
    k.box((1.95, 1.95, 0.1), (x, y, z + 0.05), k.slate, bevel=0.03)
    for i in range(4):
        for j in range(4):
            h = 0.3 + 0.17 * ((i * 3 + j * 5) % 4)
            k.box((0.32, 0.32, h), (x - 0.69 + i * 0.46, y - 0.69 + j * 0.46, z + 0.1 + h / 2),
                  k.accent if (i, j) in ((1, 0), (3, 1), (0, 2), (2, 3)) else k.porcelain, bevel=0.04)


def ranker(k, x, y, z):
    """A model, with the records of earlier runs at its foot."""
    tower(k, x - 0.22, y + 0.22, z, 0.95)
    for j in range(4):
        k.box((0.7, 0.42, 0.12), (x + 0.55, y - 0.84, z + 0.06 + j * 0.13),
              k.stone if j % 2 else k.porcelain, bevel=0.02)


def folds(k, x, y, z):
    """Five folds, one held out."""
    k.box((1.95, 1.3, 0.12), (x, y, z + 0.06), k.slate, bevel=0.03)
    for i in range(5):
        out = i == 3
        k.box((0.22, 1.05, 1.0), (x - 0.72 + i * 0.36, y, z + 0.62 + (0.32 if out else 0)),
              k.accent if out else k.porcelain, bevel=0.04)


def podium(k, x, y, z):
    for i, (h, mat) in enumerate(((0.45, k.stone), (0.85, k.porcelain), (0.3, k.stone))):
        k.box((0.6, 0.95, h), (x - 0.62 + i * 0.62, y, z + h / 2), mat, bevel=0.05)
    k.box((0.46, 0.46, 0.46), (x, y, z + 1.09), k.accent, bevel=0.07)


def bundle(k, x, y, z):
    """A closed crate with straps."""
    k.box((1.45, 1.25, 1.0), (x, y, z + 0.5), k.porcelain, bevel=0.07)
    for side in (-0.4, 0.4):
        k.box((0.16, 1.31, 1.06), (x + side, y, z + 0.5), k.accent, bevel=0.03)


def report(k, x, y, z):
    """An upright board with two bars to compare."""
    k.box((1.75, 0.75, 0.16), (x, y + 0.1, z + 0.08), k.stone, bevel=0.04)
    k.box((1.6, 0.16, 1.6), (x, y + 0.2, z + 0.94), k.porcelain, bevel=0.05)
    k.box((1.36, 0.04, 1.32), (x, y + 0.11, z + 0.96), k.slate, bevel=0.01)
    for px, h, mat in ((-0.32, 0.95, k.accent), (0.32, 0.3, k.porcelain)):
        k.box((0.36, 0.08, h), (x + px, y + 0.07, z + 0.4 + h / 2), mat, bevel=0.02)


def notebook(k, x, y, z):
    for side in (-1, 1):
        k.box((0.92, 1.35, 0.14), (x + side * 0.47, y, z + 0.15), k.slate, bevel=0.03, rot=(0, -side * 0.1, 0))
        k.box((0.84, 1.24, 0.16), (x + side * 0.45, y, z + 0.27), k.porcelain, bevel=0.04, rot=(0, -side * 0.1, 0))
    k.box((0.13, 1.5, 0.05), (x + 0.3, y - 0.06, z + 0.36), k.accent, bevel=0.01, rot=(0, -0.1, 0))
    k.cyl(0.055, 1.15, (x - 0.45, y - 0.1, z + 0.43), k.gold, verts=12, rot=(math.pi / 2, 0, 0.6), bevel=0.01)


def pins(k, x, y, z):
    """A text turned into a field of values."""
    k.box((1.85, 1.85, 0.3), (x, y, z + 0.15), k.stone, bevel=0.05)
    for i in range(5):
        for j in range(5):
            h = 0.14 + 0.6 * (0.5 + 0.5 * math.sin(i * 1.3 + 0.4) * math.cos(j * 1.1 - 0.5))
            k.cyl(0.12, h, (x - 0.68 + i * 0.34, y - 0.68 + j * 0.34, z + 0.3 + h / 2),
                  k.accent if h > 0.58 else k.porcelain, verts=20, bevel=0.02)


def store(k, x, y, z):
    for j in range(3):
        k.cyl(0.85, 0.46, (x, y, z + 0.23 + j * 0.56), k.porcelain, verts=56, bevel=0.05)
        if j < 2:
            k.cyl(0.78, 0.12, (x, y, z + 0.51 + j * 0.56), k.accent, verts=56, bevel=0)


def cycle(k, x, y, z):
    """Steps that hand over to each other, on one ring."""
    k.cyl(0.95, 0.12, (x, y, z + 0.06), k.slate, verts=56)
    k.ring(0.68, 0.065, (x, y, z + 0.17), k.accent)
    for n, (h, mat) in enumerate(((0.6, k.stone), (0.9, k.porcelain), (1.25, k.porcelain))):
        a = math.radians(-45 + 120 * n)
        px, py = x + 0.66 * math.cos(a), y + 0.66 * math.sin(a)
        k.box((0.5, 0.5, h), (px, py, z + 0.12 + h / 2), mat, bevel=0.06)
        k.box((0.36, 0.36, 0.08), (px, py, z + 0.15 + h), k.accent, bevel=0.02)


def reflection(k, x, y, z):
    """A page standing on a solid block."""
    k.box((1.6, 1.0, 0.4), (x, y, z + 0.2), k.stone, bevel=0.06)
    k.box((1.3, 0.16, 1.4), (x, y + 0.1, z + 1.1), k.porcelain, bevel=0.05)
    k.box((1.0, 0.04, 1.08), (x, y + 0.01, z + 1.1), k.glass, bevel=0.01)
    k.box((1.64, 1.04, 0.09), (x, y, z + 0.2), k.accent, bevel=0.02)


def console(k, x, y, z):
    k.box((1.7, 0.95, 0.6), (x, y + 0.05, z + 0.3), k.porcelain, bevel=0.07)
    k.box((1.45, 0.5, 0.06), (x, y - 0.14, z + 0.63), k.slate, bevel=0.02, rot=(0.2, 0, 0))
    k.box((1.6, 0.14, 1.15), (x, y + 0.42, z + 1.2), k.stone, bevel=0.04)
    k.box((1.38, 0.04, 0.92), (x, y + 0.34, z + 1.2), k.accent, bevel=0.01)


def shape_check(k, x, y, z):
    """A wall with one square opening: the cube fits, the ball does not."""
    for side in (-0.68, 0.68):
        k.box((0.6, 0.3, 1.6), (x + side, y + 0.25, z + 0.8), k.porcelain, bevel=0.04)
    k.box((1.9, 0.32, 0.7), (x, y + 0.25, z + 1.35), k.porcelain, bevel=0.04)
    k.box((0.56, 0.56, 0.56), (x, y - 0.1, z + 0.29), k.accent, bevel=0.05)
    k.ball(0.24, (x - 0.3, y - 0.95, z + 0.24), k.stone)


def approval_card(k, x, y, z):
    """A card on a stand, with one button to press."""
    k.box((1.5, 0.8, 0.18), (x, y, z + 0.09), k.stone, bevel=0.04)
    k.box((1.8, 0.16, 1.2), (x, y + 0.1, z + 0.78), k.porcelain, bevel=0.06)
    k.box((1.5, 0.04, 0.42), (x, y + 0.01, z + 1.06), k.slate, bevel=0.01)
    k.cyl(0.21, 0.14, (x + 0.42, y - 0.02, z + 0.53), k.accent, rot=FACE, bevel=0.02)


def cabinet(k, x, y, z):
    """Drawers, one per chat."""
    k.box((1.35, 1.1, 1.6), (x, y, z + 0.8), k.porcelain, bevel=0.06)
    for j in range(4):
        pulled = j == 2
        k.box((1.12, 0.5 if pulled else 0.08, 0.3), (x, y - (0.72 if pulled else 0.55), z + 0.27 + j * 0.37),
              k.accent if pulled else k.stone, bevel=0.03)


def hub(k, x, y, z):
    """A socket that others plug into."""
    k.box((0.95, 0.95, 0.9), (x, y + 0.1, z + 0.45), k.stone, bevel=0.08)
    k.box((0.7, 0.7, 0.12), (x, y + 0.1, z + 0.95), k.accent, bevel=0.03)
    for dx, dy in ((-0.78, -0.62), (0.0, -0.78), (0.78, -0.62)):
        k.box((0.36, 0.36, 0.36), (x + dx, y + dy, z + 0.18), k.porcelain, bevel=0.05)
        k.box((0.09, 0.5, 0.07), (x + dx * 0.72, y + dy * 0.55, z + 0.1), k.accent, bevel=0.01, rot=(0, 0, -dx * 0.8))


def parcel(k, x, y, z):
    """What a tool brought back: an open box with a page in it."""
    k.box((1.3, 1.15, 0.12), (x, y, z + 0.06), k.stone, bevel=0.03)
    for side in (-1, 1):
        k.box((0.12, 1.15, 0.75), (x + side * 0.6, y, z + 0.4), k.stone, bevel=0.03)
        k.box((1.3, 0.12, 0.75), (x, y + side * 0.52, z + 0.4), k.stone, bevel=0.03)
    k.box((0.8, 0.12, 1.15), (x - 0.05, y + 0.12, z + 0.75), k.porcelain, bevel=0.03)
    k.box((0.8, 0.12, 0.95), (x + 0.08, y - 0.14, z + 0.62), k.accent, bevel=0.03)


def crane_hook(k, x, y, z):
    k.box((0.75, 0.75, 0.2), (x - 0.5, y + 0.1, z + 0.1), k.stone, bevel=0.05)
    k.box((0.28, 0.28, 1.85), (x - 0.5, y + 0.1, z + 1.0), k.porcelain, bevel=0.05)
    k.box((1.5, 0.28, 0.24), (x + 0.1, y + 0.1, z + 1.95), k.porcelain, bevel=0.05)
    k.box((0.07, 0.07, 0.5), (x + 0.6, y + 0.1, z + 1.62), k.slate, bevel=0)
    k.ring(0.26, 0.075, (x + 0.6, y + 0.1, z + 1.12), k.accent, rot=FACE)
    k.box((0.6, 0.6, 0.3), (x + 0.6, y + 0.1, z + 0.15), k.slate, bevel=0.04)


def screener(k, x, y, z):
    """A scanner: things pass under it and a ring looks at them."""
    k.box((1.9, 0.75, 0.3), (x, y, z + 0.15), k.slate, bevel=0.05)
    k.box((0.36, 0.36, 0.36), (x + 0.68, y, z + 0.48), k.porcelain, bevel=0.04)
    for side in (-0.55, 0.55):
        k.box((0.5, 0.2, 1.5), (x - 0.1, y + side, z + 0.75), k.porcelain, bevel=0.04)
    k.box((0.5, 1.3, 0.26), (x - 0.1, y, z + 1.6), k.porcelain, bevel=0.05)
    k.box((0.54, 1.34, 0.09), (x - 0.1, y, z + 1.6), k.accent, bevel=0.02)
    k.box((0.04, 0.9, 0.5), (x + 0.17, y, z + 1.2), k.glass, bevel=0.01)


def wrapped(k, x, y, z):
    """A block tied up on all sides, with a flag on it."""
    k.box((1.25, 1.25, 1.0), (x, y, z + 0.5), k.stone, bevel=0.07)
    k.box((0.2, 1.31, 1.06), (x, y, z + 0.5), k.accent, bevel=0.03)
    k.box((1.31, 0.2, 1.06), (x, y, z + 0.5), k.accent, bevel=0.03)
    k.box((0.06, 0.06, 0.95), (x + 0.42, y - 0.42, z + 1.45), k.slate, bevel=0)
    k.box((0.5, 0.05, 0.32), (x + 0.68, y - 0.42, z + 1.74), k.gold, bevel=0.01)


def frames(k, x, y, z):
    """Three frames, one behind the other."""
    k.box((1.7, 1.5, 0.14), (x, y, z + 0.07), k.slate, bevel=0.04)
    for n in range(3):
        fy, fx = y + 0.5 - n * 0.5, x - 0.1 + n * 0.1
        k.box((1.4, 0.1, 0.95), (fx, fy, z + 0.62 + (2 - n) * 0.24), k.porcelain, bevel=0.03)
        k.box((1.2, 0.03, 0.75), (fx, fy - 0.055, z + 0.62 + (2 - n) * 0.24), k.accent, bevel=0.01)
        k.ball(0.08, (fx - 0.3 + n * 0.3, fy - 0.09, z + 0.78 + (2 - n) * 0.24), k.gold)


def encoder(k, x, y, z):
    """Layers that get smaller."""
    for n, s in enumerate((1.6, 1.3, 1.0, 0.7)):
        k.box((0.32, s, s), (x - 0.6 + n * 0.46, y, z + s / 2), k.glass if n == 1 else (k.accent if n == 3 else k.porcelain), bevel=0.05)


def unet(k, x, y, z):
    """Down one side and up the other, with bridges across."""
    k.box((1.9, 0.8, 0.3), (x, y, z + 0.15), k.stone, bevel=0.05)
    for side in (-1, 1):
        k.box((0.5, 0.8, 0.5), (x + side * 0.7, y, z + 0.5), k.porcelain, bevel=0.05)
        k.box((0.5, 0.8, 0.5), (x + side * 0.7, y, z + 1.04), k.porcelain, bevel=0.05)
    for j in range(2):
        k.box((0.95, 0.22, 0.12), (x, y, z + 0.55 + j * 0.54), k.accent, bevel=0.02)


def heatmap(k, x, y, z):
    """Tiles that rise to one peak, with the ball on it."""
    for i in range(6):
        for j in range(6):
            r = math.hypot(i - 3, j - 2)
            h = 0.12 + 1.0 * math.exp(-r * r / 2.2)
            mat = k.accent if r < 1.5 else (k.stone if r < 2.4 else k.slate)
            k.box((0.3, 0.3, h), (x - 0.8 + i * 0.32, y - 0.8 + j * 0.32, z + h / 2), mat, bevel=0.03)
    k.ball(0.15, (x - 0.8 + 3 * 0.32, y - 0.8 + 2 * 0.32, z + 1.27), k.gold)


def target(k, x, y, z):
    """A small target on the ground: a hit has to land close to its middle."""
    for r, h, mat in ((0.98, 0.14, k.porcelain), (0.7, 0.2, k.slate), (0.42, 0.26, k.accent)):
        k.cyl(r, h, (x, y, z + h / 2), mat, verts=56, bevel=0.02)
    k.ball(0.15, (x + 0.1, y - 0.06, z + 0.4), k.gold)
    k.cyl(0.04, 1.15, (x - 0.62, y + 0.62, z + 0.6), k.slate, verts=12, bevel=0)
    k.box((0.5, 0.05, 0.32), (x - 0.38, y + 0.62, z + 1.05), k.accent, bevel=0.01)


# --- the six diagrams ---------------------------------------------------------
# part: key, label (the card's own words), shape, grid (i, j), label side.
# flow: from, to. Neighbours on the grid share a row or a column.

TEAL, SAPPHIRE, INDIGO, VIRIDIAN, BRONZE = "#17b3b3", "#2f8fe0", "#6d82e8", "#22c48c", "#c1743a"

DIAGRAMS = {
    # Two surfaces that do not touch: evaluation at the back, runtime in front.
    "agent-shield": dict(accent=TEAL, parts=[
        ("attack-suite", "Attack Suite", attack_crates, (-2, 1), "right"),
        ("harness", "Inspect AI Harness", harness, (-1, 1), "right"),
        ("agent", "Agent Under Test + Trace", agent_and_trace, (0, 1), "right"),
        ("scorers", "Scorers", three_scores, (1, 1), "below"),
        ("untrusted", "Untrusted text / MCP", loose_pages, (-1, -1), "above"),
        ("guard", "agent-shield-guard / proxy", booth, (0, -1), "left"),
        ("quarantine", "Quarantine or pass", quarantine, (1, -1), "left"),
        ("alert", "Operator Alert", siren, (2, -1), "left"),
    ], flow=[("attack-suite", "harness"), ("harness", "agent"), ("agent", "scorers"),
             ("untrusted", "guard"), ("guard", "quarantine"), ("quarantine", "alert")]),
    "metalearnml": dict(accent=TEAL, parts=[
        ("csv", "CSV + label", table, (-2, 1), "right"),
        ("task", "Task inference", funnel, (-1, 1), "right"),
        ("candidates", "Candidate universe", universe, (0, 1), "right"),
        ("ranker", "Proxy score + meta-learner", ranker, (1, 1), "below"),
        ("cv", "Fold-local CV on top-k", folds, (1, -1), "left"),
        ("refit", "Refit winner", podium, (0, -1), "left"),
        ("test", "Single test score + bundle", bundle, (-1, -1), "left"),
        ("report", "Benchmark report", report, (-2, -1), "above"),
    ], flow=[("csv", "task"), ("task", "candidates"), ("candidates", "ranker"), ("ranker", "cv"),
             ("cv", "refit"), ("refit", "test"), ("test", "report")]),
    "ai-health-journal": dict(accent=VIRIDIAN, parts=[
        ("entry", "Entry (text)", notebook, (-1, 1), "right"),
        ("embed", "Embed", pins, (0, 1), "right"),
        ("retrieve", "Retrieve (optional)", store, (1, 1), "below"),
        ("draft", "Draft, Verify, Revise", cycle, (1, -1), "left"),
        ("reflection", "Grounded Reflection", reflection, (0, -1), "left"),
        ("crisis", "Crisis screen", booth, (-1, -1), "above"),
    ], flow=[("entry", "embed"), ("embed", "retrieve"), ("retrieve", "draft"), ("draft", "reflection"),
             ("entry", "crisis")]),
    "twin": dict(accent=INDIGO, parts=[
        ("chat", "Chat page + converse hop", console, (-2, 1), "right"),
        ("loop", "Job loop", cycle, (-1, 1), "right"),
        ("taint", "Typed shape check", shape_check, (0, 1), "right"),
        ("approval", "Approval card", approval_card, (1, 1), "below"),
        ("gate", "PreToolUse gate", gatehouse, (1, -1), "left"),
        ("journal", "Append only journal", slabs, (0, -1), "left"),
        ("mcp", "mcp.py: other agents", hub, (-1, -1), "left"),
        ("memory", "memory.py", cabinet, (-2, -1), "above"),
    ], flow=[("chat", "loop"), ("loop", "taint"), ("taint", "approval"), ("approval", "gate"),
             ("gate", "journal"), ("mcp", "loop")]),
    "taintgate": dict(accent=SAPPHIRE, parts=[
        ("tool-result", "Tool result", parcel, (-1, 1), "right"),
        ("hook", "PostToolUse hook", crane_hook, (0, 1), "right"),
        ("screener", "Agent Shield screener", screener, (1, 1), "below"),
        ("pass", "Clean: pass through", lambda k, x, y, z: arch(k, x, y, z, bar=False), (1, -1), "left"),
        ("wrap", "Flagged: wrap + taint", wrapped, (0, -1), "left"),
        ("gate", "PreToolUse gate", gatehouse, (-1, -1), "above"),
    ], flow=[("tool-result", "hook"), ("hook", "screener"), ("screener", "pass"), ("hook", "wrap"),
             ("wrap", "gate")]),
    "racket-vision": dict(accent=BRONZE, parts=[
        ("frames", "3 video frames", frames, (-1, 1), "right"),
        ("encoder", "MobileNetV3 Large", encoder, (0, 1), "right"),
        ("decoder", "U-Net decoder", unet, (1, 1), "below"),
        ("peak", "Heatmap peak = ball point", heatmap, (1, -1), "left"),
        ("score", "Score: hit within 2 px", target, (0, -1), "left"),
        ("results", "results/*.json -> table", slabs, (-1, -1), "above"),
    ], flow=[("frames", "encoder"), ("encoder", "decoder"), ("decoder", "peak"), ("peak", "score"),
             ("score", "results")]),
}


# --- plates, paths, ground ----------------------------------------------------

def pad(k, x, y):
    """A small version of the world's plate: dark, with the district's colour along its edges."""
    k.box((PAD, PAD, BASE - 0.04), (x, y, (BASE - 0.04) / 2), k.plate, bevel=0.09)
    k.box((PAD - 0.3, PAD - 0.3, 0.05), (x, y, BASE - 0.025), k.plate_top, bevel=0.01)
    edge = PAD / 2 - 0.1
    for side in (-edge, edge):
        k.box((PAD - 0.2, 0.07, 0.06), (x, y + side, BASE - 0.02), k.accent, bevel=0.015)
        k.box((0.07, PAD - 0.2, 0.06), (x + side, y, BASE - 0.02), k.accent, bevel=0.015)


def path(k, a, b):
    """A flat strip on the ground from one plate to the next, with an arrow head."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    way = (b - a).normalized()
    side = Vector((-way.y, way.x, 0))
    start, tip = a + way * (PAD / 2 + 0.12), b - way * (PAD / 2 + 0.22)
    neck = tip - way * 0.62
    outline = [start + side * 0.13, start - side * 0.13, neck - side * 0.13, neck - side * 0.42,
               tip, neck + side * 0.42, neck + side * 0.13]
    low, high = 0.0, 0.07
    verts = [(p.x, p.y, h) for h in (low, high) for p in outline]
    n = len(outline)
    faces = [tuple(range(n, 2 * n)), tuple(reversed(range(n)))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    mesh = bpy.data.meshes.new("Path")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(k.accent)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("Path", mesh))


def ground():
    """Dark floor that turns into the page's background well before the picture ends."""
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
    mat = bpy.data.materials.new("Ground")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    floor = nodes["Principled BSDF"]
    floor.inputs["Base Color"].default_value = (*world["PLATE"], 1)
    floor.inputs["Roughness"].default_value = 0.9
    page = nodes.new("ShaderNodeEmission")
    page.inputs["Color"].default_value = (*INK, 1)
    # Distance from the middle of the picture: 0 there, 1 at each side.
    where = nodes.new("ShaderNodeTexCoord")
    centre = nodes.new("ShaderNodeMapping")
    centre.inputs["Location"].default_value = (-1, -1, 0)
    centre.inputs["Scale"].default_value = (2, 2, 0)
    length = nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    fade = nodes.new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs["From Min"].default_value = 0.1
    fade.inputs["From Max"].default_value = 0.98
    fade.inputs["To Min"].default_value = 0.5
    mix = nodes.new("ShaderNodeMixShader")
    links.new(where.outputs["Window"], centre.inputs["Vector"])
    links.new(centre.outputs["Vector"], length.inputs[0])
    links.new(length.outputs["Value"], fade.inputs["Value"])
    links.new(fade.outputs["Result"], mix.inputs["Fac"])
    links.new(floor.outputs["BSDF"], mix.inputs[1])
    links.new(page.outputs["Emission"], mix.inputs[2])
    links.new(mix.outputs["Shader"], nodes["Material Output"].inputs["Surface"])
    bpy.context.active_object.data.materials.append(mat)


def frame(cam, spots):
    """Aim at the middle of the diagram, and take in its parts with room for the labels."""
    across = [(x + y) / math.sqrt(2) for x, y in spots]
    upward = [(y - x) / math.sqrt(2) * UP for x, y in spots]
    left, right = min(across) - 3.4, max(across) + 3.4
    low, high = min(upward) - 2.3, max(upward) + 2.9
    u, w = (left + right) / 2, (low + high) / 2 / UP
    middle = Vector(((u - w) / math.sqrt(2), (u + w) / math.sqrt(2), 0))
    cam.data.ortho_scale = max(right - left, (high - low) * WIDTH / HEIGHT)
    cam.location = middle + Vector((1, -1, 0.8165)).normalized() * 60


def anchor(x, y, top, side):
    """A point beside the part, on the side where the ground is empty."""
    reach = PAD / 2 + 0.1
    return Vector({
        "right": (x + reach, y + reach, 0.9),
        "left": (x - reach, y - reach, 0.1),
        "above": (x, y, top),
        "below": (x + reach + 0.6, y - reach - 0.6, 0.0),        # clear of a path that leaves to the front
    }[side])


def build(name, spec):
    world["SAMPLES"] = SAMPLES
    world["MATERIALS"].clear()
    scene = world["setup"]()
    cam = world["camera"](scene)
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    k = Kit((0.0, 0.0), lin(spec["accent"]), name)
    k.blocks = False
    spots, tops = {}, {}
    for key, label, shape, (i, j), side in spec["parts"]:
        assert len(label) <= 26, label
        x, y = i * STEP, j * STEP
        spots[key] = (x, y)
        pad(k, x, y)
        before = len(k.parts)
        shape(k, x, y, BASE)
        bpy.context.view_layer.update()
        # The height above the middle of the plate that looks as high as the part's highest corner.
        corners = [o.matrix_world @ Vector(c) - Vector((x, y, 0)) for o in k.parts[before:] for c in o.bound_box]
        tops[key] = 0.3 + max(c.z + (c.y - c.x) / math.sqrt(2) * UP / math.sqrt(1 - UP ** 2) for c in corners)
    for a, b in spec["flow"]:
        path(k, spots[a], spots[b])
    ground()
    frame(cam, list(spots.values()))
    bpy.context.view_layer.update()

    parts = []
    for key, label, _, _, side in spec["parts"]:
        at = world_to_camera_view(scene, cam, anchor(*spots[key], tops[key], side))
        parts.append(dict(key=key, label=label, x=round(at.x, 4), y=round(1 - at.y, 4), side=side))
    return scene, dict(image=f"diagrams/{name}.webp", width=WIDTH, height=HEIGHT, parts=parts,
                       flow=[list(f) for f in spec["flow"]])


def main():
    if ONLY and ONLY not in DIAGRAMS:
        sys.exit(f"unknown project {ONLY}, choose from {', '.join(DIAGRAMS)}")
    for folder in (PNG, WEBP, os.path.dirname(DATA)):
        os.makedirs(folder, exist_ok=True)
    for name in [ONLY] if ONLY else DIAGRAMS:
        scene, entry = build(name, DIAGRAMS[name])
        png = os.path.join(PNG, f"{name}.png")
        scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", png, "-c:v", "libwebp", "-quality", "86",
                        "-frames:v", "1", os.path.join(WEBP, f"{name}.webp")], check=True)
        # Written right after its picture, so the two always belong together.
        data = {}
        if os.path.exists(DATA):
            with open(DATA) as f:
                data = json.load(f)
        data[name] = entry
        with open(DATA, "w") as f:
            json.dump({n: data[n] for n in DIAGRAMS if n in data}, f, indent=1)
            f.write("\n")
        print("DIAGRAM", name, len(entry["parts"]), "parts")


main()
