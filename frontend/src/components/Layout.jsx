import React from 'react'
import {
  BarChart3,
  Bell,
  ClipboardList,
  ConciergeBell,
  LogOut,
  Monitor,
  RefreshCw,
  ServerCrash,
  Settings2,
  ShoppingBag,
  Utensils,
  UtensilsCrossed
} from 'lucide-react'

const navIcons = {
  home: ShoppingBag,
  orders: ClipboardList,
  board: ClipboardList,
  menu: Utensils,
  desk: ConciergeBell,
  reports: BarChart3,
  capacity: Settings2
}

export function AppLayout({
  auth,
  nav,
  page,
  setPage,
  onEnableAlerts,
  onSignOut,
  notice,
  children
}) {
  const isStudent = auth.user.role === 'student'

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="EWU Cafeteria home">
          <span className="brand-mark" aria-hidden="true">
            <UtensilsCrossed size={18} />
          </span>
          EWU <span>Cafeteria</span>
        </a>

        <div className="top-actions">
          <span className="user-pill">
            {auth.user.name} · {auth.user.role}
          </span>
          {isStudent && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onEnableAlerts}>
              <Bell size={15} aria-hidden="true" />
              <span className="btn-label-hide-mobile">Enable alerts</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
          >
            <Monitor size={15} aria-hidden="true" />
            <span className="btn-label-hide-mobile">Live display</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
            <LogOut size={15} aria-hidden="true" />
            <span className="btn-label-hide-mobile">Log out</span>
          </button>
        </div>
      </header>

      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-label eyebrow">Campus Canteen</div>
        <nav className="sidebar-nav">
          {nav.map(([key, label]) => {
            const Icon = navIcons[key] || ClipboardList
            return (
              <button
                key={key}
                type="button"
                className={`nav-item ${page === key ? 'active' : ''}`}
                aria-current={page === key ? 'page' : undefined}
                onClick={() => setPage(key)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
          {!isStudent && (
            <button
              type="button"
              className="nav-item"
              onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            >
              <Monitor size={18} aria-hidden="true" />
              <span>Token display</span>
            </button>
          )}
        </nav>
        <div className="sidebar-footer">
          Made for a faster lunch break.
          <br />
          Queue updates every 5s.
        </div>
      </aside>

      <main className="main-content">
        {notice && (
          <div className="toast" role="status" aria-live="polite">
            <Bell size={16} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        {children}
      </main>
    </div>
  )
}

export function ServerErrorScreen({ message, checking, onRetry }) {
  return (
    <div className="server-error-screen">
      <div className="card server-error-card" role="alert">
        <div className="state-icon danger" aria-hidden="true">
          <ServerCrash size={26} />
        </div>
        <h1>Can&apos;t reach the server. Is the API running?</h1>
        <p>{message || 'The frontend could not connect to the Express API or MySQL database.'}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onRetry} disabled={checking}>
          <RefreshCw size={18} className={checking ? 'spin' : ''} aria-hidden="true" />
          {checking ? 'Checking connection…' : 'Retry connection'}
        </button>
        <div className="server-error-hint">
          Run <code>npm start</code> to launch both the API and frontend, and make sure MySQL is running.
        </div>
      </div>
    </div>
  )
}
