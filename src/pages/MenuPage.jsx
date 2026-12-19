import React, { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, Clock, Minus, Plus, ShoppingBag } from 'lucide-react'
import { activeStatuses, api, money, slots } from '../lib/api'
import { EmptyState, FoodImage } from '../components/UI'

export default function MenuPage({ data, auth, reload, notify, setPage }) {
  const [vendorId, setVendorId] = useState('A')
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('cafeCart') || '[]')
    } catch {
      return []
    }
  })
  const [slot, setSlot] = useState('12:30')
  const [busy, setBusy] = useState(false)

  const vendor = data.vendors.find(item => item.id === vendorId) || data.vendors[0]
  const food = data.menu.filter(item => item.vendor_id === vendor?.id)
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0)

  const slotCount = time =>
    data.orders.filter(
      order => order.vendor_id === vendor?.id && order.slot === time && activeStatuses.includes(order.status)
    ).length

  const waitingCount = data.orders.filter(
    order =>
      order.vendor_id === vendor?.id &&
      order.slot === slot &&
      ['received', 'preparing'].includes(order.status)
  ).length

  useEffect(() => {
    sessionStorage.setItem('cafeCart', JSON.stringify(cart))
  }, [cart])

  const add = item =>
    setCart(current => {
      const existing = current.find(row => row.id === item.id)
      return existing
        ? current.map(row => (row.id === item.id ? { ...row, qty: Math.min(row.qty + 1, 20) } : row))
        : [...current, { ...item, qty: 1 }]
    })

  const changeQuantity = (id, amount) =>
    setCart(current =>
      current.map(item => (item.id === id ? { ...item, qty: item.qty + amount } : item)).filter(item => item.qty > 0)
    )

  const getCartQty = id => cart.find(item => item.id === id)?.qty || 0

  const placeOrder = async () => {
    if (!cart.length) return notify('Add a food item to your order first.')
    setBusy(true)
    try {
      const result = await api(
        'orders',
        {
          method: 'POST',
          body: JSON.stringify({
            vendor: vendor.id,
            slot,
            items: cart.map(item => ({ id: item.id, qty: item.qty })),
            type: 'preorder'
          })
        },
        auth.token
      )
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

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Your campus, your lunch</span>
          <h1>Order lunch, skip the line.</h1>
          <p className="muted">Choose a food counter, add dishes to your basket, and reserve a pickup slot.</p>
        </div>
        <div className="live-pill">
          <span className="live-dot" aria-hidden="true" />
          Live queue
        </div>
      </div>

      <div className="vendor-grid" role="tablist" aria-label="Food counters">
        {data.vendors.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={vendor?.id === item.id}
            className={`vendor-card ${vendor?.id === item.id ? 'chosen' : ''}`}
            onClick={() => {
              setVendorId(item.id)
              setCart([])
            }}
          >
            <span className={`vendor-icon vendor-${item.id}`}>{item.id}</span>
            <span className="vendor-card-info">
              <b>{item.name}</b>
              <small>{item.capacity} orders / slot</small>
            </span>
            <ChevronRight size={18} className="muted" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="order-layout">
        <div>
          <div className="section-heading">
            <div>
              <h2>{vendor?.name} menu</h2>
              <p className="muted">Freshly prepared campus favorites · Prices in BDT</p>
            </div>
            <span className="muted">{food.length} items</span>
          </div>

          {!food.length ? (
            <EmptyState title="No items available" text="This counter has no menu items listed right now." />
          ) : (
            <div className="food-grid">
              {food.map(item => {
                const qty = getCartQty(item.id)
                return (
                  <article key={item.id} className={`food-card ${!item.available ? 'unavailable' : ''}`}>
                    <div className="food-photo">
                      <FoodImage src={item.image_url} alt={item.name} width={720} height={450} />
                      <span className={`availability-badge ${item.available ? 'in-stock' : 'sold'}`}>
                        {item.available ? 'Available' : 'Sold out'}
                      </span>
                    </div>
                    <div className="food-body">
                      <div>
                        <h3 className="food-title">{item.name}</h3>
                        <span className="food-price">{money(item.price)}</span>
                      </div>

                      {item.available ? (
                        qty > 0 ? (
                          <div className="stepper" aria-label={`${item.name} quantity`}>
                            <button
                              type="button"
                              className="stepper-btn"
                              aria-label={`Remove one ${item.name}`}
                              onClick={() => changeQuantity(item.id, -1)}
                            >
                              <Minus size={14} aria-hidden="true" />
                            </button>
                            <span className="stepper-qty">{qty}</span>
                            <button
                              type="button"
                              className="stepper-btn"
                              aria-label={`Add one ${item.name}`}
                              onClick={() => add(item)}
                            >
                              <Plus size={14} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            aria-label={`Add ${item.name}`}
                            onClick={() => add(item)}
                          >
                            <Plus size={15} aria-hidden="true" />
                            Add
                          </button>
                        )
                      ) : (
                        <button type="button" className="btn btn-ghost btn-sm" disabled>
                          Unavailable
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <aside className="checkout-card" aria-label="Order summary">
          <div className="checkout-header">
            <div>
              <span className="eyebrow">Your order</span>
              <h2>Lunch basket</h2>
            </div>
            <span className="cart-badge" aria-label={`${totalItems} items in basket`}>
              {totalItems}
            </span>
          </div>

          {!cart.length ? (
            <div className="empty-cart">
              <ShoppingBag size={24} aria-hidden="true" />
              <b>Your basket is empty</b>
              <p>Add dishes from the menu to get started.</p>
            </div>
          ) : (
            <div className="cart-lines">
              {cart.map(item => (
                <div className="cart-line" key={item.id}>
                  <div>
                    <span className="cart-line-name">{item.name}</span>
                    <span className="cart-line-unit">{money(item.price)} each</span>
                  </div>
                  <div className="stepper">
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Remove one ${item.name}`}
                      onClick={() => changeQuantity(item.id, -1)}
                    >
                      <Minus size={13} aria-hidden="true" />
                    </button>
                    <span className="stepper-qty">{item.qty}</span>
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Add one ${item.name}`}
                      onClick={() => changeQuantity(item.id, 1)}
                    >
                      <Plus size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <span className="cart-line-total">{money(item.price * item.qty)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="slot-section">
            <div className="slot-header">
              <h3>Pickup time</h3>
              <span>10 min slots</span>
            </div>
            <div className="slot-grid" role="radiogroup" aria-label="Pickup slot">
              {slots.map(time => {
                const remaining = Math.max(0, (vendor?.capacity || 0) - slotCount(time))
                const full = remaining === 0
                return (
                  <button
                    key={time}
                    type="button"
                    disabled={full}
                    aria-pressed={slot === time}
                    className={`slot-btn ${slot === time ? 'selected' : ''} ${
                      full ? 'full' : remaining === 1 ? 'few-left' : ''
                    }`}
                    onClick={() => setSlot(time)}
                  >
                    <b>{time}</b>
                    <small>{full ? 'Full' : `${remaining} left`}</small>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="queue-hint">
            <Clock size={15} aria-hidden="true" />
            <span>Estimated queue at {slot}</span>
            <b>~{Math.max(4, waitingCount * 3 + 4)} min</b>
          </div>

          <div className="cart-total">
            <span>Total</span>
            <b>{money(total)}</b>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            disabled={busy || !cart.length || slotCount(slot) >= (vendor?.capacity || 0)}
            onClick={placeOrder}
          >
            {busy ? 'Placing order…' : 'Place order'}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          <p className="pay-note">Pay at pickup · No online payment needed</p>
        </aside>
      </div>
    </section>
  )
}
