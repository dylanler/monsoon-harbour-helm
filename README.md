# Laut China Selatan · Monsoon Helm

Pilot a wooden fishing boat through the Northeast Monsoon and reach Kuala Terengganu Harbour. The crossing starts at idle in chase view.

## Run locally

Use Node.js 22.18 or newer with npm.

```sh
npm ci
npm run dev
```

Run `npm test` for the voyage simulations. Run `npm run build` for TypeScript checks and a production bundle in `dist/`. Use `npm run preview` to serve that bundle.
Run `npm run standalone` to package a single offline copy at `standalone/Monsoon-Helm.html`.

## At the helm

| Action | Keyboard |
| --- | --- |
| Increase or reduce throttle | W / S or ↑ / ↓ |
| Steer to port or starboard | A / D or ← / → |
| Brace as a cross-wave approaches | Space or tap the wave gauge |
| Switch between chase and wheelhouse | V |
| Mute or enable sound | M |
| Pause, resume, or access restart | Esc or P |

On touchscreens, hold the arrow controls and use the camera button. The throttle stays where you set it. The rudder centres on release. The browser enables sound on the first key press or tap.

Follow the gold diamond through the raised bridge. Amber radar contacts are shoals. Red and green contacts are buoys. Leave room for the bow to swing when turning. For a rescue run, pass within 10 m of each pink flare to bring three fishermen home.

The cyan line on the radar tracks an approaching cross-wave. Slow to 12 knots or brace early to protect the hull at the cost of speed. For a faster crossing, wait for the needle to reach teal and brace once to ride the crest. Reduce throttle to cancel the boost.

## Implementation

- Vite, TypeScript, Three.js and WebGL 2. The renderer uses a half-float scene buffer, a brightness threshold for bloom, ACES filmic tone mapping and adaptive resolution during play.
- `src/voyage.ts` contains navigation, wave sampling, vessel dynamics and collision rules. `src/sea.ts` shares the wave parameters with the GPU.
- `src/boat.ts`, `src/helm.ts` and `src/harbour.ts` build the 3D models. `src/effects.ts` renders rain layers, spray and post-processing. `src/audio.ts` synthesizes the soundscape with Web Audio.
- All textures and fonts are served locally. The sky uses a procedurally rendered cloud panorama. Lightning, the sea, and the moving lights are animated at runtime.
- The setting is a fictionalized route. The raised bridge silhouette draws on a [night photograph of Jambatan Angkat](https://www.epuzzle.info/en/puzzle/play/architecture/143221-jambatan-angkat-terengganu). The lighthouse, waterfront and hazards are original scenery for the game.
