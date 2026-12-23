# Dragon Pose

Two rigged 3D dragons on a castle that turn their heads to look at you.

- With no viewer, they look at each other.
- Tap the button and their heads follow you as you tilt the phone. Their bodies stay put.
- Without a motion sensor, move the mouse or drag instead.
- **Recenter** resets the "looking straight at it" pose.

The gyro reports how the phone is tilted, not where your face is, so the page assumes your head stays still. Motion access needs HTTPS. Nothing is recorded or uploaded.

## Files

- `index.html`: the whole demo in one file, generated
- `src/app.js`: scene, skeletons and tracking
- `src/index.src.html`: page shell
- `src/build.py`: run `python3 src/build.py` after editing to regenerate `index.html`

Uses [Three.js](https://threejs.org) r160 (MIT).

## Live demo

https://azotorp.github.io/DragonPoseDrmo/
