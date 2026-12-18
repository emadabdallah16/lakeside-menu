import { Problem, variations } from './inventory.js'
import { itemName, validateSettings, confirmedSettings } from './settings.js'
import { csv } from './ledger.js'

const fail = (message) => {
  throw new Problem(400, message)
}
function barcode(raw) {
  const code = typeof raw === 'string' ? raw.trim() : ''
  if (!/^[\p{L}\p{N} ._+/:#$-]{1,80}$/u.test(code)) fail('Enter a barcode or SKU.')
  return code
}
const checkId = (id) => {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) fail('Invalid item ID.')
  return id
}
function verify(body, current) {
  const { version, changes, counted } = body
  if (version !== current.version)
    throw new Problem(409, 'This item changed. Review the latest values before saving.', { current })
  if (typeof counted !== 'boolean' || !changes || Array.isArray(changes) || typeof changes !== 'object')
    fail('Invalid edit.')
  const patch = {}
  for (const [key, value] of Object.entries(changes)) {
    if (
      !['cost', 'price', 'quantity'].includes(key) ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 99999999
    )
      fail('Invalid field or amount.')
    if (key === 'quantity') {
      if (!counted || Number(value.toFixed(3)) !== value)
        fail('Enter a count with up to three decimal places.')
    } else {
      if (!Number.isSafeInteger(value)) fail('Amounts must be in cents.')
      if (key === 'price' && current.priceType !== 'FIXED') {
        if (!current.needsPrice) fail('Manage variable prices in Clover.')
        if (!value) fail('Enter a sale price above zero.')
        patch.priceType = 'FIXED'
      }
    }
    if (value !== current[key]) patch[key] = value
  }
  if (counted && changes.quantity === undefined) fail('Enter the count.')
  if (!counted && !Object.keys(patch).length) fail('No changes to save.')
  return patch
}

// Both the Node process and the store's Durable Object use one coordinator per store.
export function operations({ inventory, log, countId, readOnly }) {
  const locks = new Set()
  const creating = new Set()
  // Include the latest local event even when someone confirms an unchanged count.
  async function fresh(id, details = false, verified) {
    const item = verified ?? (await inventory.read(checkId(id), details))
    if (item.priceType === 'VARIABLE' && log.needsPrice(id)) item.needsPrice = true
    const seq = log.last(id)?.seq ?? 0
    const last = log.last(id, true)
    let version = JSON.stringify([countId, seq, item])
    // Keep large catalogs out of the edit request while detecting changed rates and assignments.
    if (details) {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(version))
      version = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
    }
    return {
      ...item,
      version,
      last: last && { time: last.time, user: last.user, quantity: last.quantity },
    }
  }
  async function run({ method, path, query, body, user }) {
    if (method === 'GET' && path === '/lookup') {
      const code = barcode(query.code)
      const items = await inventory.lookup(code)
      // Only a complete lookup with zero matches can offer creation. Upstream failures never qualify.
      if (!items.length)
        throw new Problem(404, 'This item does not exist in inventory.', { missingCode: code })
      return items.length === 1 ? { item: await fresh(items[0].id) } : { items }
    }
    if (method === 'POST' && path === '/items') {
      if (readOnly) throw new Problem(403, 'This store is in read-only mode.')
      if (!body || Object.keys(body).some((k) => !['code', 'name'].includes(k)))
        fail('Invalid new item.')
      const code = barcode(body.code)
      const name = itemName(body.name)
      const key = variations(code).sort()[0]
      if (creating.has(key))
        throw new Problem(409, 'Someone is creating this item. Check inventory again.', {
          conflict: true,
        })
      creating.add(key)
      try {
        const matches = await inventory.lookup(code)
        if (matches.length)
          throw new Problem(409, 'This item already exists. Open the existing match instead.', {
            conflict: true,
          })
        try {
          const id = await inventory.create(code, name)
          if (typeof id !== 'string') throw Error('Missing item ID')
          const item = await inventory.read(checkId(id))
          if (item.code !== code || item.name !== name || item.priceType !== 'VARIABLE')
            throw Error('Unexpected item')
          log.add(user, null, item, false)
          return { item: await fresh(id, false, item) }
        } catch (error) {
          throw new Problem(
            502,
            'Could not confirm creation. Check Clover before trying again.' +
              (error instanceof Problem ? ' ' + error.message : ''),
            { uncertain: true },
          )
        }
      } finally {
        creating.delete(key)
      }
    }
    if (method === 'GET' && path === '/items') {
      const offset = Number(query.offset ?? 0)
      const name = String(query.name ?? '').trim()
      if (!Number.isSafeInteger(offset) || offset < 0 || name.length > 80 || /[%=<>\\]/.test(name))
        fail('Check the search text.')
      const items = await inventory.browse(name, offset)
      return {
        items: items.slice(0, 50).map((item) => ({ ...item, counted: !!log.last(item.id, true) })),
        more: items.length > 50,
      }
    }
    const match = /^\/items\/([^/]+)(\/settings)?$/.exec(path)
    const details = Boolean(match?.[2])
    if (match && method === 'GET') return fresh(match[1], details)
    if (match && method === 'POST') {
      if (readOnly) throw new Problem(403, 'This store is in read-only mode.')
      const id = checkId(match[1])
      if (locks.has(id))
        throw new Problem(409, 'Someone is saving this item. Reload before continuing.', {
          conflict: true,
        })
      locks.add(id)
      try {
        const current = await fresh(id, details)
        if (details && body.version !== current.version)
          throw new Problem(
            409,
            'The item or Clover options changed. Reload and review before saving.',
            { conflict: true },
          )
        const changes = details ? validateSettings(body.changes, current) : verify(body, current)
        const { version, last, ...before } = current
        let after = before
        if (Object.keys(changes).length) {
          try {
            if (details) await inventory.writeSettings(before, changes)
            else await inventory.write(before, changes)
            after = await inventory.read(id, details)
            const confirmed = details
              ? confirmedSettings(changes, after, before)
              : Object.entries({ ...body.changes, ...changes }).every(([k, v]) => after[k] === v)
            if (!confirmed) throw Error('Readback mismatch')
          } catch (error) {
            throw new Problem(
              502,
              'Could not confirm all changes. Some may have saved. Reload and check each field.' +
                (error instanceof Problem ? ' ' + error.message : ''),
              { uncertain: true },
            )
          }
        }
        try {
          log.add(user, before, after, details ? false : body.counted)
        } catch {
          throw new Problem(500, 'Check Clover. The app could not record this save in Activity.', {
            uncertain: true,
          })
        }
        return { item: after }
      } finally {
        locks.delete(id)
      }
    }
    if (method === 'GET' && path === '/activity') {
      const recent = query.recent === '1'
      const before = Number(query.before ?? Number.MAX_SAFE_INTEGER)
      if (!Number.isSafeInteger(before)) fail('Invalid page.')
      const limit = recent ? 5 : 40
      const rows = log.rows(recent, before, limit + 1)
      return { rows: rows.slice(0, limit), more: rows.length > limit, total: log.total() }
    }
    if (method === 'GET' && path === '/export') return csv(log.rows(false, undefined, -1))
    throw new Problem(404, 'Unknown endpoint.')
  }
  return run
}
