import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, errorCode } from '../lib/supabase'
import { useLang, LangSwitch } from '../lib/i18n'
import { money, uid, validEmail, validPhone } from '../lib/format'

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export default function Menu() {
  const { token } = useParams()
  const nav = useNavigate()
  const { t, pick } = useLang()
  const [table, setTable] = useState(null)
  const [err, setErr] = useState(null)
  const [cats, setCats] = useState([])
  const [items, setItems] = useState([])
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState(() => load(`cart:${token}`, {}))  // { itemId: { qty, note } }
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState(null)
  const myOrders = load(`orders:${token}`, [])

  // keep cart if the phone reloads or loses network
  useEffect(() => { localStorage.setItem(`cart:${token}`, JSON.stringify(cart)) }, [cart, token])

  useEffect(() => {
    let channel
    ;(async () => {
      const { data, error } = await supabase.rpc('get_table', { p_token: token })
      if (error) return setErr(errorCode(error).code)
      if (!data) return setErr('invalid_table')
      setTable(data)
      const [c, m] = await Promise.all([
        supabase.from('categories').select('*').eq('restaurant_id', data.restaurant_id).order('sort'),
        supabase.from('menu_items').select('*').eq('restaurant_id', data.restaurant_id).order('sort'),
      ])
      setCats(c.data || [])
      setItems(m.data || [])
      // live "sold out" and price changes while the customer is browsing
      channel = supabase.channel(`menu-${data.restaurant_id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items', filter: `restaurant_id=eq.${data.restaurant_id}` },
          (p) => setItems((prev) => {
            if (p.eventType === 'DELETE') return prev.filter((i) => i.id !== p.old.id)
            const rest = prev.filter((i) => i.id !== p.new.id)
            return [...rest, p.new].sort((a, b) => a.sort - b.sort)
          }))
        .subscribe()
    })()
    return () => { if (channel) supabase.removeChannel(channel) }
  }, [token])

  // if something in the cart became sold out, drop it and tell the customer
  useEffect(() => {
    if (!items.length) return
    const gone = Object.keys(cart).filter((id) => {
      const it = items.find((i) => i.id === id)
      return !it || !it.is_available
    })
    if (gone.length) {
      const names = gone.map((id) => pick(items.find((i) => i.id === id), 'name') || '?').join(', ')
      setNotice(`${t('removedItems')} ${names}`)
      setCart((c) => { const n = { ...c }; gone.forEach((id) => delete n[id]); return n })
    }
  }, [items]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return items.filter((i) =>
      (cat === 'all' || i.category_id === cat) &&
      (!s || [i.name_en, i.name_ur, i.desc_en].some((x) => x?.toLowerCase().includes(s))))
  }, [items, cat, q])

  const lines = Object.entries(cart).map(([id, v]) => ({ item: items.find((i) => i.id === id), ...v })).filter((l) => l.item)
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const total = lines.reduce((a, l) => a + l.qty * l.item.price, 0)

  const setQty = (id, qty) => setCart((c) => {
    const n = { ...c }
    if (qty <= 0) delete n[id]
    else n[id] = { ...(n[id] || {}), qty: Math.min(20, qty) }
    return n
  })

  if (err) return <div className="center-msg">{t(err)}</div>
  if (!table) return <div className="center-msg">{t('loading')}</div>

  return (
    <div className="page menu">
      <header className="menu-head">
        <div>
          <div className="muted small">{t('welcome')}</div>
          <h1>{table.restaurant}</h1>
          <span className="pill">{t('table')} {table.label} · {t('floor')} {table.floor}</span>
        </div>
        <div className="head-actions">
          {myOrders.length > 0 && (
            <Link className="chip" to={`/order/${myOrders[0].id}?k=${myOrders[0].access_key}`}>{t('myOrders')}</Link>
          )}
          <LangSwitch />
        </div>
      </header>

      {!table.is_open && <div className="banner warn">{t('closed')}</div>}
      {notice && <div className="banner warn" onClick={() => setNotice(null)}>{notice}</div>}

      <div className="sticky-tools">
        <input className="search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="cats">
          <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>{t('all')}</button>
          {cats.map((c) => (
            <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>{pick(c, 'name')}</button>
          ))}
        </div>
      </div>

      <div className="items">
        {shown.map((i) => (
          <article key={i.id} className={`item ${i.is_available ? '' : 'out'}`}>
            {i.image_url && <img src={i.image_url} alt="" loading="lazy" />}
            <div className="item-body">
              <h3>{pick(i, 'name')}</h3>
              {pick(i, 'desc') && <p className="muted small">{pick(i, 'desc')}</p>}
              <div className="tags">
                {i.tags.map((g) => <span key={g} className={`tag tag-${g}`}>{t(g)}</span>)}
              </div>
              {i.allergens.length > 0 && <div className="tiny muted">{t('allergens')}: {i.allergens.join(', ')}</div>}
              <div className="row">
                <b>{money(i.price, table.currency)}</b>
                {!i.is_available ? <span className="tag tag-out">{t('soldOut')}</span>
                  : cart[i.id] ? (
                    <Stepper qty={cart[i.id].qty} onChange={(n) => setQty(i.id, n)} />
                  ) : (
                    <button className="btn sm" disabled={!table.is_open} onClick={() => setQty(i.id, 1)}>{t('add')}</button>
                  )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {count > 0 && (
        <button className="cart-bar" onClick={() => setOpen(true)}>
          <span>{count} {t('items')}</span>
          <b>{t('viewCart')} · {money(total, table.currency)}</b>
        </button>
      )}

      {open && (
        <Checkout
          token={token} table={table} lines={lines} total={total} cart={cart} setCart={setCart} setQty={setQty}
          onClose={() => setOpen(false)}
          onDone={(o) => {
            localStorage.setItem(`orders:${token}`, JSON.stringify([o, ...myOrders].slice(0, 10)))
            setCart({})
            nav(`/order/${o.id}?k=${o.access_key}`)
          }}
        />
      )}
    </div>
  )
}

function Stepper({ qty, onChange }) {
  return (
    <div className="stepper">
      <button onClick={() => onChange(qty - 1)} aria-label="less">−</button>
      <span>{qty}</span>
      <button onClick={() => onChange(qty + 1)} aria-label="more">+</button>
    </div>
  )
}

function Checkout({ token, table, lines, total, cart, setCart, setQty, onClose, onDone }) {
  const { t, pick } = useLang()
  const saved = load('customer', {})
  const [f, setF] = useState({ notes: '', name: saved.name || '', phone: saved.phone || '', email: saved.email || '', consent: !!saved.consent })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const clientKey = useRef(uid()) // same key on retries, so the kitchen never gets the order twice

  const submit = async () => {
    if (!validPhone(f.phone)) return setMsg(t('badPhone'))
    if (!validEmail(f.email)) return setMsg(t('badEmail'))
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.rpc('place_order', {
      p_token: token,
      p_items: lines.map((l) => ({ id: l.item.id, qty: l.qty, note: l.note || null })),
      p_notes: f.notes || null, p_name: f.name || null, p_phone: f.phone || null,
      p_email: f.email || null, p_consent: f.consent, p_client_key: clientKey.current,
    })
    setBusy(false)
    if (error) {
      const e = errorCode(error)
      return setMsg(e.code === 'unavailable' ? `${t('unavailable')} ${e.detail}` : t(e.code))
    }
    localStorage.setItem('customer', JSON.stringify({ name: f.name, phone: f.phone, email: f.email, consent: f.consent }))
    onDone(data)
  }

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row"><h2>{t('cart')}</h2><button className="chip" onClick={onClose}>{t('close')}</button></div>
        {lines.length === 0 && <p className="muted">{t('empty')}</p>}
        {lines.map((l) => (
          <div key={l.item.id} className="line">
            <div className="row">
              <b>{pick(l.item, 'name')}</b>
              <Stepper qty={l.qty} onChange={(n) => setQty(l.item.id, n)} />
            </div>
            <input className="note" placeholder={t('itemNote')} value={cart[l.item.id]?.note || ''} maxLength={200}
              onChange={(e) => setCart((c) => ({ ...c, [l.item.id]: { ...c[l.item.id], note: e.target.value } }))} />
          </div>
        ))}
        <textarea placeholder={t('notes')} value={f.notes} maxLength={500} onChange={(e) => setF({ ...f, notes: e.target.value })} />

        <details className="details" open={!saved.phone}>
          <summary>{t('yourDetails')}</summary>
          <p className="tiny muted">{t('detailsWhy')}</p>
          <input placeholder={t('name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input placeholder={t('phone')} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <input placeholder={t('email')} inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <label className="check"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> {t('consent')}</label>
        </details>

        {msg && <div className="banner warn">{msg}</div>}
        <div className="row total"><span>{t('total')}</span><b>{money(total, table.currency)}</b></div>
        <button className="btn block" disabled={busy || !lines.length || !table.is_open} onClick={submit}>
          {busy ? t('placing') : t('placeOrder')}
        </button>
      </div>
    </div>
  )
}
