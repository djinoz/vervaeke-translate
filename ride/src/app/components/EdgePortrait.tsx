import { useEffect, useState, type CSSProperties } from 'react'

import portraitUrl from '../../assets/vervaeke-edge-portrait.jpg'

interface PortraitPosition {
  left: number
  top: number
  mode: 'right' | 'left' | 'top' | 'top-left'
}

const DISPLAY_MS = 2_500
const PORTRAIT_WIDTH = 96
const PORTRAIT_INSET = 18

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function delayRangeForCycle(cycle: number): [number, number] {
  // Start playful, then settle into the quieter 5–15 second rhythm.
  const minSeconds = Math.min(5, 2 + cycle)
  const maxSeconds = Math.min(15, 4 + cycle * 3)
  return [minSeconds * 1_000, maxSeconds * 1_000]
}

function choosePosition(): PortraitPosition {
  const viewportWidth = document.documentElement.clientWidth
  const viewportHeight = document.documentElement.clientHeight
  const boxes = Array.from(
    document.querySelectorAll<HTMLElement>('.app-shell .app-header, .app-shell .translate-card'),
  ).filter((box) => {
    const rect = box.getBoundingClientRect()
    return rect.height > 0 && rect.bottom > 0 && rect.top < viewportHeight
  })
  const box = boxes[Math.floor(Math.random() * boxes.length)]
  if (!box) return { left: viewportWidth - PORTRAIT_WIDTH, top: Math.max(0, viewportHeight / 2 - PORTRAIT_WIDTH / 2), mode: 'right' }

  const rect = box.getBoundingClientRect()
  const mode = (['right', 'left', 'top', 'top-left'] as const)[Math.floor(Math.random() * 4)]
  const inset = PORTRAIT_INSET
  const left = mode === 'right'
    ? rect.right - PORTRAIT_WIDTH
    : mode === 'left' || mode === 'top-left'
      ? rect.left
      : rect.left + randomBetween(0.15, 0.72) * Math.max(0, rect.width - PORTRAIT_WIDTH)
  const top = mode === 'top' || mode === 'top-left'
    ? rect.top
    : rect.top + randomBetween(0.15, 0.72) * Math.max(0, rect.height - PORTRAIT_WIDTH)

  return {
    left: Math.max(-PORTRAIT_WIDTH, Math.min(viewportWidth - inset, left)),
    top: Math.max(-PORTRAIT_WIDTH, Math.min(viewportHeight - inset, top)),
    mode,
  }
}

export default function EdgePortrait() {
  const [position, setPosition] = useState<PortraitPosition>({ left: 0, top: 0, mode: 'top' })
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let delayTimer: number | undefined
    let hideTimer: number | undefined
    let cancelled = false
    let cycle = 0

    const schedule = () => {
      const [minDelayMs, maxDelayMs] = delayRangeForCycle(cycle)
      delayTimer = window.setTimeout(() => {
        if (cancelled) return
        cycle += 1
        setPosition(choosePosition())
        setVisible(true)
        hideTimer = window.setTimeout(() => {
          if (cancelled) return
          setVisible(false)
          schedule()
        }, DISPLAY_MS)
      }, randomBetween(minDelayMs, maxDelayMs))
    }

    schedule()
    return () => {
      cancelled = true
      if (delayTimer !== undefined) window.clearTimeout(delayTimer)
      if (hideTimer !== undefined) window.clearTimeout(hideTimer)
    }
  }, [])

  const style = {
    left: `${position.left}px`,
    top: `${position.top}px`,
    '--portrait-angle': position.mode === 'right' ? '90deg' : position.mode === 'left' ? '-90deg' : position.mode === 'top-left' ? '-45deg' : '0deg',
    '--portrait-out-x': position.mode === 'right' || position.mode === 'top' ? `${PORTRAIT_WIDTH - PORTRAIT_INSET}px` : `${-(PORTRAIT_WIDTH - PORTRAIT_INSET)}px`,
    '--portrait-out-y': position.mode === 'top' || position.mode === 'top-left' ? `${-(PORTRAIT_WIDTH - PORTRAIT_INSET)}px` : '0px',
  } as CSSProperties

  return <img className={`edge-portrait edge-portrait--${position.mode}${visible ? ' edge-portrait--visible' : ''}`} src={portraitUrl} alt="" aria-hidden="true" style={style} />
}
