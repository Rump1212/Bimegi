# DESTRUCTION ONLINE

Godot 3.6 project prototype. Open the `teardown/project.godot` file with Godot 3.6.

## Current prototype
- First-person controller (WASD, mouse, Space).
- Procedurally generated test arena.
- Voxel test wall (individual cube cells).
- Left-click voxel removal and temporary rigid-body debris.
- GLES2 renderer baseline for low-end hardware.

## Current limitations
This is the first desktop prototype, not the finished destruction engine. The wall currently uses one physics body per voxel. Next steps are chunk meshing, localized collision rebuilds, debris limits, touch controls, and authoritative ENet multiplayer.

## Blender assets
No Blender models are required for this first procedural test. Later assets should be exported as GLB.
