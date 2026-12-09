/**
 * Handle Android home-screen widget taps → open pet screen or agenda.
 * Deep links: com.makesoft.lumina://widget/pet | …/agenda
 */
import { isNativeCapacitor } from './platform'
import { WIDGET_DEEP_LINK } from './widgetSync'

export type WidgetDeepLinkTarget = 'pet' | 'agenda'

type WidgetDeepLinkHandler = (target: WidgetDeepLinkTarget) => void

let listening = false
let handler: WidgetDeepLinkHandler | null = null
let pending: WidgetDeepLinkTarget | null = null

export function parseWidgetDeepLink(
  url: string | null | undefined,
): WidgetDeepLinkTarget | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null

  // Exact known URIs first.
  if (
    trimmed === WIDGET_DEEP_LINK.pet ||
    trimmed.startsWith(`${WIDGET_DEEP_LINK.pet}?`)
  ) {
    return 'pet'
  }
  if (
    trimmed === WIDGET_DEEP_LINK.agenda ||
    trimmed.startsWith(`${WIDGET_DEEP_LINK.agenda}?`)
  ) {
    return 'agenda'
  }

  try {
    const parsed = new URL(trimmed)
    const host = parsed.host.toLowerCase()
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase()
    if (host !== 'widget') return null
    if (path === '/pet' || path === 'pet') return 'pet'
    if (path === '/agenda' || path === 'agenda') return 'agenda'
  } catch {
    /* not a URL */
  }
  return null
}

function deliver(target: WidgetDeepLinkTarget): void {
  if (handler) {
    handler(target)
    return
  }
  pending = target
}

/** Register UI handler; drains any launch URL that arrived before mount. */
export function setWidgetDeepLinkHandler(
  next: WidgetDeepLinkHandler | null,
): void {
  handler = next
  if (handler && pending) {
    const t = pending
    pending = null
    handler(t)
  }
}

export async function installWidgetDeepLinkListener(): Promise<void> {
  if (listening || !isNativeCapacitor()) return
  listening = true

  try {
    const { App } = await import('@capacitor/app')

    try {
      const launch = await App.getLaunchUrl()
      const fromLaunch = parseWidgetDeepLink(launch?.url)
      if (fromLaunch) deliver(fromLaunch)
    } catch {
      /* no launch URL */
    }

    await App.addListener('appUrlOpen', ({ url }) => {
      const target = parseWidgetDeepLink(url)
      if (target) deliver(target)
    })
  } catch (err) {
    console.warn('widget deep link listener unavailable', err)
  }
}
