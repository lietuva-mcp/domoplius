import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { withoutDate } from '#test/markdown'
import { closeWorlds, world } from '#test/world'

afterEach(closeWorlds)

const FLAT =
  '/skelbimai/parduodamas-3-kambariu-butas-vilniuje-senamiestyje-j-basanaviciaus-g-8810362.html'

test("a listing answers its price, overview, place, days, every detail and the seller's text", async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', { link: `${site.origin}${FLAT}` })
  assert.equal(answer.isError, false, answer.text)
  const text = withoutDate(answer.text)
  assert.equal(
    text.slice(0, text.indexOf('### Description')),
    [
      '## 3 kambarių butas Vilniuje Senamiestyje, J. Basanavičiaus g. (8810362)',
      '',
      '**Deal:** sale',
      '**Price:** 329000 €',
      '**Per unit:** 5143 €/m²',
      '**Area:** 63.97 m²',
      '**Rooms:** 3',
      '**Floor:** 2 of 4',
      '**Built:** 1940',
      '**Place:** Vilnius, Senamiestis, J. Basanavičiaus g.',
      '**Promoted:** yes, 7 stars',
      '**Added:** 2026-10-26',
      '**Updated:** 2026-11-27',
      `**Link:** [open](${site.origin}${FLAT})`,
      '',
      '### Details',
      '',
      '| Detail | Value |',
      '| --- | --- |',
      '| Fit-out | Įrengtas |',
      '| Construction | Mūrinis |',
      '| Heating | Centrinis šildymas |',
      '| Features | Kodinė laiptinės spyna, Aukštos lubos |',
      '',
      '',
    ].join('\n'),
  )
  assert.match(text, /^> PARDUODAMAS JAUKUS IR TVARKINGAS 3 KAMBARIŲ BUTAS/m)
  assert.match(text, /_Source: Domoplius\.lt, public pages, read DATE\._$/)
})

test("the seller's or agent's name, phone and e-mail on the page are never answered", async () => {
  const { client, site } = await world()
  for (const id of ['8810362', '8815789', '8813938', '8825344']) {
    const answer = await client.call('domoplius_item', {
      link: `${site.origin}/skelbimai/x-${id}.html`,
    })
    assert.equal(answer.isError, false, answer.text)
    assert.doesNotMatch(answer.text, /Vardenis|Pavardenis|Pavyzdys|example\.org|\+3706000000/, id)
  }
})

test("a phone in the seller's text is removed, and a house answers its plot and building", async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', {
    link: `${site.origin}/skelbimai/x-8815789.html`,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^> Tel\. Nr\. \[phone removed\]$/m)
  assert.match(answer.text, /^\*\*Plot:\*\* 3 a$/m)
  assert.match(answer.text, /^\| Building \| Gyvenamasis namas \|$/m)
  assert.match(answer.text, /^\| Condition \| Dalinė apdaila \|$/m)
  assert.doesNotMatch(answer.text, /Fit-out|Basement|127A/)
})

test('a plot is priced per are, with its size and purpose as details and no area or floor', async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', {
    link: `${site.origin}/skelbimai/x-8813938.html`,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^\*\*Per unit:\*\* 4466 €\/a$/m)
  assert.match(answer.text, /^\| Plot, a \| 51\.5 \|$/m)
  assert.match(answer.text, /^\| Purpose \| Kita \|$/m)
  assert.doesNotMatch(answer.text, /\*\*(Area|Floor|Rooms):/)
})

test('a flat for rent says so', async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', {
    link: `${site.origin}/skelbimai/x-8825344.html`,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^\*\*Deal:\*\* rent$/m)
  assert.match(answer.text, /^\*\*Price:\*\* 1200 €$/m)
})

test('a listing with nothing optional answers dashes, never a guess', async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', { link: `${site.origin}/skelbimai/x-5.html` })
  assert.equal(answer.isError, false, answer.text)
  for (const label of ['Price', 'Per unit', 'Place', 'Added', 'Updated']) {
    assert.match(answer.text, new RegExp(`^\\*\\*${label}:\\*\\* —$`, 'm'), label)
  }
  assert.match(answer.text, /^\*\*Promoted:\*\* no$/m)
  assert.match(answer.text, /### Details\n\n—\n\n### Description\n\n—/)
})

test("a link is read however it was copied, and a bare id follows the site's redirect to the listing", async () => {
  const { client, site } = await world()
  const host = site.origin.replace('http://', '')
  for (const link of [
    `${host}${FLAT}`,
    ` ${site.origin}${FLAT}?utm_source=x#map `,
    `${site.origin}/skelbimai/8810362.html`,
  ]) {
    const answer = await client.call('domoplius_item', { link })
    assert.equal(answer.isError, false, `${link}: ${answer.text}`)
    assert.match(answer.text, /\(8810362\)$/m, link)
  }
})

test('a link that is no listing on the site is refused, and the site never asked', async () => {
  const { client, site } = await world()
  for (const link of [
    'https://domoplius.lt.example.com/skelbimai/x-8810362.html',
    `${site.origin}/skelbimai/butai/pardavimas/vilnius`,
    `${site.origin}/skelbimai/x-0.html`,
    'not a link',
    '',
  ]) {
    const answer = await client.call('domoplius_item', { link })
    assert.equal(answer.isError, true, link)
    assert.match(answer.text, /link must be a listing's page on Domoplius\.lt/, link)
  }
  const shaped = await client.call('domoplius_item', { link: 8810362 })
  assert.match(shaped.text, /link must be a string/)
  assert.equal(site.seen.length, 0)
})

test('a listing that is gone is an error saying so', async () => {
  const { client, site } = await world()
  const answer = await client.call('domoplius_item', { link: `${site.origin}/skelbimai/x-1.html` })
  assert.equal(answer.isError, true)
  assert.match(answer.text, /no such page \(HTTP 404\)/)
})

test('a page of another listing, or one the tools cannot read, is an error', async () => {
  const { client, site } = await world()
  for (const id of ['3', '4']) {
    const answer = await client.call('domoplius_item', {
      link: `${site.origin}/skelbimai/x-${id}.html`,
    })
    assert.equal(answer.isError, true, id)
    assert.match(answer.text, /not one these tools can read/, id)
  }
})
