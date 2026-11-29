import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { tableRows, withoutDate } from '#test/markdown'
import { closeWorlds, world } from '#test/world'

afterEach(closeWorlds)

const VILNIUS_FLATS = { type: 'flats', deal: 'sale', city: 'Vilnius' }

test("a search answers the page's listings in the site's order, each with its line, price, place, deal, stars and page", async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_search', VILNIUS_FLATS)
  assert.equal(answer.isError, false, answer.text)
  const page = (path: string) => `[open](${site.origin}/skelbimai/${path})`
  assert.equal(
    withoutDate(answer.text),
    [
      '## Domoplius.lt: flats for sale in Vilnius, page 1, 6 of 818',
      '',
      '| ID | Title | Details | Price | Per unit | Place | Deal | Promoted | Link |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      `| 8810362 | 3 kambarių butas Vilniuje Senamiestyje, J. Basanavičiaus g. | 63.97 m², 1940 metai, 3 kamb., 2 aukštas | 329000 € | 5143 €/m² | Vilnius, Senamiestis | sale | yes, 7 stars | ${page('parduodamas-3-kambariu-butas-vilniuje-senamiestyje-j-basanaviciaus-g-8810362.html')} |`,
      `| 8794954 | 1 kambario butas Vilniuje Pilaitėje, Pilkalnio g. | 26 m², 2018 metai, 1 kamb., 4 aukštas | 106000 € | 4077 €/m² | Vilnius, Pilaitė | sale | yes, 7 stars | ${page('parduodamas-1-kambario-butas-vilniuje-pilaiteje-pilkalnio-g-8794954.html')} |`,
      `| 8687392 | 2 kambarių butas Vilniuje Šnipiškėse, Linkmenų g. | 45.2 m², 2027 metai, 2 kamb., 4 aukštas | 217000 € | 4801 €/m² | Vilnius, Šnipiškės | sale | yes, 5 stars | ${page('parduodamas-2-kambariu-butas-vilniuje-snipiskese-linkmenu-g-8687392.html')} |`,
      `| 8817901 | 3 kambarių butas Vilniuje, Senamiestyje, Žygimantų g. | 64 m², 1940 metai, 3 kamb., 5 aukštas | 395000 € | 6172 €/m² | Vilnius, Senamiestis | sale | yes, 4 stars | ${page('parduodamas-3-kambariu-butas-vilniuje-senamiestyje-zygimantu-g-8817901.html')} |`,
      `| 8815255 | 3 kambarių butas Vilniuje Vilkpedėje, Vilkpėdės g. | 57 m², 2008 metai, 3 kamb., 3 aukštas | 208000 € | 3649 €/m² | Vilnius, Vilkpedė | sale | yes, 4 stars | ${page('parduodamas-3-kambariu-butas-vilniuje-vilkpedeje-vilkpedes-g-8815255.html')} |`,
      `| 8805925 | 2 kambarių butas Vilniuje Lazdynėliuose, Bukčių g. | 59.38 m², 1981 metai, 2 kamb., 4 aukštas | 229900 € | 3872 €/m² | Vilnius, Lazdynėliai | sale | yes, 4 stars | ${page('parduodamas-2-kambariu-butas-vilniuje-lazdyneliuose-bukciu-g-8805925.html')} |`,
      '',
      '6 of these are promoted: their sellers paid for stars, and the site lists more stars first, which says nothing of how well they match.',
      '',
      'More on page 2 of 41.',
      '',
      '_Source: Domoplius.lt, public pages, read DATE._',
    ].join('\n'),
  )
  assert.deepEqual(
    site.seen.map((url) => `${url.pathname}${url.search}`),
    ['/skelbimai/butai/pardavimas/vilnius'],
  )
})

test("a search is asked as the site's own landing pages are, never by a query filter robots.txt disallows", async () => {
  const { client, site } = await world()
  for (const args of [
    {},
    { type: 'houses', deal: 'rent', city: 'Klaipėda' },
    { city: ' Vilnius ', district: 'Žvėrynas', page: 3 },
    { type: 'plots', city: 'Naujoji Akmenė' },
    { type: 'commercial', deal: 'sale' },
    { type: 'garages', city: 'Šiauliai' },
  ]) {
    await client.call('domoplius_search', args)
  }
  assert.deepEqual(
    site.seen.map((url) => `${url.pathname}${url.search}`),
    [
      '/skelbimai/nekilnojamas-turtas',
      '/skelbimai/namai-kotedzai-sodai/nuoma/klaipeda',
      '/skelbimai/nekilnojamas-turtas/vilnius/zverynas?page=3',
      '/skelbimai/sklypai/naujoji-akmene',
      '/skelbimai/komercines-patalpos/pardavimas',
      '/skelbimai/garazai/siauliai',
    ],
  )
})

test("rooms and owners-only flats are asked as the site's own pages of them", async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_search', { ...VILNIUS_FLATS, rooms: 2 })
  assert.equal(answer.isError, false, answer.text)
  assert.match(
    answer.text,
    /^## Domoplius\.lt: 2-room flats for sale in Vilnius, page 1, 6 of 818$/m,
  )
  for (const args of [
    { ...VILNIUS_FLATS, rooms: 1 },
    { ...VILNIUS_FLATS, rooms: 4 },
    { type: 'flats', deal: 'rent', city: 'Vilnius', without_agents: true },
  ]) {
    await client.call('domoplius_search', args)
  }
  assert.deepEqual(
    site.seen.map((url) => url.pathname),
    [
      '/skelbimai/butai/pardavimas/vilnius/2-kambariu',
      '/skelbimai/butai/pardavimas/vilnius/1-kambario',
      '/skelbimai/butai/pardavimas/vilnius/4-kambariu-ir-daugiau',
      '/skelbimai/butai/nuoma/vilnius/be-tarpininku',
    ],
  )
})

test('rooms in a town the site makes no such page for is a sentence saying to read the rows', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', {
    type: 'flats',
    deal: 'rent',
    city: 'Kaunas',
    rooms: 4,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.match(
    answer.text,
    /^Domoplius\.lt has no page of 4\+ room flats for rent in Kaunas: it makes pages by rooms, and of owners' own listings, for a few towns only\./,
  )
  const owners = await client.call('domoplius_search', {
    type: 'flats',
    deal: 'sale',
    city: 'Kaunas',
    without_agents: true,
  })
  assert.match(
    owners.text,
    /^Domoplius\.lt has no page of flats for sale in Kaunas, without agents:/,
  )
})

test('a plot is priced per are, and limit cuts the list at its first listings', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', {
    type: 'plots',
    deal: 'sale',
    city: 'Vilnius',
    limit: 2,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(
    tableRows(answer.text).map((row) => [row[0], row[2], row[3], row[4]]),
    [
      ['8813938', '51.5 a (0.52 ha), Kita', '230000 €', '4466 €/a'],
      ['8824300', '72.37 a (0.72 ha), Komercinei veiklai', '1590000 €', '21970 €/a'],
    ],
  )
  assert.match(answer.text, /^## Domoplius\.lt: plots for sale in Vilnius, page 1, 2 of 171$/m)
  assert.match(answer.text, /^More on page 2 of 9\.$/m)
})

test('the last page says no more', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', {
    type: 'flats',
    deal: 'sale',
    city: 'Vilnius',
    district: 'Žvėrynas',
    page: 2,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.match(
    answer.text,
    /^## Domoplius\.lt: flats for sale in Vilnius, Žvėrynas, page 2, 3 of 30$/m,
  )
  assert.equal(tableRows(answer.text).length, 3)
  assert.doesNotMatch(answer.text, /More on page|promoted/)
})

test('a page past the last is a sentence saying so', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', {
    ...VILNIUS_FLATS,
    district: 'Žvėrynas',
    page: 3,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(
    withoutDate(answer.text),
    'Page 3 of flats for sale in Vilnius, Žvėrynas on Domoplius.lt is past its last.\n\n' +
      '_Source: Domoplius.lt, public pages, read DATE._',
  )
})

test('a town the site has no page for is a sentence saying how to name one', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', { type: 'flats', city: 'Atlantida' })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^Domoplius\.lt has no page of flats in Atlantida: name the town/)
})

test('without_promoted leaves out the listings with stars, says how many, and limit counts what is left', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', {
    city: 'mixed',
    without_promoted: true,
    limit: 1,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(
    tableRows(answer.text).map((row) => [row[0], row[7]]),
    [['8815255', 'no']],
  )
  assert.match(
    answer.text,
    /^## Domoplius\.lt: property in mixed, without promoted, page 1, 1 of 818$/m,
  )
  assert.match(answer.text, /^4 promoted listings on this page were left out\.$/m)
})

test('a page of promoted listings alone, left out, says so and points to the next page', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', { ...VILNIUS_FLATS, without_promoted: true })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(
    withoutDate(answer.text),
    'Every listing on page 1 of flats for sale in Vilnius on Domoplius.lt is promoted, and all 6 were left out. ' +
      'More on page 2 of 41.\n\n_Source: Domoplius.lt, public pages, read DATE._',
  )
})

test('a search the site has no listings for is a sentence', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', { type: 'garages', city: 'nothing' })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^No listings of garages in nothing on Domoplius\.lt\.$/m)
})

test('a phone or e-mail address in a title is removed', async () => {
  const { client } = await world()
  const answer = await client.call('domoplius_search', { city: 'contacts' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(
    tableRows(answer.text)[0]?.[1],
    'Butas Vilniuje, skambinti [phone removed] arba [email removed]',
  )
})

test('a page these tools cannot read is an error, never an empty answer', async () => {
  const { client } = await world()
  for (const city of ['changed', 'home', 'untitled', 'offsite', 'unlinked']) {
    const answer = await client.call('domoplius_search', { city })
    assert.equal(answer.isError, true, city)
    assert.match(answer.text, /not one these tools can read/, city)
  }
})

test('bad arguments are refused before the site is asked', async () => {
  const { client, site } = await world()
  for (const [args, said] of [
    [{ type: 'castles' }, /type must be one of all, flats, houses, plots, commercial, garages/],
    [{ deal: 'buy' }, /deal must be one of sale, rent/],
    [{ district: 'Žvėrynas' }, /district needs its city/],
    [{ city: '!!!' }, /city must be a place's name/],
    [{ city: 'x'.repeat(61) }, /city must be a place's name/],
    [{ city: 7 }, /city must be a string/],
    [{ page: 0 }, /page must be 1 to 500/],
    [{ page: 501 }, /page must be 1 to 500/],
    [{ page: 1.5 }, /page must be a whole number/],
    [{ limit: 21 }, /limit must be 1 to 20/],
    [{ without_promoted: 'yes' }, /without_promoted must be true or false/],
    [{ ...VILNIUS_FLATS, rooms: 0 }, /rooms must be 1 to 4/],
    [{ ...VILNIUS_FLATS, rooms: 5 }, /rooms must be 1 to 4/],
    [{ ...VILNIUS_FLATS, rooms: 2, without_agents: true }, /ask for one of them/],
    [
      { type: 'houses', deal: 'sale', city: 'Vilnius', rooms: 2 },
      /need type "flats", a deal and a city/,
    ],
    [{ type: 'flats', city: 'Vilnius', rooms: 2 }, /need type "flats", a deal and a city/],
    [{ type: 'flats', deal: 'sale', rooms: 2 }, /need type "flats", a deal and a city/],
    [{ ...VILNIUS_FLATS, district: 'Žvėrynas', without_agents: true }, /and no district/],
    [{ without_agents: 1 }, /without_agents must be true or false/],
  ] as const) {
    const answer = await client.call('domoplius_search', args)
    assert.equal(answer.isError, true, JSON.stringify(args))
    assert.match(answer.text, said, JSON.stringify(args))
  }
  assert.equal(site.seen.length, 0)
})
