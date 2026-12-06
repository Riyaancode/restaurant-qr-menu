import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase, errorCode } from '../lib/supabase'
import { useLang, LangSwitch } from '../lib/i18n'
import { clock, money } from '../lib/format'
import { BRAND } from '../brand'

const STEPS = ['placed', 'accepted', 'preparing', 'ready', 'served']
// Put the restaurant's Google review link here (shown after a 4-5 star rating)
const GOOGLE_REVIEW_URL = import.meta.env.VITE_GOOGLE_REVIEW_URL || ''

export default function OrderStatus() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const key = sp.get('k')
  const { t } = useLang()
  const [o, setO] = useState(null)
  const [err, setErr] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [reqMsg, setReqMsg] = useState(null)
  const [fbShown, setFbShown] = useState(false) // keep the thank-you card visible after polling

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_order', { p_id: id, p_key: key })
    if (error) return setErr(errorCode(error).code)
    if (!data) return setErr('invalid_order')
    setErr(null); setO(data)
  }, [id, key])

  // Customers can't read the orders table directly (privacy), so we poll every 5s.
  // Also refresh as soon as the phone screen turns back on.
  useEffect(() => {
    refresh()
    const a = setInterval(refresh, 5000)
    const b = setInterval(() => setNow(Date.now()), 1000)
    const onVis = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', onVis) }
  }, [refresh])

  const call = async (kind) => {
    const { data, error } = await supabase.rpc('call_staff', { p_token: o.token, p_kind: kind })
    setReqMsg(error ? t(errorCode(error).code) : data === 'already_open' ? t('alreadyRequested') : t('requested'))
    setTimeout(() => setReqMsg(null), 4000)
  }

  if (err && !o) return <div className="lux"><div className="center-msg">{t(err)}</div></div>
  if (!o) return <div className="lux"><div className="center-msg"><img className="loader-logo" src={BRAND.logo} alt="" /></div></div>

  const left = o.eta_at ? new Date(o.eta_at).getTime() - now : 0
  const idx = STEPS.indexOf(o.status)
  const active = !['ready', 'served', 'cancelled'].includes(o.status)

  return (
    <div className="lux">
    <div className="page order">
      <header className="order-head">
        <img className="mini-logo" src={BRAND.logo} alt="" />
        <div>
          <h1>{t('orderNo')} #{o.order_no}</h1>
          <span className="seat">{t('table')} {o.table} · {t('floor')} {o.floor}</span>
        </div>
        <LangSwitch />
      </header>
      {err === 'network' && <div className="banner warn">{t('network')}</div>}

      {o.status === 'cancelled' ? (
        <div className="banner bad">
          <b>{t('st_cancelled')}</b>{o.cancel_reason && <div>{t('reason')}: {o.cancel_reason}</div>}
        </div>
      ) : (
        <div className="eta">
          <span>{active ? t('eta') : t(`st_${o.status}`)}</span>
          <b>{active ? (left > 0 ? clock(left) : t('almost')) : o.status === 'served' ? t('enjoy') : '✓'}</b>
        </div>
      )}

      {o.status !== 'cancelled' && (
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
              <i>{i < idx ? '✓' : ''}</i>{t(`st_${s}`)}
            </li>
          ))}
        </ol>
      )}

      <div className="card receipt">
        <h2 className="sec-title">{t('yourOrder')}</h2>
        {o.items.map((it, i) => (
          <div key={i} className="row small">
            <span>{it.qty} × {it.name}{it.note && <em className="muted"> ({it.note})</em>}</span>
            <span>{money(it.price * it.qty, o.currency)}</span>
          </div>
        ))}
        <div className="row total"><span>{t('total')}</span><b>{money(o.total, o.currency)}</b></div>
      </div>

      <div className="grid3">
        <button className="btn alt" onClick={() => call('waiter')}>{t('callWaiter')}</button>
        <button className="btn alt" onClick={() => call('water')}>{t('water')}</button>
        <button className="btn alt" onClick={() => call('bill')}>{t('askBill')}</button>
      </div>
      {reqMsg && <div className="banner ok">{reqMsg}</div>}
      <Link className="btn block cta" to={`/t/${o.token}`}>{t('orderMore')}</Link>

      {['ready', 'served'].includes(o.status) && (!o.has_feedback || fbShown) &&
        <Feedback order={o} k={key} onSent={() => setFbShown(true)} onClose={() => setFbShown(false)} />}
    </div>
    </div>
  )
}

function Feedback({ order, k, onSent, onClose }) {
  const { t } = useLang()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [sent, setSent] = useState(null)

  const send = async () => {
    const { error } = await supabase.rpc('submit_feedback', { p_order_id: order.id, p_key: k, p_rating: rating, p_comment: comment || null })
    if (!error) { setSent(rating); onSent() }
  }

  // Good rating -> ask for a public Google review. Bad rating -> stays private for the manager.
  if (sent) return (
    <div className="card">
      <b>{t('thanks')}</b>
      {sent >= 4 && GOOGLE_REVIEW_URL && <p><a className="btn block" href={GOOGLE_REVIEW_URL} target="_blank" rel="noreferrer">{t('reviewAsk')}</a></p>}
      {sent <= 2 && <p className="muted">{t('sorry')}</p>}
      <button className="chip" onClick={onClose}>OK</button>
    </div>
  )

  return (
    <div className="card">
      <b>{t('rate')}</b>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)} aria-label={`${n}`}>★</button>
        ))}
      </div>
      {rating > 0 && <>
        <textarea placeholder={t('comment')} value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
        <button className="btn block" onClick={send}>{t('send')}</button>
      </>}
    </div>
  )
}
