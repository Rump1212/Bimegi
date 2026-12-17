extends VehicleBody

export var engine_power = 2200.0
export var brake_power = 45.0
export var max_steer = 0.42
export var steer_speed = 2.5

var steer_input = 0.0

func _physics_process(delta):
    var throttle = 0.0
    if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
        throttle += 1.0
    if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
        throttle -= 1.0

    var target_steer = 0.0
    if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
        target_steer += max_steer
    if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
        target_steer -= max_steer

    steer_input = lerp(steer_input, target_steer, clamp(steer_speed * delta, 0.0, 1.0))
    steering = steer_input

    if throttle > 0.0:
        engine_force = engine_power
        brake = 0.0
    elif throttle < 0.0:
        engine_force = -engine_power * 0.65
        brake = 0.0
    else:
        engine_force = 0.0
        brake = 1.5

    if Input.is_key_pressed(KEY_SPACE):
        brake = brake_power
        engine_force = 0.0
