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
