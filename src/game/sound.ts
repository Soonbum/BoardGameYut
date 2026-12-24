import { loadSound, saveSound } from './storage'

/**
 * 효과음. 음원 파일 없이 나무 부딪히는 소리를 Web Audio로 그때그때 만든다.
 * 브라우저는 사용자가 누른 순간에만 소리를 허용하므로, 클릭 처리 중에 불러야 한다.
 */
let on = loadSound()
let context: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null

export const isSoundOn = () => on

export function setSoundOn(value: boolean) {
  on = value
  saveSound(value)
  // 이미 예약한 소리도 함께 줄인다.
  if (context && master) master.gain.setValueAtTime(value ? 1 : 0, context.currentTime)
}

/** 소리를 낼 수 없으면 null. 소리가 안 나도 게임은 그대로 진행한다. */
function output(): { ctx: AudioContext; out: GainNode } | null {
  if (!on) return null
  try {
    if (!context || !master) {
      context = new AudioContext()
      master = context.createGain()
      const limiter = context.createDynamicsCompressor()
      master.connect(limiter).connect(context.destination)
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.05), context.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (context.state !== 'running') void context.resume().catch(() => {})
    return { ctx: context, out: master }
  } catch {
    return null
  }
}

/** 곧바로 커졌다가 decay초 동안 사그라드는 음량 */
function envelope(ctx: AudioContext, out: AudioNode, at: number, volume: number, decay: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  gain.connect(out)
  return gain
}

function tone(ctx: AudioContext, out: AudioNode, at: number, pitch: number, volume: number, decay: number) {
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(pitch, at)
  osc.connect(envelope(ctx, out, at, volume, decay))
  osc.start(at)
  osc.stop(at + decay)
}

/** 나무 막대가 부딪히는 소리: 막대의 배음 몇 개와 짧은 타격음 */
function knock(ctx: AudioContext, out: AudioNode, at: number, pitch: number, volume: number) {
  tone(ctx, out, at, pitch, volume, 0.11)
  tone(ctx, out, at, pitch * 2.76, volume * 0.5, 0.06)
  tone(ctx, out, at, pitch * 5.4, volume * 0.2, 0.03)
  const click = ctx.createBufferSource()
  click.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = pitch * 2.5
  click.connect(filter).connect(envelope(ctx, out, at, volume * 0.8, 0.025))
  click.start(at)
}

/** 바닥에 닿는 낮은 소리 */
const thud = (ctx: AudioContext, out: AudioNode, at: number, volume: number) => tone(ctx, out, at, 130, volume, 0.13)

const vary = (value: number, amount: number) => value * (1 + (Math.random() * 2 - 1) * amount)

/** landings: 가락마다 바닥에 닿는 때(초). 튀었다가 다시 닿는 때는 settle. */
export function playThrow(landings: readonly number[], settle: number) {
  const audio = output()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime + 0.01
  // 손에서 떠나며 가볍게 부딪히는 소리
  knock(ctx, out, now, vary(1250, 0.08), 0.1)
  knock(ctx, out, now + 0.05, vary(1050, 0.08), 0.08)
  landings.forEach((time, i) => {
    knock(ctx, out, now + time, vary(820 + i * 130, 0.05), 0.32)
    thud(ctx, out, now + time, 0.25)
    knock(ctx, out, now + settle + i * 0.012, vary(900 + i * 130, 0.05), 0.09)
  })
}

/** 말이 한 칸씩 내려앉는 소리. 마지막 칸은 조금 더 묵직하다. */
export function playMove(steps: number, stepSeconds: number) {
  const audio = output()
  if (!audio) return
  const { ctx, out } = audio
  const now = ctx.currentTime + 0.01
  for (let step = 1; step <= steps; step++) {
    const last = step === steps
    // 움직임을 줄인 설정에서는 칸이 너무 빨리 지나가므로 도착할 때만 낸다.
    if (!last && stepSeconds < 0.12) continue
    const at = now + step * stepSeconds
    knock(ctx, out, at, vary(last ? 520 : 640, 0.04), last ? 0.3 : 0.2)
    if (last) thud(ctx, out, at, 0.3)
  }
}
