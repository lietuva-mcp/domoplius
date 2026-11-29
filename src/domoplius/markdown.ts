import { MOST_ROOMS, type Search } from '#domoplius/args'
import type { Item } from '#domoplius/item'
import type { Shown } from '#domoplius/results'
import { fields, heading, link, MISSING, quoted, sourceLine, table } from '#site/markdown'

const SITE = 'Domoplius.lt'
const SOURCE = `${SITE}, public pages`

const TYPE_NAMES: Record<Search['type'], string> = {
  all: 'property',
  flats: 'flats',
  houses: 'houses, cottages and gardens',
  plots: 'plots',
  commercial: 'commercial premises',
  garages: 'garages',
}

/** A search's answer: a heading naming the search, a row per listing, and the source; nothing found is a sentence. */
export function searchMarkdown(search: Search, results: Shown, read: Date): string {
  const { listings, total, lastPage, leftOut } = results
  const source = sourceLine(SOURCE, read)
  const next = search.page < lastPage ? [`More on page ${search.page + 1} of ${lastPage}.`] : []
  if (listings.length === 0 && leftOut > 0) {
    const all = `Every listing on page ${search.page} of ${described(search)} on ${SITE} is promoted, and all ${leftOut} were left out.`
    return [[all, ...next].join(' '), source].join('\n\n')
  }
  if (listings.length === 0)
    return [`No listings of ${described(search)} on ${SITE}.`, source].join('\n\n')
  const without = search.withoutPromoted ? ['without promoted'] : []
  const rows = listings.map((listing) => [
    listing.id,
    listing.title,
    listing.details,
    listing.price,
    listing.perUnit,
    listing.place,
    listing.deal,
    listing.stars === 0 ? 'no' : `yes, ${stars(listing.stars)}`,
    link(listing.url),
  ])
  const asked = [
    described(search),
    ...without,
    `page ${search.page}`,
    `${listings.length} of ${total}`,
  ]
  return [
    heading(`${SITE}: ${asked.join(', ')}`),
    table(
      ['ID', 'Title', 'Details', 'Price', 'Per unit', 'Place', 'Deal', 'Promoted', 'Link'],
      rows,
    ),
    ...promotedNote(search, results),
    ...next,
    source,
  ].join('\n\n')
}

/** A search page the site does not have: past the last page, or a place it has no page for. */
export function notFoundMarkdown(search: Search, read: Date): string {
  return [notFound(search), sourceLine(SOURCE, read)].join('\n\n')
}

function notFound(search: Search): string {
  if (search.page > 1)
    return `Page ${search.page} of ${described(search)} on ${SITE} is past its last.`
  if (search.rooms !== null || search.withoutAgents) {
    return (
      `${SITE} has no page of ${described(search)}: it makes pages by rooms, and of owners' own listings, for a few ` +
      'towns only. Leave rooms and without_agents out, and read the rooms in each row.'
    )
  }
  return (
    `${SITE} has no page of ${described(search)}: name the town, and the district within it, as the site does, ` +
    'such as "Vilnius" and "Žvėrynas", or "Klaipėda".'
  )
}

/** What the answer says of promoted listings: how many it shows, or how many it left out; nothing where none. */
function promotedNote(search: Search, results: Shown): string[] {
  if (search.withoutPromoted) {
    const { leftOut } = results
    if (leftOut === 0) return []
    return [
      leftOut === 1
        ? '1 promoted listing on this page was left out.'
        : `${leftOut} promoted listings on this page were left out.`,
    ]
  }
  const promoted = results.listings.filter((listing) => listing.stars > 0).length
  if (promoted === 0) return []
  const verb = promoted === 1 ? 'is' : 'are'
  return [
    `${promoted} of these ${verb} promoted: their sellers paid for stars, and the site lists more stars first, ` +
      'which says nothing of how well they match.',
  ]
}

/** A listing's answer: its values as label lines, its details as a table, the seller's text quoted, and the source. */
export function itemMarkdown(item: Item, url: string, read: Date): string {
  const rows = item.features === '' ? item.details : [...item.details, ['Features', item.features]]
  const details = rows.length === 0 ? MISSING : table(['Detail', 'Value'], rows)
  return [
    heading(`${item.title} (${item.id})`),
    fields([
      ['Deal', item.deal],
      ['Price', item.price],
      ['Per unit', item.perUnit],
      ...item.overview,
      ['Place', item.place],
      ...(item.status === '' ? [] : ([['Status', item.status]] as [string, string][])),
      ['Promoted', item.stars === 0 ? 'no' : `yes, ${stars(item.stars)}`],
      ['Added', item.added],
      ['Updated', item.updated],
      ['Link', link(url)],
    ]),
    '### Details',
    details,
    '### Description',
    quoted(item.description),
    sourceLine(SOURCE, read),
  ].join('\n\n')
}

/** The search as asked: "flats for sale in Vilnius, Žvėrynas", "2-room flats for sale in Vilnius". */
function described(search: Search): string {
  const deal = search.deal === null ? '' : search.deal === 'sale' ? ' for sale' : ' for rent'
  const where = [search.city, search.district].filter((name) => name !== null).join(', ')
  const rooms =
    search.rooms === null
      ? ''
      : search.rooms === MOST_ROOMS
        ? `${MOST_ROOMS}+ room `
        : `${search.rooms}-room `
  const owners = search.withoutAgents ? ', without agents' : ''
  return `${rooms}${TYPE_NAMES[search.type]}${deal}${where === '' ? '' : ` in ${where}`}${owners}`
}

function stars(count: number): string {
  return count === 1 ? '1 star' : `${count} stars`
}
