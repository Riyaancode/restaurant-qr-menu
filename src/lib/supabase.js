import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key) : null

// Turn database errors into a short code the UI can translate
export function errorCode(err) {
  const msg = err?.message || ''
  if (msg.startsWith('unavailable:')) return { code: 'unavailable', detail: msg.slice(12) }
  for (const c of ['invalid_table', 'closed', 'empty_cart', 'too_many_pending', 'too_many_items', 'invalid_order']) {
    if (msg.includes(c)) return { code: c }
  }
  if (msg.toLowerCase().includes('fetch')) return { code: 'network' }
  return { code: 'unknown', detail: msg }
}
