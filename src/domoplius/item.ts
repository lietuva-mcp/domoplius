import { type Json, listOf, numberOf, objectOf, propsOf, textOf } from '#domoplius/inertia'
import { euros, perUnit } from '#domoplius/money'
import { UnreadableError } from '#errors/unreadable-error'
import { withoutContacts } from '#site/contacts'
import type { Page } from '#site/reader'

/** A label and its value, each as the answer writes it. */
export type Pair = [string, string]

/** One listing as its page gives it. The seller's contact block on the same page is never read. */
export type Item = {
  id: string
  title: string
  deal: string
  price: string
  perUnit: string
  /** Area, plot, rooms, floor and year, those the listing gives. */
  overview: Pair[]
  place: string
  added: string
  updated: string
  /** Said only where the listing is not simply up: reserved, or a status other than active. */
  status: string
  stars: number
  details: Pair[]
  features: string
  description: string
}

const DETAILS: Record<string, string> = {
  situation: 'Fit-out',
  condition: 'Condition',
  buildingType: 'Building',
  constructionType: 'Construction',
  heatingType: 'Heating',
  waterSupply: 'Water',
  gas: 'Gas',
  sewerage: 'Sewerage',
  energyCertificate: 'Energy class',
  reconstructionDate: 'Renovated',
  foundation: 'Foundation',
  ceiling: 'Ceiling',
  basementSize: 'Basement, m²',
  floors: 'Floors',
  landSizeA: 'Plot, a',
  landSizeHa: 'Plot, ha',
  purpose: 'Purpose',
  measuringType: 'Survey',
  flatsOnFloor: 'Flats on the floor',
  doors: 'Doors',
  windows: 'Windows',
  windowDirections: 'Windows face',
}

/** An address's own number, which these tools leave to the listing's page, and the features, answered apart. */
const LEFT_OUT = new Set(['buildingNumber', 'flatNumber', 'features'])

/** The listing on a listing's page, which must be the one asked for: another in its place is the page unreadable. */
export function readItem(page: Page, id: string): Item {
  const props = propsOf(page.text, 'Property')
  const property = objectOf(props.property)
  if (property === null || textOf(property.id) !== id) throw new UnreadableError()
  const title = withoutContacts(textOf(property.title))
  if (title === '') throw new UnreadableError()
  const price = objectOf(property.price)
  const location = objectOf(property.location)
  const stats = objectOf(property.stats)
  const details = objectOf(property.details) ?? {}
  const plot = numberOf(price?.perAra)
  return {
    id,
    title,
    deal: textOf(props.actionType),
    price: euros(numberOf(price?.total)),
    perUnit: plot === null ? perUnit(numberOf(price?.perSqM), 'm²') : perUnit(plot, 'a'),
    overview: overviewOf(objectOf(property.overview)),
    place: [location?.city, location?.microdistrict, location?.street]
      .map(textOf)
      .filter(Boolean)
      .join(', '),
    added: textOf(stats?.addTime).slice(0, 10),
    updated: vilniusDay(textOf(stats?.editTime)),
    status: statusOf(property),
    stars: Math.max(0, numberOf(property.raiseUnits) ?? 0),
    details: detailsOf(details),
    features: listOf(details.features).map(textOf).filter(Boolean).map(withoutContacts).join(', '),
    description: withoutContacts(textOf(property.description)),
  }
}

/** The listing's headline numbers, with their units. */
function overviewOf(overview: Record<string, Json> | null): Pair[] {
  if (overview === null) return []
  const floor = textOf(overview.floor)
  const floors = textOf(overview.floorsTotal)
  const pairs: Pair[] = [
    ['Area', withUnit(overview.size, 'm²')],
    ['Plot', withUnit(overview.landSize, 'a')],
    ['Rooms', textOf(overview.rooms)],
    ['Floor', floor !== '' && floors !== '' ? `${floor} of ${floors}` : floor],
    ['Built', textOf(overview.yearBuilt)],
  ]
  return pairs.filter(([, value]) => value !== '')
}

/**
 * Every detail the listing gives, labelled, a 0 being none given; one the site adds later is named from its key
 * rather than dropped.
 */
function detailsOf(details: Record<string, Json>): Pair[] {
  const pairs: Pair[] = []
  for (const [key, value] of Object.entries(details)) {
    const text = Array.isArray(value) ? value.map(textOf).filter(Boolean).join(', ') : textOf(value)
    if (LEFT_OUT.has(key) || text === '' || numberOf(value) === 0) continue
    if (key === 'situation' && text === textOf(details.condition)) continue
    pairs.push([DETAILS[key] ?? spoken(key), withoutContacts(text)])
  }
  return pairs
}

function statusOf(property: Record<string, Json>): string {
  const status = textOf(property.status)
  if (property.isReserved === true) return 'reserved'
  if (property.isActive === false || (status !== '' && status !== 'active'))
    return status || 'inactive'
  return ''
}

function withUnit(value: Json, unit: string): string {
  const number = numberOf(value)
  return number === null || number <= 0 ? '' : `${number} ${unit}`
}

/** A camelCase key as words: "heatingType" as "Heating type". */
function spoken(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The day an instant falls on in Vilnius, as YYYY-MM-DD, or "" for none. */
function vilniusDay(instant: string): string {
  const date = new Date(instant)
  if (instant === '' || Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vilnius' }).format(date)
}
