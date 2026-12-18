import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ScanLine,
  Boxes,
  History,
  Store,
  ChevronDown,
  ChevronRight,
  CheckCheck,
  Download,
  Search,
  RefreshCw,
  ArrowRight,
  LogOut,
  X,
  LoaderCircle,
  CircleCheck,
  Info,
  ArrowLeft,
} from 'lucide-react'
import Scanner from './Scanner'
import Product from './Product'
import Editor from './Editor'
import NewItem from './NewItem'
import ItemSettings from './ItemSettings'
import { api, age, moneyText } from './api'
import './style.css'

function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" width="37" height="37" alt="" />
      Stocktake
    </span>
  )
}
function Login({ onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      onLogin(await api('login', Object.fromEntries(new FormData(e.target))))
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <form className="card login" onSubmit={submit}>
      <Brand />
      <h2>Staff sign in</h2>
      <label>
        Staff name
        <input autoCapitalize="off" name="user" autoComplete="username" required />
      </label>
      <label>
        Password
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        Sign in <ArrowRight size={18} />
      </button>
    </form>
  )
}

function Dialog({ onClose, title, children }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    el.focus()
    return () => el.close()
  }, [])
  function close(e) {
    e.preventDefault()
    if (!ref.current.querySelector('.editor[aria-busy="true"]')) onClose()
  }
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="spread modalhead">
        <b>{title}</b>
        <button className="plain" onClick={close} aria-label="Close">
          <X size={22} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

const tabs = [
  ['Scanner', ScanLine],
  ['Inventory', Boxes],
  ['Activity', History],
]
function Header({ tab, go, session, account }) {
  return (
    <header>
      <div className="wrap bar">
        <Brand />
        <nav>
          {tabs.map(([name, Icon], i) => (
            <button key={name} aria-current={tab === i ? 'page' : undefined} onClick={() => go(i)}>
              <Icon size={20} />
              {name}
            </button>
          ))}
        </nav>
        <button className="store" onClick={account} aria-label="Store and staff details">
          <Store size={19} />
          <span>{session.store}</span>
          {session.readOnly && <em>Read only</em>}
          {session.mode !== 'live' && <em>{session.mode === 'demo' ? 'Demo' : 'Sandbox'}</em>}
          <ChevronDown size={16} />
        </button>
      </div>
    </header>
  )
}
function Changes({ r }) {
  if (r.created) return <small className="changes">Created item · {r.code}</small>
  const parts = []
  if (r.before.name && r.before.name !== r.name) parts.push('Renamed from ' + r.before.name)
  for (const field of ['categories', 'taxes']) {
    if (r.before[field] && r[field] && r.before[field] !== r[field])
      parts.push(
        (field === 'categories' ? 'Categories ' : 'Taxes & fees ') + r.before[field] + ' → ' + r[field],
      )
  }
  if (r.counted) parts.push('Qty ' + (r.before.quantity ?? '—') + ' → ' + r.quantity)
  for (const field of ['cost', 'price'])
    if (r.before[field] !== r[field])
      parts.push(
        (field === 'cost' ? 'Cost ' : 'Price ') +
          (moneyText(r.before[field]) || '—') +
          ' → ' +
          moneyText(r[field]),
      )
  return <small className="changes">{parts.join('  ·  ')}</small>
}
function Row({ item, open, type }) {
  const recent = type === 'recent',
    activity = type === 'activity'
  return (
    <button className="row" onClick={() => open(item.id)}>
      <Product id={item.art} />
      <div className="rtext">
        <strong>{item.name}</strong>
        {recent || activity ? (
          <small>
            {item.user} <span>·</span>{' '}
            <time title={new Date(item.time).toLocaleString()}>{age(item.time)}</time>
          </small>
        ) : (
          <small>{item.code || item.sku || item.id}</small>
        )}
        {activity && <Changes r={item} />}
      </div>
      {recent && (
        <div className="qty">
          {item.quantity} <small>units</small>
        </div>
      )}
      {type === 'inventory' && item.counted && (
        <span className="done">
          <CircleCheck size={17} /> Counted
        </span>
      )}
      <ChevronRight size={18} color="#85918c" />
    </button>
  )
}
function Workspace({ session, logout }) {
  const [tab, setTab] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [list, setList] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [page, setPage] = useState([])
  const [refresh, setRefresh] = useState(0)
  const [start, setStart] = useState(0)
  const scanNumber = useRef(0)
  const pending = useRef(0)
  const toast = useRef()
  const reload = () => setRefresh((x) => x + 1)
  const scan = tab === 0,
    browse = tab === 1
  function go(t) {
    setList(null)
    setTab(t)
    setPage([])
    setName('')
    setStart(0)
    setError('')
    window.scrollTo(0, 0)
  }
  function close() {
    pending.current++
    setDialog(null)
    setStart(0)
  }
  async function load(url) {
    const id = ++pending.current
    setDialog({ loading: true })
    try {
      const result = await api(url)
      if (id === pending.current) setDialog(url.startsWith('items/') ? { item: result } : result)
    } catch (e) {
      if (id === pending.current)
        setDialog(
          e.missingCode ? { missingCode: e.missingCode, retry: url } : { error: e.message, retry: url },
        )
    }
  }
  const open = (id) => load('items/' + id)
  function finish(item, again) {
    close()
    if (again) {
      go(0)
      setStart(++scanNumber.current)
    }
    setNotice(item + ' saved')
    clearTimeout(toast.current)
    toast.current = setTimeout(() => setNotice(''), 2600)
    reload()
  }
  useEffect(() => {
    let active = true,
      loading = false
    async function update() {
      if (loading || !active) return
      loading = true
      try {
        const url = browse
          ? 'items?offset=' + page.length * 50 + '&name=' + encodeURIComponent(name)
          : scan
            ? 'activity?recent=1'
            : 'activity?before=' + (page.at(-1) ?? Number.MAX_SAFE_INTEGER)
        const data = await api(url)
        if (active) {
          setList(data)
          setError('')
        }
      } catch (e) {
        if (active) setError(e.message)
      } finally {
        loading = false
      }
    }
    update()
    const timer = setInterval(() => {
      if (!document.hidden && !browse) update()
    }, 6000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [tab, page, name, refresh])
  const rows = list?.rows || list?.items
  function paginate(back) {
    setList(null)
    setPage(back ? page.slice(0, -1) : [...page, rows.at(-1)?.seq])
    window.scrollTo(0, 0)
  }
  const account = dialog?.account
  return (
    <>
      <Header {...{ tab, go, session }} account={() => setDialog({ account: true })} />
      <main className="wrap">
        <div className="spread pagehead">
          <h1>{['Inventory count', 'Inventory', 'Activity'][tab]}</h1>
          {scan ? (
            <span className="total">
              <CheckCheck size={19} />
              {list?.total ?? '—'} {list?.total === 1 ? 'item' : 'items'} counted
            </span>
          ) : browse ? (
            <button className="secondary compact" onClick={reload}>
              <RefreshCw size={16} />
              Refresh
            </button>
          ) : (
            <a href="/api/export" className="secondary compact">
              <Download size={17} />
              Export CSV
            </a>
          )}
        </div>
        <div className={scan ? 'columns' : ''}>
          {scan && (
            <Scanner
              paused={!!dialog}
              key={start}
              autoStart={!!start && !dialog}
              lookup={(code) => load('lookup?code=' + encodeURIComponent(code))}
            />
          )}
          <section className="card list">
            {scan && (
              <div className="spread listhead">
                <h2>Recent counts</h2>
                <button className="link" onClick={() => go(2)}>
                  View all <ArrowRight size={16} />
                </button>
              </div>
            )}
            {browse && (
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault()
                  setList(null)
                  setPage([])
                  setName(e.currentTarget.elements.query.value.trim())
                }}
              >
                <div className="entry">
                  <Search size={20} />
                  <input
                    name="query"
                    type="search"
                    maxLength={80}
                    placeholder="Search by item name"
                    aria-label="Item name"
                  />
                </div>
                <button className="primary">Search</button>
              </form>
            )}
            {error ? (
              <div className="empty">
                <p role="alert">{error}</p>
                <button className="link" onClick={reload}>
                  Try again
                </button>
              </div>
            ) : !rows ? (
              <div className="empty">
                <LoaderCircle className="loading" />
              </div>
            ) : !rows.length ? (
              <div className="empty">
                {browse ? 'No items found.' : 'No counts yet. Scan an item to get started.'}
              </div>
            ) : (
              rows.map((item) => (
                <Row
                  key={item.seq || item.id}
                  {...{ item, open }}
                  type={['recent', 'inventory', 'activity'][tab]}
                />
              ))
            )}
            {!scan && (list?.more || page.length > 0) && (
              <div className="spread pages">
                <button className="link" disabled={!page.length} onClick={() => paginate(true)}>
                  <ArrowLeft size={17} />
                  Previous
                </button>
                <button className="link" disabled={!list?.more} onClick={() => paginate(false)}>
                  Next <ArrowRight size={17} />
                </button>
              </div>
            )}
          </section>
        </div>
        {session.mode === 'demo' && (
          <div className="help">
            <Info size={17} />
            <span>
              Demo inventory · Try barcode{' '}
              <button className="example" onClick={() => load('lookup?code=012345678905')}>
                012345678905
              </button>
              . Changes stay in this demo.
            </span>
          </div>
        )}
      </main>
      {dialog && (
        <Dialog
          title={
            account
              ? 'Store details'
              : dialog.missingCode
                ? 'Item not found'
                : dialog.items
                  ? 'Choose a match'
                  : dialog.item?.settings
                    ? 'Item settings'
                    : 'Item details'
          }
          onClose={close}
        >
          {account ? (
            <div className="account">
              <h2>{session.store}</h2>
              <p>
                {session.mode === 'demo'
                  ? 'Sample data only. The demo resets on restart.'
                  : session.mode === 'live'
                    ? 'Clover production'
                    : 'Clover sandbox'}{' '}
                · {session.currency}
              </p>
              <p>
                {session.countId} · Signed in as {session.user}
              </p>
              {session.mode !== 'demo' && (
                <button className="secondary" onClick={logout}>
                  <LogOut size={18} />
                  Sign out
                </button>
              )}
            </div>
          ) : dialog.loading ? (
            <div className="empty">
              <LoaderCircle className="loading" />
            </div>
          ) : dialog.missingCode ? (
            <NewItem
              code={dialog.missingCode}
              session={session}
              cancel={close}
              check={() => load(dialog.retry)}
              created={(item) => {
                setDialog({ item })
                reload()
              }}
            />
          ) : dialog.item?.settings ? (
            <ItemSettings
              item={dialog.item}
              session={session}
              finish={finish}
              back={() => open(dialog.item.id)}
              reload={() => load('items/' + dialog.item.id + '/settings')}
            />
          ) : dialog.item ? (
            <Editor
              settings={() => load('items/' + dialog.item.id + '/settings')}
              item={dialog.item}
              session={session}
              finish={finish}
              reload={() => open(dialog.item.id)}
            />
          ) : dialog.items ? (
            dialog.items.map((item) => <Row key={item.id} {...{ item, open }} />)
          ) : (
            <div className="account">
              <p role="alert">{dialog.error}</p>
              <button className="secondary" onClick={() => load(dialog.retry)}>
                Try again
              </button>
            </div>
          )}
        </Dialog>
      )}
      {notice && (
        <div role="status" className="toast">
          <CircleCheck size={20} />
          {notice}
        </div>
      )}
    </>
  )
}

function App() {
  const [session, setSession] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const reset = () => setSession({ user: null })
    window.addEventListener('signed-out', reset)
    api('session')
      .then(setSession)
      .catch((error) => setFailed(error.message))
    return () => window.removeEventListener('signed-out', reset)
  }, [])
  if (failed)
    return (
      <div className="empty">
        {failed}{' '}
        <button className="link" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    )
  if (!session)
    return (
      <div className="empty">
        <LoaderCircle className="loading" />
      </div>
    )
  if (!session.user) return <Login onLogin={setSession} />
  return (
    <Workspace
      session={session}
      logout={async () => {
        try {
          await api('logout', {})
          setSession({ user: null })
        } catch {
          setFailed('Could not confirm sign-out. Please reconnect and try again.')
        }
      }}
    />
  )
}
createRoot(document.getElementById('root')).render(<App />)
