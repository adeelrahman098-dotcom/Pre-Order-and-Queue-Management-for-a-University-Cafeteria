import React, { useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { api, money } from '../lib/api'
import { EmptyState, FoodImage } from '../components/UI'

export default function MenuManagePage({ data, auth, reload, notify }) {
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState(null)

  const filtered = data.menu.filter(item =>
    item.name.toLowerCase().includes(query.trim().toLowerCase())
  )

  const toggle = async item => {
    setBusyId(item.id)
    try {
      await api(
        `menu/${item.id}`,
        { method: 'PATCH', body: JSON.stringify({ available: !item.available }) },
        auth.token
      )
      notify(`${item.name} marked ${item.available ? 'sold out' : 'available'}.`)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Menu management</span>
          <h1>Food availability</h1>
          <p className="muted">Toggle items as available or sold out. Changes reflect in the student menu immediately.</p>
        </div>
      </div>

      <label className="search-box">
        <Search size={17} aria-hidden="true" />
        <input
          aria-label="Filter menu items"
          placeholder="Filter dishes…"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </label>

      {!filtered.length ? (
        <EmptyState title="No matching dishes" text="Try a different search term." />
      ) : (
        <div className="manager-grid">
          {filtered.map(item => (
            <article className="manager-food" key={item.id}>
              <FoodImage
                src={item.image_url}
                alt={item.name}
                width={120}
                height={120}
                className="manager-food-thumb"
              />
              <div className="manager-food-info">
                <b>{item.name}</b>
                <small>
                  {data.vendors.find(v => v.id === item.vendor_id)?.name} · {money(item.price)}
                </small>
              </div>
              <button
                type="button"
                disabled={busyId === item.id}
                className={`btn btn-sm ${item.available ? 'btn-secondary' : 'btn-danger'}`}
                onClick={() => toggle(item)}
              >
                {item.available ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    Available
                  </>
                ) : (
                  <>
                    <X size={14} aria-hidden="true" />
                    Sold out
                  </>
                )}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
