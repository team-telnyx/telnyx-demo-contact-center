'use client';

import { useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Inbox,
  FileQuestion,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';

// ─── LoadingSkeleton ────────────────────────────────────────────────────────

function SkeletonPulse({ className = '' }) {
  return (
    <div
      className={`rounded-md bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 animate-pulse ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(90deg, transparent 0%, rgba(0,163,122,0.06) 50%, transparent 100%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.8s ease-in-out infinite, pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
      }}
    />
  );
}

export function LoadingSkeleton({ lines = 3, avatar = false, type = 'card' }) {
  // Card type: skeleton card with header + lines
  if (type === 'card') {
    return (
      <div className="rounded-card border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          {avatar && <SkeletonPulse className="h-10 w-10 rounded-full flex-shrink-0" />}
          <div className="flex-1 space-y-2">
            <SkeletonPulse className="h-4 w-3/5" />
            <SkeletonPulse className="h-3 w-2/5" />
          </div>
        </div>
        <div className="space-y-2">
          {Array.from({ length: lines }).map((_, i) => (
            <SkeletonPulse key={i} className={`h-3 ${i === lines - 1 ? 'w-1/3' : 'w-full'}`} />
          ))}
        </div>
      </div>
    );
  }

  // List type: rows with avatar circle + 2 lines
  if (type === 'list') {
    return (
      <div className="rounded-card border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm divide-y divide-gray-100 dark:divide-gray-700">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <SkeletonPulse className="h-9 w-9 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <SkeletonPulse className="h-3.5 w-2/5" />
              <SkeletonPulse className="h-3 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Table type: header row + 5 data rows
  if (type === 'table') {
    return (
      <div className="rounded-card border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm overflow-hidden">
        <div className="grid grid-cols-4 gap-4 px-4 py-3 bg-gray-50 dark:bg-gray-750 border-b border-gray-200 dark:border-gray-700">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonPulse key={i} className="h-3 w-3/4" />
          ))}
        </div>
        {Array.from({ length: 5 }).map((_, row) => (
          <div key={row} className="grid grid-cols-4 gap-4 px-4 py-3 border-b border-gray-100 dark:border-gray-700 last:border-0">
            {Array.from({ length: 4 }).map((_, col) => (
              <SkeletonPulse key={col} className={`h-3 ${col === 0 ? 'w-1/2' : col === 3 ? 'w-2/3' : 'w-full'}`} />
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Detail type: large avatar + name + lines
  if (type === 'detail') {
    return (
      <div className="rounded-card border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-4">
          <SkeletonPulse className="h-16 w-16 rounded-full flex-shrink-0" />
          <div className="space-y-2 flex-1">
            <SkeletonPulse className="h-5 w-2/5" />
            <SkeletonPulse className="h-3 w-1/4" />
          </div>
        </div>
        <div className="space-y-3">
          {Array.from({ length: lines }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <SkeletonPulse className="h-3 w-1/4" />
              <SkeletonPulse className={`h-4 ${i === lines - 1 ? 'w-3/5' : 'w-full'}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}

// ─── ErrorState ──────────────────────────────────────────────────────────────

export function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred. Please try again.',
  onRetry,
  variant = 'card',
}) {
  const content = (
    <div className="flex items-start gap-3">
      <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-3 rounded-btn bg-telnyx-green px-3 py-1.5 text-xs font-medium text-white hover:bg-telnyx-green/90 transition-colors"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        className="rounded-btn border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-2.5"
      >
        {content}
      </motion.div>
    );
  }

  if (variant === 'page') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="flex min-h-[40vh] items-center justify-center"
      >
        <div className="text-center max-w-sm">
          <AlertCircle className="mx-auto h-12 w-12 text-red-400 dark:text-red-500" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{message}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-5 rounded-btn bg-telnyx-green px-5 py-2 text-sm font-medium text-white hover:bg-telnyx-green/90 transition-colors"
            >
              Try again
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  // Default: card variant
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className="rounded-card border border-red-200 dark:border-red-800 bg-white dark:bg-gray-800 p-6 shadow-sm"
    >
      {content}
    </motion.div>
  );
}

// ─── EmptyState ──────────────────────────────────────────────────────────────

const DEFAULT_ICONS = {
  inbox: Inbox,
  question: FileQuestion,
  search: Search,
};

export function EmptyState({
  icon = 'inbox',
  title = 'Nothing here yet',
  description = '',
  actionLabel,
  onAction,
}) {
  const IconComponent = typeof icon === 'string' ? DEFAULT_ICONS[icon] || Inbox : icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className="flex flex-col items-center justify-center py-12 text-center"
    >
      <div className="rounded-full bg-gray-100 dark:bg-gray-700 p-4 mb-4">
        <IconComponent className="h-8 w-8 text-gray-400 dark:text-gray-500" />
      </div>
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-xs text-xs text-gray-500 dark:text-gray-400">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-4 rounded-btn bg-telnyx-green px-4 py-2 text-sm font-medium text-white hover:bg-telnyx-green/90 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </motion.div>
  );
}

// ─── Toast ──────────────────────────────────────────────────────────────────

const TOAST_STYLES = {
  success: {
    bg: 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800',
    icon: CheckCircle,
    iconColor: 'text-green-500 dark:text-green-400',
    textColor: 'text-green-800 dark:text-green-300',
  },
  error: {
    bg: 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800',
    icon: XCircle,
    iconColor: 'text-red-500 dark:text-red-400',
    textColor: 'text-red-800 dark:text-red-300',
  },
  warning: {
    bg: 'bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800',
    icon: AlertTriangle,
    iconColor: 'text-yellow-500 dark:text-yellow-400',
    textColor: 'text-yellow-800 dark:text-yellow-300',
  },
  info: {
    bg: 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800',
    icon: Info,
    iconColor: 'text-blue-500 dark:text-blue-400',
    textColor: 'text-blue-800 dark:text-blue-300',
  },
};

export function Toast({
  type = 'info',
  message = '',
  onClose,
  duration = 4000,
}) {
  const timerRef = useRef(null);
  const style = TOAST_STYLES[type] || TOAST_STYLES.info;
  const IconComponent = style.icon;

  const handleClose = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (duration > 0) {
      timerRef.current = setTimeout(handleClose, duration);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [duration, handleClose]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className={`fixed bottom-4 right-4 z-[100] flex items-center gap-2.5 rounded-btn border px-4 py-3 shadow-lg ${style.bg}`}
    >
      <IconComponent className={`h-4 w-4 flex-shrink-0 ${style.iconColor}`} />
      <span className={`text-sm font-medium ${style.textColor}`}>{message}</span>
      <button
        onClick={handleClose}
        className="ml-2 rounded-full p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

// Toast container — render <ToastContainer toasts={[]} /> at the app root
// Each toast: { id, type, message, duration }
export function ToastContainer({ toasts = [], onDismiss }) {
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto">
            <Toast
              type={t.type}
              message={t.message}
              duration={t.duration ?? 4000}
              onClose={() => onDismiss?.(t.id)}
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ─── ConfirmDialog ──────────────────────────────────────────────────────────

const DIALOG_VARIANTS = {
  danger: 'bg-red-600 hover:bg-red-700 text-white',
  warning: 'bg-yellow-500 hover:bg-yellow-600 text-white',
  default: 'bg-telnyx-green hover:bg-telnyx-green/90 text-white',
};

export function ConfirmDialog({
  open = false,
  title = 'Are you sure?',
  message = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  variant = 'default',
}) {
  const confirmRef = useRef(null);
  const btnClass = DIALOG_VARIANTS[variant] || DIALOG_VARIANTS.default;

  // Focus trap on mount
  useEffect(() => {
    if (open && confirmRef.current) {
      confirmRef.current.focus();
    }
  }, [open]);

  // Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancel?.();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="w-full max-w-sm rounded-card bg-white dark:bg-gray-800 p-6 shadow-2xl"
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
            {message && (
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{message}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={onCancel}
                className="rounded-btn border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {cancelLabel}
              </button>
              <button
                ref={confirmRef}
                onClick={onConfirm}
                className={`rounded-btn px-4 py-2 text-sm font-medium transition-colors ${btnClass}`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
