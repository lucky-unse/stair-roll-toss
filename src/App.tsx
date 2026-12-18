import { useEffect, useRef, useState } from 'react'
import { OBJECTS, STAGES, objectById } from './game/catalog'
import { SmashEngine, type EngineOptions } from './game/engine'
import { detail, headline, shareText } from './game/format'
import {
  applyRun,
  currentQuest,
  isObjectUnlocked,
  isStageUnlocked,
  modeFor,
  questCaption,
  unlockObject,
  unlockStage,
} from './game/quests'
import { loadSave, writeSave, type SaveData } from './game/storage'
import type { LiveStats, Mode, RunResult } from './game/types'
import { showRewardedAd } from './toss/adBridge'
import { ObjectIcon } from './ui/icons'

interface Notice {
  text: string
  tone: 'good' | 'info'
}

interface AdSession {
  kind: 'object' | 'stage'
  id: string
  title: string
  phase: 'confirm' | 'playing' | 'done' | 'failed'
  progress: number
  message?: string
}

const idleStats: LiveStats = {
  line: '파편 0조각',
  shards: 0,
  step: 0,
  shattered: 0,
  running: false,
  broke: false,
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<SmashEngine | null>(null)
  const saveRef = useRef<SaveData>(loadSave())
  const [save, setSave] = useState<SaveData>(() => saveRef.current)
  const [objectId, setObjectId] = useState(() => currentQuest(saveRef.current)?.objectId ?? 'small-bottle')
  const [mode, setMode] = useState<Mode>(() => modeFor(currentQuest(saveRef.current)?.objectId ?? 'small-bottle', 'stairs'))
  const [stageId, setStageId] = useState('concrete')
  const [live, setLive] = useState<LiveStats>(idleStats)
  const [result, setResult] = useState<RunResult | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [ad, setAd] = useState<AdSession | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const noticeTimer = useRef(0)
  const adToken = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const sceneReady = useRef(false)

  saveRef.current = save

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const options: EngineOptions = {
      mode,
      objectId,
      stageId,
      muted: saveRef.current.muted,
      showHint: !saveRef.current.hintShown,
    }
    const engine = new SmashEngine(canvas, options, {
      onStats: (stats) => setLive(stats),
      onThrow: () => {
        setSave((prev) => (prev.hintShown ? prev : { ...prev, hintShown: true }))
        setLive((prev) => ({ ...prev, running: true }))
      },
      onSettled: (next) => {
        if (next.shattered <= 0) {
          showNotice('아직 멀쩡해요. 더 세게 밀어보세요', 'info')
          return
        }
        const applied = applyRun(saveRef.current, next)
        saveRef.current = applied.save
        setSave(applied.save)
        setResult(next)
        if (applied.banner) showNotice(applied.banner, 'good')
        else if (applied.note) showNotice(applied.note, 'info')
      },
    })
    engineRef.current = engine
    return () => {
      engine.destroy()
      engineRef.current = null
    }
    // The scene effect below pushes later selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!sceneReady.current) {
      sceneReady.current = true
      return
    }
    engineRef.current?.setScene({ mode, objectId, stageId })
  }, [mode, objectId, stageId])

  useEffect(() => {
    engineRef.current?.setMuted(save.muted)
    engineRef.current?.setHint(!save.hintShown)
  }, [save.muted, save.hintShown])

  useEffect(() => {
    writeSave(save)
  }, [save])

  useEffect(() => {
    const node = document.querySelector(`[data-testid="object-${objectId}"]`)
    node?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [objectId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (event.code === 'Space') {
        event.preventDefault()
        engineRef.current?.launchButton()
      } else if (event.key === 'r' || event.key === 'R') {
        engineRef.current?.resetReady()
      } else if (event.key === 'm' || event.key === 'M') {
        setSave((prev) => ({ ...prev, muted: !prev.muted }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function showNotice(text: string, tone: Notice['tone']) {
    setNotice({ text, tone })
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2600)
  }

  function chooseObject(id: string) {
    const item = objectById(id)
    if (!isObjectUnlocked(save, id)) {
      if (item.ad) openAd('object', id, item.name)
      else showNotice('이전 퀘스트를 깨면 열려요', 'info')
      return
    }
    setObjectId(id)
    if (item.defaultMode) setMode(item.defaultMode)
  }

  function chooseStage(id: string) {
    const stage = STAGES.find((item) => item.id === id)
    if (!stage) return
    if (!isStageUnlocked(save, id, stage.ad)) {
      openAd('stage', id, stage.name)
      return
    }
    setStageId(id)
  }

  function chooseMode(next: Mode) {
    if (next === 'wrecking' && objectId === 'avalanche') setObjectId('small-bottle')
    setMode(next)
  }

  function openAd(kind: 'object' | 'stage', id: string, title: string) {
    abortRef.current?.abort()
    adToken.current += 1
    setAd({ kind, id, title, phase: 'confirm', progress: 0 })
  }

  function closeAd() {
    adToken.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setAd(null)
  }

  async function playAd() {
    if (!ad || ad.phase === 'playing') return
    const token = ++adToken.current
    const controller = new AbortController()
    abortRef.current = controller
    setAd((prev) => (prev ? { ...prev, phase: 'playing', progress: 0, message: undefined } : prev))
    const outcome = await showRewardedAd({
      placementId: `ait.reward.${ad.kind}.${ad.id}`,
      signal: controller.signal,
      onProgress: (progress) => {
        if (token !== adToken.current) return
        setAd((prev) => (prev && prev.phase === 'playing' ? { ...prev, progress } : prev))
      },
    })
    if (token !== adToken.current) return
    if (outcome.status === 'rewarded') {
      if (ad.kind === 'object') {
        setSave((prev) => unlockObject(prev, ad.id))
        setObjectId(ad.id)
        const item = objectById(ad.id)
        if (item.defaultMode) setMode(item.defaultMode)
      } else {
        setSave((prev) => unlockStage(prev, ad.id))
        setStageId(ad.id)
        setMode('stairs')
      }
      setAd((prev) => (prev ? { ...prev, phase: 'done', progress: 1 } : prev))
      window.setTimeout(() => {
        if (token === adToken.current) setAd(null)
      }, 700)
      return
    }
    if (outcome.status === 'failed') {
      setAd((prev) => (prev ? { ...prev, phase: 'failed', message: outcome.message } : prev))
      return
    }
    setAd((prev) =>
      prev ? { ...prev, phase: 'confirm', progress: 0, message: '광고를 끝까지 보면 열려요.' } : prev,
    )
  }

  async function copyResult() {
    if (!result) return
    const text = shareText(result)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
      showNotice('직접 텍스트를 복사해 주세요', 'info')
    }
  }

  async function shareResult() {
    if (!result) return
    const text = shareText(result)
    if (navigator.share) {
      try {
        await navigator.share({ title: '와장창!', text })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    await copyResult()
  }

  const caption = questCaption(save, (id) => objectById(id).questName)
  const shareBody = result ? shareText(result) : ''

  return (
    <div className="shell">
      <main className="phone">
        <header className="top">
          <div>
            <h1>와장창!</h1>
            <p>누적 {save.totalSmashed}개 완파</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            data-testid="mute"
            aria-label={save.muted ? '소리 켜기' : '소리 끄기'}
            aria-pressed={save.muted}
            onClick={() => setSave((prev) => ({ ...prev, muted: !prev.muted }))}
          >
            {save.muted ? <SpeakerOff /> : <SpeakerOn />}
          </button>
        </header>

        <div className="quest" data-testid="quest-bar">
          <p>{caption.text}</p>
          <div className="track" aria-hidden="true">
            <span style={{ width: `${caption.ratio * 100}%` }} />
          </div>
        </div>
        {notice && (
          <div className={`notice ${notice.tone}`} role="status">
            {notice.text}
          </div>
        )}

        <div className="tabs" role="tablist" aria-label="놀이 방식">
          <button type="button" role="tab" aria-selected={mode === 'stairs'} data-testid="mode-stairs" onClick={() => chooseMode('stairs')}>
            계단 굴리기
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'wrecking'}
            data-testid="mode-wrecking"
            onClick={() => chooseMode('wrecking')}
          >
            쇠구슬 쾅!
          </button>
        </div>

        <div className="stage">
          <canvas ref={canvasRef} data-testid="canvas" />
        </div>

        <p className="status" data-testid="status">
          {live.line}
        </p>

        <div className="scroller" data-testid="objects">
          {OBJECTS.map((item) => {
            const unlocked = isObjectUnlocked(save, item.id)
            const adLocked = !unlocked && item.ad
            const questLocked = !unlocked && !item.ad
            return (
              <button
                key={item.id}
                type="button"
                className={objectId === item.id ? 'chip on' : 'chip'}
                data-testid={`object-${item.id}`}
                aria-pressed={objectId === item.id}
                aria-label={item.name}
                onClick={() => chooseObject(item.id)}
              >
                <ObjectIcon kind={item.draw} />
                <span>{item.short}</span>
                {adLocked && <em>광고 보고 열기</em>}
                {questLocked && <em className="lock">잠김</em>}
              </button>
            )
          })}
        </div>

        {mode === 'stairs' && (
          <div className="stages" role="tablist" aria-label="계단">
            {STAGES.map((stage) => {
              const unlocked = isStageUnlocked(save, stage.id, stage.ad)
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  className={stageId === stage.id ? 'stage-btn on' : 'stage-btn'}
                  aria-selected={stageId === stage.id}
                  data-testid={`stage-${stage.id}`}
                  onClick={() => chooseStage(stage.id)}
                >
                  {stage.name}
                  {!unlocked && <small>광고 보고 열기</small>}
                </button>
              )
            })}
          </div>
        )}

        <button type="button" className="primary" data-testid="roll-button" onClick={() => engineRef.current?.launchButton()}>
          {mode === 'wrecking' ? '쇠구슬 발사!' : '굴리기!'}
        </button>
        {result && (
          <div className="row">
            <button type="button" className="ghost" data-testid="reset-button" onClick={() => engineRef.current?.resetReady()}>
              다시 굴리기
            </button>
            <button
              type="button"
              className="ghost"
              data-testid="share-button"
              onClick={() => {
                setCopied(false)
                setShareOpen(true)
              }}
            >
              결과 공유
            </button>
          </div>
        )}

        <div className="ad-slot" data-testid="banner" aria-label="광고 영역">
          <span>AD</span>
          <span>광고</span>
        </div>

        {ad && (
          <div className="overlay" role="presentation">
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ad-title">
              <p className="eyebrow">보상형 광고</p>
              <h2 id="ad-title">{ad.phase === 'done' ? '해금됐어요!' : ad.title}</h2>
              {ad.phase === 'confirm' && <p className="sheet-copy">광고를 보면 바로 이 물건을 굴릴 수 있어요.</p>}
              {ad.phase === 'playing' && <p className="sheet-copy">광고 시청 중</p>}
              {ad.phase === 'failed' && <p className="sheet-copy warn">{ad.message}</p>}
              {ad.message && ad.phase === 'confirm' && <p className="sheet-copy warn">{ad.message}</p>}
              {(ad.phase === 'playing' || ad.phase === 'done') && (
                <div className="track fat" aria-hidden="true">
                  <span style={{ width: `${ad.progress * 100}%` }} />
                </div>
              )}
              <div className="sheet-actions">
                {ad.phase === 'confirm' && (
                  <button type="button" className="primary" onClick={() => void playAd()}>
                    광고 보고 바로 해금
                  </button>
                )}
                {ad.phase === 'failed' && (
                  <button type="button" className="primary" onClick={closeAd}>
                    확인
                  </button>
                )}
                {ad.phase !== 'done' && (
                  <button type="button" className="text-btn" onClick={closeAd}>
                    닫기
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {shareOpen && result && (
          <div className="overlay" role="presentation">
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="share-title">
              <p className="eyebrow">결과</p>
              <h2 id="share-title">{headline(result)}</h2>
              <p className="sheet-copy">{detail(result)}</p>
              <p className="total">누적 파편 {save.totalShards.toLocaleString('ko-KR')}조각</p>
              <textarea readOnly value={shareBody} aria-label="공유 문구" />
              <div className="sheet-actions">
                <button type="button" className="ghost" onClick={() => void copyResult()}>
                  {copied ? '복사했어요' : '클립보드에 복사'}
                </button>
                <button type="button" className="primary" onClick={() => void shareResult()}>
                  공유하기
                </button>
                <button type="button" className="text-btn" onClick={() => setShareOpen(false)}>
                  닫기
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function SpeakerOn() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      <path d="M16 9a4 4 0 0 1 0 6M18.5 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function SpeakerOff() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      <path d="M16 10l5 5M21 10l-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
