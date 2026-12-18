# 와장창! 계단 굴리기

**Stair Roll Smash** — 유리병, 도자기, 샹들리에를 계단에 굴리거나 쇠구슬로 깨뜨리는 세로형 모바일 물리 웹 게임 프로토타입입니다. Apps-in-Toss용이며, 광고는 아직 2초짜리 인앱 시뮬레이션입니다.

Portrait mobile physics web game prototype for [Apps-in-Toss](https://developers-apps-in-toss.toss.im/). Push or flick breakables down a staircase, or smash them with a wrecking ball, and share the shatter result. Rewarded ads are simulated for two seconds until the real Apps-in-Toss ad SDK is wired in.

## Features

- **Finger push and flick.** Drag sets a directional arrow and a power meter. A short flick launches on release. One-tap buttons (`살짝`, `세게`, and the wrecking-ball smash) cover the same actions when a gesture is awkward.
- **Three stair stages.** Concrete (7 steps), polished marble (8 steps, very low friction), and a steep high-rise (12 steps).
- **Nine quests.** Progress from a single small bottle through mugs, pots, a vase, a ceramic toilet, and a chandelier, up to a **25-bottle pour**. Clearing a quest unlocks the next object.
- **Shatter simulation.** Matter.js breaks objects into shards. Web Audio plays material-specific cracks and bursts, and the Vibration API adds light, shatter, and heavy haptics.
- **Shareable result.** After a run, copy a short result line (object, stair or smash mode, shard count) to share.
- **Local save.** Quest progress, best shard counts, mute, and ad unlocks stay in `localStorage`.

## Tech stack

| Piece | Choice |
| --- | --- |
| UI | React 19, TypeScript |
| Build | Vite 7 |
| Physics | Matter.js |
| Rendering | HTML5 Canvas (portrait stage, `requestAnimationFrame` loop) |
| Audio / haptics | Web Audio API, Vibration API |
| Target | Apps-in-Toss mobile web (portrait). The ad bridge in `src/toss/adBridge.ts` is a 2s stand-in for `@apps-in-toss/web-framework`. |

## Requirements

- Node.js 20.19+ (or 22.12+)
- npm

## Run and build

```bash
npm install
npm run dev
```

Dev server: `http://127.0.0.1:5173`.

```bash
npm run build
npm run preview
```

`npm run build` typechecks with `tsc -b`, then emits the production bundle. Preview serves that bundle at `http://127.0.0.1:4173`.

## Project layout

```
index.html              Portrait page shell
src/App.tsx             Menus, quests, result sheet, share
src/game/engine.ts      Matter.js world, gesture, shatter
src/game/draw.ts        Canvas stairs, objects, shards, arrow, power meter
src/game/catalog.ts     Objects and the three stages
src/game/quests.ts      Nine-quest ladder
src/game/audio.ts       Shatter and impact tones
src/game/haptics.ts     Vibration patterns
src/toss/adBridge.ts    Simulated rewarded ad (swap for the real SDK later)
```

Play in a narrow viewport (phone width, or the browser device toolbar) so the portrait canvas and bottom controls match the intended layout.
