import React, { useState } from 'react'
import { ChevronDown, Check, RefreshCw, ArrowLeft } from 'lucide-react'
import { api, moneyText } from './api'

function selected(options, ids) {
  return (
    options
      .filter((o) => ids.includes(o.id))
      .map((o) => o.name)
      .join(', ') || 'None'
  )
}
function toggle(ids, id) {
  return ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id].sort()
}
function different(a, b) {
  return a.length !== b.length || a.some((id, index) => id !== b[index])
}
function alphabetical(a, b) {
  return a.name.localeCompare(b.name)
}
function amount(option, currency) {
  if (option.taxAmount != null && (option.taxAmount !== 0 || !option.rate))
    return currency + ' ' + moneyText(option.taxAmount)
  if (option.rate != null) return option.rate / 100000 + '%'
  return ''
}
function Categories({ group, values, setValues }) {
  const [query, setQuery] = useState('')
  if (group.error) return <p role="alert">{group.error}</p>
  const options = group.options
    .filter((o) => o.name.toLowerCase().includes(query.toLowerCase()))
    .sort(alphabetical)
  return (
    <details className="category-options">
      <summary>
        <span>
          Categories<small>{selected(group.options, values)}</small>
        </span>
        <ChevronDown size={19} />
      </summary>
      {group.options.length > 6 && (
        <input
          aria-label="Find a category"
          type="search"
          placeholder="Find a category"
          value={query}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <div className="option-list">
        {options.map((o) => (
          <label className="option" key={o.id}>
            <input
              type="checkbox"
              checked={values.includes(o.id)}
              onChange={() => setValues(toggle(values, o.id))}
            />
            <span>{o.name}</span>
          </label>
        ))}
        {!options.length && <p>{query ? 'No matches.' : 'No categories in Clover.'}</p>}
      </div>
    </details>
  )
}

export default function ItemSettings({ item, session, back, reload, finish }) {
  const { categories, taxes } = item.settings
  const [name, setName] = useState(item.name)
  const [categoryIds, setCategoryIds] = useState(categories.ids || [])
  const [defaults, setDefaults] = useState(taxes.useDefaults)
  const [custom, setCustom] = useState(taxes.ids || [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [review, setReview] = useState(false)
  const blocked = error?.uncertain || error?.conflict
  const taxList = taxes.options || []
  const taxIds = defaults ? taxList.filter((o) => o.isDefault).map((o) => o.id) : custom
  const changes = {}
  if (name !== item.name && name.trim() !== item.name) changes.name = name.trim()
  if (categories.ids && different(categories.ids, categoryIds)) changes.categoryIds = categoryIds
  if (taxes.ids && (defaults !== taxes.useDefaults || (!defaults && different(taxes.ids, custom))))
    changes.taxes = { useDefaults: defaults, ids: defaults ? [] : custom }
  const changed = Object.keys(changes).length > 0
  const describeTaxes = (inherit, ids) => {
    const chosen = taxList
      .filter((o) => ids.includes(o.id))
      .map((o) => [o.name, amount(o, session.currency)].join(' '))
    return (inherit ? 'Store defaults • ' : '') + (chosen.join(', ') || 'No taxes or fees')
  }
  async function save(e) {
    e.preventDefault()
    if (!changed || busy || blocked || session.readOnly) return
    if (!name.trim()) return setError(new Error('Enter an item name.'))
    if (changes.taxes && !review) {
      setReview(true)
      setError(null)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { item: saved } = await api('items/' + item.id + '/settings', {
        version: item.version,
        changes,
      })
      finish(saved.name, false)
    } catch (err) {
      setError(err)
      setBusy(false)
      setReview(false)
    }
  }

  return (
    <form className="editor preferences" aria-busy={busy} onSubmit={save}>
      <fieldset disabled={session.readOnly || busy || blocked} hidden={review}>
        <label className="item-name">
          Item name
          <input value={name} maxLength={255} required onChange={(e) => setName(e.target.value)} />
        </label>
        <small>{[item.code, item.sku].filter(Boolean).join(' · ')}</small>
        <Categories group={categories} values={categoryIds} setValues={setCategoryIds} />
        <h2>Taxes &amp; fees</h2>
        {taxes.error ? (
          <p role="alert">{taxes.error}</p>
        ) : (
          <>
            <label className="option default-option">
              <input
                type="checkbox"
                checked={defaults}
                onChange={(e) => setDefaults(e.target.checked)}
              />
              <span>Use store defaults</span>
            </label>
            <small>
              {defaults
                ? 'Turn off to choose taxes and fees for this item.'
                : 'Clear all selections to apply no taxes or fees.'}
            </small>
            <div className="tax-options">
              {[...taxList].sort(alphabetical).map((o) => (
                <label className="option" key={o.id}>
                  <input
                    type="checkbox"
                    checked={taxIds.includes(o.id)}
                    disabled={defaults}
                    onChange={() => setCustom(toggle(custom, o.id))}
                  />
                  <span>{o.name}</span>
                  <b>{amount(o, session.currency)}</b>
                </label>
              ))}
              {!taxList.length && <p>No taxes or fees configured in Clover.</p>}
            </div>
          </>
        )}
      </fieldset>
      {review && (
        <div className="review">
          <h2>Review changes</h2>
          <p>{item.name}</p>
          {changes.name && (
            <>
              <strong>New name</strong>
              <p>{changes.name}</p>
            </>
          )}
          {changes.categoryIds && (
            <>
              <strong>New categories</strong>
              <p>{selected(categories.options, categoryIds)}</p>
            </>
          )}
          <strong>Current taxes &amp; fees</strong>
          <p>{describeTaxes(taxes.useDefaults, taxes.ids)}</p>
          <strong>New taxes &amp; fees</strong>
          <p>{describeTaxes(defaults, taxIds)}</p>
          <small>These changes apply to this item only and can affect the total at checkout.</small>
        </div>
      )}
      <div className="settings-actions actions">
        {error && <p role="alert">{error.message}</p>}
        {blocked ? (
          <button type="button" className="primary" onClick={reload}>
            <RefreshCw size={18} />
            Reload settings
          </button>
        ) : (
          !session.readOnly && (
            <button type="submit" className="primary" disabled={busy || !changed}>
              <Check size={19} />
              {busy
                ? 'Saving…'
                : changes.taxes && !review
                  ? 'Review changes'
                  : session.mode === 'live'
                    ? 'Save to Clover'
                    : 'Save settings'}
            </button>
          )
        )}
        {session.readOnly && <small>Read only. Edits are disabled on this server.</small>}
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => {
            if (review) setReview(false)
            else if (!changed || blocked || window.confirm('Discard your unsaved item settings?')) back()
          }}
        >
          <ArrowLeft size={17} />
          {review ? 'Keep editing' : 'Back to count'}
        </button>
      </div>
    </form>
  )
}
