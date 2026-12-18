export interface SaveData {
  totalSmashed: number
  totalShards: number
  muted: boolean
  hintShown: boolean
  questLevel: number
  questProgress: number
  adObjects: string[]
  adStages: string[]
  bestShards: Record<string, number>
}

const KEY = 'wajangchang.save.v1'

export function defaultSave(): SaveData {
  return {
    totalSmashed: 0,
    totalShards: 0,
    muted: false,
    hintShown: false,
    questLevel: 1,
    questProgress: 0,
    adObjects: [],
    adStages: [],
    bestShards: {},
  }
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const base = defaultSave()
    return {
      ...base,
      ...parsed,
      adObjects: Array.isArray(parsed.adObjects) ? parsed.adObjects.filter((id) => typeof id === 'string') : [],
      adStages: Array.isArray(parsed.adStages) ? parsed.adStages.filter((id) => typeof id === 'string') : [],
      bestShards: parsed.bestShards && typeof parsed.bestShards === 'object' ? parsed.bestShards : {},
      questLevel: clampLevel(parsed.questLevel),
      questProgress: typeof parsed.questProgress === 'number' && parsed.questProgress > 0 ? parsed.questProgress : 0,
    }
  } catch {
    return defaultSave()
  }
}

function clampLevel(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.max(1, Math.min(10, Math.round(value)))
}

export function writeSave(save: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    /* private mode and full storage should not break the toy */
  }
}
