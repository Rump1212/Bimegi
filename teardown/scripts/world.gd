extends Spatial

const PLAYER_SCENE = preload("res://scenes/player.tscn")
const VOXEL_SCRIPT = preload("res://scripts/voxel_block.gd")

func _ready():
    _create_environment()
    _create_ground()
    _create_test_wall()
    _create_player()
    _create_hud()

func _create_environment():
    var environment = WorldEnvironment.new()
    var env = Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.48, 0.66, 0.80)
    env.ambient_light_color = Color(0.72, 0.76, 0.82)
    env.ambient_light_energy = 0.8
    environment.environment = env
    add_child(environment)

    var sun = DirectionalLight.new()
    sun.rotation_degrees = Vector3(-52, -28, 0)
    sun.light_energy = 1.15
    sun.shadow_enabled = true
    add_child(sun)

func _create_ground():
    var ground = StaticBody.new()
    ground.name = "Ground"
    add_child(ground)

    var mesh_instance = MeshInstance.new()
    var mesh = CubeMesh.new()
    mesh.size = Vector3(32, 1, 32)
    mesh_instance.mesh = mesh
    var material = SpatialMaterial.new()
    material.albedo_color = Color(0.25, 0.34, 0.25)
    mesh_instance.material_override = material
    ground.add_child(mesh_instance)
    ground.translation.y = -0.5

    var collision = CollisionShape.new()
    var shape = BoxShape.new()
    shape.extents = Vector3(16, 0.5, 16)
    collision.shape = shape
    ground.add_child(collision)

func _create_test_wall():
    var wall = Spatial.new()
    wall.name = "VoxelTestWall"
    add_child(wall)
    wall.translation = Vector3(0, 0, -5)

    var colors = [
        Color(0.62, 0.25, 0.19),
        Color(0.67, 0.31, 0.23),
        Color(0.58, 0.28, 0.22)
    ]

    for x in range(16):
        for y in range(8):
            var block = StaticBody.new()
            block.set_script(VOXEL_SCRIPT)
            block.block_size = 0.5
            block.block_color = colors[(x + y) % colors.size()]
            wall.add_child(block)
            block.translation = Vector3(
                (x - 7.5) * 0.5,
                0.25 + y * 0.5,
                0
            )

func _create_player():
    var player = PLAYER_SCENE.instance()
    player.name = "Player"
    add_child(player)
    player.translation = Vector3(0, 0.1, 5)

func _create_hud():
    var layer = CanvasLayer.new()
    add_child(layer)

    var crosshair = Label.new()
    crosshair.text = "+"
    crosshair.align = Label.ALIGN_CENTER
    crosshair.valign = Label.VALIGN_CENTER
    crosshair.rect_position = Vector2(620, 340)
    crosshair.rect_size = Vector2(40, 40)
    crosshair.add_color_override("font_color", Color(1, 1, 1))
    layer.add_child(crosshair)

    var hint = Label.new()
    hint.text = "WASD - MOVE   SPACE - JUMP   LMB - DESTROY   ESC - MOUSE"
    hint.rect_position = Vector2(18, 18)
    hint.add_color_override("font_color", Color(1, 1, 1))
    layer.add_child(hint)
