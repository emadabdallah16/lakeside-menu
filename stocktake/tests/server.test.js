import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { clover, demo } from '../server/inventory.js'
import { createApp } from '../server/app.js'
import { history, csv } from '../server/history.js'

const auth = { region: 'sandbox', merchant: 'TEST1', token: 'fakeToken' }
const scope = 'test'
function fakeClover({ stock = 6, failStock = false } = {}) {
  const calls = []
  const item = { id: 'A1', name: 'Soda', price: 222, cost: 98, code: '012345678905', sku: 'SODA' }
  const inventory = clover(auth, async (raw, { method, body, headers }) => {
    const url = new URL(raw)
    assert.equal(url.origin, 'https://apisandbox.dev.clover.com')
    assert.equal(headers.Authorization, 'Bearer fakeToken')
    const filter = url.searchParams.get('filter')
    const path = url.pathname.split('/TEST1/')[1]
    calls.push([method, path, body ? JSON.parse(body) : filter])
    if (path === 'items')
      return Response.json({
        elements: ['itemCode=' + item.code, 'sku=SODA'].includes(filter) ? [item] : [],
      })
    if (path === 'items/A1') {
      if (body) Object.assign(item, JSON.parse(body))
      return Response.json(item)
    }
    if (path === 'item_stocks/A1') {
      if (body) {
        if (failStock) return new Response(null, { status: 403 })
        stock = JSON.parse(body).quantity
        return new Response(null, { status: 204 })
      }
      if (stock === null) return new Response(null, { status: 404 })
      return Response.json({ quantity: stock })
    }
    return new Response(null, { status: 404 })
  })
  return { inventory, calls }
}
async function fixture(t, inventory = demo(), staff, readOnly = false) {
  const log = history(':memory:', scope)
  const app = createApp({
    inventory,
    log,
    readOnly,
    mode: staff ? 'sandbox' : 'demo',
    staff,
    currency: 'CAD',
    countId: scope,
    store: 'Test',
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    log.close()
  })
  return async (path, data, cookie = '', marker = '1') => {
    const result = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      body: data ? JSON.stringify(data) : undefined,
      headers: { cookie, 'content-type': 'application/json', 'X-Stocktake': marker },
    })
    const text = await result.text()
    return {
      status: result.status,
      cookie: result.headers.get('set-cookie'),
      data: text.startsWith('{') ? JSON.parse(text) : text,
    }
  }
}
test('Clover UPC normalization, SKU, price cents and stock update', async (t) => {
  const { inventory, calls } = fakeClover()
  const send = await fixture(t, inventory)
  const { item } = (await send('lookup?code=0012345678905')).data
  assert.equal(item.quantity, 6)
  assert.equal(item.price, 222)
  assert.equal(item.cost, 98)
  assert.equal(calls[0][2], 'itemCode=0012345678905')
  assert.equal(calls[1][2], 'itemCode=012345678905')
  assert.equal((await send('lookup?code=SODA')).data.item.id, item.id)
  const result = await send('items/A1', {
    counted: true,
    version: item.version,
    changes: { price: 249, cost: 110, quantity: 0 },
  })
  assert.equal(result.status, 200)
  assert.equal(result.data.item.quantity, 0)
  assert.deepEqual(
    calls.filter(([m]) => m !== 'GET'),
    [
      ['POST', 'items/A1', { price: 249, cost: 110 }],
      ['PUT', 'item_stocks/A1', { quantity: 0 }],
    ],
  )
  assert.equal((await send('activity')).data.total, 1)
  assert.match((await send('export')).data, /"0.98","1.10","2.22","2.49"/)
})
test('missing stock uses POST, unchanged count logs without a second write', async (t) => {
  const { inventory, calls } = fakeClover({ stock: null })
  const send = await fixture(t, inventory)
  for (let i = 0; i < 2; i++) {
    const { version } = (await send('items/A1')).data
    assert.equal(
      (await send('items/A1', { counted: true, version, changes: { quantity: 11 } })).status,
      200,
    )
  }
  assert.deepEqual(
    calls.filter(([m]) => m !== 'GET'),
    [['POST', 'item_stocks/A1', { quantity: 11 }]],
  )
  const { rows, total } = (await send('activity')).data
  assert.equal(total, 1)
  assert.equal(rows.length, 2)
})
test('partial save is flagged, no automatic retry or successful count', async (t) => {
  const { inventory, calls } = fakeClover({ failStock: true })
  const send = await fixture(t, inventory)
  const { version } = (await send('items/A1')).data
  const response = await send('items/A1', {
    version,
    counted: true,
    changes: { price: 260, quantity: 3 },
  })
  assert.equal(response.status, 502)
  assert.equal(response.data.uncertain, true)
  assert.equal(calls.filter(([m]) => m === 'PUT').length, 1)
  assert.equal((await send('activity')).data.total, 0)
  assert.equal((await send('items/A1')).data.price, 260)
})
test('server authentication, CSRF header, separate staff and stale save rejection', async (t) => {
  const send = await fixture(t, demo(), { Jamie: 'fresh-password-1', Sam: 'fresh-password-2' })
  for (const path of ['export', 'activity', 'items', 'lookup?code=12345670', 'items/cola'])
    assert.equal((await send(path)).status, 401)
  const login = await send('login', { user: 'Jamie', password: 'fresh-password-1' })
  assert.match(login.cookie, /HttpOnly.*Secure.*SameSite=Strict/)
  const first = login.cookie.split(';')[0]
  const second = (await send('login', { user: 'Sam', password: 'fresh-password-2' })).cookie.split(
    ';',
  )[0]
  const { version } = (await send('items/cola', null, first)).data
  const edit = { version, changes: { quantity: 10 }, counted: true }
  assert.equal((await send('items/cola', edit, first, '')).status, 403)
  assert.equal((await send('items/cola', edit, first)).status, 200)
  const stale = await send('items/cola', { ...edit, changes: { quantity: 12 } }, second)
  assert.equal(stale.status, 409)
  assert.equal(stale.data.current.quantity, 10)
  assert.equal(stale.data.current.last.user, 'Jamie')
  assert.equal((await send('activity', null, second)).data.rows[0].user, 'Jamie')
  await send('logout', {}, first)
  assert.equal((await send('activity', null, first)).status, 401)
})
test('simultaneous saves are serialized and malformed amounts refused', async (t) => {
  const inventory = demo()
  const write = inventory.write
  inventory.write = async (...args) => {
    await new Promise((r) => setTimeout(r, 50))
    await write(...args)
  }
  const send = await fixture(t, inventory)
  const { version } = (await send('items/bar')).data
  for (const changes of [
    { quantity: -1 },
    { quantity: 1.2345 },
    { quantity: null },
    { quantity: 2, name: 'x' },
    { quantity: 2, cost: 3.1 },
  ]) {
    assert.equal((await send('items/bar', { version, counted: true, changes })).status, 400)
  }
  const results = await Promise.all(
    [5, 9].map((quantity) => send('items/bar', { counted: true, changes: { quantity }, version })),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
})
test('price-only edit, CSV formula protection and missing products', async (t) => {
  const send = await fixture(t)
  const { version } = (await send('items/cola')).data
  assert.equal(
    (await send('items/cola', { version, counted: false, changes: { cost: 99 } })).status,
    200,
  )
  const { rows, total } = (await send('activity')).data
  assert.equal(total, 0)
  assert.ok(csv([{ ...rows[0], name: '=X()' }]).includes("'=X()"))
  assert.equal((await send('lookup?code=0000')).status, 404)
})
test('read-only mode blocks all inventory writes on the server', async (t) => {
  const { inventory, calls } = fakeClover()
  const send = await fixture(t, inventory, null, true)
  const { version } = (await send('items/A1')).data
  assert.equal(
    (await send('items/A1', { version, changes: { quantity: 13 }, counted: true })).status,
    403,
  )
  assert.equal(calls.filter(([m]) => m !== 'GET').length, 0)
  assert.equal((await send('activity')).data.total, 0)
})

// Mimic both legacy expanded arrays and the usual nested { elements } responses.
function catalog() {
  const calls = []
  const state = {
    name: 'Cola',
    categories: ['DRINK', 'FRONT'],
    useDefaults: true,
    taxes: [],
    gst: 500000,
    denyRates: false,
    ignoreRemoval: false,
  }
  const inventory = clover(auth, async (raw, { method, body }) => {
    const url = new URL(raw)
    const path = url.pathname.split('/TEST1/')[1]
    const payload = body && JSON.parse(body)
    if (method === 'POST') calls.push({ path, remove: url.searchParams.get('delete'), payload })
    if (path === 'items/A1') {
      if (payload?.name) state.name = payload.name
      if (payload?.defaultTaxRates !== undefined) state.useDefaults = payload.defaultTaxRates
      const item = {
        id: 'A1',
        name: state.name,
        price: 300,
        cost: 125,
        defaultTaxRates: state.useDefaults,
      }
      const expand = url.searchParams.get('expand') || ''
      if (expand.includes('categories'))
        item.categories = { elements: state.categories.map((id) => ({ id })) }
      if (expand.includes('taxRates')) item.taxRates = state.taxes.map((id) => ({ id }))
      return Response.json(item)
    }
    if (path === 'item_stocks/A1') return Response.json({ quantity: 42 })
    if (path === 'categories')
      return Response.json({
        elements: [
          { id: 'DRINK', name: 'Drinks' },
          { id: 'FRONT', name: 'Front counter' },
          { id: 'NEW', name: 'Soda' },
          { id: 'OLD', name: 'Retired', deleted: true },
        ],
      })
    if (path === 'tax_rates')
      return state.denyRates
        ? new Response(null, { status: 403 })
        : Response.json({
            elements: [
              { id: 'GST', name: 'GST', rate: state.gst, isDefault: true },
              { id: 'FEE', name: 'Deposit', taxAmount: 10 },
              { id: 'OLD', name: 'Retired', deletedTime: 123 },
            ],
          })
    if (['category_items', 'tax_rate_items'].includes(path)) {
      const category = path === 'category_items'
      const field = category ? 'categories' : 'taxes'
      const current = new Set(state[field])
      for (const row of payload.elements) {
        assert.equal(row.item.id, 'A1')
        const target = row[category ? 'category' : 'taxRate'].id
        if (url.searchParams.get('delete') === 'true') {
          if (!state.ignoreRemoval) current.delete(target)
        } else current.add(target)
      }
      state[field] = [...current]
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: 404 })
  })
  return { inventory, calls, state }
}
const details = 'items/A1/settings'
test('renames, category deltas, custom percentages and flat fees are item-only and audited', async (t) => {
  const { inventory, calls } = catalog()
  const send = await fixture(t, inventory)
  const first = (await send(details)).data
  assert.deepEqual(first.settings.taxes.ids, ['GST'])
  assert.equal(first.settings.taxes.options.length, 2)
  assert.equal(first.settings.categories.options.length, 3)
  const edit = await send(details, {
    version: first.version,
    changes: {
      name: '  Lime Cola  ',
      categoryIds: ['NEW', 'FRONT'],
      taxes: { useDefaults: false, ids: ['GST', 'FEE'] },
    },
  })
  assert.equal(edit.status, 200, JSON.stringify(edit.data))
  assert.equal(edit.data.item.name, 'Lime Cola')
  assert.deepEqual(edit.data.item.settings.taxes.ids, ['FEE', 'GST'])
  assert.deepEqual(calls, [
    { path: 'items/A1', remove: null, payload: { name: 'Lime Cola' } },
    {
      path: 'category_items',
      remove: 'false',
      payload: { elements: [{ item: { id: 'A1' }, category: { id: 'NEW' } }] },
    },
    {
      path: 'category_items',
      remove: 'true',
      payload: { elements: [{ item: { id: 'A1' }, category: { id: 'DRINK' } }] },
    },
    { path: 'items/A1', remove: null, payload: { defaultTaxRates: false } },
    {
      path: 'tax_rate_items',
      remove: 'false',
      payload: {
        elements: [
          { item: { id: 'A1' }, taxRate: { id: 'FEE' } },
          { item: { id: 'A1' }, taxRate: { id: 'GST' } },
        ],
      },
    },
  ])
  const activity = (await send('activity')).data
  assert.equal(activity.total, 0)
  assert.equal(activity.rows[0].before.name, 'Cola')
  assert.match(activity.rows[0].taxes, /Deposit/)
  assert.equal(activity.rows[0].settings, undefined)
  assert.match((await send('export')).data, /Lime Cola.*Front counter.*Deposit/)
  assert.equal((await send('activity?recent=1')).data.rows.length, 0)
})
test('remove one fee, clear all taxes, and restore inherited taxes', async (t) => {
  const { inventory, state, calls } = catalog()
  state.useDefaults = false
  state.taxes = ['GST', 'FEE']
  const send = await fixture(t, inventory)
  async function change(taxes) {
    const { version } = (await send(details)).data
    const result = await send(details, { version, changes: { taxes } })
    assert.equal(result.status, 200, JSON.stringify(result.data))
    return result.data.item.settings.taxes
  }
  assert.deepEqual((await change({ useDefaults: false, ids: ['GST'] })).ids, ['GST'])
  assert.deepEqual(calls[0], {
    path: 'tax_rate_items',
    remove: 'true',
    payload: { elements: [{ item: { id: 'A1' }, taxRate: { id: 'FEE' } }] },
  })
  assert.deepEqual((await change({ useDefaults: false, ids: [] })).ids, [])
  const last = await change({ useDefaults: true, ids: [] })
  assert.deepEqual(last.ids, ['GST'])
  assert.equal(last.useDefaults, true)
})
test('rejects unknown, removed, duplicate and stale selections before writing', async (t) => {
  const { inventory, state, calls } = catalog()
  const send = await fixture(t, inventory)
  const { version } = (await send(details)).data
  for (const changes of [
    { name: '  ' },
    { name: 'A\nB' },
    { categoryIds: ['OLD'] },
    { categoryIds: ['NEW', 'NEW'] },
    { price: 155 },
    { taxes: { useDefaults: true, ids: ['FEE'] } },
    { taxes: { useDefaults: false, ids: ['OLD'] } },
    { taxes: { useDefaults: false, ids: ['BAD'] } },
  ]) {
    assert.equal((await send(details, { version, changes })).status, 400)
  }
  state.gst = 1000000
  assert.equal((await send(details, { version, changes: { name: 'Taken' } })).status, 409)
  assert.equal(calls.length, 0)
})
test('unavailable tax permissions block tax edits but allow renaming, and readback failures surface', async (t) => {
  const { inventory, state, calls } = catalog()
  state.denyRates = true
  const send = await fixture(t, inventory)
  const first = (await send(details)).data
  assert.match(first.settings.taxes.error, /permissions/)
  assert.equal(
    (
      await send(details, {
        version: first.version,
        changes: { taxes: { useDefaults: false, ids: [] } },
      })
    ).status,
    400,
  )
  assert.equal(calls.length, 0)
  assert.equal(
    (await send(details, { version: first.version, changes: { name: 'Cola Zero' } })).status,
    200,
  )
  state.ignoreRemoval = true
  const { version } = (await send(details)).data
  assert.equal((await send(details, { version, changes: { categoryIds: [] } })).data.uncertain, true)
  assert.equal((await send('activity')).data.rows.length, 1)
})
test('settings share read-only restrictions, authentication and stale checks with stock edits', async (t) => {
  const { inventory, calls } = catalog()
  const locked = await fixture(t, inventory, null, true)
  const { version } = (await locked(details)).data
  assert.equal((await locked(details, { version, changes: { name: 'New' } })).status, 403)
  const staff = await fixture(t, inventory, { Sam: 'a-test-password' })
  assert.equal((await staff(details)).status, 401)
  assert.equal((await staff(details, { version, changes: { name: 'New' } })).status, 401)
  assert.equal(calls.length, 0)
  const send = await fixture(t, inventory)
  const initial = (await send('items/A1')).data
  assert.equal((await send(details, { version, changes: { categoryIds: [] } })).status, 200)
  assert.equal(
    (await send('items/A1', { version: initial.version, counted: true, changes: { quantity: 50 } }))
      .status,
    409,
  )
})
test('custom tax assignments omitted by the item expansion are verified from filtered rates', async (t) => {
  const { cloverSettings } = await import('../server/settings.js')
  const settings = cloverSettings(async (path) => {
    const url = new URL(path, 'https://example.test')
    if (url.pathname === '/categories') return { elements: [] }
    if (url.searchParams.get('filter') === 'items.id=A1') return { elements: [] }
    return { elements: [{ id: 'GST', name: 'GST', rate: 500000, isDefault: true }] }
  })
  const groups = await settings.read({ id: 'A1', defaultTaxRates: false, categories: [] })
  assert.deepEqual(groups.taxes.ids, [])
  assert.equal(groups.taxes.useDefaults, false)
  assert.equal(groups.taxes.options[0].name, 'GST')
})

test('a confirmed miss offers creation, while upstream errors and invalid inputs never create', async (t) => {
  const { inventory, calls } = fakeClover()
  const send = await fixture(t, inventory)
  const miss = await send('lookup?code=0000')
  assert.equal(miss.status, 404)
  assert.equal(miss.data.missingCode, '0000')
  for (const payload of [
    { code: '', name: 'Tea' },
    { code: 7, name: 'Tea' },
    { code: 'a=b', name: 'Tea' },
    { code: '123', name: ' ' },
    { code: '123', name: 'a\nb' },
    { code: '123', name: 'x'.repeat(256) },
    { code: '123', name: 'Tea', price: 0 },
  ])
    assert.equal((await send('items', payload)).status, 400)
  for (const code of ['SODA', '0012345678905', '012345678905'])
    assert.equal((await send('items', { code, name: 'Another soda' })).status, 409)
  assert.equal(calls.filter(([method]) => method === 'POST').length, 0)
  const readOnly = await fixture(t, demo(), null, true)
  assert.equal((await readOnly('items', { name: 'Water', code: '012' })).status, 403)
  const blocked = await fixture(
    t,
    clover(auth, async (url, { method }) => {
      assert.equal(method, 'GET')
      return new Response(null, { status: 404 })
    }),
  )
  assert.equal((await blocked('lookup?code=100')).data.missingCode, undefined)
  assert.equal((await blocked('items', { name: 'Test', code: '100' })).status, 404)
})

test('concurrent UPC and EAN submissions create one item and immediately return a usable version', async (t) => {
  const inv = demo()
  const create = inv.create
  let writes = 0
  inv.create = async (...args) => {
    writes++
    await new Promise((resolve) => setTimeout(resolve, 50))
    return create(...args)
  }
  const send = await fixture(t, inv)
  const code = '123456789012'
  const results = await Promise.all(
    [code, '0' + code].map((code) => send('items', { code, name: '  Tea  ' })),
  )
  assert.equal(writes, 1)
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  const item = results.find((r) => r.status === 200).data.item
  assert.equal(item.name, 'Tea')
  assert.equal(item.needsPrice, true)
  assert.equal((await send('lookup?code=' + code)).data.item.version, item.version)
  assert.equal((await send('items', { code, name: 'Same' })).status, 409)
  const { rows, total } = (await send('activity')).data
  assert.equal(total, 0)
  assert.equal(rows[0].created, true)
  assert.equal(rows[0].user, 'Alex')
  assert.equal(rows.length, 1)
  const edit = { counted: true, changes: { quantity: 3, price: 250, cost: 85 }, version: item.version }
  assert.equal((await send('items/' + item.id, edit)).status, 200)
  const updated = (await send('lookup?code=' + code)).data.item
  assert.equal(updated.quantity, 3)
  assert.equal(updated.price, 250)
  assert.equal(updated.priceType, 'FIXED')
  assert.equal(updated.needsPrice, undefined)
  assert.equal((await send('activity')).data.total, 1)
})

test('unconfirmed creation is never retried and pre-existing variable pricing stays protected', async (t) => {
  let writes = 0
  const inv = clover(auth, async (url, { method }) => {
    if (method === 'POST') {
      writes++
      return Response.json({})
    }
    return Response.json({ elements: [] })
  })
  const send = await fixture(t, inv)
  const result = await send('items', { code: '124', name: 'Tea' })
  assert.equal(result.status, 502)
  assert.equal(result.data.uncertain, true)
  assert.equal(writes, 1)
  assert.equal((await send('activity')).data.rows.length, 0)
  const store = demo()
  const id = await store.create('100', 'Existing variable')
  const other = await fixture(t, store)
  const { version } = (await other('items/' + id)).data
  assert.equal(
    (await other('items/' + id, { version, counted: false, changes: { price: 123 } })).status,
    400,
  )
})
