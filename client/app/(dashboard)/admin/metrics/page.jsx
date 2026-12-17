'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Phone,
  Clock,
  TrendingUp,
  TrendingDown,
  Minus,
  Activity,
  Users,
  Award,
  Gauge,
  Timer,
  AlertTriangle,
  Loader2,
  BarChart3,
  PieChart as PieIcon,
  Calendar,
} from 'lucide-react';
import api from '../../../../lib/api';

// ── Helpers ────────────────────────────────────────────────────────────
function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '0s';
  const s = Math.round(Number(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem ? `${m}m ${rem}s` : `${m}m`;
}

function formatPct(n) {
  if (n == null || isNaN(n)) return '—';
  return `${Math.round(n)}%`;
}

const PERIOD_OPTIONS = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Last 30 Days', value: 'last_30' },
];

const DONUT_COLORS = ['#00C08B', '#D4FF4F', '#00E3AA', '#FF5470', '#6b7872'];
const BAR_COLORS = {
  completed: '#00C08B',
  answered: '#00C08B',
  abandoned: '#FF5470',
  missed: '#FF5470',
  transferred: '#D4FF4F',
  failed: '#FF5470',
  busy: '#FF5470',
  ringing: '#D4FF4F',
  bridging: '#00E3AA',
  default: '#6b7872',
};

// ── KPI Card ───────────────────────────────────────────────────────────
function KpiCard({ icon: Icon, label, value, sublabel, trend, accent = 'green', delay = 0 }) {
  const trendIcon = trend > 0 ? <TrendingUp className="w-3 h-3" /> : trend < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />;
  const trendColor = trend > 0 ? 'text-tx-green' : trend < 0 ? 'text-tx-red' : 'text-tx-tt';
  const accentMap = {
    green: 'from-tx-green/20 to-tx-green/5 border-tx-green/20',
    citron: 'from-tx-citron/20 to-tx-citron/5 border-tx-citron/20',
    red: 'from-tx-red/20 to-tx-red/5 border-tx-red/20',
    blue: 'from-blue-500/20 to-blue-500/5 border-blue-500/20',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={`relative bg-gradient-to-br ${accentMap[accent]} bg-tx-s2 border rounded-2xl p-4 overflow-hidden`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="w-9 h-9 rounded-xl bg-tx-s3 border border-tx-bdefault flex items-center justify-center">
          <Icon className="w-4 h-4 text-tx-green" />
        </div>
        {trend != null && trend !== 0 && (
          <div className={`flex items-center gap-1 text-[11px] font-semibold ${trendColor}`}>
            {trendIcon}
            <span className="tnum">{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-tx-tp tnum">{value}</p>
      <p className="text-[10px] font-semibold text-tx-ts uppercase tracking-[0.14em] mt-0.5">{label}</p>
      {sublabel && <p className="text-[10px] text-tx-tt mt-0.5">{sublabel}</p>}
    </motion.div>
  );
}

// ── Custom Tooltip ─────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-tx-s1 border border-tx-bdefault rounded-lg px-3 py-2 shadow-xl text-xs">
      {label && <p className="text-tx-ts mb-1 font-medium">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-tx-tp font-semibold tnum">
          {entry.name}: {entry.value}{suffix}
        </p>
      ))}
    </div>
  );
}

// ── Agent Leaderboard ──────────────────────────────────────────────────
function AgentLeaderboard({ agents }) {
  if (!agents?.length) return null;
  const maxCalls = Math.max(...agents.map(a => a.totalCalls || 0), 1);

  return (
    <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Award className="w-4 h-4 text-tx-citron" />
        <h3 className="text-sm font-semibold text-tx-tp">Agent Performance</h3>
      </div>
      <div className="space-y-2">
        {agents
          .slice()
          .sort((a, b) => (b.totalCalls || 0) - (a.totalCalls || 0))
          .map((agent, i) => {
            const barPct = ((agent.totalCalls || 0) / maxCalls) * 100;
            const isTop = i === 0;
            return (
              <div key={agent.agentId || i} className="flex items-center gap-3">
                <span className={`w-5 text-center text-[11px] font-bold ${isTop ? 'text-tx-citron' : 'text-tx-tt'}`}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-tx-tp truncate">{agent.agentName || 'Unknown'}</span>
                    <span className="text-xs font-semibold text-tx-ts tnum ml-2">{agent.totalCalls || 0} calls</span>
                  </div>
                  <div className="h-1.5 bg-tx-s3 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barPct}%` }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: i * 0.05 }}
                      className={`h-full rounded-full ${isTop ? 'bg-tx-citron' : 'bg-tx-green'}`}
                    />
                  </div>
                </div>
                <span className="text-[10px] text-tx-tt tnum w-16 text-right">
                  avg {formatDuration(agent.avgDuration)}
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}

// ── Hourly Heatmap ─────────────────────────────────────────────────────
function HourlyHeatmap({ data }) {
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const maxCount = Math.max(...data.map(d => d.count || 0), 1);

  function getColor(count) {
    if (!count) return 'bg-tx-s3';
    const intensity = count / maxCount;
    if (intensity > 0.75) return 'bg-tx-green';
    if (intensity > 0.5) return 'bg-tx-green/70';
    if (intensity > 0.25) return 'bg-tx-green/40';
    return 'bg-tx-green/20';
  }

  return (
    <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calendar className="w-4 h-4 text-tx-green" />
        <h3 className="text-sm font-semibold text-tx-tp">Hourly Call Volume Heatmap</h3>
      </div>
      <div className="grid grid-cols-12 gap-1">
        {hours.map(h => {
          const entry = data.find(d => d.hour === h);
          const count = entry?.count || 0;
          return (
            <div
              key={h}
              className={`${getColor(count)} rounded-md flex items-center justify-center text-[9px] font-semibold tnum transition-all hover:scale-110 hover:z-10 relative group cursor-default`}
              style={{ aspectRatio: '1', minWidth: '28px' }}
              title={`${h}:00 — ${count} calls`}
            >
              {count > 0 && <span className="text-tx-s1">{count}</span>}
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-tx-s1 border border-tx-bdefault rounded px-1.5 py-0.5 text-[9px] text-tx-tp pointer-events-none whitespace-nowrap z-20">
                {String(h).padStart(2, '0')}:00 → {count}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-3 text-[10px] text-tx-tt">
        <span>00:00</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <div className="flex gap-0.5">
            <div className="w-3 h-3 rounded bg-tx-s3" />
            <div className="w-3 h-3 rounded bg-tx-green/20" />
            <div className="w-3 h-3 rounded bg-tx-green/40" />
            <div className="w-3 h-3 rounded bg-tx-green/70" />
            <div className="w-3 h-3 rounded bg-tx-green" />
          </div>
          <span>More</span>
        </div>
        <span>23:00</span>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────
export default function MetricsPage() {
  const [period, setPeriod] = useState('today');
  const [summary, setSummary] = useState(null);
  const [hourly, setHourly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [sum, hr] = await Promise.all([
          api.get(`/analytics/summary?period=${period}`),
          api.get(`/analytics/hourly-volume?period=${period}`).catch(() => []),
        ]);
        if (cancelled) return;
        setSummary(sum);
        setHourly(Array.isArray(hr) ? hr : (hr?.data || []));
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load analytics');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const interval = setInterval(load, 30000); // auto-refresh every 30s
    return () => { cancelled = true; clearInterval(interval); };
  }, [period]);

  // ── Derived data ──────────────────────────────────────────────────────
  const dailyVolume = useMemo(() => {
    if (!summary?.dailyVolume) return [];
    return summary.dailyVolume.map(d => ({
      date: d.date?.slice(5) || d.date, // MM-DD
      calls: d.count,
    }));
  }, [summary]);

  const byDirectionData = useMemo(() => {
    if (!summary?.byDirection) return [];
    return Object.entries(summary.byDirection).map(([name, value]) => ({ name, value }));
  }, [summary]);

  const byStatusData = useMemo(() => {
    if (!summary?.byStatus) return [];
    return Object.entries(summary.byStatus).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      fill: BAR_COLORS[name] || BAR_COLORS.default,
    }));
  }, [summary]);

  const abandonedRate = useMemo(() => {
    if (!summary?.byStatus) return 0;
    const total = Object.values(summary.byStatus).reduce((a, b) => a + b, 0);
    const abandoned = (summary.byStatus.abandoned || 0) + (summary.byStatus.missed || 0) + (summary.byStatus.failed || 0);
    return total > 0 ? Math.round((abandoned / total) * 100) : 0;
  }, [summary]);

  const slaPct = useMemo(() => {
    if (!summary?.byStatus) return null;
    const total = Object.values(summary.byStatus).reduce((a, b) => a + b, 0);
    const answered = (summary.byStatus.completed || 0) + (summary.byStatus.answered || 0) + (summary.byStatus.bridging || 0);
    return total > 0 ? Math.round((answered / total) * 100) : null;
  }, [summary]);

  if (loading && !summary) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-6 h-6 animate-spin text-tx-green" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-tx-red/10 border border-tx-red/20 rounded-2xl p-6 text-center max-w-md mx-auto mt-12">
          <AlertTriangle className="w-8 h-8 text-tx-red mx-auto mb-3" />
          <p className="text-sm text-tx-tp font-medium">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 animate-fade-in">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl gradient-primary flex items-center justify-center shadow-lg shadow-tx-green/20">
            <BarChart3 className="w-5 h-5 text-white" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-tx-tp tracking-tight">Analytics Dashboard</h1>
            <p className="text-[11px] text-tx-ts mt-0.5">Real-time contact center performance metrics</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {PERIOD_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                period === opt.value
                  ? 'gradient-primary text-white shadow-lg shadow-tx-green/20'
                  : 'bg-tx-s3 border border-tx-bdefault text-tx-ts hover:bg-tx-s4 hover:text-tx-tp'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── KPI Cards Row ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          icon={Phone}
          label="Total Calls"
          value={summary?.totalCalls ?? 0}
          sublabel={`prev: ${summary?.prevTotalCalls ?? 0}`}
          trend={summary?.trend}
          accent="green"
          delay={0}
        />
        <KpiCard
          icon={Clock}
          label="Avg Handle Time"
          value={formatDuration(summary?.avgHandleTime)}
          sublabel="talk + hold + wrap"
          accent="citron"
          delay={0.05}
        />
        <KpiCard
          icon={AlertTriangle}
          label="Abandoned Rate"
          value={formatPct(abandonedRate)}
          sublabel={abandonedRate > 10 ? 'Above target' : 'Within target'}
          accent={abandonedRate > 10 ? 'red' : 'green'}
          delay={0.1}
        />
        <KpiCard
          icon={Gauge}
          label="SLA %"
          value={formatPct(slaPct)}
          sublabel="answered / total"
          accent={slaPct != null && slaPct >= 80 ? 'green' : 'red'}
          delay={0.15}
        />
      </div>

      {/* ── Call Volume Trend ────────────────────────────────────────── */}
      <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-4 h-4 text-tx-green" />
          <h3 className="text-sm font-semibold text-tx-tp">Call Volume Trend</h3>
          <span className="text-[10px] text-tx-tt ml-auto">{dailyVolume.length} data points</span>
        </div>
        {dailyVolume.length === 0 ? (
          <div className="h-[200px] flex items-center justify-center text-tx-tt text-xs">No data for this period</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={dailyVolume} margin={{ top: 5, right: 10, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="callGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00C08B" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#00C08B" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2622" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#6b7872', fontSize: 10 }} axisLine={{ stroke: '#1e2622' }} tickLine={false} />
              <YAxis tick={{ fill: '#6b7872', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip suffix=" calls" />} />
              <Area
                type="monotone"
                dataKey="calls"
                stroke="#00C08B"
                strokeWidth={2}
                fill="url(#callGradient)"
                name="Calls"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Charts Row: Direction Donut + Status Bar ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Calls by Direction Donut */}
        <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <PieIcon className="w-4 h-4 text-tx-citron" />
            <h3 className="text-sm font-semibold text-tx-tp">Calls by Direction</h3>
          </div>
          {byDirectionData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-tx-tt text-xs">No data</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={byDirectionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {byDirectionData.map((_, i) => (
                    <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '11px', color: '#9ba8a0' }}
                  iconType="circle"
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Calls by Status Bar */}
        <div className="bg-tx-s2 border border-tx-bdefault rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-tx-green" />
            <h3 className="text-sm font-semibold text-tx-tp">Calls by Status</h3>
          </div>
          {byStatusData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-tx-tt text-xs">No data</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={byStatusData} margin={{ top: 5, right: 10, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2622" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#6b7872', fontSize: 10 }} axisLine={{ stroke: '#1e2622' }} tickLine={false} />
                <YAxis tick={{ fill: '#6b7872', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="value" name="Calls" radius={[4, 4, 0, 0]}>
                  {byStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Agent Leaderboard + Hourly Heatmap ──────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AgentLeaderboard agents={summary?.agentPerformance} />
        {hourly && hourly.length > 0 && <HourlyHeatmap data={hourly} />}
      </div>
    </div>
  );
}
