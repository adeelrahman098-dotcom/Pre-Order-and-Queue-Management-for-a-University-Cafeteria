import React, { useEffect, useState } from 'react'
import { RefreshCw, UtensilsCrossed } from 'lucide-react'
import { api } from '../lib/api'

const VENDORS = [
  { id: 'A', name: 'Spice Corner' },
  { id: 'B', name: 'Campus Grill' },
  { id: 'C', name: 'Rice & Curry' },
  { id: 'D', name: 'Snack Hub' }
]

export default function DisplayPage() {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const result = await api('display')
        if (active) {
          setOrders(result)
          setError('')
        }
      } catch (failure) {
        if (active) setError(failure.message)
      }
    }
    load()
    const interval = window.setInterval(load, 5000)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      active = false
      window.clearInterval(interval)
      window.clearInterval(clock)
    }
  }, [])

  return (
    <main className="public-display">
      <header className="display-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <UtensilsCrossed size={18} />
          </span>
          EWU <span>Cafeteria</span>
        </div>

        <span className="live-pill" style={{ background: '#17282c', borderColor: '#2c4449', color: '#cde3dc' }}>
          <span className="live-dot" aria-hidden="true" />
          LIVE PICKUP BOARD
        </span>

        <time className="display-clock" dateTime={new Date(now).toISOString()}>
          {new Date(now).toLocaleTimeString('en-BD', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          })}
        </time>
      </header>

      {error ? (
        <div className="state-box" style={{ background: '#142327', borderColor: '#364d52', color: '#f0f9f6', margin: 'auto' }}>
          <h2>Can&apos;t reach the server. Is the API running?</h2>
          <p style={{ color: '#a8c2bc' }}>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            <RefreshCw size={16} aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        <div className="display-vendors">
          {VENDORS.map(vendor => {
            const vendorOrders = orders.filter(order => order.vendor === vendor.name)
            const preparing = vendorOrders.filter(order => order.status === 'preparing')
            const ready = vendorOrders.filter(order => order.status === 'ready')

            return (
              <section className="display-vendor" key={vendor.id}>
                <div className="display-vendor-title">
                  <span className={`vendor-icon vendor-${vendor.id}`}>{vendor.id}</span>
                  <h2>{vendor.name}</h2>
                </div>
                <div className="display-columns">
                  <div>
                    <h3>Preparing</h3>
                    {preparing.length ? (
                      preparing.map(order => (
                        <b className="display-token" key={order.token}>
                          {order.token}
                        </b>
                      ))
                    ) : (
                      <p className="display-empty">No orders</p>
                    )}
                  </div>
                  <div>
                    <h3>Ready for pickup</h3>
                    {ready.length ? (
                      ready.map(order => (
                        <b className="display-token ready" key={order.token}>
                          {order.token}
                        </b>
                      ))
                    ) : (
                      <p className="display-empty">No orders</p>
                    )}
                  </div>
                </div>
              </section>
            )
          })}
        </div>
      )}

      <footer className="display-footer">
        Tokens refresh automatically every 5 seconds · Please show your token at the counter
      </footer>
    </main>
  )
}
