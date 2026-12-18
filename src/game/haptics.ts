export type HapticKind = 'tap' | 'crack' | 'shatter' | 'heavy'

export function haptic(kind: HapticKind) {
  const vibrate = navigator.vibrate?.bind(navigator)
  if (!vibrate) return
  const pattern =
    kind === 'heavy' ? [26, 32, 48, 30, 70] : kind === 'shatter' ? [14, 22, 30] : kind === 'crack' ? [8, 14, 10] : 8
  try {
    vibrate(pattern)
  } catch {
    /* some browsers expose vibrate and then throw */
  }
}
