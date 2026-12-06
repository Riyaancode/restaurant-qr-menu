import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './supabase'

export function useStaff() {
  const [state, setState] = useState({ loading: true, session: null, staff: null })
  useEffect(() => {
    const check = async (session) => {
      if (!session) return setState({ loading: false, session: null, staff: null })
      const { data } = await supabase.from('staff').select('*').eq('user_id', session.user.id).maybeSingle()
      setState({ loading: false, session, staff: data })
    }
    supabase.auth.getSession().then(({ data }) => check(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => check(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  return state
}

export function RequireStaff({ children }) {
  const { loading, session, staff } = useStaff()
  if (loading) return <div className="center-msg">Loading…</div>
  if (!session) return <Login />
  if (!staff) return (
    <div className="center-msg">
      <p>This account is not linked to a restaurant yet.</p>
      <p className="small muted">Run the staff insert at the bottom of supabase/seed.sql with your email.</p>
      <button className="chip" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  )
  return children(staff)
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState(null)
  const submit = async (e) => {
    e.preventDefault()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setMsg(error.message)
  }
  return (
    <form className="login card" onSubmit={submit}>
      <h2>Staff login</h2>
      <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {msg && <div className="banner bad">{msg}</div>}
      <button className="btn block">Sign in</button>
    </form>
  )
}

export function StaffNav() {
  return (
    <nav className="staff-nav">
      <Link to="/kitchen">Kitchen</Link>
      <Link to="/admin">Admin</Link>
      <button className="chip" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </nav>
  )
}
