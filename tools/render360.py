"""
DISTRICT19 - headless 360° tee turntable renderer (Blender 4.2).

Renders a real 3D t-shirt model (glTF/GLB, see tools/models/README.md) in a
black cotton-jersey material with the District19 crest printed on the left
chest and the upper back, lit like a product studio, and writes the frame sets
used by the homepage "Why District19" section.

  tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/render360.py -- --samples-only --output-dir <dir>
  tools/blender-4.2.0-windows-x64/blender.exe -b -P tools/render360.py -- --full-turntable
"""

import argparse
import hashlib
import json
import math
import os
import sys

try:
    import bpy
    from mathutils import Matrix, Vector
except ImportError:
    print("This script must be run inside Blender.")
    sys.exit(1)

# Normalized tee height in scene units; the camera is framed for this.
TEE_HEIGHT = 1.0
# Where the tee sits in the square frame (fractions of the frame from the top).
# The CSS floor shadow in WhyDistrict19Teaser.tsx sits at 87.5%.
FRAME_TOP, FRAME_BOTTOM = 0.18, 0.84
LENS_MM = 100.0
# Overall exposure (stops). Black cotton should stay black, with readable folds.
EXPOSURE = -1.6


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(description="DISTRICT19 360 tee renderer")
    p.add_argument("--samples-only", action="store_true", help="Render check frames (0, 45, 90, 180, 270) as PNG")
    p.add_argument("--full-turntable", action="store_true", help="Render the WebP frame sets + manifest")
    p.add_argument("--model", default="tools/models/tee/tee.glb", help="glTF/GLB tee model")
    p.add_argument("--output-dir", default="public/images/tee-360", help="Output directory")
    p.add_argument("--logo-path", default="public/images/logo-transparent.png", help="Print artwork (PNG with alpha)")
    p.add_argument("--frames", type=int, default=144, help="Desktop frames per turn (360 / frames degrees apart)")
    p.add_argument("--sizes", default="1080,640", help="Desktop,mobile square sizes in px")
    p.add_argument("--mobile-step", type=int, default=2, help="Mobile set uses every Nth desktop angle")
    p.add_argument("--quality", type=int, default=82, help="WebP quality (0-100)")
    p.add_argument("--engine", choices=("eevee", "cycles"), default="eevee", help="Render engine")
    p.add_argument("--samples", type=int, default=64, help="Render samples")
    p.add_argument("--sample-size", type=int, default=0, help="Size for --samples-only (default: desktop size)")
    return p.parse_known_args(argv)[0]


# --------------------------------------------------------------------------- model


def import_tee(model_path):
    """Import the model, bake every transform into the vertices and normalize it:
    centred on the origin, TEE_HEIGHT tall, front facing -Y. Returns (pivot, meshes, bounds)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=model_path)
    imported = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in imported if o.type == "MESH"]
    if not meshes:
        raise SystemExit(f"No meshes in {model_path}")

    for o in meshes:
        world = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = world
    for o in [o for o in imported if o.type != "MESH"]:
        bpy.data.objects.remove(o, do_unlink=True)
    for o in meshes:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)

    pts = [v.co for o in meshes for v in o.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    scale = TEE_HEIGHT / (hi.z - lo.z)
    center = (lo + hi) / 2
    norm = Matrix.Diagonal((scale, scale, scale, 1.0)) @ Matrix.Translation(-center)
    for o in meshes:
        o.data.transform(norm)
        o.data.update()
        for poly in o.data.polygons:
            poly.use_smooth = True

    pivot = bpy.data.objects.new("Tee", None)
    bpy.context.scene.collection.objects.link(pivot)
    for o in meshes:
        o.parent = pivot
    half = (hi - lo) * scale / 2
    print(f"[MODEL] {os.path.basename(model_path)}: {sum(len(o.data.vertices) for o in meshes)} verts, "
          f"size {tuple(round(v * 2, 3) for v in half)} (normalized)")
    return pivot, meshes, half


# --------------------------------------------------------------------------- material


def _find(nodes, type_name):
    return next((n for n in nodes if n.bl_idname == type_name), None)


def _math(nt, op, *values, clamp=False):
    """Math node; each value is a number or an output socket."""
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    for i, v in enumerate(values):
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def _print_mask(nt, image, center, size, side, mode="color"):
    """Planar print projected along Y onto one side of the tee (object space).
    side = -1 for the front (faces -Y), +1 for the back. mode "color" keeps the
    artwork's colours; "mono" prints its light areas in a single ink.
    Returns (color, alpha)."""
    coords = nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coords, sep.inputs[0])
    # u runs left-to-right as seen by a viewer facing that side
    u = _math(nt, "MULTIPLY_ADD", _math(nt, "SUBTRACT", sep.outputs["X"], center[0]), -side / size, 0.5)
    v = _math(nt, "MULTIPLY_ADD", _math(nt, "SUBTRACT", sep.outputs["Z"], center[2]), 1.0 / size, 0.5)
    uv = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(u, uv.inputs["X"])
    nt.links.new(v, uv.inputs["Y"])
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "CLIP"
    tex.interpolation = "Cubic"
    nt.links.new(uv.outputs[0], tex.inputs["Vector"])

    # Only the outer surface of the facing panel takes the ink.
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    to_obj = nt.nodes.new("ShaderNodeVectorTransform")
    to_obj.vector_type = "NORMAL"
    to_obj.convert_from, to_obj.convert_to = "WORLD", "OBJECT"
    nt.links.new(geo.outputs["Normal"], to_obj.inputs[0])
    nsep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(to_obj.outputs[0], nsep.inputs[0])
    facing = nt.nodes.new("ShaderNodeMapRange")
    facing.inputs["From Min"].default_value = 0.05
    facing.inputs["From Max"].default_value = 0.3
    nt.links.new(_math(nt, "MULTIPLY", nsep.outputs["Y"], float(side)), facing.inputs["Value"])
    same_side = _math(nt, "GREATER_THAN", _math(nt, "MULTIPLY", sep.outputs["Y"], float(side)), 0.0)
    front_face = _math(nt, "SUBTRACT", 1.0, geo.outputs["Backfacing"])
    coverage = tex.outputs["Alpha"]
    if mode == "mono":
        lum = nt.nodes.new("ShaderNodeRGBToBW")
        nt.links.new(tex.outputs["Color"], lum.inputs[0])
        coverage = _math(nt, "MULTIPLY", coverage, lum.outputs[0])
    alpha = _math(nt, "MULTIPLY", coverage, facing.outputs[0])
    alpha = _math(nt, "MULTIPLY", alpha, same_side)
    alpha = _math(nt, "MULTIPLY", alpha, front_face)
    return tex.outputs["Color"], alpha


# Washed black jersey (linear RGB) and the off-white tint of the crest print.
BLACK_COTTON = (0.0115, 0.0115, 0.0125)
CREST_TINT = (0.82, 0.8, 0.76)


def dress_material(mat, prints, cotton=BLACK_COTTON):
    """Turn an imported material into cotton jersey of colour `cotton` (linear RGB)
    with the prints, keeping the model's own fabric normal map and baked AO.
    Each print: {image, center, size, side, mode="color"|"mono", tint | ink}."""
    nt = mat.node_tree
    bsdf = _find(nt.nodes, "ShaderNodeBsdfPrincipled")
    if bsdf is None:
        raise SystemExit(f"Material {mat.name} has no Principled BSDF")
    for link in list(bsdf.inputs["Base Color"].links):
        nt.links.remove(link)

    # Baked AO from the glTF occlusion slot (an image feeding the glTF output group)
    ao = None
    for node in nt.nodes:
        if node.bl_idname == "ShaderNodeTexImage":
            for link in node.outputs["Color"].links:
                if link.to_node.bl_idname == "ShaderNodeGroup" and "occlusion" in link.to_socket.name.lower():
                    ao = node
    # Weaker fabric normal: the source maps are tuned for close-ups
    nmap = _find(nt.nodes, "ShaderNodeNormalMap")
    if nmap:
        nmap.inputs["Strength"].default_value = min(nmap.inputs["Strength"].default_value, 0.9)

    base = nt.nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = (*cotton, 1.0)
    color = base.outputs[0]
    if ao is not None:
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 0.75
        nt.links.new(color, mix.inputs["A"])
        nt.links.new(ao.outputs["Color"], mix.inputs["B"])
        color = mix.outputs["Result"]

    ink_total = None
    for p in prints:
        mode = p.get("mode", "color")
        ink_color, ink_alpha = _print_mask(nt, p["image"], p["center"], p["size"], p["side"], mode)
        ink = nt.nodes.new("ShaderNodeMix")
        ink.data_type = "RGBA"
        # plastisol-style print: a touch less than full coverage
        ink_scaled = _math(nt, "MULTIPLY", ink_alpha, 0.94)
        nt.links.new(ink_scaled, ink.inputs["Factor"])
        nt.links.new(color, ink.inputs["A"])
        if mode == "mono":
            ink.inputs["B"].default_value = (*p["ink"], 1.0)
        else:
            tint = nt.nodes.new("ShaderNodeMix")
            tint.data_type = "RGBA"
            tint.blend_type = "MULTIPLY"
            tint.inputs["Factor"].default_value = 1.0
            nt.links.new(ink_color, tint.inputs["A"])
            tint.inputs["B"].default_value = (*p.get("tint", CREST_TINT), 1.0)
            nt.links.new(tint.outputs["Result"], ink.inputs["B"])
        color = ink.outputs["Result"]
        ink_total = ink_alpha if ink_total is None else _math(nt, "MAXIMUM", ink_total, ink_alpha)

    nt.links.new(color, bsdf.inputs["Base Color"])
    rough = 0.86
    if ink_total is not None:
        r = nt.nodes.new("ShaderNodeMapRange")
        r.inputs["To Min"].default_value = rough
        r.inputs["To Max"].default_value = 0.58
        nt.links.new(ink_total, r.inputs["Value"])
        for link in list(bsdf.inputs["Roughness"].links):
            nt.links.remove(link)
        nt.links.new(r.outputs[0], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = rough
    for link in list(bsdf.inputs["Metallic"].links):
        nt.links.remove(link)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    # Cotton's soft grazing-angle glow
    bsdf.inputs["Sheen Weight"].default_value = 0.22
    bsdf.inputs["Sheen Roughness"].default_value = 0.35
    bsdf.inputs["Sheen Tint"].default_value = (0.75, 0.75, 0.78, 1.0)
    mat.use_backface_culling = False


def setup_prints(meshes, half, logo_path):
    logo = bpy.data.images.load(logo_path) if os.path.exists(logo_path) else None
    if logo is None:
        print(f"[WARN] print artwork not found: {logo_path}")
    prints = [] if logo is None else crest_prints(logo, half)
    dress_tee(meshes, prints)


def crest_prints(image, half, chest=True, back=True):
    """Left-chest crest (wearer's left = viewer's right) and a large back crest."""
    top = half.z
    prints = []
    if chest:
        prints.append({"image": image, "center": (0.115, 0.0, top - 0.27), "size": 0.13, "side": -1})
    if back:
        prints.append({"image": image, "center": (0.0, 0.0, top - 0.36), "size": 0.36, "side": 1})
    return prints


def dress_tee(meshes, prints, cotton=BLACK_COTTON):
    done = set()
    for o in meshes:
        for mat in o.data.materials:
            if mat and mat.name not in done:
                dress_material(mat, prints, cotton)
                done.add(mat.name)


# --------------------------------------------------------------------------- studio


def setup_studio(engine, samples, size):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    hdri_path = os.path.join(os.path.dirname(bpy.app.binary_path), "4.2", "datafiles", "studiolights", "world", "studio.exr")
    if os.path.exists(hdri_path):
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(hdri_path)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.35
    else:
        bg.inputs["Color"].default_value = (0.05, 0.05, 0.055, 1)
        bg.inputs["Strength"].default_value = 0.3
    scene.world = world

    def area(name, loc, energy, size_xy, color=(1, 1, 1), spread=None):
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
        scene.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.05)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    # Big soft key from the front-left, gentle fill from the right, two strip rims
    # behind for the silhouette, and a soft top light for the shoulders.
    area("Key", (-2.2, -3.0, 1.9), 900, (2.4, 2.4))
    area("Fill", (3.0, -2.4, 0.6), 140, (2.6, 2.6), color=(0.92, 0.95, 1.0))
    area("RimL", (-2.6, 2.4, 1.2), 650, (0.5, 3.0), spread=60)
    area("RimR", (2.6, 2.4, 1.2), 650, (0.5, 3.0), spread=60)
    area("Top", (0.0, 0.3, 3.2), 380, (2.0, 1.4))

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = LENS_MM
    cam_d.sensor_fit = "HORIZONTAL"
    cam = bpy.data.objects.new("Cam", cam_d)
    scene.collection.objects.link(cam)
    # Frame the tee between FRAME_TOP and FRAME_BOTTOM of the square image.
    frame_h = TEE_HEIGHT / (FRAME_BOTTOM - FRAME_TOP)
    dist = frame_h / (2 * math.tan(math.atan(cam_d.sensor_width / (2 * LENS_MM))))
    frame_center_z = TEE_HEIGHT / 2 - (0.5 - FRAME_TOP) * frame_h
    cam.location = (0.0, -dist, frame_center_z)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam_d.clip_end = dist * 4
    scene.camera = cam

    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = EXPOSURE

    if engine == "cycles":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = samples
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 6
    else:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
        ee = scene.eevee
        ee.taa_render_samples = samples
        for attr, val in (
            ("use_raytracing", True),
            ("ray_tracing_method", "SCREEN"),
            ("use_shadows", True),
            ("shadow_ray_count", 3),
            ("shadow_step_count", 12),
            ("fast_gi_method", "GLOBAL_ILLUMINATION"),
            ("horizon_quality", 1.0),
        ):
            if hasattr(ee, attr):
                try:
                    setattr(ee, attr, val)
                except Exception as exc:  # enum names differ between point releases
                    print(f"[WARN] eevee.{attr}: {exc}")


# --------------------------------------------------------------------------- output


def set_output_format(fmt, quality=82):
    s = bpy.context.scene.render.image_settings
    s.file_format = fmt
    s.color_mode = "RGBA"
    if fmt == "PNG":
        s.color_depth = "8"
    else:
        s.quality = quality


def set_resolution(px):
    r = bpy.context.scene.render
    r.resolution_x = r.resolution_y = px


def render_angle(pivot, deg, filepath):
    pivot.rotation_euler = (0, 0, math.radians(deg))
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def render_samples(pivot, output_dir, size):
    """PNG check frames (front, three-quarter, side, back, other side) for review before a full run."""
    os.makedirs(output_dir, exist_ok=True)
    set_resolution(size)
    set_output_format("PNG")
    for deg in (0, 45, 90, 180, 270):
        path = os.path.join(output_dir, f"sample-frame-{deg:03d}deg.png")
        render_angle(pivot, deg, path)
        print(f"[RENDERED] {path}")


def file_digest(path):
    h = hashlib.sha1()
    with open(path, "rb") as fh:
        h.update(fh.read())
    return h.hexdigest()


def render_full_turntable(pivot, output_dir, args, desktop_size, mobile_size, inputs):
    """
    Desktop set: `frames` WebP frames at desktop_size px in <output_dir>/<desktop_size>/.
    Mobile set: every `mobile_step`-th angle at mobile_size px in <output_dir>/<mobile_size>/.
    Frame N (1-based) of a set shows angle (N - 1) * 360 / count degrees.
    Writes <output_dir>/manifest.json, read by components/home/WhyDistrict19Teaser.tsx.
    """
    frames, step = args.frames, args.mobile_step
    if frames % step != 0:
        raise SystemExit("--frames must be divisible by --mobile-step")
    mobile_frames = frames // step
    set_output_format("WEBP", args.quality)

    for label, size, count, stride in (("desktop", desktop_size, frames, 1), ("mobile", mobile_size, mobile_frames, step)):
        set_dir = os.path.join(output_dir, str(size))
        os.makedirs(set_dir, exist_ok=True)
        for old in os.listdir(set_dir):
            if old.startswith("frame-") and old.endswith(".webp"):
                os.remove(os.path.join(set_dir, old))
        set_resolution(size)
        print(f"Rendering {label} set: {count} frames at {size}px ...")
        for i in range(count):
            deg = (i * stride) * 360.0 / frames
            render_angle(pivot, deg, os.path.join(set_dir, f"frame-{i + 1:04d}.webp"))
            if (i + 1) % 12 == 0 or i + 1 == count:
                print(f"[PROGRESS] {label} {i + 1}/{count} ({deg:.1f} deg)", flush=True)

    # Short content hash for ?v= cache-busting: script + model + artwork + settings.
    h = hashlib.sha1()
    script_path = globals().get("__file__")
    for path in [script_path, *inputs]:
        if path and os.path.exists(path):
            h.update(file_digest(os.path.abspath(path)).encode())
    h.update(f"{frames}|{desktop_size}|{mobile_size}|{step}|{args.quality}|{args.engine}|{args.samples}".encode())
    manifest = {
        "version": h.hexdigest()[:10],
        "sets": {
            "desktop": {"size": desktop_size, "count": frames},
            "mobile": {"size": mobile_size, "count": mobile_frames},
        },
    }
    with open(os.path.join(output_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
        fh.write("\n")
    print(f"[MANIFEST] {json.dumps(manifest)}")


def main():
    args = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    model_path = os.path.abspath(args.model)
    logo_path = os.path.abspath(args.logo_path)
    sizes = [int(x) for x in args.sizes.split(",") if x.strip()]
    desktop_size = sizes[0]
    mobile_size = sizes[1] if len(sizes) > 1 else sizes[0]

    pivot, meshes, half = import_tee(model_path)
    setup_prints(meshes, half, logo_path)
    setup_studio(args.engine, args.samples, desktop_size)

    output_dir = os.path.abspath(args.output_dir)
    if args.full_turntable:
        render_full_turntable(pivot, output_dir, args, desktop_size, mobile_size, [model_path, logo_path])
    else:
        render_samples(pivot, output_dir, args.sample_size or desktop_size)
    print("Done.")


if __name__ == "__main__":
    main()
