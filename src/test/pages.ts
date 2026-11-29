import { readFileSync } from 'node:fs'

type Props = Record<string, unknown>
type Listing = Record<string, unknown>

/** A page saved from Domoplius.lt and trimmed, its contacts and their phones made up; outside src/, unlinted. */
function fixture(name: string): string {
  return readFileSync(new URL(`../../fixtures/${name}`, import.meta.url), 'utf8')
}

const DATA_PAGE = /data-page="([^"]*)"/

/** page with its Inertia props changed by change, written back as the site escapes them. */
export function edited(page: string, change: (props: Props) => void): string {
  return page.replace(DATA_PAGE, (_whole, attribute: string) => {
    const data = JSON.parse(
      attribute
        .replaceAll('&quot;', '"')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&#x27;', "'")
        .replaceAll('&amp;', '&'),
    ) as { props: Props }
    change(data.props)
    const escaped = JSON.stringify(data)
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
    return `data-page="${escaped}"`
  })
}

function listings(props: Props): Listing[] {
  return props.properties as Listing[]
}

/** Flats for sale in Vilnius, page 1 of 41: six listings, every one with stars. */
export const SEARCH_PAGE = fixture('search.html')
/** Flats in Vilnius, Žvėrynas, page 2 and the last: three listings, none with stars. */
export const LAST_PAGE = fixture('search-last.html')
/** Plots for sale in Vilnius: priced per are. */
export const PLOTS_PAGE = fixture('search-sites.html')
/** A flat for sale, its contact block made up, as every listing's page carries one. */
export const FLAT_PAGE = fixture('item-flat.html')
/** A house, with its plot and many details, and a phone in its description. */
export const HOUSE_PAGE = fixture('item-house.html')
/** A plot: priced per are, with no area, rooms or floor. */
export const PLOT_PAGE = fixture('item-site.html')
/** A flat for rent. */
export const RENT_PAGE = fixture('item-rent.html')

/** The search page with two of its six listings without stars. */
export const MIXED_PAGE = edited(SEARCH_PAGE, (props) => {
  for (const listing of listings(props)) {
    if (listing.id === 8815255 || listing.id === 8805925) listing.raiseUnits = 0
  }
})

/** A search the site has no listings for. */
export const EMPTY_PAGE = edited(SEARCH_PAGE, (props) => {
  props.properties = []
  props.pagination = { current_page: 1, per_page: 20, total: 0, last_page: 1 }
})

/** The search page whose first listing has a title of text and the rest as they are. */
export function searchWithTitle(title: string): string {
  return edited(SEARCH_PAGE, (props) => {
    ;(listings(props)[0] as Listing).title = title
  })
}

/** The search page whose first listing links to url instead of its own page. */
export function searchWithLink(url: string): string {
  return edited(SEARCH_PAGE, (props) => {
    ;(listings(props)[0] as Listing).url = url
  })
}

/** The flat's page with nothing optional left: no price, overview, place, days, details or description. */
export const BARE_PAGE = edited(FLAT_PAGE, (props) => {
  const property = props.property as Listing
  property.id = 5
  property.price = { total: null, perSqM: null, change: 0 }
  property.overview = null
  property.location = {}
  property.stats = {}
  property.details = {}
  property.description = ''
  property.raiseUnits = 0
})

/** A page of another component: not a search, though it answers 200. */
export const OTHER_COMPONENT_PAGE = SEARCH_PAGE.replace(
  /(&quot;component&quot;:\s*&quot;)Search/,
  '$1Home',
)

export const CHANGED_PAGE = '<!doctype html><html><body><h1>Puslapis pasikeitė</h1></body></html>'

export const CHALLENGE_PAGE =
  '<!doctype html><html><head><title>Just a moment...</title></head><body>Checking your browser.</body></html>'
