/**
 * Smoke: widget deep-link parsing + glanceable payload shape.
 * Run: node scripts/smoke-widget-deeplink.mjs
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

// Inline parse mirror — keep in sync with src/lib/widgetDeepLink.ts
function parseWidgetDeepLink(url) {
  if (!url) return null
  const trimmed = String(url).trim()
  if (!trimmed) return null
  const PET = 'com.makesoft.lumina://widget/pet'
  const AGENDA = 'com.makesoft.lumina://widget/agenda'
  if (trimmed === PET || trimmed.startsWith(`${PET}?`)) return 'pet'
  if (trimmed === AGENDA || trimmed.startsWith(`${AGENDA}?`)) return 'agenda'
  try {
    const parsed = new URL(trimmed)
    const host = parsed.host.toLowerCase()
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase()
    if (host !== 'widget') return null
    if (path === '/pet' || path === 'pet') return 'pet'
    if (path === '/agenda' || path === 'agenda') return 'agenda'
  } catch {
    /* ignore */
  }
  return null
}

assert.equal(parseWidgetDeepLink('com.makesoft.lumina://widget/pet'), 'pet')
assert.equal(parseWidgetDeepLink('com.makesoft.lumina://widget/agenda'), 'agenda')
assert.equal(parseWidgetDeepLink('com.makesoft.lumina://widget/pet?src=home'), 'pet')
assert.equal(parseWidgetDeepLink('https://evil.example/widget/pet'), null)
assert.equal(parseWidgetDeepLink('com.makesoft.lumina://localhost/?code=x'), null)
assert.equal(parseWidgetDeepLink(null), null)

// Confirm Android providers / plugin keys still present in tree
const require = createRequire(import.meta.url)
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..')
for (const rel of [
  'android/app/src/main/java/com/makesoft/lumina/PetWidgetProvider.java',
  'android/app/src/main/java/com/makesoft/lumina/AgendaWidgetProvider.java',
  'android/app/src/main/java/com/makesoft/lumina/WidgetSyncPlugin.java',
  'src/lib/widgetSync.ts',
  'src/lib/widgetDeepLink.ts',
]) {
  const p = path.join(root, rel)
  assert.ok(fs.existsSync(p), `missing ${rel}`)
  const text = fs.readFileSync(p, 'utf8')
  if (rel.endsWith('PetWidgetProvider.java')) {
    assert.match(text, /DEEP_LINK_PET/)
  }
  if (rel.endsWith('AgendaWidgetProvider.java')) {
    assert.match(text, /DEEP_LINK_AGENDA/)
  }
  if (rel.endsWith('WidgetSyncPlugin.java')) {
    assert.match(text, /KEY_PET_META/)
  }
  if (rel.endsWith('widgetSync.ts')) {
    assert.match(text, /Today ·/)
    assert.match(text, /petMeta/)
  }
}

console.log('SMOKE OK — widget deep links + glanceable payload wiring')
