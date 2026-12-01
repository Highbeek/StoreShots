import { defaultPanorama, newSlide, uid } from './project'
import type { Project, Slide } from './types'
import { DEFAULT_EXPORT_SIZE_IDS, STORE_SIZES } from './sizes'

/**
 * The sample project draws its own fake app screens ("Ledgerly", a made-up budgeting app)
 * so the repo ships no third-party imagery.
 */

const W = 900
const H = 1950
type C = CanvasRenderingContext2D

function rr(ctx: C, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function text(ctx: C, s: string, x: number, y: number, size: number, weight = 500, color = '#0f172a', align: CanvasTextAlign = 'left') {
  ctx.font = `${weight} ${size}px -apple-system, "Segoe UI", Roboto, sans-serif`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(s, x, y)
}

function statusBar(ctx: C, dark: boolean) {
  const c = dark ? '#fff' : '#0f172a'
  text(ctx, '9:41', 80, 92, 38, 600, c)
  ctx.fillStyle = c
  rr(ctx, W - 150, 66, 70, 32, 9)
  ctx.fill()
  for (let i = 0; i < 4; i++) {
    rr(ctx, W - 270 + i * 22, 92 - (i + 1) * 7, 14, (i + 1) * 7, 3)
    ctx.fill()
  }
}

function tabBar(ctx: C, active: number) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, H - 190, W, 190)
  ctx.fillStyle = '#e2e8f0'
  ctx.fillRect(0, H - 190, W, 2)
  const labels = ['Home', 'Pay', 'Insights', 'Cards']
  labels.forEach((l, i) => {
    const x = (W / 4) * (i + 0.5)
    ctx.fillStyle = i === active ? '#4f46e5' : '#94a3b8'
    rr(ctx, x - 26, H - 160, 52, 52, 16)
    ctx.fill()
    text(ctx, l, x, H - 70, 28, 600, i === active ? '#4f46e5' : '#94a3b8', 'center')
  })
  ctx.fillStyle = '#0f172a'
  rr(ctx, W / 2 - 140, H - 22, 280, 10, 5)
  ctx.fill()
}

function listRow(ctx: C, y: number, title: string, sub: string, amount: string, color: string, positive = false) {
  ctx.fillStyle = color
  rr(ctx, 60, y, 96, 96, 28)
  ctx.fill()
  text(ctx, title, 186, y + 42, 36, 650)
  text(ctx, sub, 186, y + 86, 28, 450, '#64748b')
  text(ctx, amount, W - 60, y + 60, 36, 700, positive ? '#059669' : '#0f172a', 'right')
}

const screens: Record<string, (ctx: C) => void> = {
  home(ctx) {
    ctx.fillStyle = '#f1f5f9'
    ctx.fillRect(0, 0, W, H)
    const g = ctx.createLinearGradient(0, 0, W, 700)
    g.addColorStop(0, '#4f46e5')
    g.addColorStop(1, '#7c3aed')
    ctx.fillStyle = g
    rr(ctx, 0, 0, W, 760, 0)
    ctx.fill()
    statusBar(ctx, true)
    text(ctx, 'Good morning, Ada', 60, 230, 44, 600, 'rgba(255,255,255,0.8)')
    text(ctx, 'Total balance', 60, 340, 32, 500, 'rgba(255,255,255,0.7)')
    text(ctx, '₦1,284,560', 60, 450, 104, 800, '#fff')
    text(ctx, '+12.4% this month', 60, 520, 32, 600, '#a7f3d0')
    ;['Add', 'Send', 'Bills', 'More'].forEach((l, i) => {
      const x = 60 + i * 200
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      rr(ctx, x, 580, 170, 130, 32)
      ctx.fill()
      text(ctx, l, x + 85, 665, 32, 650, '#fff', 'center')
    })
    text(ctx, 'Recent activity', 60, 850, 44, 750)
    listRow(ctx, 900, 'Shoprite', 'Groceries · Today', '−₦18,400', '#fde68a')
    listRow(ctx, 1040, 'Salary', 'Income · Yesterday', '+₦650,000', '#bbf7d0', true)
    listRow(ctx, 1180, 'Bolt', 'Transport · Mon', '−₦3,250', '#bfdbfe')
    listRow(ctx, 1320, 'Netflix', 'Subscriptions · Sun', '−₦4,400', '#fecaca')
    listRow(ctx, 1460, 'Savings goal', 'Transfer · Sat', '−₦50,000', '#ddd6fe')
    tabBar(ctx, 0)
  },
  send(ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, W, H)
    statusBar(ctx, false)
    text(ctx, 'Send money', 60, 240, 64, 800)
    text(ctx, 'To', 60, 340, 32, 500, '#64748b')
    ctx.fillStyle = '#f1f5f9'
    rr(ctx, 60, 370, W - 120, 140, 36)
    ctx.fill()
    ctx.fillStyle = '#f9a8d4'
    ctx.beginPath()
    ctx.arc(140, 440, 46, 0, Math.PI * 2)
    ctx.fill()
    text(ctx, 'Tunde Bakare', 214, 430, 38, 650)
    text(ctx, 'GTBank · 0123456789', 214, 478, 28, 450, '#64748b')
    text(ctx, '₦25,000', W / 2, 820, 150, 800, '#0f172a', 'center')
    text(ctx, 'No fees · arrives instantly', W / 2, 900, 32, 500, '#059669', 'center')
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']
    keys.forEach((k, i) => {
      const col = i % 3
      const row = Math.floor(i / 3)
      text(ctx, k, 180 + col * 270, 1110 + row * 160, 64, 600, '#0f172a', 'center')
    })
    ctx.fillStyle = '#4f46e5'
    rr(ctx, 60, H - 230, W - 120, 140, 70)
    ctx.fill()
    text(ctx, 'Send ₦25,000', W / 2, H - 142, 42, 700, '#fff', 'center')
  },
  insights(ctx) {
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(0, 0, W, H)
    statusBar(ctx, false)
    text(ctx, 'Insights', 60, 240, 64, 800)
    text(ctx, 'November', 60, 300, 34, 500, '#64748b')
    ctx.fillStyle = '#fff'
    rr(ctx, 40, 350, W - 80, 640, 44)
    ctx.fill()
    text(ctx, 'Spent this month', 90, 440, 32, 500, '#64748b')
    text(ctx, '₦342,180', 90, 530, 76, 800)
    const bars = [0.4, 0.65, 0.5, 0.85, 0.55, 0.7, 0.95]
    bars.forEach((b, i) => {
      const x = 100 + i * 105
      const h = 330 * b
      ctx.fillStyle = i === 6 ? '#4f46e5' : '#c7d2fe'
      rr(ctx, x, 940 - h, 64, h, 18)
      ctx.fill()
    })
    const cats: [string, string, number][] = [
      ['Food', '#f59e0b', 0.38],
      ['Transport', '#3b82f6', 0.22],
      ['Bills', '#ef4444', 0.18],
      ['Fun', '#10b981', 0.12],
    ]
    cats.forEach(([name, color, pct], i) => {
      const y = 1080 + i * 150
      ctx.fillStyle = color
      rr(ctx, 60, y, 24, 24, 12)
      ctx.fill()
      text(ctx, name, 110, y + 24, 36, 600)
      text(ctx, `${Math.round(pct * 100)}%`, W - 60, y + 24, 36, 700, '#0f172a', 'right')
      ctx.fillStyle = '#e2e8f0'
      rr(ctx, 60, y + 60, W - 120, 20, 10)
      ctx.fill()
      ctx.fillStyle = color
      rr(ctx, 60, y + 60, (W - 120) * pct * 2, 20, 10)
      ctx.fill()
    })
    tabBar(ctx, 2)
  },
  cards(ctx) {
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, W, H)
    statusBar(ctx, true)
    text(ctx, 'Cards', 60, 240, 64, 800, '#fff')
    const g = ctx.createLinearGradient(60, 320, W - 60, 820)
    g.addColorStop(0, '#f472b6')
    g.addColorStop(1, '#8b5cf6')
    ctx.fillStyle = g
    rr(ctx, 60, 320, W - 120, 480, 48)
    ctx.fill()
    text(ctx, 'Ledgerly', 120, 420, 40, 800, '#fff')
    text(ctx, '••••  ••••  ••••  4821', 120, 660, 44, 600, '#fff')
    text(ctx, 'ADA OKAFOR', 120, 740, 30, 600, 'rgba(255,255,255,0.85)')
    const toggles: [string, boolean][] = [
      ['Freeze card', false],
      ['Online payments', true],
      ['International', false],
      ['Contactless', true],
    ]
    toggles.forEach(([label, on], i) => {
      const y = 900 + i * 170
      ctx.fillStyle = '#1e293b'
      rr(ctx, 60, y, W - 120, 140, 36)
      ctx.fill()
      text(ctx, label, 110, y + 84, 38, 600, '#fff')
      ctx.fillStyle = on ? '#22c55e' : '#475569'
      rr(ctx, W - 230, y + 40, 120, 64, 32)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(on ? W - 142 : W - 198, y + 72, 26, 0, Math.PI * 2)
      ctx.fill()
    })
  },
  privacy(ctx) {
    ctx.fillStyle = '#fffbeb'
    ctx.fillRect(0, 0, W, H)
    statusBar(ctx, false)
    text(ctx, 'Privacy', 60, 240, 64, 800)
    ctx.fillStyle = '#fde68a'
    ctx.beginPath()
    ctx.arc(W / 2, 560, 200, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#b45309'
    rr(ctx, W / 2 - 90, 520, 180, 150, 28)
    ctx.fill()
    ctx.strokeStyle = '#b45309'
    ctx.lineWidth = 26
    ctx.beginPath()
    ctx.arc(W / 2, 520, 62, Math.PI, 0)
    ctx.stroke()
    ;['Face ID lock', 'Hide balances', 'Data stays on device', 'Export or delete anytime'].forEach((l, i) => {
      const y = 880 + i * 160
      ctx.fillStyle = '#fff'
      rr(ctx, 60, y, W - 120, 130, 34)
      ctx.fill()
      ctx.fillStyle = '#22c55e'
      ctx.beginPath()
      ctx.arc(130, y + 65, 26, 0, Math.PI * 2)
      ctx.fill()
      text(ctx, l, 186, y + 78, 38, 600)
    })
  },
}

function drawBackdrop(ctx: C, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#0e7490')
  g.addColorStop(1, '#1e1b4b')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const blobs: [number, number, number, string][] = [
    [0.2, 0.2, 0.45, 'rgba(45,212,191,0.55)'],
    [0.85, 0.35, 0.4, 'rgba(244,114,182,0.45)'],
    [0.4, 0.85, 0.5, 'rgba(129,140,248,0.5)'],
  ]
  for (const [x, y, r, color] of blobs) {
    const rg = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w)
    rg.addColorStop(0, color)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, w, h)
  }
}

function toBlob(draw: (ctx: C) => void, w = W, h = H): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  )
}

/** Builds the sample project and its images (as blobs keyed by id). */
export async function buildSampleProject(): Promise<{ project: Project; images: Map<string, Blob> }> {
  const images = new Map<string, Blob>()
  const ids: Record<string, string> = {}
  for (const name of Object.keys(screens)) {
    ids[name] = uid()
    images.set(ids[name], await toBlob(screens[name]))
  }
  const backdropId = uid()
  images.set(backdropId, await toBlob((ctx) => drawBackdrop(ctx, 1200, 2400), 1200, 2400))

  const slides: Slide[] = [
    newSlide({
      title: 'Every naira, at a **glance**',
      subtitle: 'All your accounts in one calm, clear home screen',
      translations: {
        'fr-FR': { title: 'Chaque naira, en un **coup d’œil**', subtitle: 'Tous vos comptes sur un écran d’accueil clair et serein' },
        'de-DE': { title: 'Jeder Naira auf einen **Blick**', subtitle: 'Alle Konten auf einem ruhigen, übersichtlichen Startbildschirm' },
      },
      background: { kind: 'gradient', color: '#4f46e5', from: '#4338ca', to: '#c026d3', angle: 160, imageId: null, dim: 0.2 },
      frame: 'iphone',
      layout: 'caption-top',
      screenshotId: ids.home,
    }),
    newSlide({
      title: 'Send money in seconds',
      subtitle: 'Free, instant transfers to any bank',
      translations: {
        'fr-FR': { title: 'Envoyez de l’argent en quelques secondes', subtitle: 'Virements gratuits et instantanés vers toutes les banques' },
        'de-DE': { title: 'Geld in Sekunden senden', subtitle: 'Kostenlose Sofortüberweisungen an jede Bank' },
      },
      background: { kind: 'solid', color: '#0f172a', from: '#0f172a', to: '#1e293b', angle: 180, imageId: null, dim: 0.2 },
      frame: 'android',
      layout: 'tilted',
      screenshotId: ids.send,
    }),
    newSlide({
      title: 'Insights that make sense',
      subtitle: 'See where it goes, then decide where it should',
      translations: {
        'fr-FR': { title: 'Des analyses qui ont du sens', subtitle: 'Voyez où va votre argent, puis décidez où il doit aller' },
        'de-DE': { title: 'Auswertungen, die Sinn ergeben', subtitle: 'Sehen Sie, wohin Ihr Geld fließt, und entscheiden Sie, wohin es soll' },
      },
      background: { kind: 'gradient', color: '#0d9488', from: '#14b8a6', to: '#0f766e', angle: 200, imageId: null, dim: 0.2 },
      frame: 'iphone',
      frameStyle: 'light',
      layout: 'two-devices',
      screenshotId: ids.insights,
      secondaryScreenshotId: ids.home,
    }),
    newSlide({
      title: 'Cards you control',
      subtitle: 'Freeze, unfreeze and set limits with one tap',
      translations: {
        'fr-FR': { title: 'Vos cartes, sous contrôle', subtitle: 'Bloquez, débloquez et fixez des plafonds en un geste' },
        'de-DE': { title: 'Karten unter Ihrer Kontrolle', subtitle: 'Sperren, entsperren und Limits setzen mit einem Fingertipp' },
      },
      background: { kind: 'image', color: '#1e1b4b', from: '#1e1b4b', to: '#0e7490', angle: 180, imageId: backdropId, dim: 0.15 },
      frame: 'android',
      layout: 'caption-bottom',
      screenshotId: ids.cards,
    }),
    newSlide({
      title: 'Private by design',
      subtitle: 'Your data never leaves your phone',
      translations: {
        'fr-FR': { title: 'Confidentiel par conception', subtitle: 'Vos données ne quittent jamais votre téléphone' },
        'de-DE': { title: 'Privatsphäre als Prinzip', subtitle: 'Ihre Daten verlassen nie Ihr Telefon' },
      },
      textColor: '#451a03',
      background: { kind: 'gradient', color: '#fde68a', from: '#fef3c7', to: '#fcd34d', angle: 180, imageId: null, dim: 0.2 },
      frame: 'none',
      layout: 'caption-top',
      screenshotId: ids.privacy,
    }),
  ]

  return {
    project: {
      version: 1,
      name: 'Ledgerly sample',
      slides,
      exportSizeIds: [...DEFAULT_EXPORT_SIZE_IDS],
      previewSizeId: STORE_SIZES[0].id,
      locales: ['en-US', 'fr-FR', 'de-DE'],
      activeLocale: 'en-US',
      font: { id: 'plus-jakarta-sans', customId: null, customName: '' },
      panorama: defaultPanorama(),
    },
    images,
  }
}
