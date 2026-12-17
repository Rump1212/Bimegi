extends Spatial

onready var car = $Car
onready var camera = $Camera
onready var speed_label = $HUD/Speed

func _ready():
    var env = Environment.new()
    env.background_mode = Environment.BG_COLOR
    env.background_color = Color(0.53, 0.65, 0.68)
    env.ambient_light_color = Color(0.72, 0.76, 0.72)
    env.ambient_light_energy = 0.8
    $WorldEnvironment.environment = env

func _process(delta):
    if is_instance_valid(car):
        var speed = int(car.linear_velocity.length() * 3.6)
        speed_label.text = "%03d KM/H" % speed
        var target = car.global_transform.origin + Vector3(0, 4.5, 8.5)
        camera.global_transform.origin = camera.global_transform.origin.linear_interpolate(target, clamp(delta * 3.0, 0.0, 1.0))
        camera.look_at(car.global_transform.origin + Vector3(0, 0.7, 0), Vector3.UP)
