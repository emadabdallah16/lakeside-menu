import React, { useState } from 'react'
import { Barcode, Plus, RefreshCw } from 'lucide-react'
import { api } from './api'

export default function NewItem({ code, session, cancel, check, created }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const blocked = error?.conflict || error?.uncertain
  async function submit(e) {
    e.preventDefault()
    if (session.readOnly || busy || blocked || !name.trim()) return
    setBusy(true)
    setError(null)
    try {
      const { item } = await api('items', { code, name: name.trim() })
      created(item)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }
  return (
    <form className="editor new-item" aria-busy={busy} onSubmit={submit}>
      <h2>This item does not exist in inventory.</h2>
      <div className="barcode">
        <Barcode size={22} />
        <b>{code}</b>
      </div>
      {session.readOnly ? (
        <p>Read only. Ask someone with editing access to add this item.</p>
      ) : (
        <>
          <label className="item-name">
            Item name
            <input
              required
              maxLength={255}
              autoComplete="off"
              value={name}
              disabled={busy || blocked}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <p>
            Submit to add this barcode to {session.mode === 'demo' ? 'demo inventory' : 'Clover'}. Set
            the quantity, cost and sale price on the next screen.
          </p>
        </>
      )}
      {error && <p role="alert">{error.message}</p>}
      <div className="actions">
        {blocked ? (
          <button type="button" className="primary" onClick={check}>
            <RefreshCw size={18} />
            Check inventory
          </button>
        ) : (
          !session.readOnly && (
            <button type="submit" className="primary" disabled={busy || !name.trim()}>
              <Plus size={19} />
              {busy ? 'Creating…' : 'Submit'}
            </button>
          )
        )}
        <button type="button" className="secondary" onClick={cancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}
