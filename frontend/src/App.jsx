import React, { useCallback, useEffect, useRef, useState } from 'react'
import { api, checkHealth, clearAuth, notifyStudent, readAuth, saveAuth } from './lib/api'
import { AppLayout, ServerErrorScreen } from './components/Layout'
import { ErrorState, SkeletonGrid } from './components/UI'
import LoginPage from './pages/LoginPage'
import MenuPage from './pages/MenuPage'
import OrdersPage from './pages/OrdersPage'
import BoardPage from './pages/BoardPage'
import MenuManagePage from './pages/MenuManagePage'
import DeskPage from './pages/DeskPage'
import CapacityPage from './pages/CapacityPage'
import ReportsPage from './pages/ReportsPage'
import DisplayPage from './pages/DisplayPage'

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

export default function App() {
  const [auth, setAuth] = useState(readAuth)
  const [notice, showNotice] = useNotice()
  const [page, setPage] = useState('home')
  const [data, setData] = useState({ vendors: [], menu: [], orders: [], items: [] })
  const [loading, setLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [health, setHealth] = useState({ checked: false, ok: true, error: '' })
  const [checkingHealth, setCheckingHealth] = useState(false)

  const initialized = useRef(false)
  const knownStatuses = useRef(new Map())
  const preReadySent = useRef(new Set())

  const verifyServer = useCallback(async () => {
    setCheckingHealth(true)
    const result = await checkHealth()
    setHealth({ checked: true, ok: result.ok, error: result.error || '' })
    setCheckingHealth(false)
    return result.ok
  }, [])

  useEffect(() => {
    verifyServer()
  }, [verifyServer])

  const load = useCallback(async () => {
    if (!auth?.token) return
    try {
      const next = await api('data', {}, auth.token)
      setData(next)
      setDataError('')
    } catch (error) {
      if (error.isNetwork) {
        setHealth({ checked: true, ok: false, error: error.message })
        return
      }
      if (error.message.includes('sign in')) {
        clearAuth()
        setAuth(null)
        showNotice('Your session expired. Please sign in again.')
      } else {
        setDataError(error.message)
        showNotice(error.message)
      }
    }
  }, [auth, showNotice])

  useEffect(() => {
    if (!auth?.token || !health.ok) return
    setLoading(true)
    load().finally(() => setLoading(false))
    const interval = window.setInterval(load, 5000)
    return () => window.clearInterval(interval)
  }, [auth, health.ok, load])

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
      // Clear local session even if the server is temporarily unreachable.
    }
    clearAuth()
    setAuth(null)
    setData({ vendors: [], menu: [], orders: [], items: [] })
  }

  const enableAlerts = async () => {
    if (typeof Notification === 'undefined') {
      return showNotice('This browser does not support desktop notifications.')
    }
    const permission = await Notification.requestPermission()
    showNotice(
      permission === 'granted'
        ? 'Order alerts are enabled.'
        : 'Allow notifications in your browser settings to receive alerts.'
    )
  }

  if (window.location.pathname === '/display') {
    return <DisplayPage />
  }

  if (health.checked && !health.ok) {
    return <ServerErrorScreen message={health.error} checking={checkingHealth} onRetry={verifyServer} />
  }

  if (!auth) {
    return (
      <>
        {notice && (
          <div className="toast" role="status" aria-live="polite">
            {notice}
          </div>
        )}
        <LoginPage
          notify={showNotice}
          onLogin={value => {
            saveAuth(value)
            setAuth(value)
          }}
        />
      </>
    )
  }

  const role = auth.user.role
  const isStudent = role === 'student'
  const isVendor = role === 'vendor' || role === 'admin'
  const nav = isStudent
    ? [
        ['home', 'Order food'],
        ['orders', 'My orders']
      ]
    : [
        ['board', 'Order board'],
        ['menu', 'Menu'],
        ['desk', 'Service desk'],
        ['reports', 'Reports'],
        ...(isVendor ? [['capacity', 'Slot capacity']] : [])
      ]

  return (
    <AppLayout
      auth={auth}
      nav={nav}
      page={page}
      setPage={setPage}
      onEnableAlerts={enableAlerts}
      onSignOut={signOut}
      notice={notice}
    >
      {loading && !data.vendors.length ? (
        <SkeletonGrid count={6} />
      ) : dataError && !data.vendors.length ? (
        <ErrorState title="Could not load cafeteria data" text={dataError} onRetry={load} />
      ) : (
        <PageRouter page={page} setPage={setPage} data={data} auth={auth} reload={load} notify={showNotice} />
      )}
    </AppLayout>
  )
}

function PageRouter({ page, setPage, data, auth, reload, notify }) {
  const props = { data, auth, reload, notify, setPage }
  if (page === 'home') return <MenuPage {...props} />
  if (page === 'orders') return <OrdersPage {...props} />
  if (page === 'board') return <BoardPage {...props} />
  if (page === 'menu') return <MenuManagePage {...props} />
  if (page === 'desk') return <DeskPage {...props} />
  if (page === 'reports') return <ReportsPage {...props} />
  if (page === 'capacity') return <CapacityPage {...props} />
  return <OrdersPage {...props} />
}
