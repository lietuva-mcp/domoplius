import { UnreadableError } from '#errors/unreadable-error'
import { unescaped } from '#site/html'

const DATA_PAGE = /\sdata-page="([^"]*)"/

/** A value read from the page's JSON, whose shape the site decides and these tools check. */
export type Json = unknown

/**
 * The props of the page's one Inertia component, which the site renders in the browser from them: the same data the
 * page shows, as JSON. A page without them, or of another component, is not one these tools can read.
 */
export function propsOf(text: string, component: string): Record<string, Json> {
  const attribute = DATA_PAGE.exec(text)?.[1]
  if (attribute === undefined) throw new UnreadableError()
  let page: Json
  try {
    page = JSON.parse(unescaped(attribute))
  } catch (error) {
    throw new UnreadableError({ cause: error })
  }
  const props = objectOf(objectOf(page)?.props)
  if (objectOf(page)?.component !== component || props === null) throw new UnreadableError()
  return props
}

/** value as an object, or null where it is none. */
export function objectOf(value: Json): Record<string, Json> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, Json>)
    : null
}

/** value as a list, or an empty one where it is none. */
export function listOf(value: Json): Json[] {
  return Array.isArray(value) ? value : []
}

/** value as text: a string trimmed, a finite number as written, anything else "". */
export function textOf(value: Json): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

/** value as a finite number, a numeric string read as one, or null. */
export function numberOf(value: Json): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) ? number : null
}
