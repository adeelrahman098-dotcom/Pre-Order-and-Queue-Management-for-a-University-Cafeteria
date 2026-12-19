import React, { useState } from 'react'
import { AlertCircle, ArrowRight, UtensilsCrossed } from 'lucide-react'
import { api, demoAccounts, FOOD_FALLBACK_IMAGE } from '../lib/api'

export default function LoginPage({ onLogin, notify }) {
  const [email, setEmail] = useState(demoAccounts[0].email)
  const [password, setPassword] = useState('Demo@1234')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async event => {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const result = await api('login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password })
      })
      onLogin(result)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-visual">
        <div className="login-visual-content">
          <span className="eyebrow">East West University</span>
          <h1>
            Good food.
            <br />
            Less waiting.
          </h1>
          <p>Order ahead from your favorite campus counter, follow your queue, and pick up lunch right on time.</p>
          <img
            src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=85"
            alt="Freshly prepared campus lunch"
            width={1100}
            height={700}
            loading="lazy"
            className="login-hero-img"
            onError={event => {
              if (event.currentTarget.src !== FOOD_FALLBACK_IMAGE) {
                event.currentTarget.src = FOOD_FALLBACK_IMAGE
              }
            }}
          />
        </div>
      </div>

      <div className="login-panel">
        <form className="login-card" onSubmit={submit} noValidate>
          <div className="brand login-brand">
            <span className="brand-mark" aria-hidden="true">
              <UtensilsCrossed size={18} />
            </span>
            EWU <span>Cafeteria</span>
          </div>

          <div>
            <h2>Welcome back</h2>
            <p className="muted">Sign in to order meals or manage the campus queue.</p>
          </div>

          <label className="field">
            <span className="field-label">Email address</span>
            <input
              type="email"
              className="input"
              autoComplete="username"
              placeholder="you@demo.test"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Password</span>
            <input
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
            />
          </label>

          {error && (
            <div className="alert-banner" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
            <ArrowRight size={17} aria-hidden="true" />
          </button>

          <div className="demo-box">
            <div className="demo-header">
              Quick demo login
              <span>Same password for all</span>
            </div>
            <div className="demo-chips">
              {demoAccounts.map(account => (
                <button
                  type="button"
                  key={account.role}
                  className={`demo-chip ${email === account.email ? 'active' : ''}`}
                  onClick={() => {
                    setEmail(account.email)
                    setPassword('Demo@1234')
                    setError('')
                    notify?.(`${account.role} demo account selected`)
                  }}
                >
                  {account.role}
                </button>
              ))}
            </div>
            <p className="demo-password-note">
              Demo password: <b>Demo@1234</b>
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
