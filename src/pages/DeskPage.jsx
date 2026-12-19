import React, { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { api, money, slots } from '../lib/api'
import { EmptyState, StatusBadge } from '../components/UI'

export default function DeskPage({ data, auth, reload, notify }) {
  const [vendor, setVendor] = useState('A')
  const [type, setType] = useState('assisted')
  const [itemId, setItemId] = useState('')
  const [slot, setSlot] = useState('12:30')
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)

  const menu = data.menu.filter(item => item.vendor_id === vendor && item.available)
  const deskOrders = data.orders.filter(order => order.order_type !== 'preorder')

  useEffect(() => {
    if (!menu.some(item => String(item.id) === itemId)) {
      setItemId(menu[0] ? String(menu[0].id) : '')
    }
  }, [vendor, data.menu, itemId, menu])

  const create = async event => {
    event.preventDefault()
    if (!itemId) return notify('There are no available menu items for this vendor.')
    setBusy(true)
    try {
      const result = await api(
        'orders',
        {
          method: 'POST',
          body: JSON.stringify({
            vendor,
            slot: type === 'walkup' ? null : slot,
            items: [{ id: Number(itemId), qty: Number(quantity) }],
            type
          })
        },
        auth.token
      )
      notify(`${type === 'walkup' ? 'Walk-up' : 'Assisted'} order ${result.token} added.`)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">In-person service</span>
          <h1>Assisted order desk</h1>
          <p className="muted">Help students place a pre-order, or log a walk-up order directly for the kitchen.</p>
        </div>
      </div>

      <form className="card desk-form" onSubmit={create}>
        <label className="field">
          <span className="field-label">Order type</span>
          <select className="select" value={type} onChange={event => setType(event.target.value)}>
            <option value="assisted">Assisted pre-order</option>
            <option value="walkup">Walk-up order</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Food counter</span>
          <select className="select" value={vendor} onChange={event => setVendor(event.target.value)}>
            {data.vendors.map(item => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">Menu item</span>
          <select className="select" value={itemId} onChange={event => setItemId(event.target.value)}>
            {menu.map(item => (
              <option value={item.id} key={item.id}>
                {item.name} — {money(item.price)}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">Quantity</span>
          <input
            type="number"
            className="input"
            min="1"
            max="20"
            value={quantity}
            onChange={event => setQuantity(event.target.value)}
          />
        </label>

        {type === 'assisted' && (
          <label className="field">
            <span className="field-label">Pickup time</span>
            <select className="select" value={slot} onChange={event => setSlot(event.target.value)}>
              {slots.map(time => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </label>
        )}

        <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !menu.length}>
          <Plus size={17} aria-hidden="true" />
          {busy ? 'Creating order…' : 'Create order'}
        </button>
      </form>

      <div className="group-heading">
        <h2>Recent desk orders</h2>
        <span className="muted">{deskOrders.length} total</span>
      </div>

      {!deskOrders.length ? (
        <EmptyState title="No desk orders yet" text="Assisted and walk-up orders created today will appear here." />
      ) : (
        <div className="board-list">
          {deskOrders.slice(0, 20).map(order => (
            <div className="board-row" key={order.id}>
              <div className="board-token">
                <b>{order.token}</b>
                <span>
                  {order.order_type} · {order.slot || 'Walk-up'}
                </span>
              </div>
              <div />
              <StatusBadge value={order.status} />
              <b>{money(order.total)}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
