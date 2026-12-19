import React, { useEffect, useRef, useState } from 'react'
import { Save } from 'lucide-react'
import { api } from '../lib/api'

export default function CapacityPage({ data, auth, reload, notify }) {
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
      await api(
        `vendors/${vendor.id}/capacity`,
        { method: 'PATCH', body: JSON.stringify({ capacity: Number(values[vendor.id]) }) },
        auth.token
      )
      notify(`${vendor.name} pickup-slot capacity updated.`)
      await reload()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Queue settings</span>
          <h1>Pickup slot capacity</h1>
          <p className="muted">Control how many orders each counter can accept per 10-minute pickup slot (1–30).</p>
        </div>
      </div>

      <div className="capacity-list">
        {data.vendors.map(vendor => (
          <article className="card capacity-card" key={vendor.id}>
            <div className="capacity-vendor">
              <span className={`vendor-icon vendor-${vendor.id}`}>{vendor.id}</span>
              <div>
                <b>{vendor.name}</b>
                <p className="muted">Orders accepted per 10-minute slot</p>
              </div>
            </div>
            <div className="capacity-controls">
              <input
                aria-label={`${vendor.name} slot capacity`}
                type="number"
                className="input"
                min="1"
                max="30"
                value={values[vendor.id] ?? vendor.capacity}
                onChange={event => setValues(current => ({ ...current, [vendor.id]: event.target.value }))}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy === vendor.id}
                onClick={() => save(vendor)}
              >
                <Save size={15} aria-hidden="true" />
                {busy === vendor.id ? 'Saving…' : 'Save'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
