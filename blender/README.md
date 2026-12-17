# BIMEGI — Blender vehicle assets

The vehicle is generated procedurally with Blender 3.6 Python. No downloaded model is required.

## Create the first car

1. Open Blender 3.6.
2. Open the **Scripting** workspace.
3. Open `blender/generate_bimegi_car.py`.
4. Press **Run Script**.
5. The script creates and saves:
   - `godot/assets/car/bimegi_car.blend`
   - `godot/assets/car/bimegi_car.glb`

The model is a low-poly coupe with body panels, tinted windows, four detailed wheels, alloy rims, lights, mirrors, bumpers, trim and a simple interior. The front of the car points along the model's local forward axis.

## Import into Godot 3.6

1. Open the `godot` folder as a Godot project.
2. Let Godot import `assets/car/bimegi_car.glb`.
3. Open the imported scene and inspect its orientation and scale.
4. Use the body mesh as the visual model. Keep the four physics `VehicleWheel` nodes in the Godot vehicle scene; their positions must line up with the imported wheel meshes.

The GLB is the runtime interchange asset; the BLEND file remains editable.
