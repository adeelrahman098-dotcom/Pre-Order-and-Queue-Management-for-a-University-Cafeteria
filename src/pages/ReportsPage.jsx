import React from 'react'
import { Download } from 'lucide-react'
import { activeStatuses } from '../lib/api'

export default function ReportsPage({ data }) {
  const orderTypes = ['preorder', 'assisted', 'walkup'].map(type => ({
    type,
    label:
      type === 'preorder'
        ? 'Student pre-orders'
        : type === 'assisted'
        ? 'Assisted desk'
        : 'Walk-up orders',
    total: data.orders.filter(order => order.order_type === type).length
  }))

  const max = Math.max(...orderTypes.map(row => row.total), 1)
  const readyOrders = data.orders.filter(order => order.ready_at)
  const averageWait = readyOrders.length
    ? Math.round(
        readyOrders.reduce(
          (sum, order) => sum + (new Date(order.ready_at) - new Date(order.created_at)) / 60000,
          0
        ) / readyOrders.length
      )
    : null
  const active = data.orders.filter(order => activeStatuses.includes(order.status))

  const exportCsv = () => {
    const rows = [
      ['Token', 'Counter', 'Type', 'Pickup', 'Status', 'Total BDT'],
      ...data.orders.map(order => [
        order.token,
        data.vendors.find(vendor => vendor.id === order.vendor_id)?.name || order.vendor_id,
        order.order_type,
        order.slot || 'Walk-up',
        order.status,
        order.total
      ])
    ]
    const csv = rows
      .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'ewu-cafeteria-orders.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Today at the cafeteria</span>
          <h1>Queue report</h1>
          <p className="muted">Service mix, live queue length, and average preparation time.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={exportCsv}>
          <Download size={16} aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card received">
          <span className="kpi-label">Orders today</span>
          <b className="kpi-value">{data.orders.length}</b>
          <span className="kpi-sub">all service types</span>
        </div>
        <div className="kpi-card preparing">
          <span className="kpi-label">Live queue</span>
          <b className="kpi-value">{active.length}</b>
          <span className="kpi-sub">not yet collected</span>
        </div>
        <div className="kpi-card ready">
          <span className="kpi-label">Ready now</span>
          <b className="kpi-value">{data.orders.filter(order => order.status === 'ready').length}</b>
          <span className="kpi-sub">waiting for pickup</span>
        </div>
        <div className="kpi-card picked_up">
          <span className="kpi-label">Avg. time to ready</span>
          <b className="kpi-value">{averageWait == null ? '—' : `${averageWait} min`}</b>
          <span className="kpi-sub">from completed prep</span>
        </div>
      </div>

      <div className="report-grid">
        <div className="card">
          <div className="section-heading">
            <div>
              <h2>Orders by service type</h2>
              <p className="muted">Includes seeded demo orders and today&apos;s live orders.</p>
            </div>
            <span className="muted">{data.orders.length} orders</span>
          </div>
          {orderTypes.map(row => (
            <div className="bar-row" key={row.type}>
              <span className="bar-label">{row.label}</span>
              <div className="bar-track" role="img" aria-label={`${row.label}: ${row.total}`}>
                <div className="bar-fill" style={{ width: `${(row.total / max) * 100}%` }} />
              </div>
              <b className="bar-count">{row.total}</b>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="section-heading">
            <div>
              <h2>Counter activity</h2>
              <p className="muted">Active queue grouped by cafeteria counter.</p>
            </div>
          </div>
          <div className="counter-report">
            {data.vendors.map(vendor => (
              <div className="counter-tile" key={vendor.id}>
                <span className={`vendor-icon vendor-${vendor.id}`}>{vendor.id}</span>
                <div>
                  <b>{vendor.name}</b>
                  <small>
                    {
                      data.orders.filter(
                        order => order.vendor_id === vendor.id && activeStatuses.includes(order.status)
                      ).length
                    }{' '}
                    active · {vendor.capacity} slots
                  </small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
