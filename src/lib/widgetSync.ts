/**
 * Push pet + agenda snapshot to Android home-screen widgets via Capacitor.
 * Web / non-Android: no-op.
 *
 * Widgets are glanceable: companion stage/sparks/XP + today's events & todos.
 * Taps open deep links handled by `widgetDeepLink.ts`.
 */
import { registerPlugin } from '@capacitor/core'
import { format, isToday, parseISO } from 'date-fns'
import type {
  AppState,
  CalendarEvent,
  DailyTodo,
  PetStoreState,
} from '../types'
import { dayKey } from './dailyTodos'
import { formatDurationMinutes } from './duration'
import { isAndroidNative } from './platform'
import {
  ensurePetStore,
  equippedAccent,
  equippedPreview,
} from './petStore'
import {
  normalizePet,
  petStage,
  petXp,
  STAGE_COPY,
  xpForNextStage,
} from './pet'

export const WIDGET_DEEP_LINK = {
  pet: 'com.makesoft.lumina://widget/pet',
  agenda: 'com.makesoft.lumina://widget/agenda',
} as const

type WidgetSyncPlugin = {
  updateWidgets(options: {
    petTitle: string
    petMeta: string
    petSubtitle: string
    petAccent: string
    agendaTitle: string
    agendaLines: string[]
  }): Promise<{ ok: boolean }>
}

const WidgetSync = registerPlugin<WidgetSyncPlugin>('WidgetSync')

function shortTime(iso: string): string {
  try {
    return format(parseISO(iso), 'h:mm a')
  } catch {
    return ''
  }
}

/** Today's calendar events still relevant (not finished >30m ago). */
function todayEventLines(events: CalendarEvent[], limit = 3): string[] {
  const now = Date.now()
  return [...events]
    .filter((e) => {
      try {
        const start = parseISO(e.start)
        if (!isToday(start)) return false
        return +start >= now - 30 * 60_000
      } catch {
        return false
      }
    })
    .sort((a, b) => +new Date(a.start) - +new Date(b.start))
    .slice(0, limit)
    .map((e) => {
      const start = +new Date(e.start)
      const end = +new Date(e.end)
      const mins = Math.max(1, Math.round((end - start) / 60_000))
      const when = shortTime(e.start)
      return `${when} · ${e.title} (${formatDurationMinutes(mins)})`
    })
}

function todayTodoLines(todos: DailyTodo[], limit = 3): string[] {
  const key = dayKey()
  return (todos ?? [])
    .filter((t) => t.date === key && !t.done)
    .slice(0, limit)
    .map((t) => `☐ ${t.title}`)
}

function countTodayEvents(events: CalendarEvent[]): number {
  const now = Date.now()
  return (events ?? []).filter((e) => {
    try {
      const start = parseISO(e.start)
      return isToday(start) && +start >= now - 30 * 60_000
    } catch {
      return false
    }
  }).length
}

function countOpenTodos(todos: DailyTodo[]): number {
  const key = dayKey()
  return (todos ?? []).filter((t) => t.date === key && !t.done).length
}

export function buildWidgetPayload(state: AppState): {
  petTitle: string
  petMeta: string
  petSubtitle: string
  petAccent: string
  agendaTitle: string
  agendaLines: string[]
} {
  const store: PetStoreState = ensurePetStore(state.petStore)
  const pet = normalizePet(state.pet)
  const xp = petXp(pet)
  const stage = petStage(xp)
  const stageCopy = STAGE_COPY[stage]
  const xpNext = xpForNextStage(xp)
  const preview = equippedPreview(store)
  const eventLines = todayEventLines(state.events ?? [])
  const todoLines = todayTodoLines(state.dailyTodos ?? [])
  const eventCount = countTodayEvents(state.events ?? [])
  const todoCount = countOpenTodos(state.dailyTodos ?? [])

  const agendaLines = [
    ...eventLines.map((l) => `↑ ${l}`),
    ...todoLines,
  ].slice(0, 5)

  const dayLabel = format(new Date(), 'EEE MMM d')
  const agendaTitle =
    eventCount + todoCount === 0
      ? `Today · ${dayLabel}`
      : `Today · ${eventCount} up · ${todoCount} open`

  const xpLabel =
    xpNext.next === xpNext.current
      ? `XP ${xp} · max stage`
      : `XP ${xp}/${xpNext.next} → next`

  return {
    petTitle: pet.name || 'Blink',
    petMeta: `${stageCopy.title} · spark ${store.spark}`,
    petSubtitle: `${xpLabel} · ${preview.animal} ${preview.skin}`,
    petAccent: equippedAccent(store),
    agendaTitle,
    agendaLines:
      agendaLines.length > 0
        ? agendaLines
        : ['Nothing on today · Pull or add a todo'],
  }
}

export async function syncHomeWidgets(state: AppState): Promise<void> {
  if (!isAndroidNative()) return
  try {
    const payload = buildWidgetPayload(state)
    await WidgetSync.updateWidgets(payload)
  } catch {
    /* plugin missing on web / older APK — ignore */
  }
}
