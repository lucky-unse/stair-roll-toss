export const WORLD_W = 360
export const WORLD_H = 640
export const FLOOR_Y = 612
export const GRAVITY_SCALE = 0.00108
export const STEP_MS = 1000 / 60
export const GRAVITY_FRAME = GRAVITY_SCALE * STEP_MS * STEP_MS

export type Mode = 'stairs' | 'wrecking'
export type Material = 'glass' | 'ceramic' | 'clay' | 'crystal' | 'metal'
export type DrawKind =
  | 'small'
  | 'green'
  | 'clear'
  | 'mug'
  | 'pot'
  | 'vase'
  | 'toilet'
  | 'chandelier'

export interface LiveStats {
  line: string
  shards: number
  step: number
  shattered: number
  running: boolean
  broke: boolean
}

export interface RunResult {
  mode: Mode
  objectId: string
  name: string
  shards: number
  shattered: number
  step: number
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
