# Dragon Pose flight branch · partial implementation

The original Pages entry point remains unchanged. The separate flight.html is a development entry point. Its full mode requires both validated dragons. Use flight.html?sky for the animated atmospheric preview.

## Local checks

From the repository root run these commands with Node 24 and Python 3.13.

```
node test/flight.mjs
node test/envelope.mjs
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/flight.html?sky over HTTP. Phone sensors need a secure context. No bundling step is needed for the staged modules. Serve flight.html, src/*.mjs, src/vendor and eventually assets/models together. The previous python src/build.py still builds only the castle homepage. Do not publish this branch as the finished site.

## Reference and generation record

Original PNGs retained outside the checkout in the sibling sources folder. No generation, processing, task IDs, seeds, GLBs or charges yet. Tripo CLI 0.7.2 dry runs validated separate image-to-model requests with tripo-v3.1 (v3.1-20260211), detailed geometry, extreme PBR textures and no face cap. Estimate 70 credits per request, 140 total. Wait for device authorization, balance check and spending approval.

| Original | SHA-256 |
| --- | --- |
| Hornless Emerald Dragon Transparent Cutout.png | 70D1F8559F9C317D2DAE69826C23C30797886066304A192FCD0B177721CAF788 |
| Royal Purple Dragon with Vast Wings.png | 3E7766138A8B87EE1D9B15D18C3751836BAD87A3DD8695F57153903CF203973E |

## Runtime contract awaiting actual assets

Three.js 0.160.1, GLTFLoader and BufferGeometryUtils are vendored from one npm release with relative module imports. Each assets/models/{green,purple} folder needs desktop and mobile GLBs with embedded textures and same-stem JSON. These files do not exist yet.

The proposed JSON uses clip, phase (fraction of cycle), scale, rotation (xyzw), position, bob (world units), headForward (head-local vector), limits (radians per neck joint), ordered weighted bone names for neck through head, wingL, wingR, frontL, frontR, hindL, hindR and tail. The in-place clip should drive wing and tail quaternions and hold tucked legs. Verify this against real skinning before finalizing either adapter.

Run src/envelope.mjs separately on each detached posed model including alignment, bob and all allowable gaze extremes. It samples 180 phases by default, updates world and skin transforms and expands the measured box by 3.5% of its diagonal. Store the result as bounds. Verify against denser independent samples. Framing adds 9% of the larger span between the inward maxima, then fits both dragons using near-side depth and reserves vertical travel. No real measurements exist yet.

## Validation evidence

- Node tests passed for synthetic portrait and both landscape signs, dead zone, handoff, damping, projected fit and a rotating skinned vertex with two offsets.
- Headless Chrome on Windows served /DragonPoseDrmo/ locally. Sky-only captures at 390 × 844, 844 × 390, 1440 × 810 and 3440 × 1440 are in the sibling cloud-previews directory. The separate missing-asset test deliberately returned 404 for both configs and displayed the loading error.
- Cloud motion uses seeded 3D noise, front-to-back transmittance and sunward samples in a lower-resolution WebGL 2 background pass. Vertical Descent's cloud shader informed the density and lighting approach. No planetary renderer code is required.
- No real dragon loading, anatomy, animation, gaze, collision, frame rate, physical phone, production build or live deployment checks have passed yet. No push or merge.
