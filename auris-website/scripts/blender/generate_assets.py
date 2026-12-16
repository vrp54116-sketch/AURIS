"""
AURIS — The Moment Between
Blender 5.3.0 procedural architectural asset generator.

Run headless:
  blender --background --python scripts/blender/generate_assets.py

Produces three compact, locally bundled GLB packs in public/models/:
  1. auris-sculpture.glb   (AURIS beveled concentric arcs + guide rails + aperture arch)
  2. lens-rig.glb          (Porcelain recess bezel + counter-threaded lens rings + biconvex glass lens + track sled)
  3. observatory-props.glb (Tri-branch waveguide manifold + shutter vane + core fin/plate + Mac/Android exhibition hardware)
"""

import math
import os
import bmesh
import bpy
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_bevel_and_normals(obj, width=0.025, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(28.0)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    set_smooth(obj)


def create_beveled_arc_mesh(name, radius, width, depth, start_deg, end_deg, steps=64, chamfer=0.045):
    """Build a beveled architectural arc aligned to auris-icon.svg orientation (open at bottom)."""
    bm = bmesh.new()
    # Profile cross-section in local radial (r) and axial (z) coordinates with chamfered corners
    hw = width * 0.5
    hd = depth * 0.5
    c = min(chamfer, hw * 0.4, hd * 0.4)
    profile = [
        (-hw + c, -hd),
        (hw - c, -hd),
        (hw, -hd + c),
        (hw, hd - c),
        (hw - c, hd),
        (-hw + c, hd),
        (-hw, hd - c),
        (-hw, -hd + c),
    ]
    n_prof = len(profile)
    rings = []

    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(start_deg + (end_deg - start_deg) * t)
        ca, sa = math.cos(ang), math.sin(ang)
        ring_verts = []
        for pr, pz in profile:
            rr = radius + pr
            x = rr * ca
            y = rr * sa
            z = pz
            ring_verts.append(bm.verts.new((x, z, y)))
        rings.append(ring_verts)

    for i in range(steps):
        r0 = rings[i]
        r1 = rings[i + 1]
        for j in range(n_prof):
            jn = (j + 1) % n_prof
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Rounded end caps
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    set_smooth(obj)
    return obj


def create_box(name, size_xyz, loc_xyz=(0, 0, 0), bevel_w=0.02, col=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size_xyz, verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc_xyz
    if col:
        col.objects.link(obj)
    if bevel_w > 0:
        add_bevel_and_normals(obj, width=bevel_w, segments=2)
    return obj


def create_cylinder(name, radius, depth, segs=48, loc_xyz=(0, 0, 0), rot_xyz=(0, 0, 0), bevel_w=0.015, col=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=depth)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc_xyz
    obj.rotation_euler = rot_xyz
    if col:
        col.objects.link(obj)
    if bevel_w > 0:
        add_bevel_and_normals(obj, width=bevel_w, segments=2)
    return obj


def create_hollow_ring(name, outer_r, inner_r, depth, segs=64, chamfer=0.02, col=None):
    bm = bmesh.new()
    profile = [
        (inner_r + chamfer, -depth * 0.5),
        (outer_r - chamfer, -depth * 0.5),
        (outer_r, -depth * 0.5 + chamfer),
        (outer_r, depth * 0.5 - chamfer),
        (outer_r - chamfer, depth * 0.5),
        (inner_r + chamfer, depth * 0.5),
        (inner_r, depth * 0.5 - chamfer),
        (inner_r, -depth * 0.5 + chamfer),
    ]
    n_prof = len(profile)
    rings = []
    for i in range(segs):
        ang = 2.0 * math.pi * (i / segs)
        ca, sa = math.cos(ang), math.sin(ang)
        ring = [bm.verts.new((pr * ca, pz, pr * sa)) for (pr, pz) in profile]
        rings.append(ring)
    for i in range(segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % segs]
        for j in range(n_prof):
            jn = (j + 1) % n_prof
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if col:
        col.objects.link(obj)
    set_smooth(obj)
    return obj


def create_biconvex_lens(name, radius=1.46, center_thickness=0.58, edge_thickness=0.14, radial_segs=64, rings=16, col=None):
    bm = bmesh.new()
    half_c = center_thickness * 0.5
    half_e = edge_thickness * 0.5
    sag = half_c - half_e

    # Front & back spherical-like caps + smooth cylindrical optical edge
    front_rings = []
    back_rings = []
    v_fc = bm.verts.new((0.0, half_c, 0.0))
    v_bc = bm.verts.new((0.0, -half_c, 0.0))

    for ri in range(1, rings + 1):
        r_frac = ri / rings
        r = radius * r_frac
        y_off = half_e + sag * (1.0 - r_frac * r_frac)
        fr = []
        br = []
        for si in range(radial_segs):
            ang = 2.0 * math.pi * (si / radial_segs)
            x, z = r * math.cos(ang), r * math.sin(ang)
            fr.append(bm.verts.new((x, y_off, z)))
            br.append(bm.verts.new((x, -y_off, z)))
        front_rings.append(fr)
        back_rings.append(br)

    # Cap triangles
    for si in range(radial_segs):
        sn = (si + 1) % radial_segs
        bm.faces.new((v_fc, front_rings[0][si], front_rings[0][sn]))
        bm.faces.new((v_bc, back_rings[0][sn], back_rings[0][si]))

    # Concentric cap quads
    for ri in range(rings - 1):
        for si in range(radial_segs):
            sn = (si + 1) % radial_segs
            bm.faces.new((front_rings[ri][si], front_rings[ri + 1][si], front_rings[ri + 1][sn], front_rings[ri][sn]))
            bm.faces.new((back_rings[ri][sn], back_rings[ri + 1][sn], back_rings[ri + 1][si], back_rings[ri][si]))

    # Optical rim band
    outer_f = front_rings[-1]
    outer_b = back_rings[-1]
    for si in range(radial_segs):
        sn = (si + 1) % radial_segs
        bm.faces.new((outer_f[si], outer_b[si], outer_b[sn], outer_f[sn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if col:
        col.objects.link(obj)
    set_smooth(obj)
    return obj


def export_glb(filename):
    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_apply=True,
        export_normals=True,
        export_materials="NONE",
        export_yup=True,
    )
    print(f"Exported {filepath} ({os.path.getsize(filepath)} bytes)")


def build_auris_sculpture():
    clear_scene()
    col = ensure_collection("AurisSculpture")

    # Note: In Blender Z-up before glTF Y-up export, (x, z, y) mapping inside create_beveled_arc_mesh
    # places the arc cleanly in the XY plane facing +Z with the gap open at the bottom (-Y in Y-up).
    # Wait: verify Blender -> glTF export_yup=True maps Blender (X, Y, Z) -> glTF (X, Z, -Y)!
    # Let's build directly in Blender (X, Y=depth, Z=height) so glTF Y-up gets X=X, Y=height, Z=-depth!
    # Wait: create_beveled_arc_mesh placed coords as (x, z, y). With export_yup=True:
    # Blender (x, z, y) -> glTF (x, y, -z). So angle in (x, y) around Z-height:
    # Open at bottom (-90 deg) means arc sweeps from -45 deg up and over +90 deg to +225 deg!
    outer_arc = create_beveled_arc_mesh(
        "AurisOuterArc", radius=2.75, width=0.42, depth=0.58, start_deg=-45.0, end_deg=225.0, steps=72, chamfer=0.06
    )
    col.objects.link(outer_arc)

    inner_arc = create_beveled_arc_mesh(
        "AurisInnerArc", radius=1.52, width=0.32, depth=0.44, start_deg=-40.0, end_deg=220.0, steps=64, chamfer=0.05
    )
    col.objects.link(inner_arc)

    # Titanium structural mounting collars framing the inner ends of the outer arc
    cradle_ring = create_hollow_ring("AurisCoreCradle", outer_r=0.88, inner_r=0.72, depth=0.22, segs=56, chamfer=0.02, col=col)
    cradle_ring.rotation_euler = (0.0, 0.0, 0.0)

    # Machined titanium assembly guide rails extending left/right at y = -1.6m below center
    create_box("AurisRailLeft", (4.2, 0.14, 0.22), loc_xyz=(-3.1, 0.0, -2.95), bevel_w=0.02, col=col)
    create_box("AurisRailRight", (4.2, 0.14, 0.22), loc_xyz=(3.1, 0.0, -2.95), bevel_w=0.02, col=col)
    create_box("AurisPlinthDeck", (9.6, 4.4, 0.42), loc_xyz=(0.0, 0.0, -3.28), bevel_w=0.04, col=col)

    # Precision titanium rib arch framing the observatory exit aperture
    aperture_arc = create_beveled_arc_mesh(
        "ApertureArch", radius=4.35, width=0.55, depth=0.95, start_deg=-32.0, end_deg=212.0, steps=64, chamfer=0.07
    )
    col.objects.link(aperture_arc)

    export_glb("auris-sculpture.glb")


def build_lens_rig():
    clear_scene()
    col = ensure_collection("LensRig")

    create_biconvex_lens("OpticalLensMesh", radius=1.45, center_thickness=0.56, edge_thickness=0.14, col=col)
    create_hollow_ring("LensOuterRing", outer_r=1.82, inner_r=1.50, depth=0.36, segs=64, chamfer=0.03, col=col)
    create_hollow_ring("LensInnerRing", outer_r=1.56, inner_r=1.43, depth=0.44, segs=64, chamfer=0.02, col=col)

    # Carriage track mounts top & bottom
    create_box("LensCarriageTop", (0.64, 0.48, 0.28), loc_xyz=(0.0, 0.0, 1.94), bevel_w=0.025, col=col)
    create_box("LensCarriageBottom", (0.64, 0.48, 0.28), loc_xyz=(0.0, 0.0, -1.94), bevel_w=0.025, col=col)
    create_cylinder("LensGuideRodTop", radius=0.065, depth=8.4, segs=24, loc_xyz=(0.0, 0.0, 2.02), rot_xyz=(0.0, math.radians(90), 0.0), bevel_w=0.008, col=col)
    create_cylinder("LensGuideRodBottom", radius=0.065, depth=8.4, segs=24, loc_xyz=(0.0, 0.0, -2.02), rot_xyz=(0.0, math.radians(90), 0.0), bevel_w=0.008, col=col)

    # Dark porcelain stepped recess wall around the track
    create_box("PorcelainWallTop", (11.0, 0.72, 1.6), loc_xyz=(0.0, 0.35, 3.0), bevel_w=0.04, col=col)
    create_box("PorcelainWallBottom", (11.0, 0.72, 1.6), loc_xyz=(0.0, 0.35, -3.0), bevel_w=0.04, col=col)
    create_box("PorcelainPillarLeft", (1.6, 0.85, 7.6), loc_xyz=(-4.7, 0.35, 0.0), bevel_w=0.04, col=col)
    create_box("PorcelainPillarRight", (1.6, 0.85, 7.6), loc_xyz=(4.7, 0.35, 0.0), bevel_w=0.04, col=col)

    export_glb("lens-rig.glb")


def build_observatory_props():
    clear_scene()
    col = ensure_collection("ObservatoryProps")

    # 1. Waveguide junction manifold collar & shutter vane
    create_hollow_ring("WaveguideJunctionCollar", outer_r=2.1, inner_r=1.65, depth=0.65, segs=64, chamfer=0.04, col=col)
    create_box("OpticalShutterBlade", (0.72, 0.08, 0.92), loc_xyz=(0.0, 0.0, 0.0), bevel_w=0.015, col=col)

    # 2. Inner Core axial glass plate frame & titanium fin
    create_hollow_ring("CorePlateRing", outer_r=1.78, inner_r=1.52, depth=0.14, segs=48, chamfer=0.02, col=col)
    create_box("CoreTitaniumFin", (0.14, 1.25, 0.72), loc_xyz=(0.0, 0.0, 0.0), bevel_w=0.02, col=col)

    # 3. Exhibition pedestals & MacBook / Android hardware chassis (Scene 07)
    create_box("MacDisplayLid", (2.88, 0.07, 1.84), loc_xyz=(0.0, 0.0, 0.95), bevel_w=0.018, col=col)
    create_box("MacBaseDeck", (2.88, 1.92, 0.08), loc_xyz=(0.0, -0.96, 0.02), bevel_w=0.018, col=col)
    create_box("AndroidChassis", (0.86, 0.08, 1.82), loc_xyz=(0.0, 0.0, 0.94), bevel_w=0.025, col=col)
    create_box("GalleryPedestal", (3.6, 2.4, 0.9), loc_xyz=(0.0, -0.25, -0.55), bevel_w=0.04, col=col)

    export_glb("observatory-props.glb")


if __name__ == "__main__":
    build_auris_sculpture()
    build_lens_rig()
    build_observatory_props()
