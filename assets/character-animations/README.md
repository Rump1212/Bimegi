# RAMP — Character Animation Sources

Upload non-weapon character animation source files here.

Suggested organization:
- `idle/` — idle animation source files
- `run/` — running animation source files
- `walk/` — walking animation source files
- `jump/` — jump animation source files

Preferred runtime export: `.glb` with named animation clips. Keep original editable source files (such as `.blend` or `.fbx`) alongside exports when available.

Before integration, verify the armature/skeleton matches the character and test each clip for looping, foot sliding, and unexpected root movement.
