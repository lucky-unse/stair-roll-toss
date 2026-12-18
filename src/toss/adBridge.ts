/**
 * Rewarded-ad bridge for Toss App-in-Toss.
 *
 * The prototype plays a 2 second in-app reward. Swap the body of
 * `showRewardedAd` for `@apps-in-toss/web-framework` later, for example:
 *
 *   import { GoogleAdMob } from '@apps-in-toss/web-framework'
 *   await GoogleAdMob.loadAppsInTossAdMob({ options: { adGroupId } })
 *   await GoogleAdMob.showAppsInTossAdMob({ options: { adGroupId } })
 *
 * Keep this function's result union so the UI fallback stays the same.
 */

export type AdRewardResult =
  | { status: 'rewarded' }
  | { status: 'dismissed' }
  | { status: 'failed'; message: string }

export interface RewardedAdOptions {
  placementId: string
  signal?: AbortSignal
  onProgress?: (ratio: number) => void
}

const AD_MS = 2000
const FAIL_MESSAGE = '광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'

export async function showRewardedAd(options: RewardedAdOptions): Promise<AdRewardResult> {
  const { placementId, signal, onProgress } = options
  if (!placementId) return { status: 'failed', message: FAIL_MESSAGE }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'failed', message: FAIL_MESSAGE }
  }

  try {
    const start = performance.now()
    await new Promise<void>((resolve, reject) => {
      const timer = window.setInterval(() => {
        if (signal?.aborted) {
          window.clearInterval(timer)
          reject(new DOMException('The ad was closed.', 'AbortError'))
          return
        }
        const ratio = Math.min(1, (performance.now() - start) / AD_MS)
        onProgress?.(ratio)
        if (ratio >= 1) {
          window.clearInterval(timer)
          resolve()
        }
      }, 40)
    })
    return { status: 'rewarded' }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return { status: 'dismissed' }
    return { status: 'failed', message: FAIL_MESSAGE }
  }
}
