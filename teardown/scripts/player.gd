extends KinematicBody

export var walk_speed = 6.0
export var jump_speed = 6.0
export var gravity = 18.0
export var mouse_sensitivity = 0.0025
export var reach = 12.0

var velocity = Vector3.ZERO
var pitch = 0.0
var mouse_locked = true

onready var camera = $Camera

func _ready():
    _setup_input()
    Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)

func _setup_input():
    _bind_key("move_forward", KEY_W)
    _bind_key("move_backward", KEY_S)
    _bind_key("move_left", KEY_A)
    _bind_key("move_right", KEY_D)
    _bind_key("jump", KEY_SPACE)
    _bind_mouse("destroy", BUTTON_LEFT)

func _bind_key(action, code):
    if not InputMap.has_action(action):
        InputMap.add_action(action)
    var event = InputEventKey.new()
    event.scancode = code
    InputMap.action_add_event(action, event)

func _bind_mouse(action, button):
    if not InputMap.has_action(action):
        InputMap.add_action(action)
    var event = InputEventMouseButton.new()
    event.button_index = button
    InputMap.action_add_event(action, event)

func _input(event):
    if event is InputEventMouseMotion and mouse_locked:
        rotate_y(-event.relative.x * mouse_sensitivity)
        pitch = clamp(pitch - event.relative.y * mouse_sensitivity, -1.50, 1.50)
        camera.rotation.x = pitch
    if event.is_action_pressed("ui_cancel"):
        mouse_locked = false
        Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
    if event is InputEventMouseButton and event.pressed and not mouse_locked:
        mouse_locked = true
        Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
    if event.is_action_pressed("destroy"):
        _try_destroy()

func _physics_process(delta):
    var input_dir = Vector2(
        Input.get_action_strength("move_right") - Input.get_action_strength("move_left"),
        Input.get_action_strength("move_backward") - Input.get_action_strength("move_forward")
    )
    var local_dir = Vector3(input_dir.x, 0, input_dir.y).normalized()
    var direction = (global_transform.basis * local_dir).normalized()

    velocity.x = direction.x * walk_speed
    velocity.z = direction.z * walk_speed

    if is_on_floor():
        if Input.is_action_just_pressed("jump"):
            velocity.y = jump_speed
        else:
            velocity.y = -0.2
    else:
        velocity.y -= gravity * delta

    velocity = move_and_slide(velocity, Vector3.UP)

func _try_destroy():
    var from = camera.global_transform.origin
    var to = from - camera.global_transform.basis.z * reach
    var hit = get_world().direct_space_state.intersect_ray(from, to, [self])
    if hit.empty():
        return
    var target = hit.collider
    if target.has_method("break_block"):
        target.break_block(-camera.global_transform.basis.z)
