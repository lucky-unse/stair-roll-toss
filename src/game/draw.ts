import type { StageDef } from './catalog'
import type { Decor, StairLayout } from './layout'
import { FLOOR_Y, WORLD_H, WORLD_W, type DrawKind } from './types'

export const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","WenQuanYi Micro Hei",sans-serif'

export interface ShardDraw {
  verts: { x: number; y: number }[]
  color: string
}

export interface BitDraw {
  x: number
  y: number
  rot: number
  color: string
  poly: { x: number; y: number }[]
  alpha: number
  chunk: boolean
}

export interface SparkDraw {
  x: number
  y: number
  vx: number
  vy: number
  alpha: number
}

export interface AimDraw {
  x: number
  y: number
  dirx: number
  diry: number
  power: number
  dots: { x: number; y: number }[]
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export function drawSceneBackdrop(ctx: CanvasRenderingContext2D, stage: StageDef | null, wrecking: boolean) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H)
  if (wrecking || !stage) {
    sky.addColorStop(0, '#F7F8FA')
    sky.addColorStop(1, '#EEF1F4')
  } else {
    sky.addColorStop(0, stage.skyTop)
    sky.addColorStop(1, stage.skyBottom)
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WORLD_W, WORLD_H)
}

export function drawWindows(ctx: CanvasRenderingContext2D, decor: Decor) {
  for (const win of decor.windows) {
    ctx.fillStyle = '#F8FBFF'
    ctx.strokeStyle = '#D5E2F0'
    ctx.lineWidth = 3
    roundRect(ctx, win.x, win.y, win.w, win.h, 4)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(49,130,246,0.18)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(win.x + win.w / 2, win.y + 3)
    ctx.lineTo(win.x + win.w / 2, win.y + win.h - 3)
    ctx.moveTo(win.x + 3, win.y + win.h / 2)
    ctx.lineTo(win.x + win.w - 3, win.y + win.h / 2)
    ctx.stroke()
  }
}

export function drawStairs(ctx: CanvasRenderingContext2D, stage: StageDef, layout: StairLayout, decor: Decor) {
  ctx.beginPath()
  ctx.moveTo(layout.platform.x, FLOOR_Y)
  ctx.lineTo(layout.platform.x, layout.platform.y)
  for (const step of layout.steps) {
    ctx.lineTo(step.x + step.w - 1.4, step.y)
    ctx.lineTo(step.x + step.w - 1.4, Math.min(FLOOR_Y, step.y + (layout.steps[step.index]?.y ?? FLOOR_Y) - step.y || FLOOR_Y))
  }
  // Rebuild a clean silhouette. The loop above is hard to read; draw explicitly.
  ctx.beginPath()
  const first = layout.platform
  ctx.moveTo(first.x, FLOOR_Y)
  ctx.lineTo(first.x, first.y)
  let cursorX = first.x + first.w
  ctx.lineTo(layout.steps[0] ? layout.steps[0].x + layout.steps[0].w - 1.4 : cursorX, first.y)
  for (let i = 0; i < layout.steps.length; i++) {
    const step = layout.steps[i]
    if (!step) continue
    const right = step.x + step.w - 1.4
    const next = layout.steps[i + 1]
    ctx.lineTo(right, step.y)
    ctx.lineTo(right, next ? next.y : FLOOR_Y)
    cursorX = right
  }
  ctx.lineTo(cursorX, FLOOR_Y)
  ctx.closePath()
  ctx.fillStyle = stage.mass
  ctx.fill()

  ctx.save()
  ctx.clip()
  for (const speck of decor.specks) {
    ctx.fillStyle = stage.speck
    ctx.globalAlpha = speck.a
    ctx.beginPath()
    ctx.arc(speck.x, speck.y, speck.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 0.45
  ctx.strokeStyle = stage.speck
  ctx.lineWidth = 1
  for (const vein of decor.veins) {
    const start = vein[0]
    if (!start) continue
    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    for (const point of vein.slice(1)) ctx.lineTo(point.x, point.y)
    ctx.stroke()
  }
  ctx.restore()

  for (let i = 0; i < layout.steps.length; i++) {
    const step = layout.steps[i]
    if (!step) continue
    const right = step.x + step.w - 1.4
    const nextY = layout.steps[i + 1]?.y ?? FLOOR_Y
    ctx.fillStyle = stage.riser
    ctx.fillRect(right - 7, step.y + 8, 7, Math.max(0, nextY - step.y - 8))
    ctx.fillStyle = stage.tread
    ctx.fillRect(step.x, step.y, step.w - 1.4, 9)
    ctx.fillStyle = stage.edge
    ctx.fillRect(step.x, step.y, step.w - 1.4, 1.5)
  }

  ctx.fillStyle = stage.tread
  ctx.fillRect(layout.platform.x, layout.platform.y, layout.platform.w, 9)
  ctx.fillStyle = stage.edge
  ctx.fillRect(layout.platform.x, layout.platform.y, layout.platform.w, 1.5)

  if (stage.id === 'steep') {
    ctx.strokeStyle = stage.accent
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 2
    ctx.beginPath()
    const railLift = 26
    ctx.moveTo(layout.platform.x + 8, layout.platform.y - railLift)
    for (const step of layout.steps) ctx.lineTo(step.x + 4, step.y - railLift)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  drawFloor(ctx, stage.riser)
}

export function drawRoom(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#E6EAEE'
  roundRect(ctx, 28, 40, WORLD_W - 56, 16, 4)
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(28, 40, WORLD_W - 56, 2)
  drawFloor(ctx, '#D5DBE2')
  ctx.fillStyle = 'rgba(25,31,40,0.04)'
  ctx.fillRect(0, FLOOR_Y - 18, WORLD_W, 18)
}

function drawFloor(ctx: CanvasRenderingContext2D, line: string) {
  ctx.fillStyle = '#E8ECF0'
  ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y)
  ctx.fillStyle = line
  ctx.fillRect(0, FLOOR_Y, WORLD_W, 3)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, FLOOR_Y, WORLD_W, 1)
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, ground: number, radius: number, height: number) {
  const alpha = Math.max(0, 0.16 - height / 520)
  if (alpha <= 0.01) return
  ctx.fillStyle = `rgba(25,31,40,${alpha})`
  ctx.beginPath()
  ctx.ellipse(x, ground - 1, Math.max(6, radius), 3.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  kind: DrawKind,
  w: number,
  h: number,
  cracks: { x: number; y: number }[][],
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  if (kind === 'small') bottle(ctx, w, h, '#DFF8EA', '#8FD9B0', '#EEFFF6', false)
  else if (kind === 'green') bottle(ctx, w, h, '#1F8A4C', '#8EE0A8', '#143D28', true)
  else if (kind === 'clear') bottle(ctx, w, h, 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0.82)', '#7FB3D5', false)
  else if (kind === 'mug') mug(ctx, w, h)
  else if (kind === 'pot') pot(ctx, w, h)
  else if (kind === 'vase') vase(ctx, w, h)
  else if (kind === 'toilet') toilet(ctx, w, h)
  else chandelier(ctx, w, h)

  if (cracks.length) {
    ctx.strokeStyle = 'rgba(28, 34, 43, 0.82)'
    ctx.lineWidth = 1.2
    ctx.lineJoin = 'round'
    for (const crack of cracks) {
      const first = crack[0]
      if (!first) continue
      ctx.beginPath()
      ctx.moveTo(first.x, first.y)
      for (const point of crack.slice(1)) ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function bottle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  body: string,
  highlight: string,
  stroke: string,
  green: boolean,
) {
  const hw = w / 2
  ctx.beginPath()
  ctx.moveTo(-hw * 0.34, -h / 2)
  ctx.lineTo(hw * 0.34, -h / 2)
  ctx.lineTo(hw * 0.38, -h / 2 + h * 0.12)
  ctx.quadraticCurveTo(hw * 0.98, -h / 2 + h * 0.26, hw * 0.92, -h / 2 + h * 0.36)
  ctx.lineTo(hw * 0.92, h / 2 - h * 0.08)
  ctx.quadraticCurveTo(hw * 0.92, h / 2, hw * 0.62, h / 2)
  ctx.lineTo(-hw * 0.62, h / 2)
  ctx.quadraticCurveTo(-hw * 0.92, h / 2, -hw * 0.92, h / 2 - h * 0.08)
  ctx.lineTo(-hw * 0.92, -h / 2 + h * 0.36)
  ctx.quadraticCurveTo(-hw * 0.98, -h / 2 + h * 0.26, -hw * 0.38, -h / 2 + h * 0.12)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(-hw, 0, hw, 0)
  if (green) {
    gradient.addColorStop(0, '#176B3A')
    gradient.addColorStop(0.35, body)
    gradient.addColorStop(0.72, highlight)
    gradient.addColorStop(1, '#145C34')
  } else {
    gradient.addColorStop(0, 'rgba(186, 220, 214, 0.45)')
    gradient.addColorStop(0.4, body)
    gradient.addColorStop(0.62, highlight)
    gradient.addColorStop(1, 'rgba(170, 210, 230, 0.4)')
  }
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = green ? 'rgba(255,255,255,0.28)' : stroke
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = green ? '#0E3D24' : '#8AA4B5'
  roundRect(ctx, -hw * 0.38, -h / 2 - 1, hw * 0.76, h * 0.07, 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.beginPath()
  ctx.ellipse(-hw * 0.35, -h * 0.05, Math.max(1.5, w * 0.08), h * 0.22, 0, 0, Math.PI * 2)
  ctx.fill()
  if (!green) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.arc(-hw * 0.1 + (i % 2) * 6, h * 0.05 + i * 6, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function mug(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const gradient = ctx.createLinearGradient(-w / 2, 0, w / 2, 0)
  gradient.addColorStop(0, 'rgba(190,220,235,0.55)')
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(150,190,214,0.6)')
  roundRect(ctx, -w / 2, -h / 2, w * 0.78, h, 8)
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = '#9EC3D8'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w * 0.22, 0, h * 0.28, -1.2, 1.2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillRect(-w / 2 + 4, -h / 2 + 4, 3, h - 10)
}

function pot(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.beginPath()
  ctx.moveTo(-w / 2, -h / 2 + 8)
  ctx.lineTo(-w * 0.42, h / 2)
  ctx.lineTo(w * 0.42, h / 2)
  ctx.lineTo(w / 2, -h / 2 + 8)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(-w / 2, 0, w / 2, 0)
  gradient.addColorStop(0, '#A84B2C')
  gradient.addColorStop(0.5, '#E4895C')
  gradient.addColorStop(1, '#8C3A22')
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.fillStyle = '#F2C2A4'
  roundRect(ctx, -w / 2 - 2, -h / 2, w + 4, 8, 3)
  ctx.fill()
  ctx.fillStyle = '#6B3A28'
  ctx.beginPath()
  ctx.ellipse(0, -h / 2 + 9, w * 0.32, 4, 0, 0, Math.PI * 2)
  ctx.fill()
}

function vase(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.beginPath()
  ctx.moveTo(-w * 0.22, -h / 2)
  ctx.quadraticCurveTo(-w * 0.46, -h * 0.28, -w * 0.48, -h * 0.02)
  ctx.quadraticCurveTo(-w * 0.5, h * 0.28, -w * 0.28, h / 2)
  ctx.lineTo(w * 0.28, h / 2)
  ctx.quadraticCurveTo(w * 0.5, h * 0.28, w * 0.48, -h * 0.02)
  ctx.quadraticCurveTo(w * 0.46, -h * 0.28, w * 0.22, -h / 2)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(-w / 2, 0, w / 2, 0)
  gradient.addColorStop(0, '#F4F7FB')
  gradient.addColorStop(0.5, '#FFFFFF')
  gradient.addColorStop(1, '#D5DEE8')
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = '#2E5F93'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = '#2E5F93'
  ctx.fillRect(-w * 0.36, -h * 0.18, w * 0.72, 7)
  ctx.fillRect(-w * 0.2, -h * 0.38, w * 0.4, 4)
  ctx.fillStyle = '#1F4E89'
  for (const px of [-12, 0, 12]) {
    ctx.beginPath()
    ctx.arc(px, h * 0.08, 3.2, 0, Math.PI * 2)
    ctx.fill()
  }
}

function toilet(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#F7F9FB'
  ctx.strokeStyle = '#D0D7E0'
  ctx.lineWidth = 2
  roundRect(ctx, -w * 0.18, -h / 2, w * 0.62, h * 0.32, 6)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, h * 0.02, w * 0.46, h * 0.28, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#FCFDFE'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, -h * 0.08, w * 0.34, h * 0.1, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, h * 0.05, w * 0.2, h * 0.1, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#D7E7F4'
  ctx.fill()
  roundRect(ctx, -w * 0.16, h * 0.22, w * 0.32, h * 0.16, 4)
  ctx.fillStyle = '#F4F6F8'
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.fillRect(-w * 0.12, -h / 2 + 6, 6, h * 0.18)
}

function chandelier(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#C6A15A'
  ctx.fillStyle = '#E6D3A1'
  ctx.lineWidth = 2
  roundRect(ctx, -10, -h / 2, 20, 10, 3)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, -h / 2 + 10)
  ctx.lineTo(0, -4)
  ctx.moveTo(-w * 0.38, 0)
  ctx.quadraticCurveTo(-w * 0.2, -16, 0, -4)
  ctx.quadraticCurveTo(w * 0.2, -16, w * 0.38, 0)
  ctx.moveTo(-w * 0.18, 2)
  ctx.lineTo(-w * 0.18, 12)
  ctx.moveTo(w * 0.18, 2)
  ctx.lineTo(w * 0.18, 12)
  ctx.stroke()
  const drops: [number, number][] = [
    [-w * 0.38, 2],
    [-w * 0.18, 14],
    [0, 6],
    [w * 0.18, 14],
    [w * 0.38, 2],
    [-w * 0.08, 18],
    [w * 0.08, 18],
  ]
  for (const [dx, dy] of drops) diamond(ctx, dx, dy, 7, 12)
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, rw: number, rh: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + rw / 2, y + rh / 2)
  ctx.lineTo(x, y + rh)
  ctx.lineTo(x - rw / 2, y + rh / 2)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(x - rw, y, x + rw, y + rh)
  gradient.addColorStop(0, '#FFFFFF')
  gradient.addColorStop(0.5, '#D7F1FF')
  gradient.addColorStop(1, '#8EC8EA')
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1
  ctx.stroke()
}

export function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, radius: number) {
  ctx.save()
  ctx.translate(x, y)
  const gradient = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.15, 0, 0, radius)
  gradient.addColorStop(0, '#FFFFFF')
  gradient.addColorStop(0.22, '#E4E9F0')
  gradient.addColorStop(0.62, '#8B95A3')
  gradient.addColorStop(1, '#2A3038')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.rotate(angle)
  ctx.fillStyle = 'rgba(25,31,40,0.28)'
  ctx.beginPath()
  ctx.arc(radius * 0.15, radius * 0.05, radius * 0.16, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function drawShard(ctx: CanvasRenderingContext2D, shard: ShardDraw) {
  const verts = shard.verts
  const first = verts[0]
  if (!first) return
  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  for (const vert of verts.slice(1)) ctx.lineTo(vert.x, vert.y)
  ctx.closePath()
  ctx.fillStyle = shard.color
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = 1
  ctx.stroke()
}

export function drawBits(ctx: CanvasRenderingContext2D, bits: BitDraw[]) {
  for (const bit of bits) {
    const first = bit.poly[0]
    if (!first) continue
    ctx.save()
    ctx.translate(bit.x, bit.y)
    ctx.rotate(bit.rot)
    ctx.globalAlpha = bit.alpha
    ctx.beginPath()
    ctx.moveTo(first.x, first.y)
    for (const point of bit.poly.slice(1)) ctx.lineTo(point.x, point.y)
    ctx.closePath()
    ctx.fillStyle = bit.color
    ctx.fill()
    if (bit.chunk) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = 0.8
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

export function drawSparks(ctx: CanvasRenderingContext2D, sparks: SparkDraw[]) {
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  for (const spark of sparks) {
    ctx.strokeStyle = `rgba(255,255,255,${spark.alpha})`
    ctx.beginPath()
    ctx.moveTo(spark.x, spark.y)
    ctx.lineTo(spark.x - spark.vx * 0.8, spark.y - spark.vy * 0.8)
    ctx.stroke()
  }
}

export function drawChain(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  const dist = Math.hypot(x2 - x1, y2 - y1)
  const n = Math.max(2, Math.floor(dist / 12))
  ctx.strokeStyle = '#A8B1BB'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  const angle = Math.atan2(y2 - y1, x2 - x1)
  ctx.strokeStyle = '#4E5968'
  for (let i = 1; i < n; i++) {
    const t = i / n
    ctx.save()
    ctx.translate(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.ellipse(0, 0, 3.1, 5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}

export function drawAim(ctx: CanvasRenderingContext2D, aim: AimDraw) {
  const length = 28 + aim.power * 86
  const x2 = aim.x + aim.dirx * length
  const y2 = aim.y + aim.diry * length
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.moveTo(aim.x, aim.y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.strokeStyle = '#3182F6'
  ctx.lineWidth = 4
  ctx.stroke()
  const head = 12
  const nx = -aim.diry
  const ny = aim.dirx
  ctx.fillStyle = '#3182F6'
  ctx.beginPath()
  ctx.moveTo(x2 + aim.dirx * 2, y2 + aim.diry * 2)
  ctx.lineTo(x2 - aim.dirx * head + nx * 6, y2 - aim.diry * head + ny * 6)
  ctx.lineTo(x2 - aim.dirx * head - nx * 6, y2 - aim.diry * head - ny * 6)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(49,130,246,0.85)'
  ctx.fillStyle = '#3182F6'
  ctx.setLineDash([1, 7])
  ctx.lineWidth = 2.4
  aim.dots.forEach((dot, index) => {
    ctx.globalAlpha = Math.max(0.2, 1 - index / aim.dots.length)
    ctx.beginPath()
    ctx.arc(dot.x, dot.y, 2.4, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.setLineDash([])
  ctx.globalAlpha = 1
  const label = `힘 ${Math.round(aim.power * 100)}`
  ctx.font = `700 12px ${FONT}`
  const width = ctx.measureText(label).width + 12
  const lx = x2 + aim.dirx * 16 - width / 2
  const ly = y2 + aim.diry * 16 - 9
  roundRect(ctx, lx, ly, width, 18, 9)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.fillStyle = '#191F28'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, lx + width / 2, ly + 10)
  ctx.restore()
}

export function drawHint(ctx: CanvasRenderingContext2D, anchorX: number, anchorY: number) {
  const text = '손가락으로 쓱 밀어서 던져보세요!'
  ctx.save()
  ctx.font = `600 13px ${FONT}`
  const width = ctx.measureText(text).width + 18
  const x = Math.max(8, Math.min(WORLD_W - width - 8, anchorX - width / 2))
  const y = Math.max(10, Math.min(FLOOR_Y - 46, anchorY - 42))
  ctx.fillStyle = 'rgba(255,255,255,0.94)'
  ctx.strokeStyle = 'rgba(49,130,246,0.18)'
  ctx.lineWidth = 1
  roundRect(ctx, x, y, width, 26, 13)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#4E5968'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + width / 2, y + 14)
  ctx.restore()
}

export function drawGrabRing(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  const alpha = 0.28 + Math.sin(time / 260) * 0.14
  ctx.save()
  ctx.strokeStyle = `rgba(49,130,246,${alpha})`
  ctx.lineWidth = 2
  ctx.setLineDash([4, 5])
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

export function drawPop(ctx: CanvasRenderingContext2D, text: string, age: number) {
  const fade = age < 520 ? 1 : Math.max(0, 1 - (age - 520) / 260)
  if (fade <= 0) return
  const scale = 0.82 + Math.min(1, age / 140) * 0.18
  ctx.save()
  ctx.translate(WORLD_W / 2, 92)
  ctx.scale(scale, scale)
  ctx.globalAlpha = fade
  ctx.font = `800 34px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 6
  ctx.strokeStyle = '#FFFFFF'
  ctx.strokeText(text, 0, 0)
  ctx.fillStyle = '#191F28'
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

export function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.save()
  ctx.font = `800 12px ${FONT}`
  const width = ctx.measureText(text).width + 12
  roundRect(ctx, x - width / 2, y - 10, width, 20, 10)
  ctx.fillStyle = '#3182F6'
  ctx.fill()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 1)
  ctx.restore()
}

export function drawFlash(ctx: CanvasRenderingContext2D, alpha: number) {
  if (alpha <= 0.01) return
  ctx.fillStyle = `rgba(255,255,255,${alpha})`
  ctx.fillRect(0, 0, WORLD_W, WORLD_H)
}
