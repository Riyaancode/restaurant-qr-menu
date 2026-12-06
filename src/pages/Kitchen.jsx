import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { RequireStaff, StaffNav } from '../lib/staff'
import { beep, minsSince, money } from '../lib/format'

const COLS = [
  { key: 'new', title: 'New', statuses: ['placed'] },
  { key: 'cooking', title: 'Cooking', statuses: ['accepted', 'preparing'] },
  { key: 'ready', title: 'Ready to serve', statuses: ['ready'] },
]
const NEXT = { placed: ['accepted', 'Accept'], accepted: ['preparing', 'Start cooking'], preparing: ['ready', 'Mark ready'], ready: ['served', 'Served'] }
const CANCEL_REASONS = ['Item finished', 'Kitchen closing', 'Customer asked', 'Fake / test order']
const REQ_LABEL = { waiter: '🙋 Waiter', bill: '🧾 Bill', water: '💧 Water' }

export default function KitchenPage() {
  return <RequireStaff>{(staff) => <Kitchen rid={staff.restaurant_id} />}</RequireStaff>
}

function Kitchen({ rid }) {
  const [orders, setOrders] = useState([])
  const [reqs, setReqs] = useState([])
  const [live, setLive] = useState(false)
  const [sound, setSound] = useState(true)
  const [, tick] = useState(0)
  const soundRef = useRef(sound)
  soundRef.current = sound

  const load = useCallback(async () => {
    const [o, r] = await Promise.all([
      supabase.from('orders').select('*, dining_tables(label, floor), order_items(*)')
        .eq('restaurant_id', rid).in('status', ['placed', 'accepted', 'preparing', 'ready'])
        .order('created_at'),
      supabase.from('service_requests').select('*, dining_tables(label, floor)')
        .eq('restaurant_id', rid).eq('status', 'open').order('created_at'),
    ])
    if (o.data) setOrders(o.data)
    if (r.data) setReqs(r.data)
  }, [rid])

  useEffect(() => {
    load()
    const ch = supabase.channel(`kitchen-${rid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${rid}` }, (p) => {
        if (p.eventType === 'INSERT' && soundRef.current) beep()
        // items are saved in the same transaction, so a short delay is enough
        setTimeout(load, 300)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests', filter: `restaurant_id=eq.${rid}` }, (p) => {
        if (p.eventType === 'INSERT' && soundRef.current) beep()
        load()
      })
      .subscribe((s) => { setLive(s === 'SUBSCRIBED'); if (s === 'SUBSCRIBED') load() })
    // safety net in case realtime drops (bad wifi in the kitchen)
    const a = setInterval(load, 30000)
    const b = setInterval(() => tick((x) => x + 1), 15000)
    return () => { supabase.removeChannel(ch); clearInterval(a); clearInterval(b) }
  }, [rid, load])

  const update = async (id, patch) => {
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)).filter((o) => !['served', 'cancelled'].includes(o.status)))
    const { error } = await supabase.from('orders').update(patch).eq('id', id)
    if (error) { alertBar(error.message); load() }
  }
  const [bar, setBar] = useState(null)
  const alertBar = (m) => { setBar(m); setTimeout(() => setBar(null), 5000) }

  const addTime = (o, mins) => {
    const base = Math.max(Date.now(), new Date(o.eta_at || Date.now()).getTime())
    update(o.id, { eta_at: new Date(base + mins * 60000).toISOString() })
  }

  return (
    <div className="kitchen">
      <header className="k-head">
        <h1>Kitchen</h1>
        <span className={`dot ${live ? 'on' : ''}`}>{live ? 'Live' : 'Reconnecting…'}</span>
        <label className="small"><input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); if (e.target.checked) beep() }} /> Sound</label>
        <StaffNav />
      </header>
      {bar && <div className="banner bad">{bar}</div>}

      {reqs.length > 0 && (
        <div className="reqs">
          {reqs.map((r) => (
            <div key={r.id} className={`req req-${r.kind}`}>
              <b>{REQ_LABEL[r.kind]} · T{r.dining_tables?.label} (F{r.dining_tables?.floor})</b>
              <span>{minsSince(r.created_at)}m</span>
              <button className="chip" onClick={async () => { setReqs((x) => x.filter((y) => y.id !== r.id)); await supabase.from('service_requests').update({ status: 'done' }).eq('id', r.id) }}>Done</button>
            </div>
          ))}
        </div>
      )}

      <div className="k-cols">
        {COLS.map((c) => {
          const list = orders.filter((o) => c.statuses.includes(o.status))
          return (
            <section key={c.key} className={`k-col k-${c.key}`}>
              <h2>{c.title} <span>{list.length}</span></h2>
              {list.map((o) => <Ticket key={o.id} o={o} update={update} addTime={addTime} />)}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Ticket({ o, update, addTime }) {
  const [cancelling, setCancelling] = useState(false)
  const late = o.eta_at && Date.now() > new Date(o.eta_at).getTime() && o.status !== 'ready'
  const next = NEXT[o.status]
  return (
    <div className={`ticket ${late ? 'late' : ''}`}>
      <div className="row">
        <b>T{o.dining_tables?.label} · Floor {o.dining_tables?.floor}</b>
        <span className={late ? 'late-txt' : 'muted'}>{minsSince(o.created_at)}m{late ? ' LATE' : ''}</span>
      </div>
      <div className="tiny muted">#{o.order_no}{o.customer_name ? ` · ${o.customer_name}` : ''} · {money(o.total)}</div>
      <ul>
        {o.order_items.map((i) => <li key={i.id}><b>{i.qty}×</b> {i.name}{i.note && <em> — {i.note}</em>}</li>)}
      </ul>
      {o.notes && <div className="k-note">📝 {o.notes}</div>}
      {cancelling ? (
        <div className="cancel-box">
          {CANCEL_REASONS.map((r) => <button key={r} className="chip" onClick={() => update(o.id, { status: 'cancelled', cancel_reason: r })}>{r}</button>)}
          <button className="chip" onClick={() => setCancelling(false)}>Back</button>
        </div>
      ) : (
        <div className="row actions">
          {next && <button className="btn sm" onClick={() => update(o.id, { status: next[0] })}>{next[1]}</button>}
          {['accepted', 'preparing'].includes(o.status) && <button className="chip" onClick={() => addTime(o, 5)}>+5 min</button>}
          {o.status !== 'ready' && <button className="chip danger" onClick={() => setCancelling(true)}>Cancel</button>}
        </div>
      )}
    </div>
  )
}
