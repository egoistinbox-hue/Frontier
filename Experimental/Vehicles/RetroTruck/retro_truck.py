import bpy
import math
import os
from mathutils import Vector
from math import pi, sin, cos, atan

# ============================================================
# RETRO CAB-OVER DELIVERY TRUCK
# Blender 4.x | Stylized hard-surface vehicle
# ============================================================

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# ------------------------------------------------------------
# MATERIALS
# ------------------------------------------------------------

def material(name, color, metallic=0.0, roughness=0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True

    color = color.lstrip('#')
    rgb = tuple(
        (int(color[i:i+2], 16) / 255.0) ** 2.2
        for i in (0, 2, 4)
    )

    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    mat.diffuse_color = (*rgb, 1)

    return mat

body = material("01 Ivory Enamel", "#E9E2CC", 0.10, 0.38)
cargo = material("02 Cargo Ivory", "#F1EBD9", 0.04, 0.55)
glass = material("03 Violet Glass", "#393548", 0.22, 0.18)
rubber = material("04 Rubber", "#191B21", 0.0, 0.82)
chassis = material("05 Chassis", "#252830", 0.27, 0.62)
metal = material("06 Aluminum", "#A5A69F", 0.65, 0.34)
rim = material("07 Wheel Enamel", "#D1CCB9", 0.35, 0.42)
black = material("08 Black Trim", "#101217", 0.05, 0.58)
amber = material("09 Amber", "#F6A32D", 0.15, 0.24)
light = material("10 Headlamp", "#E8EAE4", 0.22, 0.18)
red = material("11 Tail Light", "#C23A32", 0.15, 0.25)
seam = material("12 Panel Lines", "#77766D", 0.10, 0.65)
floor_mat = material("Studio Floor", "#BFC1C4", 0.0, 0.85)

# ------------------------------------------------------------
# GEOMETRY HELPERS
# ------------------------------------------------------------

def finish(obj, mat, bevel=0):
    obj.data.materials.append(mat)

    if bevel > 0:
        mod = obj.modifiers.new("Precision Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = 'ANGLE'
        mod.harden_normals = True

        normal = obj.modifiers.new("Weighted Normals", 'WEIGHTED_NORMAL')
        normal.keep_sharp = True

    return obj

def box(name, location, size, mat, bevel=0.015, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=location)

    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size

    bpy.ops.object.transform_apply(
        location=False, rotation=False, scale=True
    )

    obj.rotation_euler = rotation
    return finish(obj, mat, bevel)

def cylinder(name, location, radius, depth, mat,
             rotation=(0, 0, 0), vertices=48, bevel=0.008):

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=location,
        rotation=rotation
    )

    obj = bpy.context.object
    obj.name = name

    return finish(obj, mat, bevel)

def torus(name, location, major, minor, mat,
          rotation=(0, pi/2, 0)):

    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=64,
        minor_segments=16,
        location=location,
        rotation=rotation
    )

    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)

    for polygon in obj.data.polygons:
        polygon.use_smooth = True

    return obj

def rod(name, start, end, radius, mat):
    a = Vector(start)
    b = Vector(end)
    delta = b - a

    obj = cylinder(
        name, (a+b)/2, radius,
        delta.length, mat, vertices=20, bevel=0.002
    )

    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = delta.to_track_quat('Z', 'Y')

    return obj

def profile(name, yz_points, x_min, x_max, mat, bevel=0.015):
    n = len(yz_points)

    verts = [(x_min, y, z) for y, z in yz_points]
    verts += [(x_max, y, z) for y, z in yz_points]

    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]

    for i in range(n):
        j = (i+1) % n
        faces.append((i, j, j+n, i+n))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    return finish(obj, mat, bevel)

# ------------------------------------------------------------
# UNDERCARRIAGE
# ------------------------------------------------------------

for side in (-1, 1):
    box(
        "Longitudinal chassis rail",
        (side*0.69, 0.42, 0.83),
        (0.15, 6.45, 0.23),
        chassis, 0.025
    )

for y in (-2.4, -1.3, 0, 1.2, 2.4, 3.3):
    box(
        "Chassis crossmember",
        (0, y, 0.83),
        (1.55, 0.12, 0.14),
        chassis
    )

for y in (-1.92, 2.08):
    cylinder(
        "Axle",
        (0, y, 0.54),
        0.09, 2.04, chassis,
        (0, pi/2, 0)
    )

    cylinder(
        "Differential housing",
        (0, y, 0.54),
        0.18, 0.38, chassis,
        (0, pi/2, 0)
    )

    for side in (-1, 1):
        for layer in range(3):
            box(
                "Leaf spring",
                (side*0.71, y, 0.65+layer*0.025),
                (0.105, 1.20-layer*0.15, 0.022),
                metal, 0.005
            )

cylinder(
    "Driveshaft",
    (0, 0.08, 0.60),
    0.065, 3.95, chassis,
    (pi/2, 0, 0)
)

# ------------------------------------------------------------
# DETAILED WHEELS
# ------------------------------------------------------------

def wheel(side, y, rear=False):

    x = side*1.01
    z = 0.54
    axis = (0, pi/2, 0)

    cylinder(
        "Commercial tire",
        (x, y, z),
        0.515, 0.32, rubber,
        axis, 64, 0.045
    )

    for offset in (-0.105, 0, 0.105):
        torus(
            "Circumferential tread",
            (x+offset, y, z),
            0.493, 0.032, rubber
        )

    # Individual tread blocks
    for i in range(48):
        angle = 2*pi*i/48

        for row in (-1, 1):
            a = angle + row*0.012

            box(
                "Tire tread block",
                (
                    x+row*0.076,
                    y+0.516*sin(a),
                    z+0.516*cos(a)
                ),
                (0.132, 0.047, 0.018),
                rubber,
                0.004,
                (-a, 0, 0)
            )

    face_x = x + side*0.164

    torus(
        "Raised sidewall",
        (face_x, y, z),
        0.405, 0.025, rubber
    )

    torus(
        "Sidewall bead",
        (face_x, y, z),
        0.337, 0.012, black
    )

    cylinder(
        "Steel rim",
        (face_x, y, z),
        0.326, 0.048, rim,
        axis, 64, 0.016
    )

    outer = face_x + side*0.030

    torus(
        "Polished rim lip",
        (outer, y, z),
        0.303, 0.018, metal
    )

    cylinder(
        "Recessed wheel dish",
        (outer, y, z),
        0.260, 0.015, metal,
        axis, 64, 0.008
    )

    cylinder(
        "Painted center dish",
        (outer+side*0.013, y, z),
        0.226, 0.022, rim,
        axis, 64, 0.009
    )

    for i in range(8):
        a = 2*pi*i/8

        cylinder(
            "Rim ventilation recess",
            (
                outer+side*0.026,
                y+0.185*sin(a),
                z+0.185*cos(a)
            ),
            0.033, 0.009, chassis,
            axis, 24, 0.004
        )

        cylinder(
            "Hexagonal lug nut",
            (
                outer+side*0.047,
                y+0.115*sin(a),
                z+0.115*cos(a)
            ),
            0.018, 0.035, metal,
            axis, 6, 0.003
        )

    cylinder(
        "Wheel hub",
        (outer+side*0.053, y, z),
        0.083, 0.085, rim,
        axis, 48, 0.012
    )

    # Rear dual tires
    if rear:
        cylinder(
            "Inner rear tire",
            (x-side*0.34, y, z),
            0.515, 0.30, rubber,
            axis, 64, 0.035
        )

for side in (-1, 1):
    wheel(side, -1.92)
    wheel(side, 2.08, True)

# ------------------------------------------------------------
# CABIN
# ------------------------------------------------------------

cab_profile = [
    (-3.10, 1.14),
    (-3.10, 1.65),
    (-2.81, 2.96),
    (-2.72, 3.08),
    (-2.57, 3.13),
    (-1.06, 3.13),
    (-0.95, 3.03),
    (-0.95, 1.14)
]

profile(
    "Main sculpted cab shell",
    cab_profile, -1.18, 1.18,
    body, 0.085
)

box(
    "Rounded roof cap",
    (0, -1.86, 3.115),
    (2.34, 1.78, 0.105),
    body, 0.048
)

# Windshield layers
slope = -atan(0.29/1.31)

box(
    "Windshield outer surround",
    (0, -2.978, 2.355),
    (2.265, 0.085, 1.355),
    black, 0.041,
    (slope, 0, 0)
)

box(
    "Panoramic tinted windshield",
    (0, -3.020, 2.365),
    (2.175, 0.045, 1.245),
    glass, 0.022,
    (slope, 0, 0)
)

box(
    "Lower windshield black mask",
    (0, -3.139, 1.826),
    (2.18, 0.035, 0.155),
    black, 0.015,
    (slope, 0, 0)
)

# Wipers
for side in (-1, 1):
    rod(
        "Wiper arm",
        (side*0.42, -3.169, 1.79),
        (side*0.82, -3.108, 2.035),
        0.012, black
    )

    rod(
        "Wiper blade",
        (side*0.88, -3.139, 1.925),
        (side*0.63, -3.047, 2.320),
        0.015, black
    )

# ------------------------------------------------------------
# SIDE WINDOWS, DOORS AND MIRRORS
# ------------------------------------------------------------

for side in (-1, 1):

    a = side*1.18
    b = side*1.205

    profile(
        "Side window rubber surround",
        [
            (-2.765, 2.98),
            (-1.185, 2.98),
            (-1.185, 2.06),
            (-2.940, 2.06)
        ],
        min(a,b), max(a,b),
        black, 0.012
    )

    profile(
        "Side tinted glass",
        [
            (-2.715, 2.91),
            (-1.255, 2.91),
            (-1.255, 2.125),
            (-2.860, 2.125)
        ],
        min(b, side*1.22),
        max(b, side*1.22),
        glass, 0.006
    )

    box(
        "Side window divider",
        (side*1.229, -1.60, 2.52),
        (0.035, 0.045, 0.82),
        black, 0.008
    )

    box(
        "Door belt trim",
        (side*1.202, -1.985, 2.025),
        (0.036, 1.79, 0.055),
        black, 0.010
    )

    for y in (-2.74, -1.14):
        box(
            "Door shut line",
            (side*1.187, y, 1.60),
            (0.014, 0.014, 0.80),
            seam, 0.004
        )

    box(
        "Door handle recess",
        (side*1.194, -1.34, 1.815),
        (0.025, 0.205, 0.073),
        chassis, 0.009
    )

    box(
        "Door handle",
        (side*1.218, -1.34, 1.83),
        (0.045, 0.165, 0.034),
        metal, 0.012
    )

    # Exterior mirrors
    rod(
        "Mirror upper bracket",
        (side*1.19, -2.61, 2.85),
        (side*1.465, -2.76, 2.85),
        0.019, chassis
    )

    rod(
        "Mirror lower bracket",
        (side*1.19, -2.65, 2.20),
        (side*1.465, -2.76, 2.20),
        0.019, chassis
    )

    rod(
        "Mirror vertical carrier",
        (side*1.465, -2.76, 2.20),
        (side*1.465, -2.76, 2.85),
        0.019, metal
    )

    box(
        "Mirror housing",
        (side*1.465, -2.76, 2.505),
        (0.14, 0.18, 0.465),
        chassis, 0.055
    )

    box(
        "Mirror reflective face",
        (side*1.465, -2.66, 2.505),
        (0.117, 0.018, 0.410),
        metal, 0.008
    )

    # Entry step
    box(
        "Cab step support",
        (side*1.014, -1.155, 0.915),
        (0.295, 0.47, 0.19),
        chassis, 0.025
    )

    box(
        "Aluminum entry step",
        (side*1.055, -1.155, 1.017),
        (0.315, 0.49, 0.04),
        metal, 0.012
    )

    for i in range(6):
        box(
            "Step anti-slip groove",
            (side*1.055, -1.33+i*0.07, 1.041),
            (0.27, 0.018, 0.008),
            black, 0.002
        )

# ------------------------------------------------------------
# FRONT FASCIA
# ------------------------------------------------------------

box(
    "Upper front fascia",
    (0, -3.115, 1.49),
    (2.34, 0.14, 0.285),
    body, 0.036
)

box(
    "Recessed front lighting strip",
    (0, -3.166, 1.225),
    (2.325, 0.115, 0.215),
    black, 0.026
)

box(
    "Front bumper",
    (0, -3.16, 0.985),
    (2.435, 0.275, 0.315),
    body, 0.055
)

box(
    "Lower bumper trim",
    (0, -3.15, 0.813),
    (2.35, 0.225, 0.060),
    chassis, 0.015
)

box(
    "Lower air dam",
    (0, -3.00, 0.685),
    (2.08, 0.16, 0.22),
    black, 0.035
)

for side in (-1, 1):

    box(
        "Headlight bezel",
        (side*0.835, -3.234, 1.227),
        (0.37, 0.052, 0.168),
        metal, 0.025
    )

    box(
        "Headlight lens",
        (side*0.835, -3.263, 1.227),
        (0.320, 0.023, 0.115),
        light, 0.011
    )

    for i in range(5):
        box(
            "Headlamp lens rib",
            (side*0.835-0.11+i*0.055, -3.277, 1.227),
            (0.006, 0.006, 0.095),
            metal, 0.002
        )

    box(
        "Amber turn indicator",
        (side*1.088, -3.232, 1.225),
        (0.105, 0.060, 0.158),
        amber, 0.017
    )

    box(
        "Bumper end cap",
        (side*1.195, -3.125, 0.985),
        (0.070, 0.22, 0.255),
        body, 0.028
    )

# Center grille

for i in range(4):
    box(
        "Horizontal grille slat",
        (0, -3.233, 1.165+i*0.041),
        (1.16, 0.027, 0.013),
        chassis, 0.004
    )

box(
    "Central badge backing",
    (0, -3.255, 1.225),
    (0.155, 0.023, 0.087),
    metal, 0.010
)

rod(
    "Diagonal grille signature",
    (-0.22, -3.267, 1.152),
    (0.22, -3.267, 1.300),
    0.014, metal
)

# ------------------------------------------------------------
# CARGO BOX
# ------------------------------------------------------------

box(
    "Main cargo container",
    (0, 1.475, 2.545),
    (2.42, 4.65, 2.69),
    cargo, 0.055
)

box(
    "Cargo roof",
    (0, 1.475, 3.91),
    (2.47, 4.69, 0.085),
    body, 0.035
)

for side in (-1, 1):

    x = side*1.222

    box(
        "Cargo side inset panel",
        (x, 1.475, 2.63),
        (0.026, 4.41, 2.35),
        cargo, 0.012
    )

    for z in (1.245, 1.435, 3.845):
        box(
            "Cargo horizontal extrusion",
            (side*1.236, 1.475, z),
            (0.065, 4.65, 0.068),
            metal, 0.012
        )

    for y in (-0.81, 3.76):
        box(
            "Reinforced cargo corner",
            (side*1.235, y, 2.545),
            (0.082, 0.105, 2.74),
            metal, 0.017
        )

        for i in range(8):
            cylinder(
                "Cargo corner rivet",
                (side*1.281, y, 1.37+i*0.34),
                0.012, 0.012,
                chassis, (0, pi/2, 0),
                12, 0.002
            )

    # Lower protective skirt
    box(
        "Cargo lower protective skirt",
        (side*1.235, 1.475, 1.333),
        (0.054, 4.50, 0.13),
        body, 0.012
    )

    for y in (-0.53, 1.22, 3.53):
        box(
            "Cargo side marker",
            (side*1.274, y, 1.33),
            (0.025, 0.105, 0.048),
            amber, 0.008
        )

# Front cargo wall rails

for x in (-1.13, 1.13):
    box(
        "Cargo front upright",
        (x, -0.868, 2.55),
        (0.075, 0.045, 2.65),
        metal, 0.010
    )

# Rear cargo doors

for side in (-1, 1):
    box(
        "Rear cargo door",
        (side*0.583, 3.815, 2.555),
        (1.135, 0.055, 2.52),
        cargo, 0.022
    )

    cylinder(
        "Rear locking bar",
        (side*0.49, 3.865, 2.52),
        0.023, 2.28,
        metal, vertices=24
    )

    for z in (1.50, 2.55, 3.56):
        box(
            "Rear door hinge",
            (side*1.073, 3.863, z),
            (0.175, 0.055, 0.095),
            metal, 0.012
        )

    box(
        "Rear door latch",
        (side*0.37, 3.902, 2.02),
        (0.29, 0.06, 0.046),
        chassis, 0.012
    )

    box(
        "Rear light housing",
        (side*0.93, 3.835, 1.065),
        (0.39, 0.12, 0.15),
        chassis, 0.016
    )

    box(
        "Rear brake lamp",
        (side*0.86, 3.905, 1.065),
        (0.177, 0.03, 0.105),
        red, 0.012
    )

    box(
        "Rear amber lamp",
        (side*1.043, 3.905, 1.065),
        (0.105, 0.03, 0.105),
        amber, 0.012
    )

box(
    "Rear underride protection",
    (0, 3.72, 0.65),
    (2.20, 0.15, 0.14),
    chassis, 0.024
)

# ------------------------------------------------------------
# WHEEL ARCHES AND MUDGUARDS
# ------------------------------------------------------------

def fender(side, y_center, front=True):
    segments = 32

    inner = 0.565
    outer = 0.632

    x1 = side*0.835
    x2 = side*1.205

    verts = []
    faces = []

    for i in range(segments+1):
        a = -pi/2 + pi*i/segments

        for x, r in (
            (x1, inner), (x2, inner),
            (x2, outer), (x1, outer)
        ):
            verts.append((
                x,
                y_center + r*sin(a),
                0.54 + r*cos(a)
            ))

    for i in range(segments):
        k = i*4

        for j in range(4):
            n = (j+1) % 4
            faces.append((k+j, k+n, k+4+n, k+4+j))

    faces += [(3, 2, 1, 0)]
    k = segments*4
    faces += [(k, k+1, k+2, k+3)]

    mesh = bpy.data.meshes.new("Curved wheel guard")
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    obj = bpy.data.objects.new("Sculpted wheel arch", mesh)
    bpy.context.collection.objects.link(obj)

    finish(obj, chassis if front else body, 0.012)

    box(
        "Flexible mud flap",
        (side*1.015, y_center+0.61, 0.53),
        (0.35, 0.045, 0.65),
        rubber, 0.012
    )

for side in (-1, 1):
    fender(side, -1.92, True)
    fender(side, 2.08, False)

# ------------------------------------------------------------
# UNDERBODY EQUIPMENT
# ------------------------------------------------------------

# Fixed typo from original snippet: "0. eighty if False else 0.80" -> "0.80"
box(
    "Fuel tank",
    (0.935, 0.32, 0.80),
    (0.47, 1.13, 0.46),
    metal, 0.075
)

for y in (-0.04, 0.68):
    box(
        "Fuel tank retaining strap",
        (1.177, y, 0.80),
        (0.025, 0.053, 0.425),
        chassis, 0.008
    )

box(
    "Battery box",
    (-0.936, 0.29, 0.83),
    (0.46, 0.88, 0.43),
    chassis, 0.048
)

# ------------------------------------------------------------
# STUDIO PRESENTATION
# ------------------------------------------------------------

bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.004))
floor = bpy.context.object
floor.name = "Studio Ground"
floor.data.materials.append(floor_mat)

def area_light(name, location, power, size, target=(0,0,1.6)):
    bpy.ops.object.light_add(type='AREA', location=location)

    obj = bpy.context.object
    obj.name = name
    obj.data.energy = power
    obj.data.shape = 'DISK'
    obj.data.size = size

    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

area_light("Large softbox", (4, -5, 8), 1100, 5)
area_light("Soft fill", (-5, -2, 5), 750, 5)
area_light("Roof rim light", (2, 5, 8), 1300, 4)

bpy.ops.object.camera_add(location=(7.6, -14.5, 4.65))

camera = bpy.context.object
camera.name = "Reference Three Quarter Camera"

target = Vector((0, 0.22, 1.87))
camera.rotation_euler = (
    target-camera.location
).to_track_quat('-Z', 'Y').to_euler()

camera.data.type = 'ORTHO'
camera.data.ortho_scale = 8.6

scene = bpy.context.scene
scene.camera = camera

scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.cycles.use_denoising = True

scene.render.resolution_x = 1920
scene.render.resolution_y = 1440
scene.render.resolution_percentage = 100

scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs[0].default_value = (0.65, 0.70, 0.80, 1)
background.inputs[1].default_value = 0.40

scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = "//Retro_Truck_Render.png"

# ------------------------------------------------------------
# EXPORT GLB FOR WEB VIEWER (truck meshes only, modifiers applied)
# ------------------------------------------------------------

out_dir = os.path.dirname(os.path.abspath(__file__))
glb_path = os.path.join(out_dir, "retro_truck.glb")

bpy.ops.object.select_all(action='DESELECT')
truck_count = 0
for obj in bpy.data.objects:
    if obj.type == 'MESH' and obj.name != "Studio Ground":
        obj.select_set(True)
        truck_count += 1

bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_materials='EXPORT'
)

print(f"Retro cab-over truck generated successfully ({truck_count} meshes).")
print(f"Exported GLB: {glb_path}")
