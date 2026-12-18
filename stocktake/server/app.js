import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { Problem } from './inventory.js'
import { operations } from './operations.js'

const derive = promisify(scrypt)
export function createApp({ inventory, log, mode, store, currency, staff, countId, readOnly = false }) {
  const app = express()
  const demo = mode === 'demo'
  const run = operations({ inventory, log, countId, readOnly })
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

  app.use('/api', async (req, res) => {
    const { method, path, query, body, user } = req
    const result = await run({ method, path, query, body, user })
    if (typeof result === 'string') return res.attachment('stocktake.csv').type('text/csv').send(result)
    res.json(result)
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
