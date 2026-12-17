import bpy
import math
import os
from mathutils import Vector

# BIMEGI low-poly coupe generator for Blender 3.6.
# Run: Blender > Scripting > Open > Run Script.
# Output: godot/assets/car/bimegi_car.glb

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

for datablocks in (bpy.data.materials, bpy.data.curves, bpy.data.meshes):
    for block in list(datablocks):
        if block.users == 0:
            datablocks.remove(block)

def material(name, color, metallic=0.0, roughness=0.45):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1.0)
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = roughness
    return mat

PAINT = material("Bimegi | Deep racing blue", (0.025, 0.12, 0.32), 0.72, 0.24)
GLASS = material("Bimegi | Tinted glass", (0.012, 0.035, 0.055), 0.25, 0.16)
RUBBER = material("Bimegi | Tire rubber", (0.012, 0.014, 0.018), 0.0, 0.88)
METAL = material("Bimegi | Brushed alloy", (0.42, 0.48, 0.54), 0.82, 0.27)
DARK = material("Bimegi | Graphite trim", (0.035, 0.045, 0.055), 0.35, 0.38)
LIGHT = material("Bimegi | LED white", (0.82, 0.92, 1.0), 0.15, 0.18)
RED = material("Bimegi | Tail lamps", (0.62, 0.018, 0.012), 0.2, 0.22)

root = bpy.data.objects.new("BIMEGI_CAR_ROOT", None)
bpy.context.collection.objects.link(root)

def finish(obj, name, mat, bevel=0.0):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("Soft manufactured edges", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    obj.parent = root
    return obj

def cube(name, loc, scale, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, mat, bevel)

def cylinder(name, loc, radius, depth, mat, axis='X', vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = bpy.context.object
    if axis == 'X':
        obj.rotation_euler[1] = math.pi / 2
    elif axis == 'Y':
        obj.rotation_euler[0] = math.pi / 2
    return finish(obj, name, mat, 0.012)

# Car is 4.25 m long, 1.88 m wide. Front points toward local -Y.
cube("Body | lower chassis", (0, 0, 0.72), (1.82, 4.05, 0.48), PAINT, 0.12)
cube("Body | hood", (0, -1.32, 1.02), (1.78, 1.38, 0.22), PAINT, 0.09)
cube("Body | rear deck", (0, 1.48, 1.03), (1.78, 0.92, 0.24), PAINT, 0.08)
cube("Body | front bumper", (0, -2.02, 0.72), (1.9, 0.18, 0.34), DARK, 0.055)
cube("Body | rear bumper", (0, 2.02, 0.72), (1.9, 0.18, 0.34), DARK, 0.055)

# Cabin, windshield and rear glass.
cube("Cabin | roof", (0, 0.12, 1.78), (1.48, 1.72, 0.16), PAINT, 0.08)
cube("Cabin | windshield", (0, -0.68, 1.48), (1.42, 0.10, 0.62), GLASS, 0.035)
cube("Cabin | rear window", (0, 0.96, 1.47), (1.40, 0.10, 0.54), GLASS, 0.03)
for side in (-1, 1):
    cube("Cabin | side glass", (side * 0.755, 0.12, 1.48), (0.055, 1.48, 0.48), GLASS, 0.025)
    cube("Cabin | A pillar", (side * 0.72, -0.62, 1.48), (0.09, 0.12, 0.66), PAINT, 0.025)
    cube("Cabin | C pillar", (side * 0.72, 0.88, 1.47), (0.10, 0.16, 0.62), PAINT, 0.025)

# Wheels: local Y is the car's length; wheels spin around X.
for y, axle in ((-1.32, "Front"), (1.32, "Rear")):
    for side, label in ((-1, "Left"), (1, "Right")):
        x = side * 0.94
        cylinder("Wheel | %s %s tire" % (axle, label), (x, y, 0.58), 0.43, 0.24, RUBBER, 'X', 32)
        cylinder("Wheel | %s %s rim" % (axle, label), (x + side * 0.126, y, 0.58), 0.255, 0.025, METAL, 'X', 24)
        cylinder("Wheel | %s %s hub" % (axle, label), (x + side * 0.145, y, 0.58), 0.085, 0.03, DARK, 'X', 20)
        for spoke in range(5):
            angle = spoke * (2 * math.pi / 5)
            # small alloy spokes are separate simple bars
            spoke_obj = cube("Wheel | alloy spoke", (x + side * 0.15, y + math.sin(angle) * 0.15, 0.58 + math.cos(angle) * 0.15), (0.025, 0.045, 0.23), METAL, 0.008)
            spoke_obj.rotation_euler[0] = angle

# Headlights, tail lamps, mirrors, grille, exhausts and side skirts.
for side in (-1, 1):
    cube("Lighting | headlamp", (side * 0.59, -2.105, 0.91), (0.48, 0.045, 0.15), LIGHT, 0.035)
    cube("Lighting | tail lamp", (side * 0.61, 2.105, 0.94), (0.43, 0.045, 0.14), RED, 0.025)
    cube("Trim | side skirt", (side * 0.91, 0.0, 0.48), (0.10, 2.55, 0.13), DARK, 0.025)
    cube("Mirror | housing", (side * 0.91, -0.55, 1.48), (0.22, 0.30, 0.14), PAINT, 0.055)
    cube("Trim | door handle", (side * 0.916, 0.30, 1.02), (0.025, 0.22, 0.045), METAL, 0.012)

cube("Trim | front grille", (0, -2.116, 0.69), (0.76, 0.035, 0.16), DARK, 0.025)
for side in (-1, 1):
    cylinder("Trim | exhaust", (side * 0.57, 2.12, 0.59), 0.075, 0.12, METAL, 'Y', 16)

# Simple interior visible through the glazing.
cube("Interior | dashboard", (0, -0.55, 1.24), (1.28, 0.30, 0.16), DARK, 0.035)
for side in (-1, 1):
    cube("Interior | seat", (side * 0.38, 0.28, 1.20), (0.42, 0.48, 0.46), DARK, 0.07)

# Keep the hierarchy clean for Godot import.
bpy.ops.object.select_all(action='DESELECT')
root.select_set(True)
bpy.context.view_layer.objects.active = root
for obj in root.children_recursive:
    obj.select_set(True)

blend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "godot", "assets", "car", "bimegi_car.blend"))
glb_path = os.path.splitext(blend_path)[0] + ".glb"
os.makedirs(os.path.dirname(blend_path), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB', use_selection=True, export_apply=True)
print("BIMEGI car created:", blend_path, glb_path)
