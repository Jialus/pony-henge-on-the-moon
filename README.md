# Pony Henge · On the Moon

A Three.js + Vite scene inspired by vintage pony henge installations: 28 weathered toy horses in two loose circles on a lunar clearing, surrounded by hills, craters, rocks, and stars. Includes a carved chestnut wooden rocker, an ivory spring horse and a cream pony with turquoise tack, wooden handles, silver coil springs, and a blue tubular frame inspired by reference photos. All geometry and paint textures are generated locally.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Click or tap a pony for a low-gravity ride; repeat for another push. Drag to orbit and scroll to zoom. The **Push selected pony** button also works with a keyboard (the blue-frame pony is initially selected); **Settle all** resets every ride.

## Build

```sh
npm run build
npm run preview
```

Use the **Sunlight** panel to rotate the main light through 360° and adjust its height from 5° to 85°. The **Shadow softness** slider adjusts edge filtering from 1 to 5 (default 3). Shadows update live; **Reset light** restores the original lighting.

The production build is written to `dist/`.

## Customize

- `src/main.js`: lunar terrain, stars, camera, and lighting.
- `src/ponyhenge.js`: pony geometry, weathered paint, stands, and circle arrangement.
- `src/ride-physics.js`: fixed-step damped suspension with bounded impulses and travel limits.
- `src/rides.js`: picking, gestures, body motion, and flexible spring deformation.
- `src/style.css`: page styling and overlay.
- `index.html`: page title and text.

Requires Node.js compatible with the installed Vite version and a browser with WebGL2 support. Rides match their support design: 9 curved-base ponies roll as rigid assemblies along circular runners, 17 rigid-frame ponies swing around a fixed body pivot, and 2 coil-spring horses bounce with deforming suspension and stationary frames. The carved wooden rocker replaces one existing pony; the total remains 28. Motion uses bounded, damped models tuned for slow lunar movement rather than a full rigid-body simulation. Ambient motion gives one random resting pony a gentle nudge every 1–2 seconds, using its own ride physics. Active ponies are skipped, and manual pushes stay immediate. Toggle **Ambient motion** to pause new automatic nudges; **Settle all** resets motion and restarts the wait. Automatic motion defaults off for reduced-motion preferences and pauses while the tab is hidden.

Run `node --test tests/rides.test.js` to verify settling, repeated impulses, body/frame separation, spring deformation, and reset behavior.

## GitHub Pages

The included workflow deploys `dist/` when changes are pushed to `main`, or when run manually. Vite uses relative asset paths so the scene can load under a repository URL.

1. Push this project to the intended GitHub repository with a `main` branch.
2. In repository **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
3. Check the **Deploy Pony Henge to GitHub Pages** workflow in **Actions** for the published URL.

GitHub Free supports Pages for public repositories; private repository hosting depends on your GitHub plan.

## Bluebell

Open [the standalone spring pony](https://jialus.github.io/pony-henge-on-the-moon/blue-pony/) or visit `/blue-pony/` on the Vite server. Tap the head or hindquarters for opposite pitch impulses. Reset restores the camera and suspension.

The C++ file defines the pony profile and damped suspension. Three.js builds meshes from the profile, renders the scene and handles input. The compiled WebAssembly file is included for Pages. After editing the C++ source, rebuild from the repository root with Zig 0.13.0 on PATH.

```sh
zig c++ -target wasm32-freestanding -nostdlib -Wl,--no-entry -O3 -Wl,--export=build -Wl,--export=step -Wl,--export=height -Wl,--export=angle -Wl,--export=push -Wl,--export=settle blue-pony/pony.cpp -o public/blue-pony/pony.wasm
npm run build
```

## Blender study

Open [Bluebell in the studio](https://jialus.github.io/pony-henge-on-the-moon/studio/) or visit `/studio/` locally. The page loads the Blender mesh and reuses the original C++ suspension in `public/blue-pony/pony.wasm`. The browser generates the four moving coils. The fixed frame is named Stand in the exported scene.

To regenerate the model with Blender 4.4, run the following from the project root. This replaces the generated GLB, local Blender scene and still render. Save manual sculpt edits under a different name first.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P studio/sculpt.py
```

The editable scene and still are in `artwork/`. Only the GLB is needed at runtime.
