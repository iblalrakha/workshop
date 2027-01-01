"""Build an editable, stylised Saturn in a new Blender session."""
import math
from pathlib import Path
import sys

import bpy

destination, palette = sys.argv[sys.argv.index("--") + 1:]
folder = Path(destination)
colours = {
    "coral": ("8A3641", "DC5940", "FF9466", "FFCA87", "FFE6B7"),
    "mint": ("105464", "158891", "3BC0AC", "98EDD3", "E3F5C5"),
    "violet": ("412971", "8050D1", "AF88FA", "E9AFFA", "FFE9DB"),
}
bpy.context.preferences.view.show_splash = False
scene = bpy.context.scene
for obj in list(scene.objects):  # The launcher always uses --factory-startup.
    bpy.data.objects.remove(obj, do_unlink=True)


def rgb(value):
    return tuple((int(value[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def material(name, value):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb(value), 1)
    return mat


def globe(name, radius, location, materials):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    for mat in materials:
        obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


bands = [material(f"Cloud belt {i+1}", colour) for i, colour in enumerate(colours[palette])]
planet = globe("Saturn", 1.38, (0, 0, 0), bands)
planet.scale.z = .91
planet.rotation_euler.y = -.36
# Latitude, then material index, from the south pole to the north pole.
belts = [(-.71, 0), (-.50, 1), (-.42, 2), (-.30, 1), (-.10, 2), (.05, 3),
         (.12, 4), (.31, 3), (.47, 2), (.54, 1), (.64, 2), (.82, 3), (1, 2)]
for face in planet.data.polygons:
    face.material_index = next(i for latitude, i in belts if face.center.z <= 1.38 * latitude)

# Separate annuli leave actual gaps. Tilt the whole system with the planet.
for i, (inner, outer, shade) in enumerate([
    (1.68, 1.74, 2), (1.81, 1.95, 3), (1.96, 2.28, 4), (2.29, 2.35, 3),
    (2.49, 2.74, 2), (2.76, 2.86, 3), (2.98, 3.01, 4)
]):
    vertices, faces = [], []
    for j in range(192):
        a = math.tau * j / 192
        vertices.extend((r * math.cos(a), r * math.sin(a), 0) for r in (inner, outer))
        k = 2 * j
        faces.append((k, k+1, (k+3) % 384, (k+2) % 384))
    mesh = bpy.data.meshes.new(f"Ring {i+1}")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(bands[shade])
    ring = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(ring)
    ring.parent = planet

globe("Ice moon", .27, (-2.11, 0, 1.38), [bands[4]])
globe("Little moon", .15, (2.42, 0, -1.15), [bands[3]])
bpy.ops.object.camera_add(location=(0, -10, 4))
scene.camera = camera = bpy.context.object
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 6.4

# Workbench uses the same studio lighting for the live viewport and the poster.
scene.render.engine = "BLENDER_WORKBENCH"
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1440, 900
scene.render.resolution_percentage = 100
scene.render.filepath = str(folder / "Saturn.png")
scene.display.shading.color_type = "MATERIAL"
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"
        view.shading.background_type = "VIEWPORT"
        view.shading.background_color = rgb("192446")
        view.region_3d.view_perspective = "CAMERA"
        view.region_3d.view_camera_zoom = 12
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = planet
planet.select_set(True)
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(folder / "Saturn.blend"))
