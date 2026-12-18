import type { Mode, RunResult } from './types'

export function liveLine(
  mode: Mode,
  objectId: string,
  step: number,
  shards: number,
  shattered: number,
  broke: boolean,
): string {
  if (objectId === 'avalanche') {
    if (!broke) return shards > 0 ? `쏟는 중 · 파편 ${shards}조각` : '유리병 25개 준비'
    return `${shattered}개 완파 · 파편 ${shards}조각`
  }
  if (mode === 'wrecking') {
    return broke ? `쇠구슬 쾅! 완파 · 파편 ${shards}조각` : `쇠구슬 쾅! · 파편 ${shards}조각`
  }
  if (broke && step > 0) return `${step}번째 계단 완파 · 파편 ${shards}조각`
  if (broke) return `바닥에서 완파 · 파편 ${shards}조각`
  if (step > 0) return `${step}번째 계단 · 파편 ${shards}조각`
  return `파편 ${shards}조각`
}

export function headline(result: RunResult): string {
  if (result.objectId === 'avalanche') {
    if (result.shattered >= 15) return `유리병 25개 대폭발! 파편 ${result.shards}조각`
    return `유리병 ${result.shattered}개 완파! 파편 ${result.shards}조각`
  }
  return `${result.name} 완파! 파편 ${result.shards}조각`
}

export function detail(result: RunResult): string {
  if (result.mode === 'wrecking') return '쇠구슬 쾅!'
  if (result.step > 0) return `${result.step}번째 계단 · 계단 굴리기`
  return '계단 굴리기'
}

export function shareText(result: RunResult): string {
  return `와장창! ${headline(result)}\n${detail(result)}\n스트레스가 산산조각 났어요.`
}
