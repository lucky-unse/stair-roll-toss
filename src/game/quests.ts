import type { Mode, RunResult } from './types'
import type { SaveData } from './storage'

export interface QuestDef {
  level: number
  objectId: string
  metric: 'smashes' | 'shards' | 'wreck'
  target: number
}

export const QUESTS: QuestDef[] = [
  { level: 1, objectId: 'small-bottle', metric: 'smashes', target: 1 },
  { level: 2, objectId: 'green-bottle', metric: 'shards', target: 40 },
  { level: 3, objectId: 'soda-bottle', metric: 'smashes', target: 2 },
  { level: 4, objectId: 'glass-mug', metric: 'smashes', target: 1 },
  { level: 5, objectId: 'clay-pot', metric: 'shards', target: 80 },
  { level: 6, objectId: 'porcelain-vase', metric: 'smashes', target: 1 },
  { level: 7, objectId: 'ceramic-toilet', metric: 'wreck', target: 1 },
  { level: 8, objectId: 'chandelier', metric: 'shards', target: 150 },
  { level: 9, objectId: 'avalanche', metric: 'smashes', target: 1 },
]

export function currentQuest(save: SaveData): QuestDef | null {
  return QUESTS.find((quest) => quest.level === save.questLevel) ?? null
}

export function questOf(objectId: string): QuestDef | undefined {
  return QUESTS.find((quest) => quest.objectId === objectId)
}

export interface ApplyOutcome {
  save: SaveData
  banner: string | null
  note: string | null
}

export function applyRun(save: SaveData, result: RunResult): ApplyOutcome {
  const next: SaveData = {
    ...save,
    adObjects: save.adObjects,
    adStages: save.adStages,
    bestShards: { ...save.bestShards },
  }
  let note: string | null = null
  if (result.shattered > 0) {
    next.totalSmashed += result.shattered
    next.totalShards += result.shards
    next.bestShards[result.objectId] = Math.max(next.bestShards[result.objectId] ?? 0, result.shards)
  }

  const quest = currentQuest(save)
  if (!quest || result.objectId !== quest.objectId || result.shattered <= 0) {
    return { save: next, banner: null, note }
  }

  if (quest.metric === 'wreck' && result.mode !== 'wrecking') {
    note = '퀘스트는 쇠구슬 쾅!으로 완파해야 해요'
    return { save: next, banner: null, note }
  }

  let met = false
  if (quest.metric === 'shards') {
    next.questProgress = Math.max(next.questProgress, result.shards)
    met = next.questProgress >= quest.target
  } else if (quest.objectId === 'avalanche') {
    if (result.shattered >= 8) {
      next.questProgress = 1
      met = true
    }
  } else {
    next.questProgress += 1
    met = next.questProgress >= quest.target
  }

  if (!met) return { save: next, banner: null, note }

  const finishedLevel = quest.level
  next.questLevel += 1
  next.questProgress = 0
  const banner =
    finishedLevel >= 9 ? '모든 퀘스트 완료! 와장창 마스터' : '퀘스트 완료! 다음 물건 해금'
  return { save: next, banner, note }
}

export function isObjectUnlocked(save: SaveData, objectId: string): boolean {
  const quest = questOf(objectId)
  if (!quest) return true
  if (quest.level <= save.questLevel) return true
  return save.adObjects.includes(objectId)
}

export function isStageUnlocked(save: SaveData, stageId: string, ad: boolean): boolean {
  if (!ad) return true
  return save.adStages.includes(stageId)
}

export function unlockObject(save: SaveData, objectId: string): SaveData {
  if (save.adObjects.includes(objectId)) return save
  return { ...save, adObjects: [...save.adObjects, objectId] }
}

export function unlockStage(save: SaveData, stageId: string): SaveData {
  if (save.adStages.includes(stageId)) return save
  return { ...save, adStages: [...save.adStages, stageId] }
}

export function questCaption(save: SaveData, nameOf: (id: string) => string): { text: string; ratio: number } {
  const quest = currentQuest(save)
  if (!quest) return { text: '퀘스트 완료 · 와장창 마스터', ratio: 1 }
  const name = nameOf(quest.objectId)
  const ratio = Math.max(0, Math.min(1, save.questProgress / quest.target))
  if (quest.metric === 'shards') {
    return {
      text: `퀘스트 Lv.${quest.level} · ${name} 파편 ${Math.min(save.questProgress, quest.target)}/${quest.target}`,
      ratio,
    }
  }
  if (quest.metric === 'wreck') {
    return {
      text: `퀘스트 Lv.${quest.level} · ${name} 쇠구슬 ${save.questProgress}/${quest.target}`,
      ratio,
    }
  }
  return {
    text: `퀘스트 Lv.${quest.level} · ${name} ${save.questProgress}/${quest.target} 완파`,
    ratio,
  }
}

export function modeFor(objectId: string, fallback: Mode): Mode {
  if (objectId === 'avalanche') return 'stairs'
  if (objectId === 'ceramic-toilet' || objectId === 'chandelier') return 'wrecking'
  return fallback
}
