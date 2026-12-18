import { examples } from './inventory.js'

function assigned(group) {
  if (!group?.options) return undefined
  const names = group.options.filter((o) => group.ids.includes(o.id)).map((o) => o.name)
  return (group.useDefaults ? 'Store defaults • ' : '') + (names.join(', ') || 'None')
}
// Store selected labels only. Catalogs and prices on unrelated items can change later.
function snapshot({ settings, ...item }) {
  if (!settings) return item
  return { ...item, categories: assigned(settings.categories), taxes: assigned(settings.taxes) }
}

export function ledger(db, scope, seed, store = scope) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pending_prices(
      store TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(store,id)
    );
    CREATE TABLE IF NOT EXISTS events(
      seq INTEGER PRIMARY KEY, scope TEXT NOT NULL, id TEXT NOT NULL,
      counted INTEGER NOT NULL, payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS item_events ON events(scope,id,seq);
    CREATE INDEX IF NOT EXISTS session_events ON events(scope,counted,seq);
  `)
  // Price setup belongs to the store even if staff start a new count.
  const pending = db.prepare('SELECT 1 FROM pending_prices WHERE store=? AND id=?')
  const mark = db.prepare('INSERT OR IGNORE INTO pending_prices(store,id) VALUES(?,?)')
  const clear = db.prepare('DELETE FROM pending_prices WHERE store=? AND id=?')
  const insert = db.prepare('INSERT INTO events(scope,id,counted,payload) VALUES(?,?,?,?)')
  const last = db.prepare(
    'SELECT seq,payload FROM events WHERE scope=? AND id=? AND counted>=? ORDER BY seq DESC LIMIT 1',
  )
  const total = db.prepare('SELECT count(distinct id) n FROM events WHERE scope=? AND counted=1')
  const events = db.prepare(
    'SELECT seq,payload FROM events WHERE scope=? AND counted>=? AND seq<? ORDER BY seq DESC LIMIT ?',
  )
  // A busy store polls every few seconds. Avoid a full table count on each poll.
  let countedTotal
  function add(user, before, item, counted, time = Date.now()) {
    const isNew = counted && countedTotal !== undefined && !last.get(scope, item.id, 1)
    const fields = ({ quantity, cost, price, name, categories, taxes }) => ({
      quantity,
      cost,
      price,
      name,
      categories,
      taxes,
    })
    if (!before) mark.run(store, item.id)
    else if (before.needsPrice && item.priceType === 'FIXED') clear.run(store, item.id)
    insert.run(
      scope,
      item.id,
      +counted,
      JSON.stringify({
        user,
        time,
        counted,
        ...snapshot(item),
        ...(!before && { created: true }),
        before: before ? fields(snapshot(before)) : {},
      }),
    )
    if (isNew) countedTotal++
  }
  if (seed) {
    const age = [2, 6, 11, 18, 24]
    for (let i = 4; i >= 0; i--) {
      const item = examples[i]
      add(
        ['Alex', 'Sam'][i % 2],
        { ...item, quantity: item.quantity + [2, -1, 0, 1, -2][i] },
        item,
        true,
        Date.now() - age[i] * 60000,
      )
    }
  }
  const unpack = (row) => row && { seq: row.seq, ...JSON.parse(row.payload) }
  return {
    add,
    needsPrice: (id) => !!pending.get(store, id),
    close: () => db.close(),
    last: (id, countsOnly = false) => unpack(last.get(scope, id, +countsOnly)),
    total: () => (countedTotal ??= total.get(scope).n),
    rows: (countsOnly = false, before = Number.MAX_SAFE_INTEGER, limit = 50) =>
      events.all(scope, +countsOnly, before, limit).map(unpack),
  }
}

function cell(val) {
  const raw = String(val ?? '')
  const safe = typeof val === 'string' && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function csv(rows) {
  const header = [
    'Time UTC',
    'Staff',
    'Item ID',
    'Name',
    'Barcode',
    'SKU',
    'Counted',
    'Old quantity',
    'Quantity',
    'Old cost',
    'Cost',
    'Old price',
    'Price',
    'Old name',
    'Old categories',
    'Categories',
    'Old taxes and fees',
    'Taxes and fees',
    'Created',
  ]
  const amount = (val) => (val == null ? '' : (val / 100).toFixed(2))
  return [
    header,
    ...rows.map((r) => [
      new Date(r.time).toISOString(),
      r.user,
      r.id,
      r.name,
      r.code,
      r.sku,
      r.counted ? 'Yes' : 'No',
      r.before.quantity,
      r.quantity,
      amount(r.before.cost),
      amount(r.cost),
      amount(r.before.price),
      amount(r.price),
      r.before.name,
      r.before.categories,
      r.categories,
      r.before.taxes,
      r.taxes,
      r.created ? 'Yes' : 'No',
    ]),
  ]
    .map((row) => row.map(cell).join(','))
    .join('\r\n')
}
