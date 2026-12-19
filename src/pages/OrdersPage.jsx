import React, { useState } from 'react'
import { Check, ClipboardList } from 'lucide-react'
import { api, money, statusNames } from '../lib/api'
import { ConfirmModal, EmptyState, StatusBadge } from '../components/UI'

const PROGRESS_STEPS = ['received', 'preparing', 'ready', 'picked_up']

export default function OrdersPage({ data, auth, reload, notify, setPage }) {
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const orders = data.orders.filter(order => order.order_type === 'preorder')

  const confirmCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await api(`orders/${cancelTarget.id}/cancel`, { method: 'POST' }, auth.token)
      notify(`${cancelTarget.token} was cancelled.`)
      setCancelTarget(null)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Your lunch timeline</span>
          <h1>My orders</h1>
          <p className="muted">Your queue position and pickup alerts update automatically every 5 seconds.</p>
        </div>
      </div>

      {!orders.length ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          text="Your placed orders and live kitchen progress will appear here."
          actionLabel="Browse the menu"
          onAction={() => setPage('home')}
        />
      ) : (
        <div className="order-list">
          {orders.map(order => {
            const items = data.items.filter(item => item.order_id === order.id)
            const elapsed = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000)
            const remaining = Math.max(0, Number(order.estimated_minutes) - elapsed)
            const currentStepIndex = PROGRESS_STEPS.indexOf(order.status)

            return (
              <article className="card order-card" key={order.id}>
                <div className="order-top">
                  <div>
                    <span className="eyebrow">
                      {data.vendors.find(v => v.id === order.vendor_id)?.name || order.vendor_id}
                    </span>
                    <div className="order-token">{order.token}</div>
                  </div>
                  <StatusBadge value={order.status} />
                </div>

                <div className="order-items-chips">
                  {items.map(item => (
                    <span className="item-chip" key={`${order.id}-${item.name}`}>
                      {item.name} × {item.quantity}
                    </span>
                  ))}
                </div>

                <div className="order-progress" aria-label="Order progress">
                  {PROGRESS_STEPS.map((step, index) => {
                    const done = order.status !== 'cancelled' && currentStepIndex >= index
                    return (
                      <div key={step} className={`progress-step ${done ? 'done' : ''}`}>
                        <span className="progress-dot" aria-hidden="true">
                          {done && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span>{statusNames[step]}</span>
                      </div>
                    )
                  })}
                </div>

                <div className="order-footer">
                  <span>
                    Pickup <b>{order.slot || 'Walk-up'}</b>
                  </span>
                  <span>
                    {order.status === 'ready'
                      ? 'Ready — collect at counter now'
                      : order.status === 'picked_up'
                      ? 'Enjoy your meal!'
                      : order.status === 'cancelled'
                      ? 'Order cancelled'
                      : `Est. wait: ${remaining} min`}
                  </span>
                  <b>{money(order.total)}</b>
                </div>

                {order.status === 'received' && (
                  <div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setCancelTarget(order)}
                    >
                      Cancel order
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title={`Cancel order ${cancelTarget?.token || ''}?`}
        message="This will release your pickup slot and cannot be undone."
        confirmLabel="Cancel order"
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </section>
  )
}
