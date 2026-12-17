'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../../lib/api';
import { useSocket } from '../../../lib/socket';
import {
  PhoneCall,
  PhoneOff,
  Clock,
  Edit3,
  X,
  Phone,
  AlertTriangle,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  PhoneMissed,
  CalendarClock,
} from 'lucide-react';

function classNames(...xs: any[]) {
  return xs.filter(Boolean).join(' ');
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
  return `${Math.round(diff / 86_400_000)}d ago`;
}

function waitTime(dateStr: string): string {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60_000) return `${Math.round(diff / 1000)}s`;
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m`;
  return `${Math.round(diff / 3_600_000)}h`;
}

const STATUS_CONFIG: Record<string, { label: string; icon: any; color: string; bg: string; border: string }> = {
  pending:   { label: 'Pending',   icon: Clock,        color: 'text-tx-citron',   bg: 'bg-tx-citron/10',   border: 'border-tx-citron/20' },
  calling:   { label: 'Calling',   icon: Loader2,      color: 'text-tx-green',    bg: 'bg-tx-green/10',    border: 'border-tx-green/20' },
  completed: { label: 'Completed', icon: CheckCircle2, color: 'text-tx-green',    bg: 'bg-tx-green/10',    border: 'border-tx-green/20' },
  failed:    { label: 'Failed',    icon: XCircle,      color: 'text-tx-red',      bg: 'bg-tx-red/10',      border: 'border-tx-red/20' },
  cancelled: { label: 'Cancelled', icon: PhoneMissed,   color: 'text-tx-ts',      bg: 'bg-tx-s3',          border: 'border-tx-bdefault' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  const Icon = cfg.icon;
  return (
    <span className={classNames(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-semibold',
      cfg.bg, cfg.border, cfg.color,
    )}>
      <Icon className={classNames('w-2.5 h-2.5', status === 'calling' && 'animate-spin')} />
      {cfg.label}
    </span>
  );
}

function EditNotesModal({ callback, onClose, onSaved }: { callback: any; onClose: () => void; onSaved: () => void }) {
  const [notes, setNotes] = useState(callback?.notes || '');
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/voice/callbacks/${callback.id}`, { notes });
      onSaved();
      onClose();
    } catch (err) {
      console.error('Failed to update notes', err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-tx-s1/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-tx-s2 border border-tx-bdefault rounded-2xl w-full max-w-md"
      >
        <div className="px-6 py-4 border-b border-tx-bdefault flex items-center justify-between sticky top-0 bg-tx-s1/80 backdrop-blur-xl z-10">
          <div>
            <h2 className="text-sm font-semibold text-tx-tp">Edit Callback Notes</h2>
            <p className="text-[11px] text-tx-ts mt-0.5">{callback?.callerName || callback?.phoneNumber}</p>
          </div>
          <button onClick={onClose} className="text-tx-ts hover:text-tx-tp transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes about this callback request…"
            rows={4}
            className="w-full bg-tx-s3 border border-tx-bdefault rounded-lg px-3 py-2 text-sm text-tx-tp placeholder-tx-tt focus:outline-none focus:border-tx-green/60 focus:shadow-[0_0_0_3px_rgba(0,192,139,0.08)] resize-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-tx-s3 border border-tx-bdefault text-tx-ts text-xs font-semibold hover:bg-tx-s3 active:scale-[0.97] transition-all">
              Cancel
            </button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={save}
              disabled={saving}
              className="px-5 py-2 rounded-xl gradient-primary text-white text-xs font-semibold shadow-lg shadow-tx-green/20 disabled:opacity-50 flex items-center gap-1.5"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Edit3 className="w-3.5 h-3.5" />}
              Save notes
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function CallbacksPage() {
  const [callbacks, setCallbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'calling' | 'completed' | 'failed' | 'cancelled'>('pending');
  const [editCallback, setEditCallback] = useState<any>(null);
  const [confirmCancel, setConfirmCancel] = useState<any>(null);
  const [dialing, setDialing] = useState<string | null>(null);
  const { on } = useSocket();

  const fetchCallbacks = useCallback(async () => {
    try {
      const data = await api.get('/voice/callbacks');
      setCallbacks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch callbacks', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCallbacks(); }, [fetchCallbacks]);

  // Real-time socket updates
  useEffect(() => {
    const cleanups: any[] = [];
    cleanups.push(on('callback:created', (cb: any) => {
      setCallbacks((prev) => [cb, ...prev.filter((x) => x.id !== cb.id)]);
    }));
    cleanups.push(on('callback:updated', (cb: any) => {
      setCallbacks((prev) => prev.map((x) => x.id === cb.id ? { ...x, ...cb } : x));
    }));
    cleanups.push(on('callback:cancelled', (cb: any) => {
      setCallbacks((prev) => prev.map((x) => x.id === cb.id ? { ...x, status: 'cancelled' } : x));
    }));
    cleanups.push(on('callback:dialled', (cb: any) => {
      setCallbacks((prev) => prev.map((x) => x.id === cb.id ? { ...x, status: 'calling' } : x));
    }));
    return () => cleanups.forEach((fn: any) => fn());
  }, [on]);

  async function handleDial(cb: any) {
    setDialing(cb.id);
    try {
      await api.post(`/voice/callbacks/${cb.id}/dial`);
      // Optimistic update
      setCallbacks((prev) => prev.map((x) => x.id === cb.id ? { ...x, status: 'calling' } : x));
    } catch (err) {
      console.error('Failed to dial callback', err);
    } finally {
      setDialing(null);
    }
  }

  async function handleCancel(cb: any) {
    try {
      await api.patch(`/voice/callbacks/${cb.id}`, { status: 'cancelled' });
      setCallbacks((prev) => prev.map((x) => x.id === cb.id ? { ...x, status: 'cancelled' } : x));
      setConfirmCancel(null);
    } catch (err) {
      console.error('Failed to cancel callback', err);
    }
  }

  const filtered = useMemo(() => {
    if (filter === 'all') return callbacks;
    return callbacks.filter((cb) => cb.status === filter);
  }, [callbacks, filter]);

  const pendingCount = useMemo(() => callbacks.filter((cb) => cb.status === 'pending').length, [callbacks]);
  const callingCount = useMemo(() => callbacks.filter((cb) => cb.status === 'calling').length, [callbacks]);
  const completedCount = useMemo(() => callbacks.filter((cb) => cb.status === 'completed').length, [callbacks]);
  const failedCount = useMemo(() => callbacks.filter((cb) => cb.status === 'failed').length, [callbacks]);

  if (loading) {
    return (
      <div className="p-6">
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="shimmer h-16 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-[10px] font-semibold text-tx-ts uppercase tracking-[0.18em] mb-1">Voice</p>
          <h1 className="text-xl font-extrabold text-tx-tp tracking-tight">
            Callbacks <span className="text-tx-ts font-bold">·</span>{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-tx-green to-tx-citron">
              Queue
            </span>
          </h1>
          <p className="text-xs text-tx-ts mt-1">Manage callback requests from callers who opted out of waiting on hold.</p>
        </div>
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <span className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tx-citron/10 border border-tx-citron/20 text-tx-citron text-[10px] font-semibold">
              <span className="relative flex w-2 h-2">
                <span className="absolute inset-0 rounded-full bg-tx-citron animate-ping opacity-75" />
                <span className="relative rounded-full w-2 h-2 bg-tx-citron" />
              </span>
              {pendingCount} pending
            </span>
          )}
          <button
            onClick={fetchCallbacks}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-tx-s3 border border-tx-bdefault text-tx-ts text-xs font-semibold hover:bg-tx-s3 hover:text-tx-tp transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Filter tabs ─────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 mb-4 flex-wrap">
        {[
          { key: 'pending', label: 'Pending', count: pendingCount, accent: 'text-tx-citron' },
          { key: 'calling', label: 'Calling', count: callingCount, accent: 'text-tx-green' },
          { key: 'completed', label: 'Completed', count: completedCount, accent: 'text-tx-green' },
          { key: 'failed', label: 'Failed', count: failedCount, accent: 'text-tx-red' },
          { key: 'all', label: 'All', count: callbacks.length, accent: 'text-tx-ts' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={classNames(
              'px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all',
              filter === tab.key
                ? 'bg-tx-s2 border border-tx-bstrong text-tx-tp'
                : 'bg-tx-s3 border border-tx-bdefault text-tx-ts hover:text-tx-tp',
            )}
          >
            {tab.label}
            <span className={classNames('ml-1.5 tnum', filter === tab.key ? tab.accent : 'text-tx-tt')}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* ── Callbacks table ────────────────────────────────────── */}
      {filtered.length === 0 ? (
        <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-12 text-center">
          <PhoneCall className="w-10 h-10 text-tx-tt mx-auto mb-3" />
          <p className="text-tx-ts font-medium">
            {filter === 'pending' ? 'No pending callbacks' : `No ${filter} callbacks`}
          </p>
          <p className="text-xs text-tx-ts mt-1">
            Callback requests will appear here when callers press 1 while in queue.
          </p>
        </div>
      ) : (
        <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl overflow-hidden">
          {/* Table header */}
          <div className="px-4 py-3 border-b border-tx-bdefault bg-tx-s2/80 backdrop-blur-xl">
            <div className="grid grid-cols-[1.5fr_1.5fr_1fr_1fr_1fr_1.5fr] gap-3 text-[9px] font-semibold text-tx-ts uppercase tracking-[0.14em]">
              <div>Caller</div>
              <div>Phone</div>
              <div>Queue</div>
              <div>Requested</div>
              <div>Wait</div>
              <div>Status</div>
            </div>
          </div>

          {/* Table rows */}
          <div className="divide-y divide-tx-bdefault">
            {filtered.map((cb, i) => (
              <motion.div
                key={cb.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.02, 0.3) }}
                className="px-4 py-3 grid grid-cols-[1.5fr_1.5fr_1fr_1fr_1fr_1.5fr] gap-3 items-center hover:bg-tx-s3/40 transition-colors group"
              >
                {/* Caller Name */}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-tx-tp truncate">
                    {cb.callerName || 'Unknown'}
                  </p>
                  {cb.notes && (
                    <p className="text-[10px] text-tx-ts truncate mt-0.5">{cb.notes}</p>
                  )}
                </div>

                {/* Phone */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <Phone className="w-3 h-3 text-tx-tt flex-shrink-0" />
                  <span className="text-xs text-tx-tp font-mono truncate">{cb.phoneNumber}</span>
                </div>

                {/* Queue */}
                <div className="min-w-0">
                  <span className="text-[11px] text-tx-citron font-mono truncate">{cb.queueName || '—'}</span>
                </div>

                {/* Requested */}
                <div className="flex items-center gap-1">
                  <CalendarClock className="w-3 h-3 text-tx-tt flex-shrink-0" />
                  <span className="text-[11px] text-tx-ts tnum">{timeAgo(cb.requestedAt)}</span>
                </div>

                {/* Wait time */}
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-tx-tt flex-shrink-0" />
                  <span className={classNames(
                    'text-[11px] tnum font-semibold',
                    cb.status === 'pending' && waitTime(cb.requestedAt).includes('h') ? 'text-tx-red'
                    : cb.status === 'pending' && waitTime(cb.requestedAt).includes('m') ? 'text-tx-citron'
                    : 'text-tx-ts',
                  )}>
                    {cb.status === 'pending' ? waitTime(cb.requestedAt) : '—'}
                  </span>
                </div>

                {/* Status + Actions */}
                <div className="flex items-center gap-2">
                  <StatusBadge status={cb.status} />

                  {/* Action buttons — only for pending callbacks */}
                  {cb.status === 'pending' && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleDial(cb)}
                        disabled={dialing === cb.id}
                        className="w-6 h-6 rounded-lg bg-tx-green/15 border border-tx-green/25 text-tx-green hover:bg-tx-green/25 active:scale-[0.95] transition-all flex items-center justify-center"
                        title="Dial now"
                      >
                        {dialing === cb.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <PhoneCall className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        onClick={() => setEditCallback(cb)}
                        className="w-6 h-6 rounded-lg bg-tx-s3 border border-tx-bdefault text-tx-ts hover:text-tx-tp active:scale-[0.95] transition-all flex items-center justify-center"
                        title="Edit notes"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setConfirmCancel(cb)}
                        className="w-6 h-6 rounded-lg bg-tx-red/10 border border-tx-red/20 text-tx-red hover:bg-tx-red/20 active:scale-[0.95] transition-all flex items-center justify-center"
                        title="Cancel callback"
                      >
                        <PhoneOff className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Edit notes for non-pending */}
                  {cb.status !== 'pending' && cb.notes && (
                    <button
                      onClick={() => setEditCallback(cb)}
                      className="w-6 h-6 rounded-lg bg-tx-s3 border border-tx-bdefault text-tx-ts hover:text-tx-tp active:scale-[0.95] transition-all flex items-center justify-center opacity-0 group-hover:opacity-100"
                      title="Edit notes"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ── Edit notes modal ────────────────────────────────────── */}
      <AnimatePresence>
        {editCallback && (
          <EditNotesModal
            callback={editCallback}
            onClose={() => setEditCallback(null)}
            onSaved={fetchCallbacks}
          />
        )}
      </AnimatePresence>

      {/* ── Cancel confirmation ─────────────────────────────────── */}
      <AnimatePresence>
        {confirmCancel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-tx-s1/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setConfirmCancel(null)}
          >
            <motion.div
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-tx-s2 border border-tx-bdefault rounded-2xl max-w-md w-full p-6"
            >
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-tx-citron" />
                <h3 className="text-sm font-semibold text-tx-tp">Cancel callback?</h3>
              </div>
              <p className="text-xs text-tx-ts">
                Cancel the callback request from{' '}
                <span className="text-tx-tp font-semibold">{confirmCancel.callerName || confirmCancel.phoneNumber}</span>?
                They will not be called back.
              </p>
              <div className="flex items-center justify-end gap-2 mt-5">
                <button
                  onClick={() => setConfirmCancel(null)}
                  className="px-4 py-2 rounded-xl bg-tx-s3 border border-tx-bdefault text-tx-ts text-xs font-semibold hover:bg-tx-s3 active:scale-[0.97] transition-all"
                >
                  Keep callback
                </button>
                <button
                  onClick={() => handleCancel(confirmCancel)}
                  className="px-4 py-2 rounded-xl bg-tx-red/15 border border-tx-red/25 text-tx-red text-xs font-semibold hover:bg-tx-red/25 active:scale-[0.97] transition-all"
                >
                  Cancel callback
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
