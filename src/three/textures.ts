import { CanvasTexture, SRGBColorSpace } from 'three'
import { NODE_POSITIONS } from '../game/board'

const FONT = `"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** 배경색 위에서 읽히는 글자색 */
export function inkOn(color: string): string {
  const n = parseInt(color.slice(1), 16)
  const luma = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
  return luma > 150 ? '#1d2329' : '#ffffff'
}

/** 말 윗면: 테두리 홈과 플레이어 번호 */
export const pieceFaceTexture = (color: string, label: string) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 128, 128)
    const ink = inkOn(color)
    ctx.strokeStyle = ink
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(64, 64, 45, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.fillStyle = ink
    ctx.font = `800 ${label.length > 1 ? 50 : 60}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 64, 68)
  })

/** 모델을 세우는 받침 윗면. 모델에 가리지 않게 번호를 앞쪽에 적는다. */
export const figureBaseTexture = (color: string, label: string) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = inkOn(color)
    ctx.font = `800 34px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 64, 108)
  })

/** 말판 옆 이름표 */
export const nameTexture = (name: string) =>
  canvasTexture(384, 72, (ctx) => {
    ctx.fillStyle = '#f6eedc'
    ctx.font = `700 46px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name, 192, 38, 372)
  })

/** 업은 말 개수 */
export const countTexture = (count: number) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#16283a'
    ctx.strokeStyle = '#f6eedc'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(64, 64, 56, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f6eedc'
    ctx.font = `800 58px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`×${count}`, 64, 68)
  })

/** 한 변이 10인 윷판 윗면 */
export const boardTexture = () =>
  canvasTexture(2048, 2048, (ctx) => {
    const px = (v: number) => ((v + 5) / 10) * 2048
    ctx.fillStyle = '#efe0bd'
    ctx.fillRect(0, 0, 2048, 2048)
    // 한지 결
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * 2048
      const y = Math.random() * 2048
      const angle = Math.random() * Math.PI
      const length = 12 + Math.random() * 46
      ctx.strokeStyle = i % 2 ? 'rgba(130,95,45,.10)' : 'rgba(255,252,240,.35)'
      ctx.lineWidth = 1 + Math.random() * 1.5
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
      ctx.stroke()
    }
    ctx.strokeStyle = '#2a3440'
    ctx.lineWidth = 8
    ctx.strokeRect(px(-4), px(-4), px(4) - px(-4), px(4) - px(-4))
    ctx.beginPath()
    ctx.moveTo(px(-4), px(-4))
    ctx.lineTo(px(4), px(4))
    ctx.moveTo(px(4), px(-4))
    ctx.lineTo(px(-4), px(4))
    ctx.stroke()

    // 오방색: 네 모서리와 방
    const big: Record<number, string> = { 0: '#c8402f', 5: '#2f6496', 10: '#2c3036', 15: '#f7f1e2', 22: '#e2ab2c' }
    const disc = (x: number, y: number, r: number, fill: string) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.stroke()
    }
    NODE_POSITIONS.forEach(([x, z], node) => {
      if (big[node]) {
        disc(px(x), px(z), 142, '#f8efd8')
        disc(px(x), px(z), 112, big[node])
      } else disc(px(x), px(z), 92, '#f8efd8')
    })
    ctx.fillStyle = '#fff6e2'
    ctx.font = `800 74px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('출발', px(4), px(4) + 4)
    // 진행 방향
    ctx.fillStyle = '#c8402f'
    ctx.beginPath()
    ctx.moveTo(px(4.72), px(2.9))
    ctx.lineTo(px(4.86), px(3.2))
    ctx.lineTo(px(4.58), px(3.2))
    ctx.fill()
  })

/** 윷가락 등(둥근 면): 가위표 세 개 */
export const stickBackTexture = () =>
  canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = '#8a5429'
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = 'rgba(60,30,10,.35)'
    for (let y = 4; y < 128; y += 9) {
      ctx.lineWidth = 1 + (y % 3)
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y + 2)
      ctx.stroke()
    }
    ctx.strokeStyle = '#2c1609'
    ctx.lineWidth = 9
    for (const x of [130, 256, 382]) {
      ctx.beginPath()
      ctx.moveTo(x - 24, 38)
      ctx.lineTo(x + 24, 90)
      ctx.moveTo(x + 24, 38)
      ctx.lineTo(x - 24, 90)
      ctx.stroke()
    }
  })

/** 윷가락 배(평평한 면). 백도 가락에는 붉은 점을 찍는다. */
export const stickFlatTexture = (marked: boolean) =>
  canvasTexture(512, 96, (ctx) => {
    ctx.fillStyle = '#f0d6a3'
    ctx.fillRect(0, 0, 512, 96)
    ctx.strokeStyle = 'rgba(150,100,45,.3)'
    ctx.lineWidth = 2
    for (let y = 8; y < 96; y += 14) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(170, y + 5, 340, y - 5, 512, y + 2)
      ctx.stroke()
    }
    if (!marked) return
    ctx.fillStyle = '#c8402f'
    ctx.beginPath()
    ctx.arc(256, 48, 28, 0, Math.PI * 2)
    ctx.fill()
  })
