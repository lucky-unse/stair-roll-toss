import type { StageDef } from './catalog'
import { FLOOR_Y } from './types'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface StepRect extends Rect {
  index: number
}

export interface StairLayout {
  platform: Rect
  steps: StepRect[]
  floorY: number
}

export interface Decor {
  specks: { x: number; y: number; r: number; a: number }[]
  veins: { x: number; y: number }[][]
  windows: { x: number; y: number; w: number; h: number }[]
}

export function layoutStairs(stage: StageDef): StairLayout {
  const n = stage.steps
  const tread = (stage.x1 - stage.x0) / n
  const rise = (FLOOR_Y - stage.y0) / n
  const steps: StepRect[] = []
  for (let i = 0; i < n; i++) {
    const top = stage.y0 + i * rise
    steps.push({
      index: i + 1,
      x: stage.x0 + i * tread,
      y: top,
      w: tread + 1.4,
      h: FLOOR_Y - top,
    })
  }
  return {
    platform: {
      x: 20,
      y: stage.y0,
      w: stage.x0 - 20 + 2,
      h: FLOOR_Y - stage.y0,
    },
    steps,
    floorY: FLOOR_Y,
  }
}

export function surfaceY(layout: StairLayout, x: number): number {
  let y = layout.floorY
  const platform = layout.platform
  if (x >= platform.x && x <= platform.x + platform.w) y = Math.min(y, platform.y)
  for (const step of layout.steps) {
    if (x >= step.x && x <= step.x + step.w) y = Math.min(y, step.y)
  }
  return y
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeDecor(stage: StageDef, layout: StairLayout): Decor {
  const rand = mulberry32(stage.id.length * 1000 + stage.steps * 17)
  const specks: Decor['specks'] = []
  const columns = [layout.platform, ...layout.steps]
  for (let i = 0; i < 90; i++) {
    const col = columns[Math.floor(rand() * columns.length)]
    if (!col) continue
    specks.push({
      x: col.x + rand() * col.w,
      y: col.y + 12 + rand() * Math.max(8, col.h - 16),
      r: 0.6 + rand() * 1.3,
      a: 0.15 + rand() * 0.35,
    })
  }
  const veins: Decor['veins'] = []
  if (stage.id === 'marble') {
    for (let v = 0; v < 5; v++) {
      const pts: { x: number; y: number }[] = []
      let x = 30 + rand() * 40
      let y = stage.y0 + 10 + rand() * 40
      for (let i = 0; i < 8; i++) {
        pts.push({ x, y })
        x += 28 + rand() * 22
        y += 18 + rand() * 28
      }
      veins.push(pts)
    }
  }
  const windows: Decor['windows'] = []
  if (stage.id === 'steep') {
    for (let i = 0; i < 4; i++) {
      windows.push({ x: 28, y: 78 + i * 78, w: 46, h: 52 })
    }
  }
  return { specks, veins, windows }
}
