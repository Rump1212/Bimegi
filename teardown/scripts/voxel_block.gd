extends StaticBody

export(Color) var block_color = Color(0.55, 0.57, 0.60)
export(float) var block_size = 0.5
export(float) var debris_lifetime = 12.0

func _ready():
    _build_visuals()

func _build_visuals():
    var mesh_instance = MeshInstance.new()
    mesh_instance.name = "Mesh"
    var mesh = CubeMesh.new()
    mesh.size = Vector3.ONE * block_size
    mesh_instance.mesh = mesh
    var material = SpatialMaterial.new()
    material.albedo_color = block_color
    material.roughness = 0.9
    mesh_instance.material_override = material
    add_child(mesh_instance)

    var collision = CollisionShape.new()
    collision.name = "Collision"
    var shape = BoxShape.new()
    shape.extents = Vector3.ONE * block_size * 0.5
    collision.shape = shape
    add_child(collision)

func break_block(direction):
    var debris = RigidBody.new()
    debris.name = "VoxelDebris"
    debris.mass = 0.35
    debris.gravity_scale = 1.0

    var mesh_instance = MeshInstance.new()
    var cube = CubeMesh.new()
    cube.size = Vector3.ONE * block_size * 0.96
    mesh_instance.mesh = cube
    var material = SpatialMaterial.new()
    material.albedo_color = block_color
    material.roughness = 0.9
    mesh_instance.material_override = material
    debris.add_child(mesh_instance)

    var collision = CollisionShape.new()
    var shape = BoxShape.new()
    shape.extents = Vector3.ONE * block_size * 0.48
    collision.shape = shape
    debris.add_child(collision)

    var world = get_tree().current_scene
    var old_transform = global_transform
    world.add_child(debris)
    debris.global_transform = old_transform
    debris.apply_impulse(Vector3.ZERO, direction * 2.2 + Vector3.UP * 1.3)

    var timer = Timer.new()
    timer.wait_time = debris_lifetime
    timer.one_shot = true
    debris.add_child(timer)
    timer.connect("timeout", debris, "queue_free")
    timer.start()
    queue_free()
