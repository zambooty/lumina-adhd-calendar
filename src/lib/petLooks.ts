/**
 * Map pet stage + Sparks store cosmetics → WebGL appearance tokens.
 * Keeps mesh code free of catalog IDs.
 */
import type { PetStage, PetStoreState } from '../types'
import { catalogItem, ensurePetStore } from './petStore'

export type PetAnimalKind =
  | 'fox'
  | 'cat'
  | 'bunny'
  | 'dragon'
  | 'owl'
  | 'pup'
  | 'otter'
export type PetSkinKind =
  | 'glass'
  | 'aurora'
  | 'midnight'
  | 'candy'
  | 'ember'
  | 'frost'
  | 'galaxy'
export type PetClothesKind =
  | 'none'
  | 'scarf'
  | 'hoodie'
  | 'crown'
  | 'bow'
  | 'headphones'
  | 'cape'
export type PetCompanionKind =
  | 'none'
  | 'moth'
  | 'egg'
  | 'orb'
  | 'firefly'
  | 'pebble'
  | 'crystal'

export type PetLooks = {
  stage: PetStage
  animal: PetAnimalKind
  skin: PetSkinKind
  clothes: PetClothesKind
  companion: PetCompanionKind
  /** Body / accent hex from equipped color. */
  accent: string
  /** Soft secondary from skin. */
  secondary: string
  /** Ear / tip tint. */
  tip: string
}

const SKIN_SECONDARY: Record<PetSkinKind, string> = {
  glass: '#7dd3fc',
  aurora: '#5CE1E6',
  midnight: '#3d5a80',
  candy: '#ff8fab',
  ember: '#fb923c',
  frost: '#bae6fd',
  galaxy: '#a78bfa',
}

const SKIN_TIP: Record<PetSkinKind, string> = {
  glass: '#c8ff4d',
  aurora: '#3dffd4',
  midnight: '#94a3b8',
  candy: '#ffb020',
  ember: '#ffedd5',
  frost: '#e0f2fe',
  galaxy: '#f5d0fe',
}

function animalFromId(id: string): PetAnimalKind {
  if (id.includes('owl')) return 'owl'
  if (id.includes('pup')) return 'pup'
  if (id.includes('otter')) return 'otter'
  if (id.includes('cat')) return 'cat'
  if (id.includes('bunny')) return 'bunny'
  if (id.includes('dragon')) return 'dragon'
  return 'fox'
}

function skinFromId(id: string): PetSkinKind {
  if (id.includes('aurora')) return 'aurora'
  if (id.includes('midnight')) return 'midnight'
  if (id.includes('candy')) return 'candy'
  if (id.includes('ember')) return 'ember'
  if (id.includes('frost')) return 'frost'
  if (id.includes('galaxy')) return 'galaxy'
  return 'glass'
}

function clothesFromId(id: string): PetClothesKind {
  if (id.includes('scarf')) return 'scarf'
  if (id.includes('hoodie')) return 'hoodie'
  if (id.includes('crown')) return 'crown'
  if (id.includes('bow')) return 'bow'
  if (id.includes('headphones')) return 'headphones'
  if (id.includes('cape')) return 'cape'
  return 'none'
}

function companionFromId(id: string): PetCompanionKind {
  if (id.includes('moth')) return 'moth'
  if (id.includes('egg')) return 'egg'
  if (id.includes('orb')) return 'orb'
  if (id.includes('firefly')) return 'firefly'
  if (id.includes('pebble')) return 'pebble'
  if (id.includes('crystal')) return 'crystal'
  return 'none'
}

export function resolvePetLooks(
  stage: PetStage,
  store?: PetStoreState | null,
): PetLooks {
  const s = ensurePetStore(store)
  const color = catalogItem(s.equipped.colorId)?.accent ?? '#3dffd4'
  const skin = skinFromId(s.equipped.skinId)
  return {
    stage,
    animal: animalFromId(s.equipped.animalId),
    skin,
    clothes: clothesFromId(s.equipped.clothesId),
    companion: companionFromId(s.equipped.companionId),
    accent: color,
    secondary: SKIN_SECONDARY[skin],
    tip: SKIN_TIP[skin],
  }
}

/** Stage scale — egg tiny → legend slightly larger. */
export function stageScale(stage: PetStage): number {
  switch (stage) {
    case 'egg':
      return 0.86
    case 'hatchling':
      return 0.92
    case 'cub':
      return 1
    case 'glowfox':
      return 1.06
    case 'legend':
      return 1.12
  }
}
