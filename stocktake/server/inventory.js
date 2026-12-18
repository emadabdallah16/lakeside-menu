import { Problem } from './problem.js'
import { cloverSettings, demoSettings } from './settings.js'
export { Problem }

export const hosts = {
  sandbox: 'https://apisandbox.dev.clover.com',
  na: 'https://api.clover.com',
  eu: 'https://api.eu.clover.com',
  la: 'https://api.la.clover.com',
}

export function variations(code) {
  if (/^0\d{12}$/.test(code)) return [code, code.slice(1)]
  if (/^\d{12}$/.test(code)) return [code, '0' + code]
  return [code]
}

export const missing = () =>
  new Problem(404, 'Item not found. Check the barcode or search Inventory by name.')
const summary = (item) => ({
  id: item.id,
  name: item.name,
  code: item.code || '',
  sku: item.sku || '',
  price: item.price ?? null,
  cost: item.cost ?? null,
  priceType: item.priceType || 'FIXED',
})

export function clover({ region, merchant, token }, request = fetch) {
  if (!Object.hasOwn(hosts, region) || !/^[A-Za-z0-9]+$/.test(merchant || '') || !token?.trim()) {
    throw Error('Set a Clover region, merchant ID and server API token.')
  }
  const url = hosts[region] + '/v3/merchants/' + merchant
  async function call(path, body, method = body ? 'POST' : 'GET', readResponse = !body) {
    try {
      const res = await request(url + path, {
        method,
        headers: {
          'User-Agent': 'Stocktake/1.0',
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10000),
        redirect: 'manual',
      })
      // Release response streams before the next Clover request on Workers.
      if (!readResponse || !res.ok) await res.body?.cancel()
      if (res.status === 404) throw missing()
      if ([401, 403].includes(res.status))
        throw new Problem(502, 'Check the server’s Clover token and inventory permissions.')
      if (res.status === 429) throw new Problem(503, 'Clover is busy. Wait a moment and try again.')
      if (!res.ok) throw new Problem(502, 'Clover rejected the request (HTTP ' + res.status + ').')
      if (readResponse) return await res.json()
    } catch (error) {
      if (error instanceof Problem) throw error
      throw new Problem(502, 'Could not reach Clover. Check the connection.')
    }
  }
  async function list(filter, offset = 0, limit = 51) {
    const params = new URLSearchParams({ offset, limit })
    if (filter) params.set('filter', filter)
    const { elements } = await call('/items?' + params)
    if (!Array.isArray(elements)) throw new Problem(502, 'Unexpected Clover item list.')
    return elements.filter((i) => !i.deleted).map(summary)
  }
  const settings = cloverSettings(call)
  async function read(id, details = false) {
    const item = await call('/items/' + id + (details ? '?expand=categories,taxRates' : ''))
    if (item.id !== id || item.deleted) throw missing()
    let stock
    try {
      stock = await call('/item_stocks/' + id)
    } catch (error) {
      if (error.status !== 404) throw error
    }
    if (stock && !Number.isFinite(stock.quantity))
      throw new Problem(502, 'Could not read the Clover quantity.')
    return {
      ...summary(item),
      ...(details ? { settings: await settings.read(item) } : {}),
      quantity: stock?.quantity ?? null,
      modified: item.modifiedTime ?? null,
      stockModified: stock?.modifiedTime ?? null,
    }
  }
  async function lookup(code) {
    // Never pick the first result of an ambiguous filter. A scanner can emit a UPC-A as EAN-13.
    for (const key of ['code', 'sku']) {
      const matches = new Map()
      const values = key === 'code' ? variations(code) : [code]
      const field = key === 'code' ? 'itemCode' : key
      const results = await Promise.all(values.map((value) => list(field + '=' + value)))
      for (const item of results.flat()) {
        if (values.includes(item[key])) matches.set(item.id, item)
      }
      if (matches.size) return [...matches.values()]
    }
    return []
  }
  return {
    read,
    async create(code, name) {
      // Clover requires a price. Variable pricing prompts the cashier until staff set a fixed price.
      const item = await call(
        '/items',
        { code, name, price: 0, priceType: 'VARIABLE', defaultTaxRates: true },
        'POST',
        true,
      )
      return item.id
    },
    writeSettings: settings.write,
    lookup,
    browse: (name, offset) => list(name ? 'name LIKE %' + name + '%' : '', offset),
    async write(before, changes) {
      const { quantity, ...money } = changes
      if (Object.keys(money).length) await call('/items/' + before.id, money)
      if (quantity !== undefined) {
        if (Object.keys(money).length) {
          const now = await read(before.id)
          if (now.quantity !== before.quantity || now.stockModified !== before.stockModified)
            throw new Problem(409, 'Stock changed while updating prices.')
        }
        await call('/item_stocks/' + before.id, { quantity }, before.quantity === null ? 'POST' : 'PUT')
      }
    },
  }
}

export const examples = [
  ['cola', 'Classic Cola', '049000006346', 84, 199, 24],
  ['chips', 'Sea Salt Chips', '028400064057', 145, 349, 16],
  ['water', 'Spring Water', '012000001062', 48, 149, 42],
  ['coffee', 'Cold Brew Coffee', '012000044229', 208, 429, 12],
  ['bar', 'Milk Chocolate', '034000002405', 93, 229, 30],
  ['soda', 'Lemon Sparkling Water', '012345678905', 67, 179, 18],
  ['oats', 'Rolled Oats', '4006381333931', 290, 549, 9],
  ['juice', 'Orange Juice', '12345670', 155, 299, 11],
].map(([id, name, code, cost, price, quantity], i) => ({
  id,
  name,
  code,
  cost,
  price,
  quantity,
  sku: 'SHOP-' + (100 + i),
  priceType: 'FIXED',
  art: id,
}))

export function demo() {
  const items = structuredClone(examples)
  const settings = demoSettings()
  return {
    async create(code, name) {
      const id = crypto.randomUUID()
      items.push({
        id,
        code,
        name,
        price: 0,
        priceType: 'VARIABLE',
        cost: null,
        quantity: null,
        sku: '',
      })
      return id
    },
    async lookup(code) {
      const found = items.filter((i) => variations(code).includes(i.code) || i.sku === code)
      return found
    },
    async browse(name, offset) {
      return items
        .filter((i) => i.name.toLowerCase().includes(name.toLowerCase()))
        .slice(offset, offset + 51)
    },
    async read(id, details = false) {
      const item = items.find((i) => i.id === id)
      if (!item) throw missing()
      return { ...item, ...(details ? { settings: settings.read(item) } : {}) }
    },
    async writeSettings(before, changes) {
      if (changes.name) items.find((i) => i.id === before.id).name = changes.name
      settings.write(before, changes)
    },
    async write({ id }, changes) {
      Object.assign(
        items.find((i) => i.id === id),
        changes,
      )
    },
  }
}
