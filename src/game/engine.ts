import Matter from 'matter-js'
import { sfx } from './audio'
import { objectById, stageById, type Breakable, type StageDef } from './catalog'
import {
  drawAim,
  drawBadge,
  drawBall,
  drawBits,
  drawChain,
  drawFlash,
  drawGrabRing,
  drawHint,
  drawPop,
  drawProp,
  drawRoom,
  drawSceneBackdrop,
  drawShadow,
  drawShard,
  drawSparks,
  drawStairs,
  drawWindows,
  type BitDraw,
} from './draw'
import { liveLine } from './format'
import { haptic } from './haptics'
import { layoutStairs, makeDecor, surfaceY, type Decor, type StairLayout } from './layout'
import {
  FLOOR_Y,
  GRAVITY_FRAME,
  GRAVITY_SCALE,
  STEP_MS,
  WORLD_H,
  WORLD_W,
  clamp,
  type DrawKind,
  type LiveStats,
  type Material,
  type Mode,
  type RunResult,
} from './types'

const { Engine, Bodies, Body, Composite, Constraint, Events, Sleeping } = Matter

interface Meta {
  objectId: string
  kind: DrawKind
  material: Material
  w: number
  h: number
  durability: number
  crack: number
  burst: number
  shardMin: number
  shardMax: number
  shardRestitution: number
  colors: string[]
  cracks: { x: number; y: number }[][]
  launched: boolean
  lastStep: number
  lastHit: number
  shattered: boolean
}

interface Hit {
  id: number
  severity: number
  x: number
  y: number
  ball: boolean
  step: number
}

interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  life: number
  color: string
  chunk: boolean
  poly: { x: number; y: number }[]
  settled: boolean
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
}

interface Aim {
  pointerId: number
  body: Matter.Body
  ball: boolean
  start: { x: number; y: number }
  curr: { x: number; y: number }
  rest: { x: number; y: number }
  samples: { x: number; y: number; t: number }[]
}

interface Run {
  running: boolean
  broke: boolean
  settled: boolean
  shards: number
  shattered: number
  step: number
  launchedAt: number
}

export interface EngineOptions {
  mode: Mode
  objectId: string
  stageId: string
  muted: boolean
  showHint: boolean
}

export interface EngineHooks {
  onStats: (stats: LiveStats) => void
  onSettled: (result: RunResult) => void
  onThrow: () => void
}

const emptyRun = (): Run => ({
  running: false,
  broke: false,
  settled: false,
  shards: 0,
  shattered: 0,
  step: 0,
  launchedAt: 0,
})

export class SmashEngine {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly hooks: EngineHooks
  private readonly engine: Matter.Engine
  private readonly reduce: boolean
  private mode: Mode
  private selectionId: string
  private stageId: string
  private showHint: boolean
  private stage: StageDef | null = null
  private layout: StairLayout | null = null
  private decor: Decor | null = null
  private props: Matter.Body[] = []
  private shards: Matter.Body[] = []
  private shardColors = new Map<number, string>()
  private metas = new Map<number, Meta>()
  private ball: Matter.Body | null = null
  private target: Matter.Body | null = null
  private ballRope: Matter.Constraint | null = null
  private targetRope: Matter.Constraint | null = null
  private ballRest = { x: 0, y: 0 }
  private targetRest = { x: 0, y: 0 }
  private targetLocal = { x: 0, y: 0 }
  private ballAnchor = { x: 0, y: 0 }
  private ballLength = 0
  private holdTarget = false
  private unstickTarget = false
  private bits: Bit[] = []
  private sparks: Spark[] = []
  private pending = new Map<number, Hit>()
  private pendingMetal = 0
  private aim: Aim | null = null
  private pour: { at: number; i: number; vx: number; vy: number }[] = []
  private run: Run = emptyRun()
  private pop: { text: string; age: number } | null = null
  private flash = 0
  private shake = 0
  private hitStopUntil = 0
  private lastStop = 0
  private lastHaptic = 0
  private time = 0
  private last = 0
  private acc = 0
  private raf = 0
  private dead = false
  private lastStats: LiveStats | null = null
  private observer: ResizeObserver | null = null

  constructor(canvas: HTMLCanvasElement, options: EngineOptions, hooks: EngineHooks) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D is unavailable')
    this.canvas = canvas
    this.ctx = ctx
    this.hooks = hooks
    this.mode = options.mode
    this.selectionId = options.objectId
    this.stageId = options.stageId
    this.showHint = options.showHint
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    sfx.setMuted(options.muted)
    this.engine = Engine.create({ enableSleeping: true, gravity: { x: 0, y: 1, scale: GRAVITY_SCALE } })
    this.engine.positionIterations = 10
    this.engine.velocityIterations = 8
    Events.on(this.engine, 'collisionStart', this.onHit)
    Events.on(this.engine, 'collisionActive', this.onHit)
    Events.on(this.engine, 'afterUpdate', this.onAfter)
    this.resize()
    this.rebuild()
    this.canvas.addEventListener('pointerdown', this.onDown)
    this.canvas.addEventListener('contextmenu', this.block)
    window.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
    const parent = canvas.parentElement
    if (parent && 'ResizeObserver' in window) {
      this.observer = new ResizeObserver(() => this.resize())
      this.observer.observe(parent)
    } else {
      window.addEventListener('resize', this.resize)
    }
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }

  setScene(options: { mode: Mode; objectId: string; stageId: string }) {
    this.mode = options.mode
    this.selectionId = options.objectId
    this.stageId = options.stageId
    this.rebuild()
  }

  setMuted(muted: boolean) {
    sfx.setMuted(muted)
  }

  setHint(show: boolean) {
    this.showHint = show
  }

  launchButton() {
    if (this.dead) return
    sfx.unlock()
    this.rebuild()
    this.launchDefault()
  }

  resetReady() {
    if (this.dead) return
    sfx.unlock()
    this.rebuild()
  }

  destroy() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    this.observer?.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('contextmenu', this.block)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('pointercancel', this.onUp)
    window.removeEventListener('resize', this.resize)
    Events.off(this.engine, 'collisionStart', this.onHit)
    Events.off(this.engine, 'collisionActive', this.onHit)
    Events.off(this.engine, 'afterUpdate', this.onAfter)
    Engine.clear(this.engine)
  }

  private resize = () => {
    const parent = this.canvas.parentElement
    if (!parent) return
    const maxW = parent.clientWidth
    const maxH = parent.clientHeight
    if (maxW < 4 || maxH < 4) return
    const aspect = WORLD_W / WORLD_H
    let cssW = maxW
    let cssH = cssW / aspect
    if (cssH > maxH) {
      cssH = maxH
      cssW = cssH * aspect
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.style.width = `${cssW}px`
    this.canvas.style.height = `${cssH}px`
    this.canvas.width = Math.max(1, Math.round(cssW * dpr))
    this.canvas.height = Math.max(1, Math.round(cssH * dpr))
  }

  private frame = (now: number) => {
    if (this.dead) return
    if (this.canvas.width < 2) this.resize()
    const dt = Math.min(34, now - this.last)
    this.last = now
    this.time += dt
    if (this.pop) this.pop.age += dt
    if (this.holdTarget && this.run.running && this.ball && this.target) {
      const age = performance.now() - this.run.launchedAt
      if (age > 700 || this.ball.position.x > this.target.position.x + 36) this.unstickTarget = true
    }
    if (this.unstickTarget && this.target) {
      this.unstickTarget = false
      if (this.holdTarget) {
        this.holdTarget = false
        Body.setStatic(this.target, false)
      }
    }
    if (this.mode === 'wrecking' && !this.run.running && !this.aim && !this.holdTarget && this.target) {
      const force = Math.sin(this.time / 540) * 0.000012 * this.target.mass
      Body.applyForce(this.target, this.target.position, { x: force, y: 0 })
    }
    if (now >= this.hitStopUntil) {
      this.acc += dt
      let guard = 0
      while (this.acc >= STEP_MS && guard++ < 3) {
        if (performance.now() < this.hitStopUntil) break
        Engine.update(this.engine, STEP_MS)
        this.acc -= STEP_MS
      }
    } else {
      this.acc = 0
    }
    this.dripPour()
    this.updateBits(dt)
    this.pruneShards()
    this.checkSettle()
    this.shake *= 0.86
    this.flash *= 0.86
    this.render()
    this.raf = requestAnimationFrame(this.frame)
  }

  private rebuild() {
    this.aim = null
    Composite.clear(this.engine.world, false, true)
    this.metas.clear()
    this.shardColors.clear()
    this.props = []
    this.shards = []
    this.ball = null
    this.target = null
    this.ballRope = null
    this.targetRope = null
    this.holdTarget = false
    this.unstickTarget = false
    this.bits = []
    this.sparks = []
    this.pour = []
    this.pending.clear()
    this.pendingMetal = 0
    this.pop = null
    this.flash = 0
    this.shake = 0
    this.run = emptyRun()
    this.addBounds()
    if (this.mode === 'wrecking') this.buildWrecking()
    else this.buildStairs()
    this.emit()
  }

  private addBounds() {
    const thick = 48
    const common = { isStatic: true, friction: 0.45, frictionStatic: 0.08, restitution: 0.04, label: 'wall' }
    Composite.add(this.engine.world, [
      Bodies.rectangle(WORLD_W / 2, FLOOR_Y + thick / 2, WORLD_W + 120, thick, { ...common, label: 'floor' }),
      Bodies.rectangle(-thick / 2 + 14, WORLD_H / 2, thick, WORLD_H * 2, common),
      Bodies.rectangle(WORLD_W + thick / 2 - 14, WORLD_H / 2, thick, WORLD_H * 2, common),
      Bodies.rectangle(WORLD_W / 2, -thick / 2 + 2, WORLD_W + 40, thick, { ...common, label: 'ceiling' }),
    ])
  }

  private buildStairs() {
    const stage = stageById(this.stageId)
    const layout = layoutStairs(stage)
    this.stage = stage
    this.layout = layout
    this.decor = makeDecor(stage, layout)
    const material = {
      isStatic: true,
      friction: stage.friction,
      frictionStatic: stage.frictionStatic,
      restitution: 0.02,
    }
    const platform = layout.platform
    Composite.add(
      this.engine.world,
      Bodies.rectangle(platform.x + platform.w / 2, platform.y + platform.h / 2, platform.w, platform.h, {
        ...material,
        label: 'platform',
      }),
    )
    for (const step of layout.steps) {
      Composite.add(
        this.engine.world,
        Bodies.rectangle(step.x + step.w / 2, step.y + step.h / 2, step.w, step.h, {
          ...material,
          label: `step:${step.index}`,
        }),
      )
    }
    const def = objectById(this.selectionId)
    const half = def.w / 2
    const x = clamp(platform.x + platform.w * 0.42, platform.x + half + 8, platform.x + platform.w - half - 8)
    const body = this.makeBody(def, x, platform.y - def.h)
    this.restOn(body, x, platform.y)
    this.props.push(body)
    Composite.add(this.engine.world, body)
  }

  private buildWrecking() {
    this.stage = null
    this.layout = null
    this.decor = null
    const def = objectById(this.selectionId === 'avalanche' ? 'small-bottle' : this.selectionId)
    const anchorY = 58
    const reach = 168
    const ballX = 78
    const ballY = anchorY + reach + 20
    const ball = Bodies.circle(ballX, ballY, 30, {
      density: 0.018,
      restitution: 0.32,
      friction: 0.12,
      frictionStatic: 0.04,
      frictionAir: 0.008,
      slop: 0.05,
      label: 'ball',
    })
    ball.sleepThreshold = 9999
    this.ball = ball
    this.ballRest = { x: ballX, y: ballY }
    this.ballAnchor = { x: ballX, y: anchorY }
    this.ballLength = ballY - anchorY
    const localY = -def.h / 2 + 2
    const targetX = 248
    const targetY = anchorY + reach - localY
    const target = this.makeBody(def, targetX, targetY)
    target.sleepThreshold = 9999
    this.target = target
    this.targetRest = { x: targetX, y: targetY }
    this.props = [target]
    this.targetLocal = { x: 0, y: localY }
    this.targetRope = Constraint.create({
      pointA: { x: targetX, y: anchorY },
      bodyB: target,
      pointB: { x: 0, y: localY },
      length: reach,
      stiffness: 0.9,
      damping: 0.16,
    })
    Composite.add(this.engine.world, [ball, target, this.targetRope])
    this.attachBall()
  }

  private makeBody(def: Breakable, x: number, y: number) {
    const body = Bodies.rectangle(x, y, def.w, def.h, {
      chamfer: { radius: Math.min(def.chamfer, def.w / 2 - 1, def.h / 2 - 1) },
      density: def.density,
      restitution: def.restitution,
      friction: def.friction,
      frictionStatic: 0.04,
      frictionAir: def.frictionAir,
      slop: 0.06,
      label: 'prop',
    })
    body.sleepThreshold = 9999
    this.metas.set(body.id, {
      objectId: def.id,
      kind: def.draw,
      material: def.material,
      w: def.w,
      h: def.h,
      durability: def.durability,
      crack: def.crack,
      burst: def.burst,
      shardMin: def.shardMin,
      shardMax: def.shardMax,
      shardRestitution: def.shardRestitution,
      colors: def.colors,
      cracks: [],
      launched: false,
      lastStep: 0,
      lastHit: 0,
      shattered: false,
    })
    return body
  }

  private restOn(body: Matter.Body, x: number, surface: number) {
    Body.setAngle(body, 0)
    const height = body.bounds.max.y - body.bounds.min.y
    Body.setPosition(body, { x, y: surface - height / 2 - 1.5 })
    Body.setVelocity(body, { x: 0, y: 0 })
    Body.setAngularVelocity(body, 0)
  }

  private attachBall() {
    if (!this.ball || this.ballRope) return
    this.ballRope = Constraint.create({
      pointA: { ...this.ballAnchor },
      bodyB: this.ball,
      pointB: { x: 0, y: 0 },
      length: this.ballLength,
      stiffness: 0.92,
      damping: 0.14,
    })
    Composite.add(this.engine.world, this.ballRope)
  }

  private detachBall(snap: boolean) {
    if (!this.ballRope || !this.ball) return
    const anchor = this.ballRope.pointA
    Composite.remove(this.engine.world, this.ballRope)
    this.ballRope = null
    if (!snap || !anchor) return
    for (let i = 0; i < 4; i++) {
      this.bits.push({
        x: anchor.x + (this.ball.position.x - anchor.x) * (i / 4),
        y: anchor.y + (this.ball.position.y - anchor.y) * (i / 4),
        vx: (Math.random() - 0.5) * 2,
        vy: Math.random() * 2,
        rot: Math.random(),
        vr: (Math.random() - 0.5) * 0.3,
        life: 1,
        color: '#8B95A1',
        chunk: false,
        poly: [
          { x: -2, y: -4 },
          { x: 2, y: -4 },
          { x: 2, y: 4 },
          { x: -2, y: 4 },
        ],
        settled: false,
      })
    }
  }

  private launchDefault() {
    if (this.mode === 'wrecking') {
      if (!this.ball || !this.target) return
      this.parkTarget()
      Body.setStatic(this.target, true)
      this.holdTarget = true
      this.unstickTarget = false
      Body.setStatic(this.ball, false)
      if (!this.ballRope) this.attachBall()
      Body.setPosition(this.ball, this.ballRest)
      Body.setAngle(this.ball, 0)
      this.clearImpulse(this.ball)
      const dx = this.targetRest.x - this.ballRest.x
      const dy = this.targetRest.y - this.ballRest.y
      const dist = Math.hypot(dx, dy) || 1
      const speed = 13.2
      const frames = dist / speed
      const drop = 0.5 * GRAVITY_FRAME * frames * frames
      const aimX = dx
      const aimY = dy - drop - 8
      const len = Math.hypot(aimX, aimY) || 1
      this.detachBall(true)
      this.release(this.ball, (aimX / len) * speed, (aimY / len) * speed, 0.16)
      this.markLaunched()
      return
    }
    const stage = this.stage
    const body = this.props[0]
    if (!stage || !body) return
    const slope = Math.atan2(FLOOR_Y - stage.y0, stage.x1 - stage.x0)
    const push = slope * 0.62
    const speed = this.selectionId === 'avalanche' ? 6.8 : 6.6
    const vx = Math.cos(push) * speed
    const vy = Math.sin(push) * speed * 0.72
    Body.setPosition(body, { x: body.position.x + 10, y: body.position.y - 8 })
    if (this.selectionId === 'avalanche') this.launchAvalanche(vx, vy)
    else this.release(body, vx, vy, 0.2)
    this.markLaunched()
  }

  private parkTarget() {
    if (!this.target) return
    if (this.holdTarget) {
      this.holdTarget = false
      Body.setStatic(this.target, false)
    }
    Body.setPosition(this.target, this.targetRest)
    Body.setAngle(this.target, 0)
    const rope = this.targetRope as (Matter.Constraint & { angleA?: number; angleB?: number }) | null
    if (rope) {
      rope.angleA = 0
      rope.angleB = 0
      if (rope.pointB) {
        rope.pointB.x = this.targetLocal.x
        rope.pointB.y = this.targetLocal.y
      }
    }
    this.clearImpulse(this.target)
    Body.setVelocity(this.target, { x: 0, y: 0 })
    Body.setAngularVelocity(this.target, 0)
    Sleeping.set(this.target, false)
  }

  private clearImpulse(body: Matter.Body) {
    const impulse = (body as Matter.Body & { constraintImpulse?: { x: number; y: number; angle: number } }).constraintImpulse
    if (!impulse) return
    impulse.x = 0
    impulse.y = 0
    impulse.angle = 0
  }

  private launchAvalanche(vx: number, vy: number) {
    if (!this.layout) return
    for (const prop of [...this.props]) this.removeBody(prop)
    this.pour = []
    for (let i = 0; i < 25; i++) this.pour.push({ at: performance.now() + i * 42, i, vx, vy })
  }

  private dripPour() {
    const layout = this.layout
    if (!this.pour.length || !layout) return
    const now = performance.now()
    const ready = this.pour.filter((item) => item.at <= now)
    if (!ready.length) return
    this.pour = this.pour.filter((item) => item.at > now)
    const ids = ['small-bottle', 'green-bottle', 'soda-bottle']
    for (const item of ready) {
      const base = objectById(ids[item.i % ids.length] ?? 'small-bottle')
      const def: Breakable = { ...base, durability: 5, crack: 1.2, burst: 4.5, shardMin: 16, shardMax: 24 }
      const col = item.i % 5
      const x = clamp(layout.platform.x + layout.platform.w * 0.48 + (col - 2) * 16, layout.platform.x + 18, layout.platform.x + layout.platform.w - 18)
      const y = layout.platform.y - def.h / 2 - 8
      const body = this.makeBody(def, x, y)
      this.props.push(body)
      Composite.add(this.engine.world, body)
      this.release(body, item.vx + (col - 2) * 0.28, item.vy, (col - 2) * 0.04)
    }
  }

  private release(body: Matter.Body, vx: number, vy: number, spin: number) {
    Sleeping.set(body, false)
    Body.setStatic(body, false)
    this.clearImpulse(body)
    const meta = this.metas.get(body.id)
    if (meta) {
      meta.launched = true
      body.sleepThreshold = 46
    } else {
      body.sleepThreshold = 46
    }
    Body.setVelocity(body, { x: vx, y: vy })
    Body.setAngularVelocity(body, spin)
  }

  private markLaunched() {
    this.run.running = true
    this.run.settled = false
    this.run.launchedAt = performance.now()
    this.showHint = false
    if (this.mode === 'wrecking' && this.target) {
      const meta = this.metas.get(this.target.id)
      if (meta) {
        meta.launched = true
        this.target.sleepThreshold = 46
      }
      Sleeping.set(this.target, false)
    }
    sfx.whoosh(0.9)
    haptic('tap')
    this.hooks.onThrow()
    this.emit()
  }

  private block = (event: Event) => {
    event.preventDefault()
  }

  private onDown = (event: PointerEvent) => {
    if (this.dead || this.run.running || this.aim) return
    sfx.unlock()
    const point = this.toWorld(event)
    const hit = this.grabTarget(point.x, point.y)
    if (!hit) return
    event.preventDefault()
    this.canvas.setPointerCapture?.(event.pointerId)
    Sleeping.set(hit.body, false)
    if (hit.ball) {
      this.detachBall(false)
      this.clearImpulse(hit.body)
    }
    Body.setStatic(hit.body, true)
    this.aim = {
      pointerId: event.pointerId,
      body: hit.body,
      ball: hit.ball,
      start: point,
      curr: point,
      rest: { x: hit.body.position.x, y: hit.body.position.y },
      samples: [{ ...point, t: performance.now() }],
    }
  }

  private onMove = (event: PointerEvent) => {
    const aim = this.aim
    if (!aim || event.pointerId !== aim.pointerId) return
    const samples = event.getCoalescedEvents?.() ?? [event]
    for (const sample of samples) {
      const point = this.toWorld(sample)
      aim.curr = point
      aim.samples.push({ ...point, t: performance.now() })
    }
    const cutoff = performance.now() - 140
    aim.samples = aim.samples.filter((sample) => sample.t >= cutoff)
    const dx = aim.curr.x - aim.start.x
    const dy = aim.curr.y - aim.start.y
    const hyp = Math.hypot(dx, dy)
    const mag = Math.min(36, hyp)
    const ox = hyp > 0 ? (dx / hyp) * mag : 0
    const oy = hyp > 0 ? (dy / hyp) * mag : 0
    Body.setPosition(aim.body, { x: aim.rest.x + ox, y: aim.rest.y + oy })
    Body.setVelocity(aim.body, { x: 0, y: 0 })
  }

  private onUp = (event: PointerEvent) => {
    const aim = this.aim
    if (!aim || event.pointerId !== aim.pointerId) return
    const gesture = this.gesture(aim)
    this.aim = null
    if (!gesture?.launch) {
      this.cancelAim(aim)
      return
    }
    if (aim.ball) {
      this.release(aim.body, gesture.vx, gesture.vy, gesture.vx * 0.02)
      this.markLaunched()
      return
    }
    if (this.selectionId === 'avalanche' && this.mode === 'stairs') {
      this.launchAvalanche(gesture.vx, gesture.vy)
      this.markLaunched()
      return
    }
    this.release(aim.body, gesture.vx, gesture.vy, gesture.vx * 0.04 + (Math.random() - 0.5) * 0.06)
    this.markLaunched()
  }

  private cancelAim(aim: Aim) {
    Body.setStatic(aim.body, false)
    Body.setPosition(aim.body, aim.rest)
    Body.setVelocity(aim.body, { x: 0, y: 0 })
    Body.setAngularVelocity(aim.body, 0)
    if (aim.ball) this.attachBall()
  }

  private gesture(aim: Aim) {
    const dx = aim.curr.x - aim.start.x
    const dy = aim.curr.y - aim.start.y
    const dist = Math.hypot(dx, dy)
    const now = performance.now()
    const recent = aim.samples.filter((sample) => sample.t >= now - 100)
    let fvx = 0
    let fvy = 0
    if (recent.length >= 2) {
      const first = recent[0]
      const last = recent[recent.length - 1]
      if (first && last) {
        const dt = Math.max(16, last.t - first.t)
        fvx = ((last.x - first.x) / dt) * STEP_MS
        fvy = ((last.y - first.y) / dt) * STEP_MS
      }
    }
    const flick = Math.hypot(fvx, fvy)
    if (dist < 8 && flick < 2) return null
    const dirx = dist > 8 ? dx / (dist || 1) : fvx / (flick || 1)
    const diry = dist > 8 ? dy / (dist || 1) : fvy / (flick || 1)
    const raw = clamp(Math.max(flick * 1.05, dist * 0.13), 0, 15)
    const launch = dist >= 16 || flick >= 3.2
    const speed = launch ? Math.max(raw, 4.2) : raw
    return { vx: dirx * speed, vy: diry * speed, power: clamp(raw / 15, 0, 1), launch }
  }

  private grabTarget(x: number, y: number) {
    if (this.mode === 'wrecking' && this.ball) {
      const reach = 58
      if (Math.hypot(this.ball.position.x - x, this.ball.position.y - y) <= reach) return { body: this.ball, ball: true }
      return null
    }
    let best: Matter.Body | null = null
    let bestDist = Number.POSITIVE_INFINITY
    for (const body of this.props) {
      const meta = this.metas.get(body.id)
      if (!meta || meta.shattered) continue
      const reach = Math.max(meta.w, meta.h) * 0.55 + 26
      const dist = Math.hypot(body.position.x - x, body.position.y - y)
      if (dist <= reach && dist < bestDist) {
        best = body
        bestDist = dist
      }
    }
    return best ? { body: best, ball: false } : null
  }

  private toWorld(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return { x: 0, y: 0 }
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((event.clientY - rect.top) / rect.height) * WORLD_H,
    }
  }

  private onHit = (event: Matter.IEventCollision<Matter.Engine>) => {
    for (const pair of event.pairs) this.consider(pair)
  }

  private onAfter = () => {
    this.flush()
  }

  private consider(pair: Matter.Pair) {
    const a = pair.collision.parentA
    const b = pair.collision.parentB
    const va = Body.getVelocity(a)
    const vb = Body.getVelocity(b)
    const normal = pair.collision.normal
    const rel = Math.abs((va.x - vb.x) * normal.x + (va.y - vb.y) * normal.y)
    const support = pair.collision.supports[0]
    const x = support?.x ?? (a.position.x + b.position.x) / 2
    const y = support?.y ?? (a.position.y + b.position.y) / 2
    if ((a.label === 'ball' || b.label === 'ball') && rel > 1.25) this.pendingMetal = Math.max(this.pendingMetal, rel)
    if (this.holdTarget && this.target && ((a === this.target && b.label === 'ball') || (b === this.target && a.label === 'ball'))) {
      this.unstickTarget = true
    }
    const step = this.stepIndex(a) || this.stepIndex(b)
    this.noteStep(a, step)
    this.noteStep(b, step)
    this.queueDamage(a, rel, x, y, b.label === 'ball', step, b.label)
    this.queueDamage(b, rel, x, y, a.label === 'ball', step, a.label)
  }

  private stepIndex(body: Matter.Body) {
    if (!body.label.startsWith('step:')) return 0
    const value = Number(body.label.slice(5))
    return Number.isFinite(value) ? value : 0
  }

  private noteStep(body: Matter.Body, step: number) {
    if (step <= 0) return
    const meta = this.metas.get(body.id)
    if (!meta?.launched) return
    meta.lastStep = Math.max(meta.lastStep, step)
    if (step > this.run.step) this.run.step = step
  }

  private queueDamage(body: Matter.Body, rel: number, x: number, y: number, ball: boolean, step: number, surface: string) {
    const meta = this.metas.get(body.id)
    if (!meta || !meta.launched || meta.shattered) return
    if (surface === 'platform') return
    let severity = rel * (ball ? 2.55 : 1)
    if (!ball && performance.now() - this.run.launchedAt < 180) severity *= 0.4
    if (severity < 0.85) return
    const prev = this.pending.get(body.id)
    if (!prev || severity > prev.severity) this.pending.set(body.id, { id: body.id, severity, x, y, ball, step })
  }

  private flush() {
    const hits = [...this.pending.values()].sort((a, b) => b.severity - a.severity)
    this.pending.clear()
    for (const hit of hits) this.applyHit(hit)
    if (this.pendingMetal > 0) {
      sfx.clink('metal', clamp(this.pendingMetal / 10, 0.18, 1))
      this.pendingMetal = 0
    }
    this.emit()
  }

  private applyHit(hit: Hit) {
    const body = this.props.find((item) => item.id === hit.id)
    const meta = this.metas.get(hit.id)
    if (!body || !meta || meta.shattered || !meta.launched) return
    const now = performance.now()
    if (now - meta.lastHit < 85 && hit.severity < meta.burst) return
    meta.lastHit = now
    if (hit.step > 0) meta.lastStep = Math.max(meta.lastStep, hit.step)
    if (hit.severity >= meta.burst) {
      this.shatter(body, meta, hit.x, hit.y, hit.severity)
      return
    }
    if (hit.severity >= meta.crack) {
      meta.durability -= hit.severity
      this.addCracks(body, meta, hit.x, hit.y)
      if (meta.durability <= 0) this.shatter(body, meta, hit.x, hit.y, hit.severity)
      else {
        sfx.crack(meta.material, clamp(hit.severity / 8, 0.3, 1))
        this.burstSparks(hit.x, hit.y, 8, 2.4)
        if (now - this.lastHaptic > 120) {
          haptic('crack')
          this.lastHaptic = now
        }
      }
      return
    }
    if (hit.severity > 1.05) {
      sfx.clink(meta.material, clamp(hit.severity / 6, 0.2, 0.8))
      if (hit.severity > 1.7) this.burstSparks(hit.x, hit.y, 5, 1.6)
    }
  }

  private addCracks(body: Matter.Body, meta: Meta, x: number, y: number) {
    const local = this.toLocal(body, x, y)
    const rays = 2 + Math.floor(Math.random() * 2)
    for (let r = 0; r < rays; r++) {
      const angle = Math.random() * Math.PI * 2
      const length = 8 + Math.random() * meta.w * 0.45
      const pts = [{ ...local }]
      let px = local.x
      let py = local.y
      const steps = 4
      for (let i = 1; i <= steps; i++) {
        const jitter = (Math.random() - 0.5) * 7
        px += Math.cos(angle) * (length / steps) + Math.cos(angle + 1.6) * jitter * 0.25
        py += Math.sin(angle) * (length / steps) + Math.sin(angle + 1.6) * jitter * 0.25
        pts.push({ x: px, y: py })
      }
      meta.cracks.push(pts)
    }
    if (meta.cracks.length > 7) meta.cracks.splice(0, meta.cracks.length - 7)
  }

  private toLocal(body: Matter.Body, x: number, y: number) {
    const dx = x - body.position.x
    const dy = y - body.position.y
    const cos = Math.cos(body.angle)
    const sin = Math.sin(body.angle)
    return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos }
  }

  private shatter(body: Matter.Body, meta: Meta, x: number, y: number, severity: number) {
    if (meta.shattered) return
    meta.shattered = true
    const count = meta.shardMin + Math.floor(Math.random() * (meta.shardMax - meta.shardMin + 1))
    const origin = { x: body.position.x, y: body.position.y }
    const base = Body.getVelocity(body)
    let made = 0
    for (let i = 0; i < count; i++) {
      if (this.shards.length >= 190) break
      const angle = Math.random() * Math.PI * 2
      const dist = Math.random() * Math.max(meta.w, meta.h) * 0.22
      const radius = count > 110 ? 2.2 + Math.random() * 2.3 : 2.8 + Math.random() * 3.2
      const shard = Bodies.polygon(
        origin.x + Math.cos(angle) * dist,
        origin.y + Math.sin(angle) * dist,
        Math.random() < 0.5 ? 3 : 4,
        radius,
        {
          friction: 0.74,
          frictionStatic: 0.35,
          frictionAir: 0.028,
          restitution: meta.shardRestitution,
          density: 0.0011,
          slop: 0.12,
          label: 'shard',
        },
      )
      shard.sleepThreshold = 20
      const speed = 1.5 + Math.random() * 3.1
      Body.setVelocity(shard, {
        x: base.x * 0.42 + Math.cos(angle) * speed,
        y: base.y * 0.42 + Math.sin(angle) * speed - 0.7,
      })
      Body.setAngularVelocity(shard, (Math.random() - 0.5) * 0.45)
      const color = meta.colors[Math.floor(Math.random() * meta.colors.length)] ?? '#FFFFFF'
      this.shardColors.set(shard.id, color)
      this.shards.push(shard)
      Composite.add(this.engine.world, shard)
      made += 1
    }
    const chunkTarget =
      meta.material === 'ceramic' ? 42 + Math.floor(Math.random() * 18) : meta.material === 'crystal' ? 28 : 12
    let chunks = 0
    for (let i = 0; i < chunkTarget; i++) {
      if (this.bits.length > 280) break
      const angle = Math.random() * Math.PI * 2
      const dist = Math.random() * Math.max(meta.w, meta.h) * 0.3
      const color = meta.colors[Math.floor(Math.random() * meta.colors.length)] ?? '#FFFFFF'
      this.bits.push({
        x: origin.x + Math.cos(angle) * dist,
        y: origin.y + Math.sin(angle) * dist,
        vx: base.x * 0.3 + Math.cos(angle) * (1.2 + Math.random() * 3.4),
        vy: base.y * 0.3 + Math.sin(angle) * (1.2 + Math.random() * 3.4) - 1,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.35,
        life: 1,
        color,
        chunk: true,
        poly: this.jagged(2.2 + Math.random() * 4.5),
        settled: false,
      })
      chunks += 1
    }
    for (let i = 0; i < 28; i++) {
      const angle = Math.random() * Math.PI * 2
      this.bits.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * (Math.random() * 2.2),
        vy: Math.sin(angle) * (Math.random() * 2.2) - 0.6,
        rot: 0,
        vr: 0,
        life: 1,
        color: meta.colors[0] ?? '#FFFFFF',
        chunk: false,
        poly: this.jagged(1.2 + Math.random() * 1.6),
        settled: false,
      })
    }
    this.run.shards += made + chunks
    this.run.shattered += 1
    this.run.broke = true
    this.run.step = Math.max(this.run.step, meta.lastStep)
    this.removeBody(body)
    sfx.shatter(meta.material, clamp(severity / 8, 0.45, 1))
    this.burstSparks(x, y, meta.material === 'ceramic' ? 18 : 12, 4)
    const now = performance.now()
    const big = meta.material === 'ceramic' || meta.material === 'crystal' || made + chunks > 80
    if (big || this.run.shattered === 1 || now - this.lastHaptic > 150) {
      haptic(meta.material === 'ceramic' ? 'heavy' : 'shatter')
      this.lastHaptic = now
    }
    const stop = big ? 64 : 40
    const cooled = now - this.lastStop < 180 ? Math.min(stop, 16) : stop
    this.hitStopUntil = now + (this.reduce ? cooled * 0.35 : cooled)
    this.lastStop = now
    this.shake = Math.max(this.shake, (big ? 12 : 6) * (this.reduce ? 0.3 : 1))
    this.flash = Math.max(this.flash, big ? 0.42 : 0.22)
    if (!this.pop || this.pop.age > 680) {
      if (this.run.shattered === 1 || big) this.pop = { text: '와장창!', age: 0 }
    }
  }

  private jagged(radius: number) {
    const sides = 3 + Math.floor(Math.random() * 2)
    const poly: { x: number; y: number }[] = []
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2
      const mag = radius * (0.55 + Math.random() * 0.6)
      poly.push({ x: Math.cos(angle) * mag, y: Math.sin(angle) * mag })
    }
    return poly
  }

  private burstSparks(x: number, y: number, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 0.8 + Math.random() * power
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 90 + Math.random() * 90,
        max: 180,
      })
    }
  }

  private removeBody(body: Matter.Body) {
    const ropes = Composite.allConstraints(this.engine.world)
    for (const rope of ropes) {
      if (rope.bodyA === body || rope.bodyB === body) Composite.remove(this.engine.world, rope)
    }
    if (this.targetRope && (this.targetRope.bodyA === body || this.targetRope.bodyB === body)) this.targetRope = null
    if (this.ballRope && (this.ballRope.bodyA === body || this.ballRope.bodyB === body)) this.ballRope = null
    Composite.remove(this.engine.world, body)
    this.props = this.props.filter((item) => item !== body)
    this.metas.delete(body.id)
    if (this.target === body) this.target = null
  }

  private updateBits(dt: number) {
    const frames = dt / STEP_MS
    const gravity = GRAVITY_FRAME * frames
    for (const bit of this.bits) {
      if (bit.settled) continue
      bit.vy += gravity
      bit.vx *= 0.992
      bit.x += bit.vx * frames
      bit.y += bit.vy * frames
      bit.rot += bit.vr * frames
      const ground = this.ground(bit.x)
      if (bit.y > ground - 2 && bit.vy > 0) {
        bit.y = ground - 2
        bit.vy *= -0.28
        bit.vx *= 0.7
        if (Math.abs(bit.vy) < 0.55) {
          bit.vy = 0
          if (bit.chunk) bit.settled = true
        }
      }
      if (bit.x < 18) {
        bit.x = 18
        bit.vx = Math.abs(bit.vx) * 0.4
      } else if (bit.x > WORLD_W - 18) {
        bit.x = WORLD_W - 18
        bit.vx = -Math.abs(bit.vx) * 0.4
      }
      if (!bit.chunk) bit.life -= dt / 680
    }
    this.bits = this.bits.filter((bit) => bit.chunk || bit.life > 0)
    for (const spark of this.sparks) {
      spark.vy += gravity * 0.4
      spark.x += spark.vx * frames
      spark.y += spark.vy * frames
      spark.life -= dt
    }
    this.sparks = this.sparks.filter((spark) => spark.life > 0)
  }

  private ground(x: number) {
    if (this.mode === 'stairs' && this.layout) return surfaceY(this.layout, x)
    return FLOOR_Y
  }

  private pruneShards() {
    this.shards = this.shards.filter((shard) => {
      if (shard.position.y < WORLD_H + 50) return true
      Composite.remove(this.engine.world, shard)
      this.shardColors.delete(shard.id)
      return false
    })
  }

  private checkSettle() {
    if (!this.run.running || this.run.settled) return
    if (this.pour.length) return
    const age = performance.now() - this.run.launchedAt
    if (age < 700) return
    let moving = false
    let rushing = false
    const bodies = [...this.props, ...this.shards]
    if (this.ball) bodies.push(this.ball)
    for (const body of bodies) {
      if (body.isSleeping) continue
      if (body.speed > 0.7) moving = true
      if (body.speed > 2.4) rushing = true
    }
    for (const bit of this.bits) {
      if (bit.chunk && !bit.settled && (Math.abs(bit.vx) > 0.8 || Math.abs(bit.vy) > 0.8)) moving = true
    }
    const timeout = this.selectionId === 'avalanche' ? 11000 : 8000
    const early = this.run.broke && age > 2300 && !rushing
    if ((age > 900 && !moving) || early || age > timeout) this.finish()
  }

  private finish() {
    if (this.run.settled || this.dead) return
    this.run.settled = true
    this.run.running = false
    const def = objectById(this.selectionId)
    const result: RunResult = {
      mode: this.mode,
      objectId: this.selectionId,
      name: def.name,
      shards: this.run.shards,
      shattered: this.run.shattered,
      step: this.run.step,
    }
    this.emit()
    this.hooks.onSettled(result)
  }

  private emit() {
    const stats: LiveStats = {
      line: liveLine(this.mode, this.selectionId, this.run.step, this.run.shards, this.run.shattered, this.run.broke),
      shards: this.run.shards,
      step: this.run.step,
      shattered: this.run.shattered,
      running: this.run.running,
      broke: this.run.broke,
    }
    const prev = this.lastStats
    if (
      prev &&
      prev.line === stats.line &&
      prev.shards === stats.shards &&
      prev.step === stats.step &&
      prev.shattered === stats.shattered &&
      prev.running === stats.running &&
      prev.broke === stats.broke
    ) {
      return
    }
    this.lastStats = stats
    this.hooks.onStats(stats)
  }

  private render() {
    const ctx = this.ctx
    const scaleX = this.canvas.width / WORLD_W
    const scaleY = this.canvas.height / WORLD_H
    const jx = (Math.random() - 0.5) * this.shake
    const jy = (Math.random() - 0.5) * this.shake
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(scaleX, 0, 0, scaleY, jx * scaleX, jy * scaleY)
    drawSceneBackdrop(ctx, this.stage, this.mode === 'wrecking')
    if (this.decor) drawWindows(ctx, this.decor)
    if (this.mode === 'stairs' && this.stage && this.layout && this.decor) drawStairs(ctx, this.stage, this.layout, this.decor)
    else drawRoom(ctx)

    for (const body of this.props) {
      const meta = this.metas.get(body.id)
      if (!meta) continue
      drawShadow(ctx, body.position.x, this.ground(body.position.x), meta.w * 0.42, this.ground(body.position.x) - body.position.y)
    }
    if (this.ball) {
      drawShadow(ctx, this.ball.position.x, this.ground(this.ball.position.x), 22, this.ground(this.ball.position.x) - this.ball.position.y)
    }
    for (const shard of this.shards) {
      drawShard(ctx, { verts: shard.vertices, color: this.shardColors.get(shard.id) ?? '#F4F7FA' })
    }
    const bitDraw: BitDraw[] = this.bits.map((bit) => ({
      x: bit.x,
      y: bit.y,
      rot: bit.rot,
      color: bit.color,
      poly: bit.poly,
      alpha: bit.chunk ? 1 : Math.max(0, bit.life),
      chunk: bit.chunk,
    }))
    drawBits(ctx, bitDraw)
    this.drawRopes(ctx)
    for (const body of this.props) {
      const meta = this.metas.get(body.id)
      if (!meta) continue
      drawProp(ctx, body.position.x, body.position.y, body.angle, meta.kind, meta.w, meta.h, meta.cracks)
    }
    if (this.ball) drawBall(ctx, this.ball.position.x, this.ball.position.y, this.ball.angle, 30)
    drawSparks(
      ctx,
      this.sparks.map((spark) => ({ ...spark, alpha: Math.max(0, spark.life / spark.max) })),
    )
    if (this.selectionId === 'avalanche' && this.mode === 'stairs' && !this.run.running && this.props[0]) {
      const body = this.props[0]
      const meta = this.metas.get(body.id)
      if (meta) drawBadge(ctx, body.position.x, body.position.y - meta.h / 2 - 18, '×25')
    }
    if (this.aim) {
      const gesture = this.gesture(this.aim)
      if (gesture && gesture.power > 0.03) {
        let x = this.aim.body.position.x
        let y = this.aim.body.position.y
        let vx = gesture.vx
        let vy = gesture.vy
        const dots: { x: number; y: number }[] = []
        for (let i = 0; i < 9; i++) {
          for (let k = 0; k < 3; k++) {
            vy += GRAVITY_FRAME
            x += vx
            y += vy
          }
          dots.push({ x, y })
          if (y > FLOOR_Y) break
        }
        drawAim(ctx, {
          x: this.aim.body.position.x,
          y: this.aim.body.position.y,
          dirx: gesture.vx === 0 && gesture.vy === 0 ? 1 : gesture.vx / (Math.hypot(gesture.vx, gesture.vy) || 1),
          diry: gesture.vx === 0 && gesture.vy === 0 ? 0 : gesture.vy / (Math.hypot(gesture.vx, gesture.vy) || 1),
          power: gesture.power,
          dots,
        })
      }
    } else if (this.showHint && !this.run.running) {
      const anchor = this.mode === 'wrecking' && this.ball ? this.ball : this.props[0]
      if (anchor) {
        const meta = this.metas.get(anchor.id)
        const radius = meta ? Math.max(meta.w, meta.h) * 0.62 : 46
        drawGrabRing(ctx, anchor.position.x, anchor.position.y, radius, this.time)
        drawHint(ctx, anchor.position.x, anchor.position.y - (meta ? meta.h * 0.2 : 10))
      }
    }
    if (this.pop && this.pop.age < 820) drawPop(ctx, this.pop.text, this.pop.age)
    drawFlash(ctx, this.flash)
  }

  private drawRopes(ctx: CanvasRenderingContext2D) {
    if (this.target && this.targetRope?.pointA && this.targetRope.pointB) {
      const point = this.worldPoint(this.target, this.targetRope.pointB)
      drawChain(ctx, this.targetRope.pointA.x, this.targetRope.pointA.y, point.x, point.y)
    }
    if (this.ball && this.ballRope?.pointA) {
      drawChain(ctx, this.ballRope.pointA.x, this.ballRope.pointA.y, this.ball.position.x, this.ball.position.y - 24)
    }
  }

  private worldPoint(body: Matter.Body, local: { x: number; y: number }) {
    const cos = Math.cos(body.angle)
    const sin = Math.sin(body.angle)
    return {
      x: body.position.x + local.x * cos - local.y * sin,
      y: body.position.y + local.x * sin + local.y * cos,
    }
  }
}
