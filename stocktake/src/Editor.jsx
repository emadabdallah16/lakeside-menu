import React, { useState } from 'react'
import {
  Minus,
  Plus,
  Check,
  RefreshCw,
  ScanLine,
  CircleCheck,
  Settings2,
  ChevronRight,
} from 'lucide-react'
import Product from './Product'
import { api, age, moneyText } from './api'

export default function Editor({ item, session, finish, reload, settings }) {
  const [quantity, setQuantity] = useState(String(item.quantity ?? ''))
  const [cost, setCost] = useState(moneyText(item.cost))
  const initialPrice = item.needsPrice ? '' : moneyText(item.price)
  const [price, setPrice] = useState(initialPrice)
  const [count, setCount] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const blocked = busy || error?.uncertain || error?.conflict || error?.current
  const dirty =
    quantity !== String(item.quantity ?? '') || cost !== moneyText(item.cost) || price !== initialPrice
  const step = (n) =>
    setQuantity(
      String(Math.max(0, Math.round(((Number(quantity.replace(',', '.')) || 0) + n) * 1000) / 1000)),
    )
  const select = (e) => e.target.select()
  async function save(e) {
    e.preventDefault()
    if (blocked || session.readOnly) return
    const again = e.nativeEvent.submitter?.value === 'again'
    const changes = {}
    try {
      if (count) {
        if (!/^\d{1,8}([.,]\d{1,3})?$/.test(quantity))
          throw Error('Enter a nonnegative count with up to three decimal places.')
        changes.quantity = Number(quantity.replace(',', '.'))
      }
      for (const [k, val] of Object.entries({ cost, price })) {
        if (val === (k === 'price' ? initialPrice : moneyText(item[k]))) continue
        if (!/^\d{1,6}([.,]\d{1,2})?$/.test(val))
          throw Error('Enter a ' + k + ' with up to two decimal places.')
        if (k === 'price' && item.needsPrice && !Number(val.replace(',', '.')))
          throw Error('Enter a sale price above zero.')
        changes[k] = Math.round(Number(val.replace(',', '.')) * 100)
      }
      if (!Object.keys(changes).length) throw Error('Enter a change or record a count.')
      setBusy(true)
      setError(null)
      await api('items/' + item.id, { version: item.version, counted: count, changes })
      finish(item.name, again)
    } catch (err) {
      setBusy(false)
      setError(err)
    }
  }
  return (
    <form onSubmit={save} className="editor" aria-busy={busy}>
      <div className="intro">
        <Product id={item.art} />
        <div>
          <h2>{item.name}</h2>
          <small>
            {item.code || 'No barcode'} {item.sku && ' · ' + item.sku}
          </small>
        </div>
      </div>
      <button
        type="button"
        className="settings-link"
        disabled={!!blocked}
        onClick={() => {
          if (
            !dirty ||
            window.confirm('Discard your unsaved count and price edits to open item settings?')
          )
            settings()
        }}
      >
        <Settings2 size={18} />
        Name, categories, taxes &amp; fees
        <ChevronRight size={17} />
      </button>
      {item.last && (
        <p className="previous">
          <CircleCheck size={17} />
          Counted {item.last.quantity} by {item.last.user} · {age(item.last.time)}
        </p>
      )}
      <fieldset disabled={!!blocked || session.readOnly}>
        <div className="spread">
          <label htmlFor="quantity">Quantity on hand</label>
          <small>Current {item.quantity ?? '—'}</small>
        </div>
        <div className="stepper">
          <button
            type="button"
            disabled={!count}
            aria-label="Decrease quantity"
            onClick={() => step(-1)}
          >
            <Minus />
          </button>
          <input
            id="quantity"
            inputMode="decimal"
            disabled={!count}
            value={quantity}
            onFocus={select}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <button type="button" disabled={!count} aria-label="Increase quantity" onClick={() => step(1)}>
            <Plus />
          </button>
        </div>
        {!session.readOnly && (
          <label className="record">
            <input type="checkbox" checked={count} onChange={(e) => setCount(e.target.checked)} />
            Record this count
          </label>
        )}
        <div className="prices">
          <label>
            Unit cost <small>{session.currency}</small>
            <input
              inputMode="decimal"
              placeholder="Unset"
              value={cost}
              onFocus={select}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
          <label>
            Sale price <small>{session.currency}</small>
            <input
              disabled={item.priceType !== 'FIXED' && !item.needsPrice}
              placeholder={item.needsPrice ? 'Unset' : undefined}
              inputMode="decimal"
              value={price}
              onFocus={select}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
        </div>
        {item.needsPrice && (
          <p>Item created. The register will ask for a price until you save a fixed sale price.</p>
        )}
        {!item.needsPrice && item.priceType !== 'FIXED' && (
          <p>Manage {item.priceType.toLowerCase()} pricing in Clover.</p>
        )}
        <p>
          {session.readOnly
            ? 'Read only. Edits are disabled on this server.'
            : count
              ? 'The count replaces the total on hand. Include all shelves and backstock.'
              : 'Only pricing changes will be saved.'}
        </p>
      </fieldset>
      {error && (
        <p role="alert">
          {error.message}{' '}
          {error.current &&
            'Latest quantity ' +
              (error.current.quantity ?? '—') +
              ', cost ' +
              (moneyText(error.current.cost) || '—') +
              ', price ' +
              (moneyText(error.current.price) || '—') +
              '.'}
        </p>
      )}
      {session.readOnly ? null : blocked && !busy ? (
        <button className="primary" type="button" onClick={reload}>
          <RefreshCw size={18} />
          Reload item
        </button>
      ) : (
        <div className="actions">
          <button disabled={busy} className="primary" type="submit">
            <Check size={20} />
            {busy ? 'Saving…' : session.mode === 'live' ? 'Save to Clover' : 'Save changes'}
          </button>
          <button disabled={busy} className="secondary" type="submit" value="again">
            <ScanLine size={19} />
            Save & scan next
          </button>
        </div>
      )}
    </form>
  )
}
