import type { DrawKind } from '../game/types'

export function ObjectIcon({ kind }: { kind: DrawKind }) {
  if (kind === 'green' || kind === 'small' || kind === 'clear') {
    const fill = kind === 'green' ? '#1F8A4C' : kind === 'small' ? '#8FD9B0' : '#D7F1FF'
    const stroke = kind === 'clear' ? '#7FB3D5' : '#0E3D24'
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path
          d="M14 4h8l1 4 5 4v16a4 4 0 0 1-4 4h-12a4 4 0 0 1-4-4V12l5-4z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
        />
        <rect x="14" y="3" width="8" height="3" rx="1" fill={stroke} />
      </svg>
    )
  }
  if (kind === 'mug') {
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <rect x="8" y="10" width="16" height="16" rx="4" fill="#E7F4FB" stroke="#7FB3D5" strokeWidth="1.6" />
        <path d="M24 14h3a4 4 0 0 1 0 8h-3" fill="none" stroke="#7FB3D5" strokeWidth="1.6" />
      </svg>
    )
  }
  if (kind === 'pot') {
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M8 12h20l-3 16H11z" fill="#E4895C" />
        <rect x="7" y="9" width="22" height="4" rx="2" fill="#F2C2A4" />
      </svg>
    )
  }
  if (kind === 'vase') {
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path d="M14 4h8c1 6 6 8 6 14 0 6-4 12-10 12S8 24 8 18C8 12 13 10 14 4z" fill="#F7FBFF" stroke="#2E5F93" strokeWidth="1.4" />
        <path d="M12 16h12" stroke="#2E5F93" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'toilet') {
    return (
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <rect x="14" y="4" width="14" height="10" rx="2" fill="#F7F9FB" stroke="#C5CED8" />
        <ellipse cx="16" cy="22" rx="10" ry="8" fill="#FCFDFE" stroke="#C5CED8" />
        <ellipse cx="16" cy="22" rx="5" ry="3.5" fill="#D7E7F4" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <path d="M18 4v6M8 16c4-4 6-4 10-2 4-2 6-2 10 2" fill="none" stroke="#C6A15A" strokeWidth="1.6" />
      <path d="M10 16l-1 8M18 14v10M26 16l1 8" stroke="#9FD4F5" strokeWidth="2" />
      <circle cx="18" cy="6" r="2" fill="#E6D3A1" />
    </svg>
  )
}
