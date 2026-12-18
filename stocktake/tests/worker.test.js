import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Miniflare, Response } from 'miniflare'

const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'))
const staff = { Alex: 'test-only-pass-A', Sam: 'test-only-pass-B' }

test('Canadian worker keeps one shared history across cold starts with writes opt-in', async (t) => {
  const storage = await mkdtemp(join(tmpdir(), 'stocktake-'))
  let mf
  let quantity = 20
  let writes = 0
  let created
  const calls = []
  const item = { id: 'ITEM1', name: 'Soda', price: 209, cost: 94, code: '012345678905' }
  async function start(env = {}) {
    await mf?.dispose()
    mf = new Miniflare({
      modules: true,
      modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
      scriptPath: config.main,
      compatibilityDate: config.compatibility_date,
      durableObjects: { STORE: { className: 'Store', useSQLite: true } },
      durableObjectsPersist: storage,
      bindings: {
        ...config.vars,
        CLOVER_MERCHANT_ID: 'TEST1',
        CLOVER_TOKEN: 'fake-test-token',
        STAFF_JSON: JSON.stringify(staff),
        ...env,
      },
      outboundService: async (request) => {
        const url = new URL(request.url)
        calls.push([url.origin, request.headers.get('authorization')])
        if (url.pathname === '/v3/merchants/TEST1/items') {
          if (request.method === 'POST') {
            created = { id: 'NEW', ...(await request.json()) }
            return Response.json(created)
          }
          const filter = url.searchParams.get('filter')
          const elements = [item, created].filter(
            (row) => row && (!filter || filter === 'itemCode=' + row.code),
          )
          return Response.json({ elements })
        }
        if (url.pathname === '/v3/merchants/TEST1/items/NEW' && created) {
          if (request.method === 'POST') Object.assign(created, await request.json())
          return Response.json(created)
        }
        if (url.pathname === '/v3/merchants/TEST1/items/ITEM1') {
          if (request.method === 'POST') Object.assign(item, await request.json())
          return Response.json({ ...item, defaultTaxRates: true, categories: { elements: [] } })
        }
        if (url.pathname === '/v3/merchants/TEST1/categories') return Response.json({ elements: [] })
        if (url.pathname === '/v3/merchants/TEST1/tax_rates')
          return Response.json({ elements: [{ id: 'GST', name: 'GST', isDefault: true, rate: 500000 }] })
        if (url.pathname === '/v3/merchants/TEST1/item_stocks/ITEM1') {
          if (request.method === 'PUT') {
            quantity = (await request.json()).quantity
            writes++
          }
          return Response.json({ quantity })
        }
        return new Response(null, { status: 404 })
      },
    })
    await mf.ready
  }
  t.after(async () => {
    await mf?.dispose()
    await rm(storage, { recursive: true, force: true })
  })
  async function send(path, cookie = '', body) {
    const res = await mf.dispatchFetch('https://unit.test/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, 'X-Stocktake': '1', 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const text = await res.text()
    assert.ok(!text.includes('fake-test-token'))
    return {
      status: res.status,
      data: text.startsWith('{') ? JSON.parse(text) : text,
      cookie: res.headers.get('set-cookie')?.split(';')[0],
    }
  }
  await start()
  assert.equal((await send('items')).status, 401)
  assert.equal((await send('login', '', { user: 'Alex', password: 'wrong' })).status, 401)
  const login = async (user) => send('login', '', { user, password: staff[user] })
  const alex = await login('Alex')
  assert.equal(alex.status, 200, JSON.stringify(alex.data))
  assert.equal(alex.data.currency, 'CAD')
  assert.equal(alex.data.readOnly, true)
  const lookedUp = await send('lookup?code=012345678905', alex.cookie)
  assert.equal(lookedUp.status, 200, JSON.stringify(lookedUp.data))
  const edit = { counted: true, changes: { quantity: 35 }, version: lookedUp.data.item.version }
  assert.equal((await send('items/ITEM1', alex.cookie, edit)).status, 403)
  const newItem = { code: '0000123456789', name: 'Mint Tea' }
  assert.equal((await send('items', alex.cookie, newItem)).status, 403)
  assert.equal((await send('items', '', newItem)).status, 401)
  assert.equal(created, undefined)
  assert.equal(writes, 0)
  await start({ CLOVER_WRITES: 'true' })
  const sam = await login('Sam')
  const saved = await send('items/ITEM1', sam.cookie, edit)
  assert.equal(saved.status, 200, JSON.stringify(saved.data))
  assert.equal(writes, 1)
  assert.equal((await send('items/ITEM1', alex.cookie, edit)).status, 409)
  const settings = 'items/ITEM1/settings'
  const options = await send(settings, alex.cookie)
  assert.equal(options.status, 200)
  assert.deepEqual(options.data.settings.taxes.ids, ['GST'])
  const renamed = await send(settings, sam.cookie, {
    version: options.data.version,
    changes: { name: 'Soda 500 mL' },
  })
  assert.equal(renamed.status, 200, JSON.stringify(renamed.data))
  const log = await send('activity', alex.cookie)
  assert.equal(log.data.rows[0].name, 'Soda 500 mL')
  assert.equal(log.data.rows[0].counted, false)
  assert.equal(log.data.total, 1)
  assert.equal(log.data.rows[0].user, 'Sam')
  assert.equal(log.data.rows[0].quantity, 35)
  await start()
  assert.deepEqual((await send('activity', sam.cookie)).data, log.data)
  assert.match((await send('export', sam.cookie)).data, /"Sam","ITEM1"/)
  await start({ CLOVER_WRITES: 'true' })
  const miss = await send('lookup?code=' + newItem.code, alex.cookie)
  assert.equal(miss.data.missingCode, newItem.code)
  const result = await send('items', alex.cookie, newItem)
  assert.equal(result.status, 200, JSON.stringify(result.data))
  assert.deepEqual(created, {
    id: 'NEW',
    ...newItem,
    price: 0,
    priceType: 'VARIABLE',
    defaultTaxRates: true,
  })
  assert.equal(result.data.item.needsPrice, true)
  assert.equal((await send('items', sam.cookie, newItem)).status, 409)
  assert.equal((await send('activity', sam.cookie)).data.total, 1)
  await start({ CLOVER_WRITES: 'true', COUNT_ID: 'count-2' })
  const next = await send('items/NEW', sam.cookie)
  assert.equal(next.data.needsPrice, true)
  const fixed = await send('items/NEW', sam.cookie, {
    version: next.data.version,
    counted: false,
    changes: { price: 225 },
  })
  assert.equal(fixed.status, 200, JSON.stringify(fixed.data))
  assert.equal(created.price, 225)
  assert.equal(created.priceType, 'FIXED')
  assert.equal((await send('items/NEW', alex.cookie)).data.needsPrice, undefined)
  await send('logout', sam.cookie, {})
  assert.equal((await send('activity', sam.cookie)).status, 401)
  await start({ COUNT_ID: 'count-2' })
  assert.equal((await send('activity', alex.cookie)).data.total, 0)
  await start({ STAFF_JSON: JSON.stringify({ Sam: staff.Sam }) })
  assert.equal((await send('activity', alex.cookie)).status, 401)
  assert.ok(
    calls.every(
      ([host, token]) => host === 'https://api.clover.com' && token === 'Bearer fake-test-token',
    ),
  )
})
