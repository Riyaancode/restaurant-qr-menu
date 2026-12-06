import { useCallback, useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'
import { RequireStaff, StaffNav } from '../lib/staff'
import { money } from '../lib/format'

const TABS = ['Today', 'Menu', 'Tables & QR', 'Customers', 'Feedback']

export default function AdminPage() {
  return <RequireStaff>{(staff) => <Admin rid={staff.restaurant_id} />}</RequireStaff>
}

function Admin({ rid }) {
  const [tab, setTab] = useState('Today')
  const [rest, setRest] = useState(null)
  useEffect(() => { supabase.from('restaurants').select('*').eq('id', rid).single().then(({ data }) => setRest(data)) }, [rid])

  const toggleOpen = async () => {
    const { data } = await supabase.from('restaurants').update({ is_open: !rest.is_open }).eq('id', rid).select().single()
    if (data) setRest(data)
  }

  return (
    <div className="admin">
      <header className="k-head light">
        <h1>{rest?.name || 'Admin'}</h1>
        {rest && (
          <button className={`chip ${rest.is_open ? 'on' : 'danger'}`} onClick={toggleOpen}>
            {rest.is_open ? '● Taking orders' : '○ Ordering paused'}
          </button>
        )}
        <StaffNav />
      </header>
      <div className="tabs">
        {TABS.map((t) => <button key={t} className={`chip ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Today' && <Today rid={rid} cur={rest?.currency} />}
      {tab === 'Menu' && <MenuEditor rid={rid} />}
      {tab === 'Tables & QR' && <Tables rid={rid} />}
      {tab === 'Customers' && <Customers rid={rid} />}
      {tab === 'Feedback' && <FeedbackList rid={rid} />}
    </div>
  )
}

function Today({ rid, cur }) {
  const [orders, setOrders] = useState([])
  const [fb, setFb] = useState([])
  useEffect(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    supabase.from('orders').select('*, order_items(name, qty)').eq('restaurant_id', rid).gte('created_at', start.toISOString())
      .then(({ data }) => setOrders(data || []))
    supabase.from('feedback').select('rating').eq('restaurant_id', rid).gte('created_at', start.toISOString())
      .then(({ data }) => setFb(data || []))
  }, [rid])
  const ok = orders.filter((o) => o.status !== 'cancelled')
  const revenue = ok.reduce((a, o) => a + Number(o.total), 0)
  const top = useMemo(() => {
    const m = {}
    ok.forEach((o) => o.order_items.forEach((i) => { m[i.name] = (m[i.name] || 0) + i.qty }))
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [orders]) // eslint-disable-line react-hooks/exhaustive-deps
  const served = ok.filter((o) => o.status === 'served')
  const avgMins = served.length ? Math.round(served.reduce((a, o) => a + (new Date(o.updated_at) - new Date(o.created_at)), 0) / served.length / 60000) : 0
  const rating = fb.length ? (fb.reduce((a, f) => a + f.rating, 0) / fb.length).toFixed(1) : '–'
  return (
    <div>
      <div className="tiles">
        <Tile label="Orders" value={ok.length} />
        <Tile label="Revenue" value={money(revenue, cur)} />
        <Tile label="Avg bill" value={money(ok.length ? revenue / ok.length : 0, cur)} />
        <Tile label="Avg order → served" value={`${avgMins} min`} />
        <Tile label="Cancelled" value={orders.length - ok.length} warn={orders.length - ok.length > 0} />
        <Tile label="Rating" value={`${rating} ★`} />
      </div>
      <div className="card"><h3>Top items today</h3>
        {top.length === 0 && <p className="muted">No orders yet.</p>}
        {top.map(([n, q]) => <div key={n} className="row"><span>{n}</span><b>{q}</b></div>)}
      </div>
    </div>
  )
}
const Tile = ({ label, value, warn }) => <div className={`tile ${warn ? 'warn' : ''}`}><span>{label}</span><b>{value}</b></div>

function MenuEditor({ rid }) {
  const [items, setItems] = useState([])
  const [cats, setCats] = useState([])
  const [form, setForm] = useState(null)
  const load = useCallback(async () => {
    const [c, m] = await Promise.all([
      supabase.from('categories').select('*').eq('restaurant_id', rid).order('sort'),
      supabase.from('menu_items').select('*').eq('restaurant_id', rid).order('sort'),
    ])
    setCats(c.data || []); setItems(m.data || [])
  }, [rid])
  useEffect(() => { load() }, [load])

  const toggle = async (i) => {
    setItems((x) => x.map((y) => (y.id === i.id ? { ...y, is_available: !y.is_available } : y)))
    await supabase.from('menu_items').update({ is_available: !i.is_available }).eq('id', i.id)
  }
  const save = async () => {
    const row = {
      restaurant_id: rid, category_id: form.category_id || null, name_en: form.name_en, name_ur: form.name_ur || null,
      desc_en: form.desc_en || null, desc_ur: form.desc_ur || null, price: Number(form.price) || 0,
      prep_minutes: Number(form.prep_minutes) || 15, image_url: form.image_url || null,
      tags: splitList(form.tags), allergens: splitList(form.allergens),
    }
    const q = form.id ? supabase.from('menu_items').update(row).eq('id', form.id) : supabase.from('menu_items').insert(row)
    const { error } = await q
    if (error) return alert(error.message)
    setForm(null); load()
  }
  const addCat = async () => {
    const name = prompt('Category name (English)')
    if (!name) return
    await supabase.from('categories').insert({ restaurant_id: rid, name_en: name, sort: cats.length + 1 })
    load()
  }

  return (
    <div>
      <div className="row"><p className="muted small">Tap the switch to mark an item sold out. Customers see it instantly.</p>
        <span><button className="chip" onClick={addCat}>+ Category</button> <button className="btn sm" onClick={() => setForm({ prep_minutes: 15 })}>+ Item</button></span></div>
      {cats.concat([{ id: null, name_en: 'No category' }]).map((c) => {
        const list = items.filter((i) => i.category_id === c.id)
        if (!list.length && c.id === null) return null
        return (
          <div key={c.id || 'none'} className="card">
            <h3>{c.name_en}</h3>
            {list.map((i) => (
              <div key={i.id} className={`row admin-item ${i.is_available ? '' : 'out'}`}>
                <span>{i.name_en} <span className="muted small">· {money(i.price)} · {i.prep_minutes}m</span></span>
                <span>
                  <button className="chip" onClick={() => setForm({ ...i, tags: i.tags.join(', '), allergens: i.allergens.join(', ') })}>Edit</button>{' '}
                  <button className={`chip ${i.is_available ? 'on' : 'danger'}`} onClick={() => toggle(i)}>{i.is_available ? 'Available' : 'Sold out'}</button>
                </span>
              </div>
            ))}
          </div>
        )
      })}
      {form && (
        <div className="sheet-bg" onClick={() => setForm(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{form.id ? 'Edit item' : 'New item'}</h2>
            <select value={form.category_id || ''} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
              <option value="">No category</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
            </select>
            {[['name_en', 'Name (English)'], ['name_ur', 'Name (Urdu)'], ['desc_en', 'Description (English)'], ['desc_ur', 'Description (Urdu)'],
              ['price', 'Price'], ['prep_minutes', 'Prep time (minutes)'], ['image_url', 'Image URL'],
              ['tags', 'Tags: spicy, veg, popular, new'], ['allergens', 'Allergens: nuts, dairy, gluten…']].map(([k, label]) => (
              <input key={k} placeholder={label} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            ))}
            <button className="btn block" disabled={!form.name_en} onClick={save}>Save</button>
          </div>
        </div>
      )}
    </div>
  )
}
const splitList = (s) => (s || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)

function Tables({ rid }) {
  const [tables, setTables] = useState([])
  const load = useCallback(() => supabase.from('dining_tables').select('*').eq('restaurant_id', rid).order('floor').order('label')
    .then(({ data }) => setTables(data || [])), [rid])
  useEffect(() => { load() }, [load])
  const base = `${window.location.origin}/t/`

  const add = async () => {
    const label = prompt('Table number'); if (!label) return
    const floor = Number(prompt('Floor', '1')) || 1
    await supabase.from('dining_tables').insert({ restaurant_id: rid, label, floor }); load()
  }
  // New token = old printed QR stops working (use if a QR photo is shared online)
  const regen = async (t) => {
    if (!confirm(`Make a new QR for table ${t.label}? The old printed QR will stop working.`)) return
    const token = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, '0')).join('')
    await supabase.from('dining_tables').update({ qr_token: token }).eq('id', t.id); load()
  }
  const toggle = async (t) => { await supabase.from('dining_tables').update({ is_active: !t.is_active }).eq('id', t.id); load() }

  return (
    <div>
      <div className="row no-print"><p className="muted small">Print this page and stick each QR on its table.</p>
        <span><button className="chip" onClick={() => window.print()}>Print</button> <button className="btn sm" onClick={add}>+ Table</button></span></div>
      <div className="qr-grid">
        {tables.map((t) => (
          <div key={t.id} className={`qr-card ${t.is_active ? '' : 'out'}`}>
            <QRCodeSVG value={base + t.qr_token} size={150} level="M" marginSize={2} />
            <b>Table {t.label}</b><span className="small muted">Floor {t.floor}</span>
            <span className="tiny">Scan to order</span>
            <div className="no-print">
              <a className="chip" href={base + t.qr_token} target="_blank" rel="noreferrer">Open</a>{' '}
              <button className="chip" onClick={() => regen(t)}>New QR</button>{' '}
              <button className={`chip ${t.is_active ? '' : 'danger'}`} onClick={() => toggle(t)}>{t.is_active ? 'Active' : 'Off'}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Everyone who left a phone/email, merged by phone (or email). Only consented ones are "marketable".
function Customers({ rid }) {
  const [rows, setRows] = useState([])
  const [onlyConsent, setOnlyConsent] = useState(true)
  useEffect(() => {
    supabase.from('orders').select('customer_name, phone, email, marketing_consent, total, created_at, status')
      .eq('restaurant_id', rid).or('phone.not.is.null,email.not.is.null').order('created_at', { ascending: false }).limit(5000)
      .then(({ data }) => setRows(data || []))
  }, [rid])
  const people = useMemo(() => {
    const m = new Map()
    rows.filter((r) => r.status !== 'cancelled').forEach((r) => {
      const k = r.phone || r.email
      const p = m.get(k) || { name: r.customer_name, phone: r.phone, email: r.email, consent: false, visits: 0, spent: 0, last: r.created_at }
      p.visits += 1; p.spent += Number(r.total); p.consent = p.consent || r.marketing_consent
      p.name ||= r.customer_name; p.email ||= r.email
      m.set(k, p)
    })
    return [...m.values()].filter((p) => !onlyConsent || p.consent)
  }, [rows, onlyConsent])

  const csv = () => {
    const head = 'name,phone,email,visits,spent,last_visit,consent\n'
    const body = people.map((p) => [p.name, p.phone, p.email, p.visits, p.spent, p.last?.slice(0, 10), p.consent].map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }))
    a.download = 'customers.csv'; a.click()
  }
  return (
    <div>
      <div className="row">
        <label className="small"><input type="checkbox" checked={onlyConsent} onChange={(e) => setOnlyConsent(e.target.checked)} /> Only people who agreed to offers</label>
        <button className="btn sm" onClick={csv}>Download CSV</button>
      </div>
      <table className="tbl">
        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Visits</th><th>Spent</th><th>Last</th></tr></thead>
        <tbody>{people.map((p, i) => (
          <tr key={i}><td>{p.name}</td><td>{p.phone}</td><td>{p.email}</td><td>{p.visits}</td><td>{money(p.spent)}</td><td>{p.last?.slice(0, 10)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function FeedbackList({ rid }) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    supabase.from('feedback').select('*, orders(order_no, dining_tables(label))').eq('restaurant_id', rid).order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => setRows(data || []))
  }, [rid])
  return (
    <div>
      {rows.length === 0 && <p className="muted">No feedback yet.</p>}
      {rows.map((f) => (
        <div key={f.id} className={`card fb ${f.rating <= 2 ? 'bad' : ''}`}>
          <div className="row"><b>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</b><span className="tiny muted">{new Date(f.created_at).toLocaleString()}</span></div>
          {f.comment && <p>{f.comment}</p>}
          <div className="tiny muted">
            {f.orders ? `Order #${f.orders.order_no} · Table ${f.orders.dining_tables?.label}` : ''}
            {f.customer_name && ` · ${f.customer_name}`}{f.phone && ` · ${f.phone}`}{f.email && ` · ${f.email}`}
          </div>
        </div>
      ))}
    </div>
  )
}
