const API_BASE = '/api/'

export const slots = Array.from({ length: 18 }, (_, i) =>
  `${String(12 + Math.floor(i / 6)).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}`
)

export const activeStatuses = ['received', 'preparing', 'ready']

export const statusNames = {
  received: 'Order received',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  picked_up: 'Picked up',
  cancelled: 'Cancelled'
}

export const demoAccounts = [
  { role: 'Student', email: 'student01@demo.test' },
  { role: 'Staff', email: 'staff1@demo.test' },
  { role: 'Vendor', email: 'vendor1@demo.test' },
  { role: 'Admin', email: 'admin@demo.test' }
]

export const money = amount => `৳${Number(amount).toLocaleString('en-BD')}`

export const FOOD_FALLBACK_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="450" viewBox="0 0 720 450" fill="none">
      <rect width="720" height="450" fill="#eaf3ef"/>
      <circle cx="360" cy="225" r="112" fill="#ffffff" stroke="#b9d8ce" stroke-width="6"/>
      <circle cx="360" cy="225" r="82" fill="#f3f9f6" stroke="#d8eae3" stroke-width="3"/>
      <path d="M318 188v42a16 16 0 0 0 32 0v-42M334 188v84M392 188c-12 0-20 12-20 30 0 14 6 24 15 27v27h10v-84h-5Z" stroke="#0f766e" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`
  )

export async function api(path, options = {}, token) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    })
  } catch {
    const err = new Error("Can't reach the server. Is the API running?")
    err.isNetwork = true
    throw err
  }

  if (response.status === 204) return null

  const result = await response.json().catch(() => ({}))
  if (response.status === 502 || response.status === 504) {
    const err = new Error("Can't reach the server. Is the API running?")
    err.isNetwork = true
    throw err
  }
  if (!response.ok) {
    const err = new Error(result.error || 'Request failed. Please try again.')
    err.status = response.status
    throw err
  }
  return result
}

export async function checkHealth() {
  try {
    const response = await fetch(`${API_BASE}health`)
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || 'The API is running, but MySQL is not connected.'
      }
    }
    return { ok: true, db: data.db }
  } catch {
    return {
      ok: false,
      error: "Can't reach the server. Is the API running?"
    }
  }
}

export function readAuth() {
  try {
    return JSON.parse(localStorage.getItem('cafeAuth') || 'null')
  } catch {
    return null
  }
}

export function saveAuth(value) {
  localStorage.setItem('cafeAuth', JSON.stringify(value))
}

export function clearAuth() {
  localStorage.removeItem('cafeAuth')
}

export function notifyStudent(message, title) {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(title, { body: message, icon: '/favicon.svg' })
  }
}
