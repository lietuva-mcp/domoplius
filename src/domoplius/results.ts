import type { Search } from '#domoplius/args'
import { listOf, numberOf, objectOf, propsOf, textOf } from '#domoplius/inertia'
import { euros, perUnit } from '#domoplius/money'
import { listingId } from '#domoplius/site'
import { UnreadableError } from '#errors/unreadable-error'
import { withoutContacts } from '#site/contacts'
import type { Page } from '#site/reader'

/** One listing as the search shows it. */
export type Listing = {
  id: string
  url: string
  title: string
  /** The search's short line, its parts between commas: "63.97 m², 1940 metai, 3 kamb., 2 aukštas". */
  details: string
  price: string
  /** The price per square metre, or per are for a plot. */
  perUnit: string
  place: string
  deal: string
  /** The stars its seller paid for, which alone set its place in the search: none for 0. */
  stars: number
}

/** A search page's listings, how many the search holds in all, and its last page. */
export type Results = { listings: Listing[]; total: number; lastPage: number }

/** Results as answered: promoted listings left out where asked, then held to the limit, and how many were left out. */
export type Shown = Results & { leftOut: number }

/** Every listing on a search page, in the site's order; one it cannot place or link is the page being unreadable. */
export function readResults(page: Page): Results {
  const props = propsOf(page.text, 'Search')
  const pagination = objectOf(props.pagination)
  const total = numberOf(pagination?.total)
  const lastPage = numberOf(pagination?.last_page)
  if (total === null || lastPage === null) throw new UnreadableError()
  return {
    listings: listOf(props.properties).map((value) => listingOf(value, page.at)),
    total,
    lastPage,
  }
}

/** The listings a call answers: without the promoted ones where it asked, then no more than its limit. */
export function shown(results: Results, search: Search): Shown {
  const kept = search.withoutPromoted
    ? results.listings.filter((listing) => listing.stars === 0)
    : results.listings
  return {
    ...results,
    listings: kept.slice(0, search.limit),
    leftOut: results.listings.length - kept.length,
  }
}

function listingOf(value: unknown, at: URL): Listing {
  const listing = objectOf(value)
  const id = textOf(listing?.id)
  const url = new URL(textOf(listing?.url) || '/', at)
  const title = withoutContacts(textOf(listing?.title))
  if (listing === null || id === '' || title === '') throw new UnreadableError()
  if (url.origin !== at.origin || listingId(url.pathname) !== id) throw new UnreadableError()
  const plot = numberOf(listing.pricePerAra)
  return {
    id,
    url: url.href,
    title,
    details: textOf(listing.metaInfo)
      .split(/\s*\|\s*/)
      .filter(Boolean)
      .join(', '),
    price: euros(numberOf(listing.price)),
    perUnit: plot === null ? perUnit(numberOf(listing.pricePerSqm), 'm²') : perUnit(plot, 'a'),
    place: [textOf(listing.city), textOf(listing.microdistrict)].filter(Boolean).join(', '),
    deal: textOf(listing.saleType),
    stars: Math.max(0, numberOf(listing.raiseUnits) ?? 0),
  }
}
