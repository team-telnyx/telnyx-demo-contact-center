'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Phone, MessageSquare, BarChart3, Users, Clock, Brain, FileText,
  Mail, Music, Shield, Zap, ExternalLink,
  Radio, Headphones, ClipboardCheck, BookOpen, Bell,
  Network, Workflow, Activity, Database, Cloud, Lock, Server,
  Search, X, ChevronDown, Layers, ArrowUpRight,
} from 'lucide-react';

/* ──────────────────────────────────────────────────────────
   Data
   ────────────────────────────────────────────────────────── */

interface Feature {
  icon: typeof Phone;
  title: string;
  category: string;
  description: string;
  telnyxEndpoints: { method: string; path: string; purpose: string }[];
  status: 'production' | 'new';
}

const CATEGORY_META: Record<string, { icon: typeof Phone; accent: string; accentBg: string; accentText: string; accentBorder: string; glow: string }> = {
  'Voice & Calling':     { icon: Phone,          accent: 'from-violet-500 to-violet-600',   accentBg: 'bg-violet-500/10',  accentText: 'text-violet-600 dark:text-violet-400',  accentBorder: 'border-violet-400/40',  glow: 'shadow-violet-500/20' },
  'Queue & Routing':     { icon: Clock,          accent: 'from-blue-500 to-blue-600',       accentBg: 'bg-blue-500/10',    accentText: 'text-blue-600 dark:text-blue-400',      accentBorder: 'border-blue-400/40',    glow: 'shadow-blue-500/20' },
  'AI & Intelligence':   { icon: Brain,          accent: 'from-fuchsia-500 to-fuchsia-600', accentBg: 'bg-fuchsia-500/10', accentText: 'text-fuchsia-600 dark:text-fuchsia-400', accentBorder: 'border-fuchsia-400/40', glow: 'shadow-fuchsia-500/20' },
  'Quality & Coaching':  { icon: ClipboardCheck, accent: 'from-amber-500 to-amber-600',    accentBg: 'bg-amber-500/10',  accentText: 'text-amber-600 dark:text-amber-400',     accentBorder: 'border-amber-400/40',   glow: 'shadow-amber-500/20' },
  'Analytics':           { icon: BarChart3,      accent: 'from-emerald-500 to-emerald-600', accentBg: 'bg-emerald-500/10',accentText: 'text-emerald-600 dark:text-emerald-400', accentBorder: 'border-emerald-400/40', glow: 'shadow-emerald-500/20' },
  'Messaging':           { icon: MessageSquare,  accent: 'from-teal-500 to-teal-600',       accentBg: 'bg-teal-500/10',   accentText: 'text-teal-600 dark:text-teal-400',      accentBorder: 'border-teal-400/40',    glow: 'shadow-teal-500/20' },
  'Broadcasts':          { icon: Radio,          accent: 'from-rose-500 to-rose-600',       accentBg: 'bg-rose-500/10',   accentText: 'text-rose-600 dark:text-rose-400',      accentBorder: 'border-rose-400/40',    glow: 'shadow-rose-500/20' },
  'Configuration':       { icon: Network,       accent: 'from-slate-500 to-slate-600',     accentBg: 'bg-slate-500/10',  accentText: 'text-slate-600 dark:text-slate-400',    accentBorder: 'border-slate-400/40',   glow: 'shadow-slate-500/20' },
};

const CATEGORIES = Object.keys(CATEGORY_META) as (keyof typeof CATEGORY_META)[];

const FEATURES: Feature[] = [
  // ── Voice & Calling ──
  {
    icon: Phone, title: 'Inbound Call Routing (ACD)', category: 'Voice & Calling', status: 'production',
    description: 'Automatic Call Distribution routes inbound calls to the best available agent using configurable strategies: round-robin, least-recent, most-idle, skills-weighted, and priority-based.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/answer', purpose: 'Answer inbound call' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/bridge', purpose: 'Bridge caller to agent' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/hangup', purpose: 'Hang up call' },
      { method: 'GET',  path: '/v2/calls', purpose: 'List active calls' },
    ],
  },
  {
    icon: Phone, title: 'Outbound Dialing', category: 'Voice & Calling', status: 'production',
    description: 'Agents can place outbound calls directly from the softphone UI. Supports caller ID management and automatic call recording.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls', purpose: 'Place outbound call' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/record', purpose: 'Start call recording' },
    ],
  },
  {
    icon: Headphones, title: 'WebRTC Softphone', category: 'Voice & Calling', status: 'production',
    description: 'Browser-based softphone using Telnyx WebRTC SDK — no plugins needed. Supports mute, hold, transfer, and real-time call controls.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/credential_connections', purpose: 'SIP credential for WebRTC' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/mute', purpose: 'Mute audio' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/unmute', purpose: 'Unmute audio' },
    ],
  },
  {
    icon: Radio, title: 'Supervisor Live Wall', category: 'Voice & Calling', status: 'production',
    description: 'Real-time agent monitoring with silent monitor, whisper coaching, and barge-in capabilities. Live call timers and status filters.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/supervisor_monitor', purpose: 'Silent monitor / whisper / barge' },
    ],
  },
  {
    icon: Music, title: 'Hold Music + Queue Position Announcements', category: 'Voice & Calling', status: 'new',
    description: 'Callers in queue hear hold music and periodic position announcements. Configurable per queue with custom music URL and announcement interval.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/stream', purpose: 'Stream hold music' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/speak', purpose: 'TTS position announcement' },
    ],
  },

  // ── Queue & Routing ──
  {
    icon: Clock, title: 'Callback Queue', category: 'Queue & Routing', status: 'new',
    description: 'Callers waiting in queue can press 1 to request a callback instead of waiting. The system auto-dials them back when an agent becomes available. Tracks attempts, max retries, and callback status.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls', purpose: 'Auto-dial callback when agent available' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/bridge', purpose: 'Bridge callback to agent' },
    ],
  },
  {
    icon: Users, title: 'Skills-Based Routing', category: 'Queue & Routing', status: 'new',
    description: 'Route calls to agents based on their skills (language, product expertise, etc.). Skills-weighted routing algorithm matches callers to the best-qualified agent. Admins can manage agent skills with levels 1-5.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/bridge', purpose: 'Bridge to best-matched agent' },
    ],
  },
  {
    icon: Workflow, title: 'IVR Builder', category: 'Queue & Routing', status: 'production',
    description: 'Visual IVR flow builder with drag-and-drop nodes. Supports DTMF gather, TTS speak, conditional branching, call transfer, voicemail, and callback options. Live simulation testing.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/gather_using_speak', purpose: 'DTMF input collection' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/speak', purpose: 'Play IVR prompts' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/transfer', purpose: 'Transfer call' },
    ],
  },
  {
    icon: Shield, title: 'Queue Overflow Management', category: 'Queue & Routing', status: 'production',
    description: 'When queues hit max size or wait time, automatically trigger overflow actions: send to voicemail, offer callback, hang up, or transfer to another number.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/voicemail', purpose: 'Send to voicemail' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/transfer', purpose: 'Overflow transfer' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/hangup', purpose: 'Overflow hangup' },
    ],
  },

  // ── AI & Intelligence ──
  {
    icon: Brain, title: 'Auto Call Transcription + AI Summaries', category: 'AI & Intelligence', status: 'new',
    description: 'Real-time call transcription using Telnyx STT (Whisper). After call ends, AI generates a summary with key points, sentiment analysis, and action items. Searchable transcript storage.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/transcription', purpose: 'Start real-time transcription' },
      { method: 'POST', path: '/v2/ai/chat/completions', purpose: 'AI call summary generation' },
    ],
  },
  {
    icon: BookOpen, title: 'Knowledge Base / Agent Assist', category: 'AI & Intelligence', status: 'new',
    description: 'Create and manage knowledge base articles with categories, tags, and keywords. During calls, AI surfaces relevant KB articles based on transcript keywords. Agents get real-time suggestions.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/ai/chat/completions', purpose: 'Agent assist suggestions' },
    ],
  },
  {
    icon: Zap, title: 'AMD (Answering Machine Detection)', category: 'AI & Intelligence', status: 'production',
    description: 'Automatic answering machine detection on outbound calls. Detects human vs. machine and takes appropriate action (leave voicemail or connect to agent).',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/answer_machine_detection', purpose: 'AMD detection' },
    ],
  },

  // ── Quality & Coaching ──
  {
    icon: ClipboardCheck, title: 'Quality Management Forms', category: 'Quality & Coaching', status: 'new',
    description: 'Create configurable QM forms with custom sections, weighted criteria, and pass/fail thresholds. Supervisors conduct evaluations per call. Track agent performance trends over time.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/ai/chat/completions', purpose: 'AI-assisted evaluation insights' },
    ],
  },
  {
    icon: FileText, title: 'Coaching Scorecards', category: 'Quality & Coaching', status: 'production',
    description: '5-category coaching scorecards (greeting, product knowledge, resolution, communication, compliance) with 1-5 scoring, notes, and overall score calculation. Talk tracks for common scenarios.',
    telnyxEndpoints: [],
  },

  // ── Analytics ──
  {
    icon: BarChart3, title: 'Reporting & Analytics Dashboard', category: 'Analytics', status: 'new',
    description: 'Real-time analytics with KPI cards (total calls, avg handle time, abandoned rate, SLA %), call volume trends, agent performance leaderboard, hourly heatmap, and SLA tracking per queue.',
    telnyxEndpoints: [
      { method: 'GET', path: '/v2/usage_reports', purpose: 'Telnyx usage reports' },
      { method: 'GET', path: '/v2/usage_reports/options', purpose: 'Usage report options' },
    ],
  },
  {
    icon: Activity, title: 'Wallboard', category: 'Analytics', status: 'production',
    description: 'Real-time wallboard showing queue depth, agent status, live call metrics, and SLA performance. Auto-refreshing dashboard for contact center floor displays.',
    telnyxEndpoints: [
      { method: 'GET', path: '/v2/calls', purpose: 'Live call data' },
    ],
  },

  // ── Messaging ──
  {
    icon: MessageSquare, title: 'Two-Way SMS', category: 'Messaging', status: 'production',
    description: 'Send and receive SMS messages with a unified inbox. Supports templates, scheduled SMS, canned responses, and conversation threading.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/messages', purpose: 'Send SMS' },
      { method: 'GET',  path: '/v2/messages', purpose: 'List messages' },
    ],
  },
  {
    icon: MessageSquare, title: 'Post-Call SMS Summary', category: 'Messaging', status: 'new',
    description: 'Automatically send an AI-generated call recap SMS to the caller with key points and action items after the call ends. Configurable per queue.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/messages', purpose: 'Send post-call summary SMS' },
    ],
  },
  {
    icon: Mail, title: 'Voicemail to Email/SMS', category: 'Messaging', status: 'new',
    description: 'Voicemail recordings are automatically transcribed and sent via SMS and/or email to configurable recipients. Notifications appear in the inbox page.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/messages', purpose: 'Send voicemail transcript SMS' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/transcription', purpose: 'Transcribe voicemail' },
    ],
  },
  {
    icon: MessageSquare, title: 'Live Chat Widget', category: 'Messaging', status: 'production',
    description: 'Floating chat bubble for website visitors. Pre-chat form, real-time messaging, CSAT survey, offline form, and wait position display.',
    telnyxEndpoints: [],
  },
  {
    icon: Bell, title: 'Team Chat', category: 'Messaging', status: 'production',
    description: 'Internal team messaging with typing indicators, @mentions with autocomplete, presence status, and channel-based conversations.',
    telnyxEndpoints: [],
  },

  // ── Broadcasts ──
  {
    icon: Radio, title: 'SMS Broadcasts', category: 'Broadcasts', status: 'production',
    description: 'Send bulk SMS campaigns to contact lists. Template-based with scheduling and delivery tracking.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/messages', purpose: 'Send bulk SMS' },
      { method: 'GET',  path: '/v2/messages', purpose: 'Track delivery status' },
    ],
  },
  {
    icon: Phone, title: 'Voice Broadcasts', category: 'Broadcasts', status: 'production',
    description: 'Automated outbound voice campaigns with IVR options. Play pre-recorded messages and collect DTMF responses at scale.',
    telnyxEndpoints: [
      { method: 'POST', path: '/v2/calls', purpose: 'Place broadcast calls' },
      { method: 'POST', path: '/v2/calls/{call_control_id}/actions/gather_using_speak', purpose: 'Collect DTMF' },
    ],
  },

  // ── Configuration ──
  {
    icon: Network, title: 'Number Management', category: 'Configuration', status: 'production',
    description: 'Purchase, configure, and manage phone numbers. Search available numbers, assign to call control applications, and configure routing.',
    telnyxEndpoints: [
      { method: 'GET',   path: '/v2/number_search', purpose: 'Search available numbers' },
      { method: 'POST',  path: '/v2/numbers', purpose: 'Purchase numbers' },
      { method: 'PATCH', path: '/v2/numbers/{id}', purpose: 'Update number settings' },
    ],
  },
  {
    icon: Cloud, title: 'Call Control Applications', category: 'Configuration', status: 'production',
    description: 'Manage Telnyx Call Control applications with webhook URLs, outbound voice profiles, and feature configuration.',
    telnyxEndpoints: [
      { method: 'POST',  path: '/v2/call_control_applications', purpose: 'Create call control app' },
      { method: 'PATCH', path: '/v2/call_control_applications/{id}', purpose: 'Update call control app' },
    ],
  },
  {
    icon: Database, title: 'SIP Trunking', category: 'Configuration', status: 'production',
    description: 'SIP credential connections for WebRTC softphone registration. Outbound voice profiles for SIP trunking.',
    telnyxEndpoints: [
      { method: 'POST',  path: '/v2/credential_connections', purpose: 'Create SIP credentials' },
      { method: 'PATCH', path: '/v2/credential_connections/{id}', purpose: 'Update SIP credentials' },
      { method: 'POST',  path: '/v2/outbound_voice_profiles', purpose: 'Create outbound voice profile' },
    ],
  },
];

const METHOD_COLORS: Record<string, string> = {
  GET:   'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  POST:  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  PATCH: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  DELETE:'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
};

/* ──────────────────────────────────────────────────────────
   Component
   ────────────────────────────────────────────────────────── */

export default function InfoPage() {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 280);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const filteredFeatures = useMemo(() => {
    return FEATURES.filter(f => {
      if (activeCategory && f.category !== activeCategory) return false;
      if (showNewOnly && f.status !== 'new') return false;
      if (search) {
        const q = search.toLowerCase();
        const inTitle = f.title.toLowerCase().includes(q);
        const inDesc = f.description.toLowerCase().includes(q);
        const inCategory = f.category.toLowerCase().includes(q);
        const inEndpoints = f.telnyxEndpoints.some(
          e => e.path.toLowerCase().includes(q) || e.purpose.toLowerCase().includes(q)
        );
        if (!inTitle && !inDesc && !inCategory && !inEndpoints) return false;
      }
      return true;
    });
  }, [activeCategory, showNewOnly, search]);

  // Group filtered features by category for display
  const groupedFeatures = useMemo(() => {
    const groups: Record<string, Feature[]> = {};
    for (const f of filteredFeatures) {
      if (!groups[f.category]) groups[f.category] = [];
      groups[f.category].push(f);
    }
    return groups;
  }, [filteredFeatures]);

  const totalEndpoints = FEATURES.reduce((sum, f) => sum + f.telnyxEndpoints.length, 0);
  const newCount = FEATURES.filter(f => f.status === 'new').length;
  const hasFilters = activeCategory || showNewOnly || search;
  const activeCategoryCount = activeCategory
    ? FEATURES.filter(f => f.category === activeCategory).length
    : 0;

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-[#080b09] pb-20">
      {/* ── Hero ── */}
      <div className="relative overflow-hidden gradient-primary">
        {/* Mesh overlay */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 0v4h-4v2h4v4h2V6h4V4H8V0H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
        {/* Floating orbs */}
        <motion.div
          className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-white/8 blur-3xl"
          animate={{ x: [0, 20, 0], y: [0, -10, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-emerald-300/8 blur-3xl"
          animate={{ x: [0, -15, 0], y: [0, 10, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div className="relative max-w-7xl mx-auto px-6 py-16">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/20 px-3 py-1 mb-5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
            <span className="text-white/90 text-xs font-medium tracking-wide">Live Demo · {newCount} new features this release</span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-4 mb-2"
          >
            <div className="h-16 w-16 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md ring-1 ring-white/30">
              <Phone className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-white tracking-tight">Contact Center</h1>
              <p className="text-white/70 text-sm mt-1">Powered by Telnyx Call Control, Messaging & AI APIs</p>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex flex-wrap gap-3 mt-8"
          >
            {[
              { label: 'Features',        value: FEATURES.length,   icon: Layers },
              { label: 'API Endpoints',    value: totalEndpoints,    icon: ExternalLink },
              { label: 'Categories',       value: CATEGORIES.length,  icon: BarChart3 },
              { label: 'New This Release', value: newCount,           icon: Zap },
            ].map((stat, i) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex items-center gap-3 rounded-xl bg-white/12 backdrop-blur-md ring-1 ring-white/15 px-5 py-2.5"
                >
                  <Icon className="h-4 w-4 text-white/60" />
                  <div>
                    <span className="text-xl font-bold text-white tabular-nums">{stat.value}</span>
                    <span className="ml-2 text-white/60 text-xs">{stat.label}</span>
                  </div>
                </div>
              );
            })}
          </motion.div>
        </div>
      </div>

      {/* ── Sticky Filter Bar ── */}
      <div
        className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 dark:bg-[#080b09]/95 backdrop-blur-lg shadow-lg border-b border-gray-200 dark:border-gray-800'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-3">
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
              <input
                type="text"
                placeholder="Search features..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#161d19] pl-10 pr-9 py-2 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-tx-green/40 focus:border-tx-green/40 transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category pills (compact when scrolled) */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
              <button
                onClick={() => setActiveCategory(null)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                  !activeCategory
                    ? 'bg-tx-green text-white shadow-sm'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
                }`}
              >
                All
              </button>
              {CATEGORIES.map(cat => {
                const meta = CATEGORY_META[cat];
                const Icon = meta.icon;
                const isActive = activeCategory === cat;
                const count = FEATURES.filter(f => f.category === cat).length;
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(isActive ? null : cat)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                      isActive
                        ? `${meta.accentBg} ${meta.accentText} ring-1 ${meta.accentBorder}`
                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {cat}
                    <span className="opacity-50 text-[10px]">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* New Only toggle */}
            <button
              onClick={() => setShowNewOnly(!showNewOnly)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                showNewOnly
                  ? 'bg-tx-green text-white shadow-sm'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              New
            </button>
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="max-w-7xl mx-auto px-6 pt-6">
        {/* Active filter banner */}
        {hasFilters && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 flex items-center justify-between"
          >
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing <span className="font-semibold text-gray-700 dark:text-gray-300">{filteredFeatures.length}</span> of {FEATURES.length} features
              {activeCategory && <span className="ml-1">in <span className="font-medium text-gray-700 dark:text-gray-300">{activeCategory}</span></span>}
            </p>
            <button
              onClick={() => { setActiveCategory(null); setShowNewOnly(false); setSearch(''); }}
              className="flex items-center gap-1 text-xs text-tx-green hover:underline font-medium"
            >
              <X className="h-3 w-3" />
              Clear filters
            </button>
          </motion.div>
        )}

        {/* Feature cards grouped by category */}
        {filteredFeatures.length > 0 ? (
          <div className="space-y-10">
            {Object.entries(groupedFeatures).map(([category, features]) => {
              const meta = CATEGORY_META[category];
              const CatIcon = meta.icon;

              return (
                <motion.section
                  key={category}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className="relative"
                >
                  {/* Category header */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${meta.accent} flex items-center justify-center shadow-sm`}>
                      <CatIcon className="h-4.5 w-4.5 text-white" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">{category}</h2>
                      <p className="text-xs text-gray-400 dark:text-gray-600">{features.length} feature{features.length > 1 ? 's' : ''}</p>
                    </div>
                    <div className={`h-px flex-1 bg-gradient-to-r ${meta.accent.replace('from-', 'from-').replace('to-', 'to-')} opacity-20`} />
                  </div>

                  {/* Cards grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <AnimatePresence mode="popLayout">
                      {features.map((feature, i) => {
                        const Icon = feature.icon;
                        const isExpanded = expandedCard === feature.title;
                        const hasEndpoints = feature.telnyxEndpoints.length > 0;

                        return (
                          <motion.div
                            key={feature.title}
                            layout
                            initial={{ opacity: 0, y: 16, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 300, damping: 26, delay: Math.min(i * 0.04, 0.3) } }}
                            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.2 } }}
                            whileHover={{ y: -2 }}
                            className={`group rounded-xl border bg-white dark:bg-[#0f1411] shadow-sm hover:shadow-lg ${meta.glow} transition-all overflow-hidden cursor-pointer ${
                              isExpanded
                                ? `${meta.accentBorder} shadow-md`
                                : 'border-gray-200 dark:border-gray-800'
                            }`}
                            onClick={() => setExpandedCard(isExpanded ? null : feature.title)}
                          >
                            {/* Left accent bar */}
                            <div className={`h-full w-1 bg-gradient-to-b ${meta.accent} absolute left-0 top-0 opacity-60 group-hover:opacity-100 transition-opacity`} />

                            <div className="p-5 pl-6">
                              <div className="flex items-start gap-3 mb-3">
                                <div className={`h-10 w-10 rounded-lg bg-gradient-to-br ${meta.accent} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-110 transition-transform`}>
                                  <Icon className="h-5 w-5 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h3 className="font-semibold text-gray-900 dark:text-gray-100 truncate">{feature.title}</h3>
                                    {feature.status === 'new' && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-tx-green/10 px-2 py-0.5 text-[10px] font-semibold text-tx-green whitespace-nowrap">
                                        <Zap className="h-2.5 w-2.5" /> NEW
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {hasEndpoints && (
                                  <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                                    <ChevronDown className="h-4 w-4 text-gray-300 dark:text-gray-600 group-hover:text-gray-400 transition-colors" />
                                  </motion.div>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                                {feature.description}
                              </p>

                              {/* Expandable endpoints */}
                              <AnimatePresence initial={false}>
                                {isExpanded && hasEndpoints && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.25 }}
                                    className="overflow-hidden"
                                  >
                                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                                      <div className="flex items-center gap-1.5 mb-3">
                                        <ExternalLink className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500" />
                                        <span className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Telnyx API Endpoints</span>
                                      </div>
                                      <div className="space-y-1.5">
                                        {feature.telnyxEndpoints.map((ep, idx) => (
                                          <div
                                            key={idx}
                                            className="flex items-start gap-2 text-xs rounded-lg bg-gray-50 dark:bg-[#161d19] border border-gray-100 dark:border-gray-800/50 px-3 py-2 font-mono"
                                          >
                                            <span className={`rounded px-1.5 py-0.5 font-bold shrink-0 text-[10px] ${METHOD_COLORS[ep.method] || 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'}`}>
                                              {ep.method}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                              <code className="text-gray-700 dark:text-gray-300 block break-all text-xs">{ep.path}</code>
                                              <span className="font-sans text-gray-400 dark:text-gray-600 mt-0.5 block text-[11px]">{ep.purpose}</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              {/* Collapsed hint */}
                              {!isExpanded && hasEndpoints && (
                                <div className="mt-3 flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-600 group-hover:text-tx-green dark:group-hover:text-tx-green transition-colors">
                                  <ArrowUpRight className="h-3 w-3" />
                                  <span>{feature.telnyxEndpoints.length} endpoint{feature.telnyxEndpoints.length > 1 ? 's' : ''} — click to expand</span>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </motion.section>
              );
            })}
          </div>
        ) : (
          /* Empty state */
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-24"
          >
            <div className="h-16 w-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-5">
              <Search className="h-8 w-8 text-gray-300 dark:text-gray-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-1">No features found</h3>
            <p className="text-sm text-gray-400 dark:text-gray-500 mb-5">
              Try a different search or clear your filters
            </p>
            <button
              onClick={() => { setActiveCategory(null); setShowNewOnly(false); setSearch(''); }}
              className="inline-flex items-center gap-2 rounded-lg bg-tx-green px-4 py-2 text-sm font-medium text-white hover:bg-tx-green-light transition-colors"
            >
              <X className="h-4 w-4" />
              Clear all filters
            </button>
          </motion.div>
        )}

        {/* ── Architecture ── */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="mt-14"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-tx-green to-tx-green-light flex items-center justify-center shadow-sm">
              <Server className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Architecture</h2>
              <p className="text-xs text-gray-400 dark:text-gray-600">Tech stack & infrastructure</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: Cloud,   title: 'Frontend',    tags: ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS', 'RTK Query', 'Framer Motion', 'Recharts', 'WebRTC SDK'] },
              { icon: Database, title: 'Backend',     tags: ['Node.js', 'Express', 'Sequelize ORM', 'Socket.IO', 'SQLite/PostgreSQL', 'Go webhook handler'] },
              { icon: Lock,     title: 'Infrastructure', tags: ['Ubuntu 24.04 LTS', 'PM2', 'Nginx', 'SSL/TLS', 'Ed25519 signatures'] },
            ].map(({ icon: Icon, title, tags }) => (
              <div
                key={title}
                className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0f1411] p-5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-8 w-8 rounded-lg bg-tx-green/10 flex items-center justify-center">
                    <Icon className="h-4 w-4 text-tx-green" />
                  </div>
                  <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">{title}</h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map(tag => (
                    <span
                      key={tag}
                      className="rounded-md bg-gray-100 dark:bg-[#161d19] text-gray-600 dark:text-gray-400 px-2 py-1 text-[11px] font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* ── Footer ── */}
        <div className="text-center mt-12 pb-4">
          <p className="text-sm text-gray-400 dark:text-gray-600">
            Powered by <span className="font-semibold text-tx-green">Telnyx</span> APIs · Built for contact centers
          </p>
        </div>
      </div>
    </div>
  );
}
