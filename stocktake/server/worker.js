import { DurableObject } from 'cloudflare:workers'
import { clover, Problem } from './inventory.js'
import { ledger } from './ledger.js'
import { operations } from './operations.js'

const cookieName = '__Host-stocktake'
const lifetime = 12 * 60 * 60
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
function json(data, status = 200, sid) {
  const response = Response.json(data, { status, headers })
  if (sid !== undefined)
    response.headers.set(
      'set-cookie',
      cookieName +
        '=' +
        sid +
        '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' +
        (sid ? lifetime : 0),
    )
  return response
}
const hex = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
const digest = (text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))

// Adapt the Durable Object's synchronous SQLite API to the local history store.
function database(sql) {
  return {
    exec: (query) => sql.exec(query),
    prepare: (query) => ({
      run: (...args) => sql.exec(query, ...args),
      all: (...args) => sql.exec(query, ...args).toArray(),
      get: (...args) => sql.exec(query, ...args).toArray()[0],
    }),
  }
}
function staffSettings(raw) {
  const staff = JSON.parse(raw)
  if (
    !staff ||
    Array.isArray(staff) ||
    typeof staff !== 'object' ||
    !Object.keys(staff).length ||
    Object.entries(staff).some(
      ([user, password]) => !user.trim() || typeof password !== 'string' || password.length < 12,
    )
  ) {
    throw Error('Invalid staff settings')
  }
  return new Map(Object.entries(staff))
}

export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/'))
      return new Response('Not found', { status: 404 })
    if (!env.CLOVER_TOKEN || !env.CLOVER_MERCHANT_ID || !env.STAFF_JSON) {
      return json({ error: 'Configure the three Stocktake secrets in Cloudflare.' }, 503)
    }
    // All staff reach one coordinator, including when requests arrive at different edge locations.
    const id = env.STORE.idFromName(env.CLOVER_REGION + '/' + env.CLOVER_MERCHANT_ID)
    return env.STORE.get(id).fetch(request)
  },
}

export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)',
    )
    const countId = env.COUNT_ID || 'first-count'
    const region = env.CLOVER_REGION
    const merchant = env.CLOVER_MERCHANT_ID
    const readOnly = env.CLOVER_WRITES !== 'true'
    this.info = {
      countId,
      store: env.STORE_NAME,
      currency: env.CURRENCY,
      mode: region === 'sandbox' ? 'sandbox' : 'live',
      readOnly,
    }
    try {
      this.staff = staffSettings(env.STAFF_JSON)
      const inventory = clover({ region, merchant, token: env.CLOVER_TOKEN })
      const log = ledger(
        database(this.sql),
        JSON.stringify([region, merchant, countId]),
        false,
        JSON.stringify([region, merchant]),
      )
      this.run = operations({ inventory, log, countId, readOnly })
    } catch {
      this.run = null
    }
  }

  // Only a digest of the random session ID is stored. Rotating staff settings revokes old sessions.
  async sessionKey(sid) {
    return hex(await digest(sid + this.env.STAFF_JSON))
  }

  async login({ user, password }, oldKey) {
    const now = Date.now()
    if (!this.resetAt || this.resetAt <= now) {
      this.resetAt = now + 60000
      this.attempts = 0
    }
    if (++this.attempts > 30) throw new Problem(429, 'Too many attempts. Wait one minute.')
    const secret = this.staff.get(user)
    const valid = crypto.subtle.timingSafeEqual(
      await digest(secret || ''),
      await digest(String(password)),
    )
    if (!secret || !valid) throw new Problem(401, 'Check your name and password.')
    const sid = hex(crypto.getRandomValues(new Uint8Array(32)))
    const key = await this.sessionKey(sid)
    this.sql.exec('DELETE FROM sessions WHERE expires<=? OR key=?', now, oldKey)
    this.sql.exec(
      'INSERT INTO sessions(key,user,expires) VALUES(?,?,?)',
      key,
      user,
      now + lifetime * 1000,
    )
    return json({ ...this.info, user }, 200, sid)
  }

  async handle(request) {
    if (!this.run) throw new Problem(503, 'Check the merchant ID and staff settings in Cloudflare.')
    const { method } = request
    const url = new URL(request.url)
    const path = url.pathname.slice(4)
    const query = Object.fromEntries(url.searchParams)
    let body
    if (method === 'POST') {
      if (
        request.headers.get('x-stocktake') !== '1' ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json'
      )
        throw new Problem(403, 'Invalid request.')
      const bytes = new Uint8Array(4096)
      let length = 0
      if (!request.body) throw new Problem(400, 'Missing request.')
      for await (const chunk of request.body) {
        if (length + chunk.length > bytes.length) throw new Problem(413, 'Request too large.')
        bytes.set(chunk, length)
        length += chunk.length
      }
      try {
        body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)))
      } catch {}
      if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new Problem(400, 'Invalid request.')
    } else if (method !== 'GET') throw new Problem(405, 'Unsupported method.')
    const sid = request.headers
      .get('cookie')
      ?.match(/(?:^|;\s*)__Host-stocktake=([a-f0-9]{64})(?:;|$)/)?.[1]
    const key = sid ? await this.sessionKey(sid) : ''
    if (method === 'POST' && path === '/login') return this.login(body, key)
    const user =
      key &&
      this.sql.exec('SELECT user FROM sessions WHERE key=? AND expires>?', key, Date.now()).toArray()[0]
        ?.user
    if (method === 'GET' && path === '/session')
      return json(user ? { ...this.info, user } : { user: null })
    if (!user) throw new Problem(401, 'Sign in to continue.')
    if (method === 'POST' && path === '/logout') {
      this.sql.exec('DELETE FROM sessions WHERE key=?', key)
      return json({}, 200, '')
    }
    const result = await this.run({ method, path, query, body, user })
    if (typeof result === 'string')
      return new Response(result, {
        headers: {
          ...headers,
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': 'attachment; filename="stocktake.csv"',
        },
      })
    return json(result)
  }
  async fetch(request) {
    try {
      return await this.handle(request)
    } catch (e) {
      if (e instanceof Problem) return json({ error: e.message, ...e.details }, e.status)
      return json({ error: 'Request failed. Reload to check the latest values.', uncertain: true }, 500)
    }
  }
}
