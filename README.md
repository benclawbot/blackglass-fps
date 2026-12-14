# BLACKGLASS · Range 04

[![BLACKGLASS concept art](https://blackglass-fps.benclawbot.chatgpt.site/key-art.webp)](https://blackglass-fps.benclawbot.chatgpt.site/)

*Banner: concept art, not an in-game screenshot.*

**[Play online](https://blackglass-fps.benclawbot.chatgpt.site/)** · Original single-player bodycam FPS for WebGL 2.

A fictional industrial test district with nothing left but six patrol drones and a great many breakaway panels. Disable the drones and step into the amber extraction ring, or choose **Free break** to explore and dismantle the level without opposition.

- **Desktop:** WASD / arrows, mouse aim (drag if pointer lock is unavailable), click or Space to pulse, R to recharge, Escape to pause.
- **Touch:** Drag left to move, right to aim; separate Pulse and Recharge controls.
- Optional synthesized sound and a bodycam-motion toggle.
- Panels change collision when detached, so opening holes changes walkable routes. Cascades use authored arcade rules, not an engineering structural solver.
- [Aftershock on Spawn](https://www.spawn.co/@mattshumer/aftershock) was the gameplay reference; game code, models, and artwork were not copied.

Run `bash tools/setup-assets.sh` after cloning to fetch the checksummed Three.js runtime and [Industrial Sunset](https://polyhaven.com/a/industrial_sunset) by Sergej Majboroda (CC0). Then serve locally with `python3 -m http.server 8000 --directory dist`. Tests: `node --test tests/*.mjs`. Three.js r180 is included under the MIT license.
