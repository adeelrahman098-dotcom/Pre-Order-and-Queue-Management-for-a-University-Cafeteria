import React, { useCallback, useEffect, useRef, useState } from 'react'

const API = '/api/'
const slots = Array.from({ length: 18 }, (_, i) =>
  `${String(12 + Math.floor(i / 6)).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}`)
const money = amount => `৳${Number(amount).toLocaleString('en-BD')}`
const activeStatuses = ['received', 'preparing', 'ready']
const statusNames = { received: 'Order received', preparing: 'Preparing', ready: 'Ready for pickup', picked_up: 'Picked up', cancelled: 'Cancelled' }
const demoAccounts = [
  { role: 'Student', email: 'student01@demo.test' },
  { role: 'Staff', email: 'staff1@demo.test' },
  { role: 'Vendor', email: 'vendor1@demo.test' },
  { role: 'Admin', email: 'admin@demo.test' }
]

async function api(path, options = {}, token) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  })
  if (response.status === 204) return null
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Request failed. Please try again.')
  return result
}

function readAuth() {
  try {
    return JSON.parse(localStorage.getItem('cafeAuth') || 'null')
  } catch {
    return null
  }
}

function useNotice() {
  const [notice, setNotice] = useState('')
  const timer = useRef()
  const show = useCallback(message => {
    setNotice(message)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNotice(''), 4500)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return [notice, show]
}

function notifyStudent(message, title) {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(title, { body: message, icon: '/favicon.ico' })
  }
}

export default function MySQL() {
  const [auth, setAuth] = useState(readAuth)
  const [notice, showNotice] = useNotice()
  const [page, setPage] = useState('home')
  const [data, setData] = useState({ vendors: [], menu: [], orders: [], items: [] })
  const [loading, setLoading] = useState(false)
  const initialized = useRef(false)
  const knownStatuses = useRef(new Map())
  const preReadySent = useRef(new Set())

  const load = useCallback(async () => {
    if (!auth?.token) return
    try {
      const next = await api('data', {}, auth.token)
      setData(next)
    } catch (error) {
      if (error.message.includes('sign in')) {
        localStorage.removeItem('cafeAuth')
        setAuth(null)
        showNotice('Your session expired. Please sign in again.')
      } else {
        showNotice(error.message)
      }
    }
  }, [auth, showNotice])

  useEffect(() => {
    if (!auth?.token) return
    setLoading(true)
    load().finally(() => setLoading(false))
    const interval = window.setInterval(load, 5000)
    return () => window.clearInterval(interval)
  }, [auth, load])

  useEffect(() => {
    if (auth?.user?.role !== 'student' || !data.orders.length) return
    if (!initialized.current) {
      for (const order of data.orders) knownStatuses.current.set(order.id, order.status)
      initialized.current = true
      return
    }
    for (const order of data.orders) {
      const previous = knownStatuses.current.get(order.id)
      if (previous && previous !== order.status) {
        if (order.status === 'preparing') {
          const message = `${order.token} is being prepared. Your food is getting close!`
          showNotice(message)
          notifyStudent(message, 'Your order is on its way')
        } else if (order.status === 'ready') {
          const message = `${order.token} is ready. Please collect your food.`
          showNotice(message)
          notifyStudent(message, 'Your food is ready')
        }
      }
      knownStatuses.current.set(order.id, order.status)
    }
  }, [auth, data.orders, showNotice])

  useEffect(() => {
    if (auth?.user?.role !== 'student') return
    const alertSoon = () => {
      const now = Date.now()
      for (const order of data.orders) {
        if (!['received', 'preparing'].includes(order.status) || preReadySent.current.has(order.id)) continue
        const created = new Date(order.created_at).getTime()
        const alertAt = created + Math.max(1, Number(order.estimated_minutes) - 2) * 60000
        if (now >= alertAt) {
          const message = `${order.token} should be ready soon.`
          preReadySent.current.add(order.id)
          showNotice(message)
          notifyStudent(message, 'Your order will be ready soon')
        }
      }
    }
    alertSoon()
    const interval = window.setInterval(alertSoon, 15000)
    return () => window.clearInterval(interval)
  }, [auth, data.orders, showNotice])

  useEffect(() => {
    initialized.current = false
    knownStatuses.current.clear()
    preReadySent.current.clear()
    setPage(auth?.user?.role === 'student' ? 'home' : 'board')
  }, [auth?.token, auth?.user?.role])

  const signOut = async () => {
    try {
      await api('logout', { method: 'POST' }, auth.token)
    } catch {
      // Remove the local session even if the server is temporarily unreachable.
    }
    localStorage.removeItem('cafeAuth')
    setAuth(null)
    setData({ vendors: [], menu: [], orders: [], items: [] })
  }

  if (window.location.pathname === '/display') return <PublicDisplay />
  if (!auth) return <Login onLogin={value => {
    localStorage.setItem('cafeAuth', JSON.stringify(value))
    setAuth(value)
  }} />

  const role = auth.user.role
  const isStudent = role === 'student'
  const isVendor = role === 'vendor' || role === 'admin'
  const nav = isStudent
    ? [['home', 'Order food'], ['orders', 'My orders']]
    : [['board', 'Order board'], ['menu', 'Menu'], ['desk', 'Service desk'], ['reports', 'Reports'],
      ...(isVendor ? [['capacity', 'Slot capacity']] : [])]

  return <div className="appShell">
    <header className="topbar">
      <a className="brand" href="/" aria-label="EWU Cafeteria home">EWU <span>Cafeteria</span></a>
      <div className="topActions">
        <span className="role">{auth.user.name} · {role}</span>
        {isStudent && <button className="quietButton" onClick={async () => {
          if (typeof Notification === 'undefined') return showNotice('This browser does not support desktop notifications.')
          const permission = await Notification.requestPermission()
          showNotice(permission === 'granted' ? 'Order alerts are enabled.' : 'Allow notifications in your browser settings to receive alerts.')
        }}>Enable alerts</button>}
        <button className="quietButton" onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}>Live display</button>
        <button className="quietButton" onClick={signOut}>Log out</button>
      </div>
    </header>
    <aside className="sidebar">
      <div className="sidebarLabel">CAMPUS CANTEEN</div>
      {nav.map(([key, title]) => <button key={key} className={`nav ${page === key ? 'active' : ''}`} onClick={() => setPage(key)}>{title}</button>)}
      {!isStudent && <button className="nav" onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}>Public token screen</button>}
      <div className="sidebarHelp">Made for a faster lunch break.<br /><span>Orders refresh automatically.</span></div>
    </aside>
    <main className="mainContent">
      {notice && <div className="toast" role="status" aria-live="polite">{notice}</div>}
      {loading && !data.vendors.length
        ? <p className="muted">Loading cafeteria…</p>
        : <AppPage page={page} setPage={setPage} role={role} data={data} auth={auth} reload={load} notify={showNotice} />}
    </main>
  </div>
}

function Login({ onLogin }) {
  const [email, setEmail] = useState(demoAccounts[0].email)
  const [password, setPassword] = useState('Demo@1234')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, showNotice] = useNotice()

  const submit = async event => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      onLogin(await api('login', { method: 'POST', body: JSON.stringify({ email, password }) }))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="loginPage">
    {notice && <div className="toast" role="status">{notice}</div>}
    <div className="loginVisual">
      <div className="loginVisualContent">
        <span className="eyebrow">EAST WEST UNIVERSITY</span>
        <h1>Good food.<br />Less waiting.</h1>
        <p>Order ahead, follow your queue, and pick up lunch when it is ready.</p>
        <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=85" alt="Freshly prepared campus lunch" />
      </div>
    </div>
    <div className="loginPanel">
      <form className="loginCard" onSubmit={submit}>
        <div className="brand loginBrand">EWU <span>Cafeteria</span></div>
        <h2>Welcome back</h2>
        <p className="muted">Sign in to order or manage the campus food queue.</p>
        <label>Email address<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primaryButton" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="demoLogin">
          <div className="demoTitle">Quick demo login <span>Same password for all</span></div>
          <div className="demoButtons">{demoAccounts.map(account =>
            <button type="button" key={account.role} onClick={() => {
              setEmail(account.email)
              setPassword('Demo@1234')
              showNotice(`${account.role} demo account selected`)
            }}>{account.role}</button>)}</div>
          <p>Demo password: <b>Demo@1234</b></p>
        </div>
      </form>
    </div>
  </div>
}

function AppPage({ page, setPage, role, data, auth, reload, notify }) {
  const props = { data, auth, reload, notify }
  if (page === 'home') return <Home {...props} setPage={setPage} />
  if (page === 'orders') return <Orders {...props} />
  if (page === 'board') return <Board {...props} />
  if (page === 'menu') return <Menu {...props} />
  if (page === 'desk') return <Desk {...props} />
  if (page === 'reports') return <Reports {...props} />
  if (page === 'capacity') return <Capacity {...props} />
  return <Orders {...props} />
}

function Home({ data, auth, reload, notify, setPage }) {
  const [vendorId, setVendorId] = useState('A')
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('cafeCart') || '[]') } catch { return [] }
  })
  const [slot, setSlot] = useState('12:30')
  const [busy, setBusy] = useState(false)
  const vendor = data.vendors.find(item => item.id === vendorId) || data.vendors[0]
  const food = data.menu.filter(item => item.vendor_id === vendor?.id)
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const slotCount = time => data.orders.filter(order => order.vendor_id === vendor?.id && order.slot === time && activeStatuses.includes(order.status)).length
  const waitingCount = data.orders.filter(order => order.vendor_id === vendor?.id && order.slot === slot && ['received', 'preparing'].includes(order.status)).length

  useEffect(() => {
    sessionStorage.setItem('cafeCart', JSON.stringify(cart))
  }, [cart])

  const add = item => setCart(current => {
    const existing = current.find(row => row.id === item.id)
    return existing
      ? current.map(row => row.id === item.id ? { ...row, qty: Math.min(row.qty + 1, 20) } : row)
      : [...current, { ...item, qty: 1 }]
  })
  const changeQuantity = (id, amount) => setCart(current =>
    current.map(item => item.id === id ? { ...item, qty: item.qty + amount } : item).filter(item => item.qty > 0))

  const placeOrder = async () => {
    if (!cart.length) return notify('Add a food item to your order first.')
    setBusy(true)
    try {
      const result = await api('orders', {
        method: 'POST',
        body: JSON.stringify({ vendor: vendor.id, slot, items: cart.map(item => ({ id: item.id, qty: item.qty })), type: 'preorder' })
      }, auth.token)
      setCart([])
      sessionStorage.removeItem('cafeCart')
      notify(`Order ${result.token} placed. Estimated wait: ${result.estimatedMinutes} minutes.`)
      await reload()
      setPage('orders')
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="pageSection">
    <div className="pageHeading"><div><span className="eyebrow">YOUR CAMPUS, YOUR LUNCH</span><h1>Order lunch, skip the line.</h1><p className="muted">Choose your favorite counter and pick a time that works for you.</p></div><div className="livePill"><i /> Live queue</div></div>
    <div className="vendorCards">{data.vendors.map(item => <button className={`vendorCard ${vendor?.id === item.id ? 'chosen' : ''}`} onClick={() => { setVendorId(item.id); setCart([]) }} key={item.id}>
      <span className={`vendorIcon vendor${item.id}`}>{item.id}</span><span><b>{item.name}</b><small>{item.capacity} orders / pickup slot</small></span><span className="chevron">›</span>
    </button>)}</div>
    <div className="orderLayout">
      <div className="menuArea">
        <div className="sectionHeading"><div><h2>{vendor?.name} menu</h2><p>Freshly made favorites · Prices in Bangladeshi taka</p></div><span>{food.length} items</span></div>
        <div className="foodGrid">{food.map(item => <article className={`foodCard ${!item.available ? 'unavailable' : ''}`} key={item.id}>
          <div className="foodPhoto"><img src={item.image_url} alt={item.name} loading="lazy" onError={event => { event.currentTarget.src = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=720&q=80' }} />
            {!item.available && <span className="soldBadge">Sold out</span>}</div>
          <div className="foodInfo"><div><h3>{item.name}</h3><span>{money(item.price)}</span></div>
            <button aria-label={`${item.available ? 'Add' : 'Unavailable'} ${item.name}`} disabled={!item.available} className="addButton" onClick={() => add(item)}>{item.available ? '+' : '—'}</button></div>
        </article>)}</div>
      </div>
      <aside className="checkoutCard">
        <div className="checkoutTitle"><div><span className="eyebrow">YOUR ORDER</span><h2>Lunch basket</h2></div><span className="cartCount">{cart.reduce((sum, item) => sum + item.qty, 0)}</span></div>
        {!cart.length ? <div className="emptyCart"><span>＋</span><b>Your basket is waiting</b><p>Add something delicious from the menu.</p></div> : <div className="cartLines">{cart.map(item => <div className="cartLine" key={item.id}><div><b>{item.name}</b><small>{money(item.price)} each</small></div><div className="quantityControl"><button aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)}>−</button><span>{item.qty}</span><button aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}>+</button></div><b>{money(item.price * item.qty)}</b></div>)}</div>}
        <div className="pickupTitle"><div><h3>Pickup time</h3><p>Estimated wait shown after ordering</p></div><span>10 min slots</span></div>
        <div className="slotGrid">{slots.map(time => {
          const remaining = Math.max(0, (vendor?.capacity || 0) - slotCount(time))
          const full = remaining === 0
          return <button key={time} disabled={full} aria-pressed={slot === time} className={`slotButton ${slot === time ? 'selected' : ''} ${full ? 'full' : remaining === 1 ? 'fewLeft' : ''}`} onClick={() => setSlot(time)}>
            <b>{time}</b><small>{full ? 'Full' : `${remaining} left`}</small>
          </button>
        })}</div>
        <div className="queueHint">⏱ <span>Estimated queue at {slot}</span><b>~{Math.max(4, waitingCount * 3 + 4)} min</b></div>
        <div className="cartTotal"><span>Total</span><b>{money(total)}</b></div>
        <button className="primaryButton" disabled={busy || !cart.length || slotCount(slot) >= vendor?.capacity} onClick={placeOrder}>{busy ? 'Placing order…' : 'Place order'} <span>→</span></button>
        <p className="payNote">Pay at pickup · No online payment needed</p>
      </aside>
    </div>
  </section>
}

function Status({ value }) {
  return <span className={`statusBadge ${value}`}><span aria-hidden="true">{({ received: '●', preparing: '◷', ready: '✓', picked_up: '✓', cancelled: '×' })[value]}</span> {statusNames[value] || value}</span>
}

function Orders({ data, auth, notify }) {
  const orders = data.orders.filter(order => order.order_type === 'preorder')
  return <section className="pageSection">
    <div className="pageHeading"><div><span className="eyebrow">YOUR LUNCH TIMELINE</span><h1>My orders</h1><p className="muted">Your queue position and pickup alerts update automatically.</p></div></div>
    {!orders.length ? <EmptyState title="No orders yet" text="Your placed orders and live queue updates will show here." action="Browse the menu" onClick={() => window.location.assign('/')} /> :
      <div className="orderList">{orders.map(order => {
        const items = data.items.filter(item => item.order_id === order.id)
        const elapsed = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000)
        const remaining = Math.max(0, Number(order.estimated_minutes) - elapsed)
        return <article className="studentOrder" key={order.id}>
          <div className="orderTop"><div><span className="eyebrow">{data.vendors.find(v => v.id === order.vendor_id)?.name}</span><div className="token">{order.token}</div></div><Status value={order.status} /></div>
          <div className="orderItems">{items.map(item => <span key={item.order_id + item.name}>{item.name} × {item.quantity}</span>)}</div>
          <div className="orderProgress">{['received', 'preparing', 'ready', 'picked_up'].map((step, index) =>
            <div key={step} className={`progressStep ${['received', 'preparing', 'ready', 'picked_up'].indexOf(order.status) >= index && order.status !== 'cancelled' ? 'done' : ''}`}><i /><span>{statusNames[step]}</span></div>)}</div>
          <div className="orderFooter"><span>Pickup <b>{order.slot || 'Walk-up'}</b></span><span>{order.status === 'ready' ? 'Collect now' : order.status === 'picked_up' ? 'Enjoy your meal!' : order.status === 'cancelled' ? 'Order cancelled' : `Est. wait: ${remaining} min`}</span><b>{money(order.total)}</b></div>
          {order.status === 'received' && <button className="textButton" onClick={async () => {
            try { await api(`orders/${order.id}/cancel`, { method: 'POST' }, auth.token); notify(`${order.token} was cancelled.`) }
            catch (error) { notify(error.message) }
          }}>Cancel order</button>}
        </article>
      })}</div>}
  </section>
}

function Board({ data, auth, reload, notify }) {
  const [filter, setFilter] = useState('')
  const [busyId, setBusyId] = useState(null)
  const active = data.orders.filter(order => activeStatuses.includes(order.status) && order.token.toLowerCase().includes(filter.toLowerCase()))
  const change = async order => {
    const next = { received: 'preparing', preparing: 'ready', ready: 'picked_up' }[order.status]
    setBusyId(order.id)
    try {
      await api(`orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) }, auth.token)
      notify(`${order.token} updated: ${statusNames[next]}.`)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusyId(null)
    }
  }
  const grouped = slots.map(slot => [slot, active.filter(order => order.slot === slot)]).filter(([, list]) => list.length)
  const walkups = active.filter(order => !order.slot)
  return <section className="pageSection">
    <div className="pageHeading"><div><span className="eyebrow">STAFF WORKSPACE</span><h1>Live order board</h1><p className="muted">Move each order through the kitchen queue. Students receive a notification at each stage.</p></div><span className="livePill"><i /> Auto-refresh · 5 sec</span></div>
    <div className="metricsGrid">{activeStatuses.map(status => <div className={`metricCard ${status}`} key={status}><span>{statusNames[status]}</span><b>{active.filter(order => order.status === status).length}</b><small>active orders</small></div>)}</div>
    <label className="searchBox">⌕ <input aria-label="Search order token" placeholder="Find an order token…" value={filter} onChange={event => setFilter(event.target.value)} /></label>
    {walkups.length > 0 && <OrderGroup title="Walk-up orders" orders={walkups} data={data} busyId={busyId} onAdvance={change} />}
    {grouped.length ? grouped.map(([slot, orders]) => <OrderGroup key={slot} title={`Pickup ${slot}`} orders={orders} data={data} busyId={busyId} onAdvance={change} />) :
      !walkups.length && <EmptyState title="The queue is clear" text="New pre-orders and desk orders will appear here automatically." />}
  </section>
}

function OrderGroup({ title, orders, data, busyId, onAdvance }) {
  return <div className="orderGroup"><div className="groupHeading"><h2>{title}</h2><span>{orders.length} {orders.length === 1 ? 'order' : 'orders'}</span></div>
    <div className="orderBoardList">{orders.map(order => <article className="boardOrder" key={order.id}>
      <div className="boardToken"><b>{order.token}</b><span>{data.vendors.find(v => v.id === order.vendor_id)?.name} · {order.order_type}</span></div>
      <div className="boardItems">{data.items.filter(item => item.order_id === order.id).map(item => <span key={item.name}>{item.name} ×{item.quantity}</span>)}</div>
      <Status value={order.status} />
      <button className="smallPrimary" disabled={busyId === order.id} onClick={() => onAdvance(order)}>{busyId === order.id ? 'Saving…' : { received: 'Start preparing', preparing: 'Mark ready', ready: 'Picked up' }[order.status]}</button>
    </article>)}</div>
  </div>
}

function Menu({ data, auth, reload, notify }) {
  const toggle = async item => {
    try {
      await api(`menu/${item.id}`, { method: 'PATCH', body: JSON.stringify({ available: !item.available }) }, auth.token)
      notify(`${item.name} marked ${item.available ? 'sold out' : 'available'}.`)
      await reload()
    } catch (error) { notify(error.message) }
  }
  return <section className="pageSection"><div className="pageHeading"><div><span className="eyebrow">MENU MANAGEMENT</span><h1>Food availability</h1><p className="muted">Update what students can order. Changes appear in the menu immediately.</p></div></div>
    <div className="managerGrid">{data.menu.map(item => <article className="managerFood" key={item.id}><img src={item.image_url} alt={item.name} loading="lazy" onError={event => { event.currentTarget.src = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=720&q=80' }} /><div className="managerFoodInfo"><b>{item.name}</b><small>{data.vendors.find(v => v.id === item.vendor_id)?.name} · {money(item.price)}</small></div><button className={`availabilityButton ${item.available ? 'available' : ''}`} onClick={() => toggle(item)}>{item.available ? 'Available' : 'Sold out'}</button></article>)}</div>
  </section>
}

function Desk({ data, auth, reload, notify }) {
  const [vendor, setVendor] = useState('A')
  const [type, setType] = useState('assisted')
  const [itemId, setItemId] = useState('')
  const [slot, setSlot] = useState('12:30')
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const menu = data.menu.filter(item => item.vendor_id === vendor && item.available)
  const vendorOrders = data.orders.filter(order => order.order_type !== 'preorder')
  useEffect(() => {
    if (!menu.some(item => String(item.id) === itemId)) setItemId(menu[0] ? String(menu[0].id) : '')
  }, [vendor, data.menu])

  const create = async event => {
    event.preventDefault()
    if (!itemId) return notify('There are no available menu items for this vendor.')
    setBusy(true)
    try {
      const result = await api('orders', {
        method: 'POST',
        body: JSON.stringify({
          vendor, slot: type === 'walkup' ? null : slot,
          items: [{ id: Number(itemId), qty: Number(quantity) }], type
        })
      }, auth.token)
      notify(`${type === 'walkup' ? 'Walk-up' : 'Assisted'} order ${result.token} added.`)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="pageSection"><div className="pageHeading"><div><span className="eyebrow">IN-PERSON SERVICE</span><h1>Assisted order desk</h1><p className="muted">Help students order, or log a walk-up order for the kitchen.</p></div></div>
    <form className="deskForm" onSubmit={create}>
      <label>Order type<select value={type} onChange={event => setType(event.target.value)}><option value="assisted">Assisted pre-order</option><option value="walkup">Walk-up order</option></select></label>
      <label>Food counter<select value={vendor} onChange={event => setVendor(event.target.value)}>{data.vendors.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Menu item<select value={itemId} onChange={event => setItemId(event.target.value)}>{menu.map(item => <option value={item.id} key={item.id}>{item.name} — {money(item.price)}</option>)}</select></label>
      <label>Quantity<input type="number" min="1" max="20" value={quantity} onChange={event => setQuantity(event.target.value)} /></label>
      {type === 'assisted' && <label>Pickup time<select value={slot} onChange={event => setSlot(event.target.value)}>{slots.map(time => <option key={time}>{time}</option>)}</select></label>}
      <button className="primaryButton" disabled={busy || !menu.length}>{busy ? 'Creating order…' : 'Create order'}</button>
    </form>
    <div className="groupHeading"><h2>Recent desk orders</h2><span>{vendorOrders.length} total</span></div>
    <div className="orderBoardList">{vendorOrders.slice(0, 20).map(order => <div className="boardOrder" key={order.id}><div className="boardToken"><b>{order.token}</b><span>{order.order_type} · {order.slot || 'Walk-up'}</span></div><Status value={order.status} /><b>{money(order.total)}</b></div>)}</div>
  </section>
}

function Capacity({ data, auth, reload, notify }) {
  const [values, setValues] = useState({})
  const [busy, setBusy] = useState('')
  const savedValues = useRef({})
  useEffect(() => {
    setValues(current => {
      const next = { ...current }
      for (const vendor of data.vendors) {
        if (next[vendor.id] === undefined || Number(next[vendor.id]) === Number(savedValues.current[vendor.id])) {
          next[vendor.id] = vendor.capacity
        }
        savedValues.current[vendor.id] = vendor.capacity
      }
      return next
    })
  }, [data.vendors])
  const save = async vendor => {
    setBusy(vendor.id)
    try {
      await api(`vendors/${vendor.id}/capacity`, { method: 'PATCH', body: JSON.stringify({ capacity: Number(values[vendor.id]) }) }, auth.token)
      notify(`${vendor.name} pickup-slot capacity updated.`)
      await reload()
    } catch (error) { notify(error.message) }
    finally { setBusy('') }
  }
  return <section className="pageSection"><div className="pageHeading"><div><span className="eyebrow">QUEUE SETTINGS</span><h1>Pickup slot capacity</h1><p className="muted">Control how many orders each counter can accept per 10-minute slot.</p></div></div>
    <div className="capacityList">{data.vendors.map(vendor => <article className="capacityCard" key={vendor.id}><div><span className={`vendorIcon vendor${vendor.id}`}>{vendor.id}</span><div><b>{vendor.name}</b><small>Orders accepted per pickup slot</small></div></div><input aria-label={`${vendor.name} slot capacity`} type="number" min="1" max="30" value={values[vendor.id] ?? vendor.capacity} onChange={event => setValues(current => ({ ...current, [vendor.id]: event.target.value }))} /><button className="smallPrimary" disabled={busy === vendor.id} onClick={() => save(vendor)}>{busy === vendor.id ? 'Saving…' : 'Save'}</button></article>)}</div>
  </section>
}

function Reports({ data }) {
  const orderTypes = ['preorder', 'assisted', 'walkup'].map(type => ({ type, total: data.orders.filter(order => order.order_type === type).length }))
  const max = Math.max(...orderTypes.map(row => row.total), 1)
  const readyOrders = data.orders.filter(order => order.ready_at)
  const averageWait = readyOrders.length
    ? Math.round(readyOrders.reduce((sum, order) => sum + (new Date(order.ready_at) - new Date(order.created_at)) / 60000, 0) / readyOrders.length)
    : null
  const active = data.orders.filter(order => activeStatuses.includes(order.status))
  const exportCsv = () => {
    const rows = [
      ['Token', 'Counter', 'Type', 'Pickup', 'Status', 'Total BDT'],
      ...data.orders.map(order => [
        order.token,
        data.vendors.find(vendor => vendor.id === order.vendor_id)?.name || order.vendor_id,
        order.order_type, order.slot || 'Walk-up', order.status, order.total
      ])
    ]
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'ewu-cafeteria-orders.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <section className="pageSection"><div className="pageHeading"><div><span className="eyebrow">TODAY AT THE CAFETERIA</span><h1>Queue report</h1><p className="muted">Service mix, live queue length, and time to food ready.</p></div><button className="outlineButton" onClick={exportCsv}>↓ Export CSV</button></div>
    <div className="metricsGrid"><div className="metricCard received"><span>Orders today</span><b>{data.orders.length}</b><small>all service types</small></div><div className="metricCard preparing"><span>Live queue</span><b>{active.length}</b><small>not yet collected</small></div><div className="metricCard ready"><span>Ready now</span><b>{data.orders.filter(order => order.status === 'ready').length}</b><small>waiting for pickup</small></div><div className="metricCard picked_up"><span>Avg. time to ready</span><b>{averageWait == null ? '—' : `${averageWait} min`}</b><small>from available orders</small></div></div>
    <div className="reportCard"><div className="sectionHeading"><div><h2>Orders by service type</h2><p>Includes seeded demo orders and orders placed today.</p></div><span>{data.orders.length} orders</span></div>
      {orderTypes.map(row => <div className="barRow" key={row.type}><span>{row.type === 'preorder' ? 'Student pre-orders' : row.type === 'assisted' ? 'Assisted desk' : 'Walk-up orders'}</span><div className="barTrack"><i style={{ width: `${row.total / max * 100}%` }} /></div><b>{row.total}</b></div>)}
    </div>
    <div className="reportCard"><div className="sectionHeading"><div><h2>Counter activity</h2><p>Current orders grouped by cafeteria.</p></div></div><div className="counterReport">{data.vendors.map(vendor => <div key={vendor.id}><span className={`vendorIcon vendor${vendor.id}`}>{vendor.id}</span><span><b>{vendor.name}</b><small>{data.orders.filter(order => order.vendor_id === vendor.id && activeStatuses.includes(order.status)).length} active · {vendor.capacity} slots</small></span></div>)}</div></div>
  </section>
}

function EmptyState({ title, text, action, onClick }) {
  return <div className="emptyState"><span>✦</span><h2>{title}</h2><p>{text}</p>{action && <button className="outlineButton" onClick={onClick}>{action}</button>}</div>
}

function PublicDisplay() {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    let active = true
    const load = async () => {
      try { setOrders(await api('display')); setError('') }
      catch (failure) { if (active) setError(failure.message) }
    }
    load()
    const interval = window.setInterval(load, 5000)
    const clock = window.setInterval(() => setNow(Date.now()), 15000)
    return () => { active = false; window.clearInterval(interval); window.clearInterval(clock) }
  }, [])
  return <main className="publicDisplay">
    <div className="displayHeader"><div className="brand">EWU <span>Cafeteria</span></div><span className="livePill"><i /> LIVE PICKUP BOARD</span><span className="displayClock">{new Date(now).toLocaleTimeString('en-BD', { hour: '2-digit', minute: '2-digit' })}</span></div>
    {error ? <div className="displayMessage">{error} <button onClick={() => window.location.reload()}>Retry</button></div> :
      <div className="displayVendors">{['A', 'B', 'C', 'D'].map(id => {
        const vendorOrders = orders.filter(order => order.vendor === ({ A: 'Spice Corner', B: 'Campus Grill', C: 'Rice & Curry', D: 'Snack Hub' })[id])
        return <section className="displayVendor" key={id}><div className="displayVendorTitle"><span className={`vendorIcon vendor${id}`}>{id}</span><h2>{({ A: 'Spice Corner', B: 'Campus Grill', C: 'Rice & Curry', D: 'Snack Hub' })[id]}</h2></div>
          <div className="displayOrderColumns"><div><h3>Preparing</h3>{vendorOrders.filter(order => order.status === 'preparing').map(order => <b className="displayToken" key={order.token}>{order.token}</b>)}{!vendorOrders.some(order => order.status === 'preparing') && <p>No orders</p>}</div>
            <div><h3>Ready for pickup</h3>{vendorOrders.filter(order => order.status === 'ready').map(order => <b className="displayToken readyToken" key={order.token}>{order.token}</b>)}{!vendorOrders.some(order => order.status === 'ready') && <p>No orders</p>}</div></div>
        </section>
      })}</div>}
    <footer>Tokens refresh automatically every 5 seconds · Please show your token at pickup</footer>
  </main>
}
