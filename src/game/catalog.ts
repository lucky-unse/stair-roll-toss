import type { DrawKind, Material, Mode } from './types'

export interface Breakable {
  id: string
  name: string
  questName: string
  short: string
  draw: DrawKind
  w: number
  h: number
  chamfer: number
  density: number
  restitution: number
  friction: number
  frictionAir: number
  durability: number
  crack: number
  burst: number
  shardMin: number
  shardMax: number
  shardRestitution: number
  colors: string[]
  material: Material
  /** Rewarded-ad instant unlock while the quest ladder still has it locked. */
  ad: boolean
  defaultMode?: Mode
  avalanche?: boolean
}

export interface StageDef {
  id: 'concrete' | 'marble' | 'steep'
  name: string
  ad: boolean
  steps: number
  x0: number
  x1: number
  y0: number
  friction: number
  frictionStatic: number
  skyTop: string
  skyBottom: string
  mass: string
  tread: string
  riser: string
  edge: string
  speck: string
  accent: string
}

export const OBJECTS: Breakable[] = [
  {
    id: 'small-bottle',
    name: '작은 유리병',
    questName: '작은 유리병',
    short: '작은 병',
    draw: 'small',
    w: 22,
    h: 50,
    chamfer: 5,
    density: 0.0013,
    restitution: 0.42,
    friction: 0.22,
    frictionAir: 0.012,
    durability: 8,
    crack: 1.55,
    burst: 7.2,
    shardMin: 42,
    shardMax: 62,
    shardRestitution: 0.4,
    colors: ['#E7FFF1', '#9BE7C2', '#6FCF97', '#D5F5E3'],
    material: 'glass',
    ad: false,
  },
  {
    id: 'green-bottle',
    name: '초록 유리병',
    questName: '초록 유리병',
    short: '초록 병',
    draw: 'green',
    w: 28,
    h: 68,
    chamfer: 6,
    density: 0.0015,
    restitution: 0.4,
    friction: 0.24,
    frictionAir: 0.012,
    durability: 10,
    crack: 1.7,
    burst: 8,
    shardMin: 48,
    shardMax: 74,
    shardRestitution: 0.38,
    colors: ['#B6F0C8', '#3DDC84', '#1E9E55', '#146C3A'],
    material: 'glass',
    ad: false,
  },
  {
    id: 'soda-bottle',
    name: '투명 탄산병',
    questName: '투명 탄산병',
    short: '탄산병',
    draw: 'clear',
    w: 26,
    h: 74,
    chamfer: 6,
    density: 0.0012,
    restitution: 0.46,
    friction: 0.18,
    frictionAir: 0.011,
    durability: 9,
    crack: 1.6,
    burst: 7.6,
    shardMin: 50,
    shardMax: 78,
    shardRestitution: 0.46,
    colors: ['#F4FBFF', '#D7F1FF', '#9FD4F5', '#E8F7FF'],
    material: 'glass',
    ad: false,
  },
  {
    id: 'glass-mug',
    name: '유리 머그컵',
    questName: '유리 머그컵',
    short: '머그컵',
    draw: 'mug',
    w: 40,
    h: 36,
    chamfer: 8,
    density: 0.0022,
    restitution: 0.28,
    friction: 0.34,
    frictionAir: 0.014,
    durability: 14,
    crack: 2.05,
    burst: 9.2,
    shardMin: 44,
    shardMax: 68,
    shardRestitution: 0.3,
    colors: ['#F7FCFF', '#D5EAF8', '#8EBFDC', '#FFFFFF'],
    material: 'glass',
    ad: false,
  },
  {
    id: 'clay-pot',
    name: '테라코타 화분',
    questName: '테라코타 화분',
    short: '화분',
    draw: 'pot',
    w: 52,
    h: 42,
    chamfer: 3,
    density: 0.0024,
    restitution: 0.1,
    friction: 0.5,
    frictionAir: 0.016,
    durability: 16,
    crack: 2.15,
    burst: 10,
    shardMin: 90,
    shardMax: 120,
    shardRestitution: 0.08,
    colors: ['#F0A57A', '#D4653C', '#A34728', '#7A3018'],
    material: 'clay',
    ad: false,
  },
  {
    id: 'porcelain-vase',
    name: '대형 도자기 화병',
    questName: '대형 도자기 화병',
    short: '화병',
    draw: 'vase',
    w: 40,
    h: 96,
    chamfer: 8,
    density: 0.002,
    restitution: 0.2,
    friction: 0.3,
    frictionAir: 0.012,
    durability: 18,
    crack: 2.1,
    burst: 10.4,
    shardMin: 104,
    shardMax: 140,
    shardRestitution: 0.18,
    colors: ['#F7FBFF', '#E7EEF5', '#2E5F93', '#173E68'],
    material: 'ceramic',
    ad: true,
  },
  {
    id: 'ceramic-toilet',
    name: '도자기 변기',
    questName: '매달린 도자기 변기',
    short: '변기',
    draw: 'toilet',
    w: 92,
    h: 108,
    chamfer: 8,
    density: 0.0042,
    restitution: 0.08,
    friction: 0.55,
    frictionAir: 0.008,
    durability: 32,
    crack: 2.45,
    burst: 11.2,
    shardMin: 150,
    shardMax: 170,
    shardRestitution: 0.12,
    colors: ['#FFFFFF', '#F4F7FA', '#E3E8EE', '#C5CED8'],
    material: 'ceramic',
    ad: true,
    defaultMode: 'wrecking',
  },
  {
    id: 'chandelier',
    name: '크리스탈 샹들리에',
    questName: '크리스탈 샹들리에',
    short: '샹들리에',
    draw: 'chandelier',
    w: 118,
    h: 58,
    chamfer: 6,
    density: 0.0015,
    restitution: 0.36,
    friction: 0.18,
    frictionAir: 0.014,
    durability: 12,
    crack: 1.4,
    burst: 6.2,
    shardMin: 150,
    shardMax: 170,
    shardRestitution: 0.5,
    colors: ['#FFFFFF', '#E5F6FF', '#B9E4FF', '#E7D7A1'],
    material: 'crystal',
    ad: true,
    defaultMode: 'wrecking',
  },
  {
    id: 'avalanche',
    name: '유리병 25개 쏟기',
    questName: '유리병 25개 대폭발',
    short: '25개',
    draw: 'small',
    w: 22,
    h: 50,
    chamfer: 5,
    density: 0.0013,
    restitution: 0.42,
    friction: 0.2,
    frictionAir: 0.012,
    durability: 5,
    crack: 1.3,
    burst: 4.8,
    shardMin: 16,
    shardMax: 24,
    shardRestitution: 0.36,
    colors: ['#E7FFF1', '#B6F0C8', '#D7F1FF', '#9FD4F5'],
    material: 'glass',
    ad: true,
    defaultMode: 'stairs',
    avalanche: true,
  },
]

export const STAGES: StageDef[] = [
  {
    id: 'concrete',
    name: '콘크리트 계단',
    ad: false,
    steps: 7,
    x0: 126,
    x1: 342,
    y0: 200,
    friction: 0.55,
    frictionStatic: 0.05,
    skyTop: '#F7F9FB',
    skyBottom: '#E7EDF3',
    mass: '#D5DCE4',
    tread: '#EEF2F6',
    riser: '#C3CCD6',
    edge: '#FFFFFF',
    speck: '#B7C0CB',
    accent: '#8B95A1',
  },
  {
    id: 'marble',
    name: '대리석 계단',
    ad: false,
    steps: 8,
    x0: 116,
    x1: 344,
    y0: 214,
    friction: 0.04,
    frictionStatic: 0.02,
    skyTop: '#FBF9F6',
    skyBottom: '#F3EFE8',
    mass: '#E7E1D8',
    tread: '#FBF9F6',
    riser: '#D9D2C8',
    edge: '#FFFFFF',
    speck: '#C9C2B8',
    accent: '#B7A898',
  },
  {
    id: 'steep',
    name: '초고층 급경사',
    ad: true,
    steps: 12,
    x0: 176,
    x1: 308,
    y0: 156,
    friction: 0.42,
    frictionStatic: 0.05,
    skyTop: '#F4F9FF',
    skyBottom: '#E4EEF8',
    mass: '#D7E2EF',
    tread: '#F5F9FC',
    riser: '#C5D3E4',
    edge: '#FFFFFF',
    speck: '#A9BDD2',
    accent: '#3182F6',
  },
]

const byId = new Map(OBJECTS.map((item) => [item.id, item]))

export function objectById(id: string): Breakable {
  const found = byId.get(id)
  if (!found) throw new Error(`Unknown object ${id}`)
  return found
}

export function stageById(id: string): StageDef {
  const found = STAGES.find((stage) => stage.id === id)
  if (!found) throw new Error(`Unknown stage ${id}`)
  return found
}
