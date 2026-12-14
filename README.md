# BLACKGLASS · Range 04

[![BLACKGLASS concept art](https://blackglass-fps.benclawbot.chatgpt.site/key-art.webp)](https://blackglass-fps.benclawbot.chatgpt.site/)

*Banner: concept art, not an in-game screenshot.*

**[Play online](https://blackglass-fps.benclawbot.chatgpt.site/)** · Original single-player bodycam FPS for WebGL 2.

Play six chapters across five walkable industrial halls. Clear patrols, recover recorders, pulse relay targets, defend an uplink and face the Warden in the finale. Choose Story, Field or Signal Lost difficulty, compare results against your local bests, and replay unlocked chapters. Progress lives on this browser. **Free Break** is untimed and has no opponents.

- **Desktop:** WASD / arrows, mouse aim (drag if pointer lock is unavailable), click or Space to pulse, R to recharge, Escape to pause.
- **Touch:** Drag left to move, right to aim; separate Pulse and Recharge controls. Hold Pulse for continuous fire; portrait and landscape both work.
- Optional synthesized sound and a bodycam-motion toggle.
- Panels change collision when detached, so opening holes changes walkable routes. Cascades use authored arcade rules, not an engineering structural solver.
- [Aftershock on Spawn](https://www.spawn.co/@mattshumer/aftershock) was the gameplay reference; game code, models, and artwork were not copied.

Run `bash tools/setup-assets.sh` after cloning to fetch the checksummed Three.js runtime and [Industrial Sunset](https://polyhaven.com/a/industrial_sunset) by Sergej Majboroda (CC0). Then serve locally with `python3 -m http.server 8000 --directory dist`. The small on-screen bearing gives a cardinal direction and distance, not a route through walls. Tests: `node --test tests/*.mjs`. Three.js r180 is included under the MIT license.
