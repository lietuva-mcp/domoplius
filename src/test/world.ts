import type { ServerResponse } from 'node:http'
import { configFrom } from '#config'
import { serverFor } from '#serve'
import { Client } from '#test/client'
import { FakeSite, html, redirect } from '#test/fake-site'
import {
  BARE_PAGE,
  CHALLENGE_PAGE,
  CHANGED_PAGE,
  EMPTY_PAGE,
  FLAT_PAGE,
  HOUSE_PAGE,
  LAST_PAGE,
  MIXED_PAGE,
  OTHER_COMPONENT_PAGE,
  PLOT_PAGE,
  PLOTS_PAGE,
  RENT_PAGE,
  SEARCH_PAGE,
  searchWithLink,
  searchWithTitle,
} from '#test/pages'

/** A promise and the function that settles it. */
type Latch = { done: Promise<void>; open: () => void }

function latch(): Latch {
  let open: () => void = () => undefined
  const done = new Promise<void>((resolve) => {
    open = resolve
  })
  return { done, open }
}

export type World = {
  client: Client
  site: FakeSite
  /** Another origin, which a redirect must never reach. */
  elsewhere: FakeSite
  /** The slow search reached the site, and the site saw it dropped. */
  slow: { asked: Promise<void>; dropped: Promise<void> }
}

/** Every answer is read at this moment: noon in Vilnius on 2026-11-29. */
export const NOW = new Date('2026-11-29T10:00:00Z')

type Answer = (response: ServerResponse, origins: { elsewhere: string }) => void

/** How the fake site answers a search page, by its path and query. */
const SEARCHES: Record<string, Answer> = {
  '/skelbimai/butai/pardavimas/vilnius': (response) => html(response, SEARCH_PAGE),
  '/skelbimai/butai/pardavimas/vilnius/zverynas?page=2': (response) => html(response, LAST_PAGE),
  '/skelbimai/sklypai/pardavimas/vilnius': (response) => html(response, PLOTS_PAGE),
  '/skelbimai/butai/pardavimas/vilnius/2-kambariu': (response) => html(response, SEARCH_PAGE),
}

/** How the fake site answers a search for a town these tests name, whatever the type, deal or page. */
const TOWNS: Record<string, Answer> = {
  mixed: (response) => html(response, MIXED_PAGE),
  nothing: (response) => html(response, EMPTY_PAGE),
  changed: (response) => html(response, CHANGED_PAGE),
  home: (response) => html(response, OTHER_COMPONENT_PAGE),
  untitled: (response) => html(response, searchWithTitle('  ')),
  contacts: (response) =>
    html(response, searchWithTitle('Butas Vilniuje, skambinti 8 612 34567 arba ana@example.org')),
  offsite: (response, { elsewhere }) =>
    html(response, searchWithLink(`${elsewhere}/skelbimai/butas-1.html`)),
  unlinked: (response) => html(response, searchWithLink('/naujienos/')),
  huge: (response) => html(response, 'x'.repeat(13 * 1024 * 1024)),
  403: (response) => html(response, '', 403),
  429: (response) => html(response, '', 429),
  503: (response) => html(response, '', 503),
  challenge: (response) => {
    response.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' })
    response.end(CHALLENGE_PAGE)
  },
  moved: (response) => redirect(response, '/skelbimai/butai/pardavimas/vilnius'),
  away: (response, { elsewhere }) =>
    redirect(response, `${elsewhere}/skelbimai/butai/pardavimas/vilnius`),
  loop: (response) => redirect(response, '/skelbimai/nekilnojamas-turtas/loop'),
}

/** How the fake site answers a listing's page, by its id. */
const LISTINGS: Record<string, Answer> = {
  '8810362': (response) => html(response, FLAT_PAGE),
  '8815789': (response) => html(response, HOUSE_PAGE),
  '8813938': (response) => html(response, PLOT_PAGE),
  '8825344': (response) => html(response, RENT_PAGE),
  // Another listing's page in its place.
  '3': (response) => html(response, FLAT_PAGE),
  '4': (response) => html(response, CHANGED_PAGE),
  '5': (response) => html(response, BARE_PAGE),
}

/** A listing's id alone, as someone shortens a link: the site sends it on to the listing's full path. */
const BARE_LINK = '/skelbimai/8810362.html'
const FLAT_LINK =
  '/skelbimai/parduodamas-3-kambariu-butas-vilniuje-senamiestyje-j-basanaviciaus-g-8810362.html'

const LISTING_PATH = /^\/skelbimai\/(?:[^/]+-)?(\d+)\.html$/

const worlds: World[] = []

/** Closes every world a test made; each test file runs it after each test. */
export async function closeWorlds(): Promise<void> {
  for (const world of worlds.splice(0)) {
    await world.client.close()
    await world.site.close()
    await world.elsewhere.close()
  }
}

/** The server under test, initialized, over a fake of the site; env is the whole environment it starts with. */
export async function world(env: Record<string, string> = {}): Promise<World> {
  const elsewhere = await FakeSite.start((_request, response) => html(response, SEARCH_PAGE))
  const asked = latch()
  const dropped = latch()
  const site = await FakeSite.start((_request, response, url) => {
    const town = url.pathname.split('/').at(-1) ?? ''
    if (town === 'slow') {
      // Never answered: the request stays open until the server drops it.
      response.on('close', dropped.open)
      return asked.open()
    }
    if (url.pathname === BARE_LINK) return redirect(response, FLAT_LINK)
    const id = LISTING_PATH.exec(url.pathname)?.[1]
    const answer =
      id === undefined ? (SEARCHES[`${url.pathname}${url.search}`] ?? TOWNS[town]) : LISTINGS[id]
    if (answer === undefined) return html(response, '', 404)
    return answer(response, { elsewhere: elsewhere.origin })
  })
  const client = new Client(
    serverFor({ ...configFrom(env), origin: new URL(site.origin), now: () => NOW }),
  )
  await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {} })
  const made = { client, site, elsewhere, slow: { asked: asked.done, dropped: dropped.done } }
  worlds.push(made)
  return made
}
