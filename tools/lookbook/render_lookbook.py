"""
DISTRICT19 lookbook: studio renders of the real tee model for the homepage gallery.

  tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py
  tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py -- --preview --out <dir>
  tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/lookbook/render_lookbook.py -- --only lineup,macro-crest

Writes public/images/lookbook/<shot>.webp (see SHOTS). Reuses the model import,
fabric and print shading from tools/render360.py; print artwork comes from
tools/lookbook/art (python tools/lookbook/make_art.py) and the brand crest.
"""

import argparse
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, TOOLS)
import render360 as r  # noqa: E402

ROOT = os.path.dirname(TOOLS)
ART = os.path.join(TOOLS, "lookbook", "art")
MODEL = os.path.join(TOOLS, "models", "tee", "tee.glb")
CREST = os.path.join(ROOT, "public", "images", "logo-transparent.png")

# Cotton colours and inks (linear RGB)
BLACK = r.BLACK_COTTON
BONE = (0.70, 0.66, 0.58)
OLIVE = (0.06, 0.07, 0.03)
RUST = (0.20, 0.045, 0.02)
CHARCOAL = (0.035, 0.035, 0.038)
AMBER_INK = (0.913, 0.342, 0.0047)
BLACK_INK = (0.012, 0.012, 0.013)
AMBER_LIGHT = (1.0, 0.58, 0.18)
COOL_LIGHT = (0.85, 0.9, 1.0)

FLOOR_Z = -0.58
# Tee about 68% of the frame height: 85 mm at 3.5 units.
HERO_CAM = ((0, -3.5, 0.06), (0, 0, -0.03), 85)  # tee spans z -0.5..0.5 after normalizing; leave a small gap for a soft shadow


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out", default=os.path.join(ROOT, "public", "images", "lookbook"))
    p.add_argument("--only", default="", help="Comma-separated shot names")
    p.add_argument("--preview", action="store_true", help="Half size PNGs, fewer samples")
    p.add_argument("--samples", type=int, default=96)
    p.add_argument("--quality", type=int, default=86)
    return p.parse_known_args(argv)[0]


# --------------------------------------------------------------------------- scene helpers


def image(path):
    return bpy.data.images.load(path, check_existing=True)


def tee(cotton, prints_fn, location=(0, 0, 0), turn_deg=0.0):
    """Import a dressed tee. prints_fn(half) -> list of prints (see render360.dress_material)."""
    pivot, meshes, half = r.import_tee(MODEL)
    r.dress_tee(meshes, prints_fn(half), cotton)
    pivot.location = location
    pivot.rotation_euler = (0, 0, math.radians(turn_deg))
    return pivot


def backdrop(color, glow=None):
    """Seamless cyclorama: floor curving up into a back wall."""
    bm = bmesh.new()
    profile = [(-4.0, FLOOR_Z), (0.6, FLOOR_Z)]
    radius = 1.4
    for i in range(1, 17):
        a = (math.pi / 2) * i / 16
        profile.append((0.6 + radius * math.sin(a), FLOOR_Z + radius * (1 - math.cos(a))))
    profile.append((0.6 + radius, FLOOR_Z + 6.0))
    rows = []
    for x in (-8.0, 8.0):
        rows.append([bm.verts.new((x, y, z)) for (y, z) in profile])
    for i in range(len(profile) - 1):
        bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    mesh = bpy.data.meshes.new("Cyc")
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new("Cyc", mesh)
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.new("CycMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = 0.95
    bsdf.inputs["Specular IOR Level"].default_value = 0.2
    mesh.materials.append(mat)
    if glow:
        # A soft pool of light on the back wall behind the tee
        light("Glow", (0, 0.9, 0.2), glow[1], (1.0, 1.0), glow[0], target=(0, 2.0, 0.3))
    return obj


def surface_point(x, z):
    """Front surface of the tee at (x, z): ray from the camera side along +Y."""
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    hit, loc, *_ = bpy.context.scene.ray_cast(depsgraph, Vector((x, -5.0, z)), Vector((0, 1, 0)))
    if not hit:
        raise SystemExit(f"No tee surface at x={x}, z={z}")
    return loc


def light(name, loc, energy, size_xy, color=(1, 1, 1), target=(0, 0, 0.05), spread=None):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = size_xy
    d.energy = energy
    d.color = color
    if spread is not None:
        d.spread = math.radians(spread)
    if hasattr(d, "use_shadow_jitter"):
        d.use_shadow_jitter = True
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def camera(loc, target, lens, focus=None, fstop=None):
    d = bpy.data.cameras.new("Cam")
    d.lens = lens
    d.clip_end = 60
    o = bpy.data.objects.new("Cam", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if focus is not None:
        d.dof.use_dof = True
        d.dof.focus_distance = (Vector(focus) - Vector(loc)).length
        d.dof.aperture_fstop = fstop or 2.8
    bpy.context.scene.camera = o
    return o


def base_scene(samples, exposure, world_strength=0.12):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    hdri = os.path.join(os.path.dirname(bpy.app.binary_path), "4.2", "datafiles", "studiolights", "world", "studio.exr")
    if os.path.exists(hdri):
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = world_strength
    # The camera sees a flat near-black; everything else still gets the HDRI light.
    seen = nt.nodes.new("ShaderNodeBackground")
    seen.inputs["Color"].default_value = (0.004, 0.004, 0.0045, 1)
    path = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(bg.outputs[0], mix.inputs[1])
    nt.links.new(seen.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["World Output"].inputs["Surface"])
    scene.world = world
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    ee = scene.eevee
    ee.taa_render_samples = samples
    for attr, val in (("use_raytracing", True), ("ray_tracing_method", "SCREEN"), ("use_shadows", True),
                      ("shadow_ray_count", 3), ("shadow_step_count", 12), ("fast_gi_method", "GLOBAL_ILLUMINATION")):
        if hasattr(ee, attr):
            try:
                setattr(ee, attr, val)
            except Exception as exc:
                print(f"[WARN] eevee.{attr}: {exc}")
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = exposure
    return scene


# --------------------------------------------------------------------------- shots
# Each shot builds its scene and returns (width, height). Light positions are in
# world space; the camera looks along +Y at the tee.


def crest(half, chest=True, back=True):
    return r.crest_prints(image(CREST), half, chest=chest, back=back)


def shot_back_crest():
    tee(BLACK, crest, turn_deg=205)
    backdrop((0.008, 0.008, 0.009), glow=((1.0, 0.62, 0.25), 110))
    light("Key", (-2.0, -2.6, 1.8), 520, (2.2, 2.2))
    light("RimAmber", (-2.4, 1.6, 0.9), 900, (0.5, 2.6), AMBER_LIGHT, spread=55)
    light("RimCool", (2.4, 1.6, 1.1), 520, (0.5, 2.6), COOL_LIGHT, spread=55)
    light("Top", (0.0, 0.2, 3.0), 260, (1.6, 1.2))
    camera(*HERO_CAM)
    return 1600, 1600


def shot_type_bone():
    tee(BONE, lambda h: [{"image": image(os.path.join(ART, "type-stack.png")), "center": (0.0, 0.0, h.z - 0.37),
                          "size": 0.36, "side": -1, "mode": "mono", "ink": BLACK_INK}], turn_deg=24)
    backdrop((0.035, 0.03, 0.025), glow=((1.0, 0.85, 0.7), 60))
    light("Key", (2.0, -2.4, 1.6), 240, (2.4, 2.4))
    light("Fill", (-2.6, -1.8, 0.4), 70, (2.6, 2.6), COOL_LIGHT)
    light("Rim", (-2.0, 2.0, 1.2), 260, (0.6, 2.6), spread=60)
    camera(*HERO_CAM)
    return 1080, 1080


def shot_lineup():
    tee(OLIVE, lambda h: crest(h, back=False), location=(-0.98, 0.1, 0), turn_deg=-28)
    tee(BLACK, lambda h: crest(h, back=False), location=(0, -0.08, 0), turn_deg=0)
    tee(RUST, lambda h: crest(h, back=False), location=(0.98, 0.1, 0), turn_deg=28)
    backdrop((0.01, 0.01, 0.011), glow=((1.0, 0.7, 0.4), 160))
    light("Key", (-2.4, -3.2, 2.0), 900, (3.0, 3.0))
    light("Fill", (3.0, -2.6, 0.6), 260, (3.0, 3.0), COOL_LIGHT)
    light("RimL", (-3.2, 1.8, 1.2), 700, (0.6, 3.0), AMBER_LIGHT, spread=60)
    light("RimR", (3.2, 1.8, 1.2), 700, (0.6, 3.0), spread=60)
    camera((0, -4.6, 0.08), (0, 0, -0.04), 50)
    return 2160, 1080


def shot_macro_crest():
    tee(BLACK, lambda h: crest(h, back=False), turn_deg=0)
    backdrop((0.01, 0.01, 0.011))
    target = surface_point(0.115, 0.5 - 0.27)
    # Grazing light from the side to bring out the knit and the print's raised edge
    light("Graze", (-2.2, -0.9, 0.45), 380, (0.8, 0.8))
    light("Soft", (1.6, -2.0, 1.0), 90, (2.0, 2.0), COOL_LIGHT)
    light("Rim", (1.8, 1.6, 0.9), 260, (0.5, 2.0), AMBER_LIGHT, spread=60)
    camera(target + Vector((0.13, -0.52, 0.05)), target, 100, focus=target, fstop=4.0)
    return 1080, 1080


def shot_identity_charcoal():
    tee(CHARCOAL, lambda h: [{"image": image(os.path.join(ART, "identity-stack.png")),
                              "center": (0.0, 0.0, h.z - 0.38), "size": 0.37, "side": -1,
                              "mode": "mono", "ink": AMBER_INK}], turn_deg=-16)
    backdrop((0.012, 0.01, 0.008), glow=((1.0, 0.55, 0.15), 90))
    light("Key", (-1.8, -2.6, 1.7), 520, (2.4, 2.4))
    light("Fill", (2.6, -2.0, 0.5), 140, (2.6, 2.6), COOL_LIGHT)
    light("Rim", (2.2, 1.8, 1.2), 520, (0.5, 2.6), AMBER_LIGHT, spread=60)
    camera(*HERO_CAM)
    return 1080, 1080


def shot_profile_rim():
    tee(BLACK, crest, turn_deg=90)
    # No floor: a rim-lit silhouette floating in the dark
    light("RimWarm", (-1.0, 1.3, 0.5), 900, (0.3, 1.6), AMBER_LIGHT, target=(0, 0, 0), spread=35)
    light("RimCool", (1.0, 1.3, 0.8), 650, (0.3, 1.6), COOL_LIGHT, target=(0, 0, 0), spread=35)
    light("Key", (-2.4, -2.4, 1.2), 240, (1.8, 1.8))
    camera(*HERO_CAM)
    return 1080, 1080


SHOTS = {
    "back-crest": (shot_back_crest, -1.2),
    "type-bone": (shot_type_bone, -1.4),
    "lineup": (shot_lineup, -1.3),
    "macro-crest": (shot_macro_crest, -1.0),
    "identity-charcoal": (shot_identity_charcoal, -1.3),
    "profile-rim": (shot_profile_rim, -0.7),
}


def main():
    args = parse_args()
    names = [n for n in args.only.split(",") if n] or list(SHOTS)
    os.makedirs(args.out, exist_ok=True)
    for name in names:
        build, exposure = SHOTS[name]
        scene = base_scene(args.samples // 3 if args.preview else args.samples, exposure)
        w, h = build()
        scale = 0.5 if args.preview else 1.0
        scene.render.resolution_x, scene.render.resolution_y = int(w * scale), int(h * scale)
        scene.render.resolution_percentage = 100
        s = scene.render.image_settings
        if args.preview:
            s.file_format, s.color_mode = "PNG", "RGB"
            path = os.path.join(args.out, f"{name}.png")
        else:
            s.file_format, s.color_mode, s.quality = "WEBP", "RGB", args.quality
            path = os.path.join(args.out, f"{name}.webp")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[RENDERED] {path}", flush=True)
    print("Done.")


if __name__ == "__main__":
    main()
