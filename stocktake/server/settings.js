import { Problem } from './problem.js'

const ids = (records) => [...new Set(records.map((row) => row.id))].sort()
const active = (row) => !row.deleted && !row.deletedTime
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function rows(value) {
  const list = Array.isArray(value) ? value : value?.elements
  if (!Array.isArray(list) || list.some((row) => !row || typeof row.id !== 'string' || !row.id))
    throw new Problem(502, 'Clover did not provide the item assignments.')
  return list
}

function optionsFor(list, selected, taxes = false) {
  const options = list
    .filter(active)
    .map((row) => ({
      id: row.id,
      name: row.name || row.id,
      ...(taxes
        ? {
            rate: row.rate ?? null,
            taxAmount: row.taxAmount ?? null,
            isDefault: row.isDefault === true,
          }
        : {}),
    }))
    .sort((a, b) => a.id.localeCompare(b.id))
  const known = new Set(options.map((o) => o.id))
  const assigned = ids(rows(selected).filter(active))
  if (known.size !== options.length || assigned.some((id) => !known.has(id)))
    throw new Problem(502, 'Clover returned an incomplete list of options.')
  return { options, ids: assigned }
}

// A failed catalog must never be interpreted as "nothing is assigned".
async function group(label, load) {
  try {
    return await load()
  } catch (error) {
    return {
      error:
        label + ' unavailable. ' + (error instanceof Problem ? error.message : 'Reload and try again.'),
    }
  }
}

export function cloverSettings(call) {
  async function all(path, filter) {
    const result = []
    for (let page = 0; page < 10; page++) {
      const params = new URLSearchParams({ limit: 1000, offset: result.length })
      if (filter) params.set('filter', filter)
      const list = rows(await call(path + '?' + params))
      result.push(...list)
      if (list.length < 1000) return result
    }
    throw new Problem(502, 'Too many Clover options to verify safely.')
  }
  async function assignedTaxes(item) {
    // Some responses omit the expansion for an empty set. Confirm it with Clover.
    return item.taxRates ?? (await all('/tax_rates', 'items.id=' + item.id))
  }
  async function read(item) {
    const [categories, taxes] = await Promise.all([
      group('Categories', async () =>
        optionsFor(
          await all('/categories'),
          item.categories ?? (await all('/items/' + item.id + '/categories')),
        ),
      ),
      group('Taxes and fees', async () => {
        if (typeof item.defaultTaxRates !== 'boolean')
          throw new Problem(502, 'Clover did not report the default tax setting.')
        const list = await all('/tax_rates')
        const useDefaults = item.defaultTaxRates
        const links = useDefaults ? list.filter((o) => o.isDefault) : await assignedTaxes(item)
        return { ...optionsFor(list, links, true), useDefaults }
      }),
    ])
    return { categories, taxes }
  }

  // Clover's delete flag affects the item association only. Never modify a merchant-wide record.
  async function reconcile(itemId, kind, from, to) {
    const path = kind === 'category' ? '/category_items' : '/tax_rate_items'
    for (const remove of [false, true]) {
      const [source, exclude] = remove ? [from, to] : [to, from]
      const elements = source
        .filter((id) => !exclude.includes(id))
        .map((id) => ({ item: { id: itemId }, [kind]: { id } }))
      if (elements.length) await call(path + '?delete=' + remove, { elements })
    }
  }

  async function write(before, changes) {
    const { id, settings } = before
    const path = '/items/' + id
    if (changes.name !== undefined) await call(path, { name: changes.name })
    if (changes.categoryIds)
      await reconcile(id, 'category', settings.categories.ids, changes.categoryIds)
    if (changes.taxes) {
      const old = settings.taxes
      if (changes.taxes.useDefaults) {
        await reconcile(id, 'taxRate', old.ids, [])
        await call(path, { defaultTaxRates: true })
      } else {
        let existing = old.ids
        if (old.useDefaults) {
          // Inherited rates may disappear or become explicit links when inheritance is disabled.
          await call(path, { defaultTaxRates: false })
          const updated = await call(path + '?expand=taxRates')
          if (updated.id !== id || updated.defaultTaxRates !== false)
            throw new Problem(502, 'Could not confirm custom tax mode.')
          existing = ids(rows(await assignedTaxes(updated)).filter(active))
          if (existing.some((key) => !old.options.some((o) => o.id === key)))
            throw new Problem(409, 'The available taxes changed. Reload the item.')
        }
        await reconcile(id, 'taxRate', existing, changes.taxes.ids)
      }
    }
  }
  return { read, write }
}

function selection(group, values) {
  if (
    !group.options ||
    !Array.isArray(values) ||
    new Set(values).size !== values.length ||
    values.some((id) => !group.options.some((option) => option.id === id))
  )
    throw new Problem(400, 'Choose only available Clover options.')
  return [...values].sort()
}

export function itemName(name) {
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 255 ||
    /[\x00-\x1F\x7F]/.test(name)
  )
    throw new Problem(400, 'Enter a single-line item name up to 255 characters.')
  return name.trim()
}

export function validateSettings(changes, current) {
  if (
    !changes ||
    typeof changes !== 'object' ||
    Array.isArray(changes) ||
    Object.keys(changes).some((k) => !['name', 'categoryIds', 'taxes'].includes(k))
  )
    throw new Problem(400, 'Invalid item settings.')
  const patch = {}
  const { categories, taxes } = current.settings
  if ('name' in changes) {
    const name = itemName(changes.name)
    if (name !== current.name) patch.name = name
  }
  if ('categoryIds' in changes) {
    const selected = selection(categories, changes.categoryIds)
    if (!same(categories.ids, selected)) patch.categoryIds = selected
  }
  if ('taxes' in changes) {
    const next = changes.taxes
    if (
      typeof next?.useDefaults !== 'boolean' ||
      Object.keys(next).some((k) => !['ids', 'useDefaults'].includes(k))
    )
      throw new Problem(400, 'Choose a tax setting.')
    const selected = selection(taxes, next.ids)
    if (next.useDefaults && selected.length)
      throw new Problem(400, 'Use store defaults or a custom selection.')
    if (taxes.useDefaults !== next.useDefaults || (!next.useDefaults && !same(taxes.ids, selected)))
      patch.taxes = { useDefaults: next.useDefaults, ids: selected }
  }
  if (!Object.keys(patch).length) throw new Problem(400, 'No changes to save.')
  return patch
}

export function confirmedSettings(changes, after, before) {
  const { categories, taxes } = after.settings
  return (
    (changes.name === undefined || after.name === changes.name) &&
    (!changes.categoryIds || same(categories.ids, changes.categoryIds)) &&
    (!changes.taxes ||
      (same(taxes.options, before.settings.taxes.options) &&
        taxes.useDefaults === changes.taxes.useDefaults &&
        (taxes.useDefaults || same(taxes.ids, changes.taxes.ids))))
  )
}

export function demoSettings() {
  const categories = [
    { id: 'drink', name: 'Beverages' },
    { id: 'grocery', name: 'Groceries' },
    { id: 'snack', name: 'Snacks' },
    { id: 'cold', name: 'Refrigerated' },
  ]
  const taxes = [
    { id: 'gst', name: 'GST', rate: 500000, isDefault: true },
    { id: 'deposit', name: 'Bottle deposit', taxAmount: 10 },
    { id: 'recycle', name: 'Recycling fee', taxAmount: 3 },
  ]
  const saved = new Map()
  function read(item) {
    const drink = ['cola', 'water', 'coffee', 'soda', 'juice'].includes(item.id)
    return structuredClone(
      saved.get(item.id) ?? {
        categories: optionsFor(
          categories,
          !item.art ? [] : [{ id: drink ? 'drink' : item.id === 'oats' ? 'grocery' : 'snack' }],
        ),
        taxes: {
          ...optionsFor(
            taxes,
            taxes.filter((t) => t.isDefault),
            true,
          ),
          useDefaults: true,
        },
      },
    )
  }
  function write(item, patch) {
    const next = read(item)
    if (patch.categoryIds) next.categories.ids = patch.categoryIds
    if (patch.taxes) {
      next.taxes.useDefaults = patch.taxes.useDefaults
      next.taxes.ids = patch.taxes.useDefaults ? ids(taxes.filter((t) => t.isDefault)) : patch.taxes.ids
    }
    saved.set(item.id, next)
  }
  return { read, write }
}
