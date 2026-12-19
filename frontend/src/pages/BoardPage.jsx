import React, { useState } from 'react'
import { ArrowRight, CheckCircle2, Search } from 'lucide-react'
import { activeStatuses, api, slots, statusNames } from '../lib/api'
import { EmptyState, StatusBadge } from '../components/UI'

const NEXT_STATUS = {
  received: 'preparing',
  preparing: 'ready',
  ready: 'picked_up'
}

const ACTION_LABEL = {
  received: 'Start preparing',
  preparing: 'Mark ready',
  ready: 'Picked up'
}

export default function BoardPage({ data, auth, reload, notify }) {
  const [filter, setFilter] = useState('')
  const [busyId, setBusyId] = useState(null)

  const active = data.orders.filter(
    order => activeStatuses.includes(order.status) && order.token.toLowerCase().includes(filter.trim().toLowerCase())
  )

  const advance = async order => {
    const next = NEXT_STATUS[order.status]
    if (!next) return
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

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Staff workspace</span>
          <h1>Live order board</h1>
          <p className="muted">Move each order through the kitchen queue. Students receive an alert at each stage.</p>
        </div>
        <span className="live-pill">
          <span className="live-dot" aria-hidden="true" />
          Auto-refresh · 5s
        </span>
      </div>

      <div className="kpi-grid">
        {activeStatuses.map(status => (
          <div className={`kpi-card ${status}`} key={status}>
            <span className="kpi-label">{statusNames[status]}</span>
            <b className="kpi-value">{active.filter(order => order.status === status).length}</b>
            <span className="kpi-sub">active orders</span>
          </div>
        ))}
        <div className="kpi-card picked_up">
          <span className="kpi-label">Total active</span>
          <b className="kpi-value">{active.length}</b>
          <span className="kpi-sub">in kitchen queue</span>
        </div>
      </div>

      <label className="search-box">
        <Search size={17} aria-hidden="true" />
        <input
          aria-label="Search order token"
          placeholder="Find an order token (e.g. A-004)…"
          value={filter}
          onChange={event => setFilter(event.target.value)}
        />
      </label>

      {walkups.length > 0 && (
        <OrderGroup title="Walk-up orders" orders={walkups} data={data} busyId={busyId} onAdvance={advance} />
      )}

      {grouped.length > 0 ? (
        grouped.map(([slot, orders]) => (
          <OrderGroup key={slot} title={`Pickup ${slot}`} orders={orders} data={data} busyId={busyId} onAdvance={advance} />
        ))
      ) : (
        !walkups.length && (
          <EmptyState
            icon={CheckCircle2}
            title="The queue is clear"
            text="New pre-orders and desk orders will appear here automatically."
          />
        )
      )}
    </section>
  )
}

function OrderGroup({ title, orders, data, busyId, onAdvance }) {
  return (
    <div className="order-group">
      <div className="group-heading">
        <h2>{title}</h2>
        <span className="muted">
          {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>
      <div className="board-list">
        {orders.map(order => (
          <article className="board-row" key={order.id}>
            <div className="board-token">
              <b>{order.token}</b>
              <span>
                {data.vendors.find(v => v.id === order.vendor_id)?.name} · {order.order_type}
              </span>
            </div>

            <div className="order-items-chips">
              {data.items
                .filter(item => item.order_id === order.id)
                .map(item => (
                  <span className="item-chip" key={`${order.id}-${item.name}`}>
                    {item.name} ×{item.quantity}
                  </span>
                ))}
            </div>

            <StatusBadge value={order.status} />

            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busyId === order.id}
              onClick={() => onAdvance(order)}
            >
              {busyId === order.id ? 'Saving…' : ACTION_LABEL[order.status]}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
