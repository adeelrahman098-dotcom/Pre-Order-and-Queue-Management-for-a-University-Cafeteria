import React from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CircleDot,
  RefreshCw,
  UtensilsCrossed,
  XCircle
} from 'lucide-react'
import { FOOD_FALLBACK_IMAGE, statusNames } from '../lib/api'

export function StatusBadge({ value }) {
  const icons = {
    received: <CircleDot size={14} aria-hidden="true" />,
    preparing: <Clock size={14} aria-hidden="true" />,
    ready: <CheckCircle2 size={14} aria-hidden="true" />,
    picked_up: <Check size={14} aria-hidden="true" />,
    cancelled: <XCircle size={14} aria-hidden="true" />
  }
  return (
    <span className={`status-chip ${value}`}>
      {icons[value] || null}
      <span>{statusNames[value] || value}</span>
    </span>
  )
}

export function FoodImage({ src, alt, className = '', width = 720, height = 450 }) {
  return (
    <img
      src={src || FOOD_FALLBACK_IMAGE}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      className={className}
      onError={event => {
        if (event.currentTarget.src !== FOOD_FALLBACK_IMAGE) {
          event.currentTarget.src = FOOD_FALLBACK_IMAGE
        }
      }}
    />
  )
}

export function EmptyState({ icon: Icon = UtensilsCrossed, title, text, actionLabel, onAction }) {
  return (
    <div className="state-box">
      <div className="state-icon" aria-hidden="true">
        <Icon size={24} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-secondary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', text, onRetry }) {
  return (
    <div className="state-box" role="alert">
      <div className="state-icon danger" aria-hidden="true">
        <AlertTriangle size={24} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          <RefreshCw size={16} aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  )
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="skeleton-grid" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton skeleton-card" />
      ))}
    </div>
  )
}

export function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, busy = false }) {
  if (!open) return null
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-card">
        <h3 id="modal-title">{title}</h3>
        <p className="muted">{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
