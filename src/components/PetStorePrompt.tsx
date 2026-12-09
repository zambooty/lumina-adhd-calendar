import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import type { PetStoreCatalogItem } from '../lib/petStore'

type Props = {
  items: PetStoreCatalogItem[]
  spark: number
  onOpenStore: () => void
  onDismiss: () => void
}

/**
 * Soft unlock toast — never a modal. App defers render while Pull / leave /
 * update sheets are open so capture stays unblocked (ADHD polish pattern).
 */
export function PetStorePrompt({
  items,
  spark,
  onOpenStore,
  onDismiss,
}: Props) {
  useEffect(() => {
    if (!items.length) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onDismiss()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items.length, onDismiss])

  if (!items.length) return null
  const top = items.slice(0, 2)
  const extra = items.length - top.length

  return (
    <AnimatePresence>
      <motion.div
        className="pet-store-prompt"
        role="status"
        aria-live="polite"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      >
        <div className="pet-store-prompt-glow" aria-hidden />
        <p className="pet-store-prompt-kicker">Sparks unlock</p>
        <h3 className="pet-store-prompt-title">
          {items.length === 1
            ? `${items[0].name} unlocked`
            : `${items.length} new looks`}
        </h3>
        <ul className="pet-store-prompt-list">
          {top.map((item) => (
            <li key={item.id}>
              <span
                className="pet-store-prompt-swatch"
                style={{ background: item.accent }}
                aria-hidden
              />
              <span>
                {item.name}
                <em>
                  {spark >= item.price
                    ? ` · ${item.price}`
                    : ` · need ${item.price}`}
                </em>
              </span>
            </li>
          ))}
          {extra > 0 && <li className="pet-store-prompt-more">+{extra} more</li>}
        </ul>
        <div className="pet-store-prompt-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
            Later
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenStore}>
            Open store
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
