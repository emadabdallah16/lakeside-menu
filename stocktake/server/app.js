import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { Problem } from './inventory.js'
import { csv } from './history.js'

const derive = promisify(scrypt)
const fail = (message) => {
  throw new Problem(400, message)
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
      if (key === 'price' && current.priceType !== 'FIXED') fail('Manage variable prices in Clover.')
    }
    if (value !== current[key]) patch[key] = value
  }
  if (counted && changes.quantity === undefined) fail('Enter the count.')
  if (!counted && !Object.keys(patch).length) fail('No changes to save.')
  return patch
}

export function createApp({ inventory, log, mode, store, currency, staff, countId, readOnly = false }) {
  const app = express()
  const demo = mode === 'demo'
  const locks = new Set()
  const sessions = new Map()
  const users = new Map()
  if (!demo) {
    if (!staff || Array.isArray(staff) || typeof staff !== 'object')
      throw Error('STAFF_JSON must be an object.')
    for (const [name, password] of Object.entries(staff)) {
      if (!name.trim() || typeof password !== 'string' || password.length < 12)
        throw Error('Use staff names and passwords of at least 12 characters.')
      const salt = randomBytes(16)
      users.set(name, { salt, key: scryptSync(password, salt, 32) })
    }
    if (!users.size) throw Error('Set staff credentials.')
  }
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'script-src': ["'self'", "'wasm-unsafe-eval'"],
          'connect-src': ["'self'"],
          'frame-ancestors': ["'none'"],
          'upgrade-insecure-requests': demo ? null : [],
        },
      },
    }),
  )
  app.use(express.json({ limit: '4kb' }))
  const cookie = '__Host-stocktake'
  const sessionInfo = (user) => ({ user, mode, store, currency, countId, readOnly })
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'GET' && (!req.is('application/json') || req.get('x-stocktake') !== '1'))
      return res.sendStatus(403)
    const sid = req.get('cookie')?.match(/(?:^|;\s*)__Host-stocktake=([a-f0-9]{64})(?:;|$)/)?.[1]
    const session = sessions.get(sid)
    req.sid = sid
    req.user = demo ? 'Alex' : session && session.expires > Date.now() ? session.user : null
    next()
  })
  app.get('/api/session', (req, res) => res.json(req.user ? sessionInfo(req.user) : { user: null }))
  app.post(
    '/api/login',
    rateLimit({
      windowMs: 60000,
      limit: 30,
      validate: { xForwardedForHeader: false },
      message: { error: 'Too many attempts. Wait one minute.' },
    }),
    async (req, res) => {
      const { user, password } = req.body
      const entry = users.get(user)
      const key = await derive(String(password), entry?.salt ?? Buffer.alloc(16), 32)
      if (!entry || !timingSafeEqual(key, entry.key))
        throw new Problem(401, 'Check your name and password.')
      const sid = randomBytes(32).toString('hex')
      const maxAge = 12 * 3600000
      for (const [id, s] of sessions) if (s.expires <= Date.now()) sessions.delete(id)
      sessions.delete(req.sid)
      sessions.set(sid, { user, expires: Date.now() + maxAge })
      res.cookie(cookie, sid, { httpOnly: true, secure: true, sameSite: 'strict', maxAge, path: '/' })
      res.json(sessionInfo(user))
    },
  )
  app.use('/api', (req, res, next) =>
    req.user ? next() : res.status(401).json({ error: 'Sign in to continue.' }),
  )
  app.post('/api/logout', (req, res) => {
    sessions.delete(req.sid)
    res.clearCookie(cookie, { secure: true, path: '/' })
    res.json({})
  })

  // Include the latest local event even when someone confirms an unchanged count.
  async function fresh(id) {
    const item = await inventory.read(checkId(id))
    const seq = log.last(id)?.seq ?? 0
    const last = log.last(id, true)
    return {
      ...item,
      version: JSON.stringify([countId, seq, item]),
      last: last && { time: last.time, user: last.user, quantity: last.quantity },
    }
  }
  app.get('/api/lookup', async (req, res) => {
    const code = String(req.query.code ?? '').trim()
    if (!/^[\p{L}\p{N} ._+/:#$-]{1,80}$/u.test(code)) fail('Enter a barcode or SKU.')
    const items = await inventory.lookup(code)
    res.json(items.length === 1 ? { item: await fresh(items[0].id) } : { items })
  })
  app.get('/api/items', async (req, res) => {
    const offset = Number(req.query.offset ?? 0)
    const name = String(req.query.name ?? '').trim()
    if (!Number.isSafeInteger(offset) || offset < 0 || name.length > 80 || /[%=<>\\]/.test(name))
      fail('Check the search text.')
    const items = await inventory.browse(name, offset)
    res.json({
      items: items.slice(0, 50).map((item) => ({ ...item, counted: !!log.last(item.id, true) })),
      more: items.length > 50,
    })
  })
  app.get('/api/items/:id', async (req, res) => res.json(await fresh(req.params.id)))
  app.post('/api/items/:id', async (req, res) => {
    if (readOnly) throw new Problem(403, 'This store is in read-only mode.')
    const id = checkId(req.params.id)
    if (locks.has(id)) throw new Problem(409, 'Someone is saving this item. Reload before continuing.')
    locks.add(id)
    try {
      const current = await fresh(id)
      const changes = verify(req.body, current)
      const { version, last, ...before } = current
      let after = before
      if (Object.keys(changes).length) {
        try {
          await inventory.write(before, changes)
          after = await inventory.read(id)
          if (!Object.entries(req.body.changes).every(([k, v]) => after[k] === v))
            throw Error('Readback mismatch')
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
        log.add(req.user, before, after, req.body.counted)
      } catch {
        throw new Problem(500, 'Check Clover. The app could not record this save in Activity.', {
          uncertain: true,
        })
      }
      res.json({ item: after })
    } finally {
      locks.delete(id)
    }
  })
  app.get('/api/activity', (req, res) => {
    const recent = req.query.recent === '1'
    const before = Number(req.query.before ?? Number.MAX_SAFE_INTEGER)
    if (!Number.isSafeInteger(before)) fail('Invalid page.')
    const limit = recent ? 5 : 40
    const rows = log.rows(recent, before, limit + 1)
    res.json({ rows: rows.slice(0, limit), more: rows.length > limit, total: log.total() })
  })
  app.get('/api/export', (req, res) => {
    res
      .attachment('stocktake.csv')
      .type('text/csv')
      .send(csv(log.rows(false, undefined, -1)))
  })
  app.use(express.static('dist'))
  app.use((err, req, res, next) => {
    if (err instanceof Problem)
      return res.status(err.status).json({ error: err.message, ...err.details })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' })
    console.error('Unexpected request failure', err.name)
    res.status(500).json({ error: 'Request failed. Refresh to check the latest values.' })
  })
  return app
}
