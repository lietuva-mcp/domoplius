import { ArgumentError } from '#errors/argument-error'

/** Listings on one page of the site's search, and so the most one call answers. */
export const PAGE_SIZE = 20
/** The site's last page of any search, however many listings it holds. */
export const MAX_PAGE = 500
const MAX_PLACE = 60

/** What a search lists, and the path segment the site's own pages name it by. */
export const TYPES = {
  all: 'nekilnojamas-turtas',
  flats: 'butai',
  houses: 'namai-kotedzai-sodai',
  plots: 'sklypai',
  commercial: 'komercines-patalpos',
  garages: 'garazai',
} as const
export type PropertyType = keyof typeof TYPES

/** Sale or rent, and the path segment naming it; neither lists both. */
export const DEALS = { sale: 'pardavimas', rent: 'nuoma' } as const
export type Deal = keyof typeof DEALS

/** The most rooms a search names; the site's page for it lists that many or more. */
export const MOST_ROOMS = 4

/** The site's own pages of flats in a town by rooms, or from their owners, and the path segment of each. */
const FILTER_PAGES = {
  rooms: ['', '1-kambario', '2-kambariu', '3-kambariu', '4-kambariu-ir-daugiau'],
  withoutAgents: 'be-tarpininku',
} as const

/** A domoplius_search call, believed: what it lists, where, the page and how much of it to answer. */
export type Search = {
  type: PropertyType
  deal: Deal | null
  city: string | null
  district: string | null
  /** Flats with this many rooms, 4 meaning 4 or more, or null for any. */
  rooms: number | null
  /** Flats their owners list themselves, with no agent between. */
  withoutAgents: boolean
  page: number
  limit: number
  withoutPromoted: boolean
}

/**
 * A domoplius_search call's arguments, checked against what the tool lists: a client does not hold a call to the
 * schema, and a page nobody could mean would otherwise be asked of the site.
 */
export function searchFrom(args: Record<string, unknown>): Search {
  const type = oneOf('type', args.type, TYPES) ?? 'all'
  const deal = oneOf('deal', args.deal, DEALS)
  const city = place('city', args.city)
  const district = place('district', args.district)
  const page = between('page', whole('page', args.page) ?? 1, MAX_PAGE)
  const limit = between('limit', whole('limit', args.limit) ?? PAGE_SIZE, PAGE_SIZE)
  const withoutPromoted = yes('without_promoted', args.without_promoted)
  const roomsAsked = whole('rooms', args.rooms)
  const rooms = roomsAsked === null ? null : between('rooms', roomsAsked, MOST_ROOMS)
  const withoutAgents = yes('without_agents', args.without_agents)
  if (district !== null && city === null) {
    throw new ArgumentError(
      'district needs its city, such as city "Vilnius" and district "Žvėrynas"',
    )
  }
  const search = { type, deal, city, district, rooms, withoutAgents, page, limit, withoutPromoted }
  if (rooms !== null || withoutAgents) filterable(search)
  return search
}

/**
 * Rooms and owners-only are pages the site makes of flats for sale or rent in a town, one of them at a time, never
 * within a district: a search asking for them otherwise is refused, as no such page could answer it.
 */
function filterable({ type, deal, city, district, rooms, withoutAgents }: Search): void {
  if (rooms !== null && withoutAgents) {
    throw new ArgumentError(
      'rooms and without_agents are separate pages on the site: ask for one of them',
    )
  }
  if (type !== 'flats' || deal === null || city === null || district !== null) {
    throw new ArgumentError(
      'rooms and without_agents need type "flats", a deal and a city, and no district, such as type "flats", ' +
        'deal "sale", city "Vilnius" and rooms 2',
    )
  }
}

/**
 * The search page's address: the type, the deal, the city, its district or the rooms or owners-only page as path
 * segments, the way the site's own landing pages are, and the page as ?page=. robots.txt allows these, and disallows
 * the query filters of the same search (prices, rooms, words, order).
 */
export function searchUrl(search: Search, origin: URL): URL {
  const segments = [
    'skelbimai',
    TYPES[search.type],
    ...(search.deal === null ? [] : [DEALS[search.deal]]),
    ...[search.city, search.district].flatMap((name) => (name === null ? [] : [slugOf(name)])),
    ...(search.rooms === null ? [] : [FILTER_PAGES.rooms[search.rooms]]),
    ...(search.withoutAgents ? [FILTER_PAGES.withoutAgents] : []),
  ]
  const url = new URL(`/${segments.join('/')}`, origin)
  if (search.page > 1) url.searchParams.set('page', String(search.page))
  return url
}

/** A name as the site's paths spell it: lower case, Lithuanian letters as their Latin base, a hyphen between words. */
export function slugOf(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** A town or district, as asked and with letters the site's paths can name it by, or null where it is left out. */
function place(name: string, value: unknown): string | null {
  const asked = text(name, value).trim()
  if (asked === '') return null
  if ([...asked].length > MAX_PLACE || slugOf(asked) === '') {
    throw new ArgumentError(`${name} must be a place's name, such as "Vilnius" or "Žvėrynas"`)
  }
  return asked
}

/** One of a closed set's names, or null where it is left out. */
function oneOf<Name extends string>(
  name: string,
  value: unknown,
  set: Record<Name, string>,
): Name | null {
  const asked = text(name, value)
  if (asked === '') return null
  if (!Object.hasOwn(set, asked)) {
    throw new ArgumentError(`${name} must be one of ${Object.keys(set).join(', ')}`)
  }
  return asked as Name
}

/** A whole-number argument held to 1 to most, as the tool lists it. */
function between(name: string, value: number, most: number): number {
  if (value < 1 || value > most) throw new ArgumentError(`${name} must be 1 to ${most}`)
  return value
}

/** An argument that is not the type the tool lists: said as the call's shape being wrong. */
function misshapen(problem: string): ArgumentError {
  return new ArgumentError(`the arguments are not the shape domoplius_search takes: ${problem}`)
}

/** A string argument, or "" where it is left out. */
function text(name: string, value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw misshapen(`${name} must be a string`)
  return value
}

/** A boolean argument, false where it is left out. */
function yes(name: string, value: unknown): boolean {
  if (value === undefined || value === null) return false
  if (typeof value !== 'boolean') throw misshapen(`${name} must be true or false`)
  return value
}

/** A whole-number argument, or null where it is left out. */
function whole(name: string, value: unknown): number | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw misshapen(`${name} must be a whole number`)
  }
  return value
}
