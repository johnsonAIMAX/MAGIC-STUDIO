/*
 * The built-in collection. All artwork is original, drawn for MAGIC STUDIO as vector shapes in this
 * folder. To add one, append an item to its category's file; to add a category, add it to
 * ../types.ts and list its collection here. Ids are stored in calendar data: never change one.
 */
import type { BuiltinAsset } from '../types.ts'
import { BOTANICAL } from './botanical.ts'
import { BUSINESS } from './business.ts'
import { CUTE } from './cute.ts'
import { DELIVERY } from './delivery.ts'
import { ORNAMENT } from './ornament.ts'
import { SEASONAL } from './seasonal.ts'

export const BUILTIN_ASSETS: readonly BuiltinAsset[] = [...BOTANICAL, ...CUTE, ...BUSINESS, ...DELIVERY, ...SEASONAL, ...ORNAMENT]
