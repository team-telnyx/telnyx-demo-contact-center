'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useGetLiveAgentsQuery, useSupervisorMonitorMutation, useSupervisorWhisperMutation, useSupervisorBargeMutation, useSupervisorLeaveMutation, useGetSupervisorStateQuery } from '../../../../src/store/api';
import { useAppSelector } from '../../../../src/store/hooks';

// ─── Status badge config ───
const STATUS_CONFIG = {
  online:  { color: 'bg-green-500',  label: 'Online',  textColor: 'text-green-600 dark:text-green-400' },
  busy:    { color: 'bg-red-500',    label: 'On Call',  textColor: 'text-red-600 dark:text-red-400' },
  away:    { color: 'bg-yellow-400', label: 'Away',    textColor: 'text-yellow-600 dark:text-yellow-400' },
  offline: { color: 'bg-gray-400',   label: 'Offline', textColor: 'text-gray-500' },
  break:   { color: 'bg-blue-400',  label: 'Break',   textColor: 'text-blue-600 dark:text-blue-400' },
  dnd:     { color: 'bg-purple-500', label: 'DND',     textColor: 'text-purple-600 dark:text-purple-400' },
};

const CALL_STATE_CONFIG = {
  idle:     { color: 'text-gray-400',            bg: 'bg-gray-100 dark:bg-gray-800',          label: 'Idle' },
  dialing:  { color: 'text-blue-600',             bg: 'bg-blue-50 dark:bg-blue-900/30',        label: 'Dialing' },
  ringing:  { color: 'text-orange-600',            bg: 'bg-orange-50 dark:bg-orange-900/30',    label: 'Ringing' },
  active:   { color: 'text-green-600',             bg: 'bg-green-50 dark:bg-green-900/30',       label: 'Active' },
  onHold:   { color: 'text-yellow-600',            bg: 'bg-yellow-50 dark:bg-yellow-900/30',     label: 'On Hold' },
};

const SUPERVISOR_MODE_CONFIG = {
  monitor: { color: 'bg-blue-500', label: 'Monitored', icon: '👁' },
  whisper: { color: 'bg-purple-500', label: 'Whisper', icon: '💬' },
  barge:   { color: 'bg-red-500', label: 'Barged In', icon: '📢' },
};

// ─── Helpers ───
function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '--:--';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatPhone(num) {
  if (!num) return '';
  // Basic E.164 formatting
  if (num.startsWith('+') && num.length >= 10) {
    const match = num.match(/^\+(\d{1,3})(\d{3})(\d{3})(\d{4})$/);
    if (match) return `+${match[1]} (${match[2]}) ${match[3]}-${match[4]}`;
  }
  return num;
}

// ─── Agent Card Component ───
function AgentCard({ agent, supervisorState, onMonitor, onWhisper, onBarge, isActionLoading }) {
  const isOnCall = agent.callState === 'active' || agent.callState === 'dialing' || agent.callState === 'onHold';
  const statusConfig = STATUS_CONFIG[agent.status] || STATUS_CONFIG.offline;
  const callConfig = CALL_STATE_CONFIG[agent.callState] || CALL_STATE_CONFIG.idle;

  // Is this agent the one being supervised?
  const isSupervised = supervisorState?.agentUsername === agent.username;
  const supervisorMode = isSupervised ? supervisorState.mode : null;
  const supervisorModeConfig = supervisorMode ? SUPERVISOR_MODE_CONFIG[supervisorMode] : null;

  const initials = `${agent.firstName?.[0] || ''}${agent.lastName?.[0] || ''}`;
  const agentSkills = Array.isArray(agent.skills) ? agent.skills : [];

  return (
    <div className={`relative rounded-card border transition-all duration-200 ${
      isSupervised
        ? 'border-telnyx-green shadow-lg ring-1 ring-telnyx-green/30'
        : 'border-gray-200 dark:border-gray-700 hover:shadow-md'
    } bg-white dark:bg-gray-900 overflow-hidden`}>
      {/* Supervisor mode badge at top */}
      {isSupervised && supervisorModeConfig && (
        <div className={`flex items-center justify-center gap-1.5 py-1 text-xs font-semibold text-white ${supervisorModeConfig.color}`}>
          <span>{supervisorModeConfig.icon}</span>
          <span>{supervisorModeConfig.label}</span>
        </div>
      )}

      <div className="p-4">
        {/* Header: Avatar + Name + Status */}
        <div className="flex items-center gap-3 mb-3">
          <div className="relative">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700 text-sm font-semibold text-gray-600 dark:text-gray-300">
              {initials || '?'}
            </div>
            <span className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-gray-900 ${statusConfig.color}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
              {agent.firstName} {agent.lastName}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">@{agent.username}</p>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusConfig.textColor} bg-opacity-10`}
            style={{ backgroundColor: 'currentColor' }}>
            <span className={`h-1.5 w-1.5 rounded-full ${statusConfig.color}`} />
            {statusConfig.label}
          </span>
        </div>

        {/* Queue badge */}
        <div className="mb-3">
          <span className="inline-flex items-center rounded-md bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-[11px] text-gray-600 dark:text-gray-400">
            {agent.assignedQueue || 'No Queue'}
          </span>
        </div>

        {/* Skill badges */}
        {agentSkills.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1">
            {agentSkills.map((skill) => (
              <span
                key={skill.name}
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 text-purple-700 dark:text-purple-300"
              >
                <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                </svg>
                {skill.name}
                <span className="text-[9px] opacity-60 tnum">L{skill.level}</span>
              </span>
            ))}
          </div>
        )}

        {/* Call info */}
        {isOnCall ? (
          <div className={`rounded-lg p-3 mb-3 ${callConfig.bg}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-semibold ${callConfig.color}`}>
                {agent.callDirection === 'outbound' ? '↗' : '↙'} {callConfig.label}
              </span>
              <CallTimer startTime={agent.callStartTime} />
            </div>
            <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
              {agent.callDirection === 'inbound' && agent.callerNumber && (
                <div className="flex justify-between">
                  <span>From</span>
                  <span className="font-mono text-gray-900 dark:text-gray-200">{formatPhone(agent.callerNumber)}</span>
                </div>
              )}
              {agent.callDirection === 'outbound' && agent.calleeNumber && (
                <div className="flex justify-between">
                  <span>To</span>
                  <span className="font-mono text-gray-900 dark:text-gray-200">{formatPhone(agent.calleeNumber)}</span>
                </div>
              )}
              {(agent.isMuted || agent.isHeld) && (
                <div className="flex gap-1 mt-1">
                  {agent.isMuted && (
                    <span className="rounded bg-red-100 dark:bg-red-900/30 px-1.5 py-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">MUTED</span>
                  )}
                  {agent.isHeld && (
                    <span className="rounded bg-yellow-100 dark:bg-yellow-900/30 px-1.5 py-0.5 text-[10px] font-medium text-yellow-600 dark:text-yellow-400">HELD</span>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-gray-200 dark:border-gray-700 p-3 mb-3 text-center">
            <p className="text-xs text-gray-400">No active call</p>
          </div>
        )}

        {/* Supervisor action buttons — only if agent is on a call */}
        {isOnCall && (
          <div className="flex items-center gap-2">
            {/* Monitor */}
            <button
              onClick={() => onMonitor(agent.username)}
              disabled={isActionLoading || (supervisorState && supervisorState.agentUsername === agent.username && supervisorState.mode !== 'monitor')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ${
                supervisorMode === 'monitor'
                  ? 'bg-blue-500 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50'
              }`}
              title="Silent Monitor"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {supervisorMode === 'monitor' ? 'Monitoring' : 'Monitor'}
            </button>

            {/* Whisper */}
            <button
              onClick={() => onWhisper(agent.username)}
              disabled={isActionLoading || (supervisorState && supervisorState.agentUsername === agent.username && supervisorState.mode !== 'whisper')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ${
                supervisorMode === 'whisper'
                  ? 'bg-purple-500 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/30 hover:text-purple-600 dark:hover:text-purple-400 disabled:opacity-50'
              }`}
              title="Whisper to Agent"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
              </svg>
              {supervisorMode === 'whisper' ? 'Whispering' : 'Whisper'}
            </button>

            {/* Barge */}
            <button
              onClick={() => onBarge(agent.username)}
              disabled={isActionLoading || (supervisorState && supervisorState.agentUsername === agent.username && supervisorState.mode === 'barge')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ${
                supervisorMode === 'barge'
                  ? 'bg-red-500 text-white shadow-sm'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50'
              }`}
              title="Barge In"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.095.234-.34.4-.59.4H5.25a.75.75 0 01-.59-1.22l2.87-3.82a.75.75 0 000-.9l-2.87-3.82A.75.75 0 015.25 6h4.5c.25 0 .495.166.59.4l.398.964m0 0L15.1 5.25a.75.75 0 011.2.65v12.2a.75.75 0 01-1.2.65l-4.512-3.954" />
              </svg>
              {supervisorMode === 'barge' ? 'Barged In' : 'Barge'}
            </button>
          </div>
        )}

        {/* Not on call — no action buttons */}
        {!isOnCall && agent.status === 'online' && (
          <div className="text-center text-xs text-gray-400 py-1">
            Available — waiting for calls
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Call timer component ───
function CallTimer({ startTime }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startTime) return;
    const start = new Date(startTime).getTime();
    const update = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  if (!startTime) return null;
  return (
    <span className="font-mono text-xs font-medium text-gray-700 dark:text-gray-300 tabular-nums">
      {formatDuration(elapsed)}
    </span>
  );
}

// ─── Main Page ───
export default function LiveWallPage() {
  const { data: liveData, isLoading, refetch } = useGetLiveAgentsQuery(undefined, {
    pollingInterval: 5000, // Refresh every 5 seconds for duration updates
  });
  const { data: supervisorState } = useGetSupervisorStateQuery(undefined, {
    pollingInterval: 3000,
  });
  const [monitor, { isLoading: monitorLoading }] = useSupervisorMonitorMutation();
  const [whisper, { isLoading: whisperLoading }] = useSupervisorWhisperMutation();
  const [barge, { isLoading: bargeLoading }] = useSupervisorBargeMutation();
  const [leave, { isLoading: leaveLoading }] = useSupervisorLeaveMutation();

  const [filter, setFilter] = useState('all'); // all | onCall | available | offline
  const [error, setError] = useState(null);
  const isActionLoading = monitorLoading || whisperLoading || bargeLoading || leaveLoading;

  const agents = liveData?.agents || [];

  // Filter agents
  const filteredAgents = agents.filter((agent) => {
    if (filter === 'onCall') return agent.callState === 'active' || agent.callState === 'dialing' || agent.callState === 'onHold';
    if (filter === 'available') return agent.status === 'online' || agent.status === 'busy';
    if (filter === 'offline') return agent.status === 'offline';
    return true;
  }).filter((a) => a.role === 'agent'); // Only show agents, not admins

  // Sort: on call first, then by name
  const sortedAgents = [...filteredAgents].sort((a, b) => {
    const aOnCall = a.callState === 'active' || a.callState === 'dialing' ? 0 : 1;
    const bOnCall = b.callState === 'active' || b.callState === 'dialing' ? 0 : 1;
    if (aOnCall !== bOnCall) return aOnCall - bOnCall;
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });

  // Stats
  const totalAgents = agents.filter((a) => a.role === 'agent').length;
  const onCallAgents = agents.filter((a) => a.role === 'agent' && (a.callState === 'active' || a.callState === 'dialing')).length;
  const availableAgents = agents.filter((a) => a.role === 'agent' && a.status === 'online' && a.callState === 'idle').length;
  const offlineAgents = agents.filter((a) => a.role === 'agent' && a.status === 'offline').length;

  const handleMonitor = async (agentUsername) => {
    setError(null);
    try {
      const result = await monitor(agentUsername).unwrap();
      if (!result.success) setError(result.error || 'Failed to start monitoring');
    } catch (err) {
      setError(err.data?.error || 'Failed to start monitoring');
    }
  };

  const handleWhisper = async (agentUsername) => {
    setError(null);
    try {
      const result = await whisper(agentUsername).unwrap();
      if (!result.success) setError(result.error || 'Failed to start whisper');
    } catch (err) {
      setError(err.data?.error || 'Failed to start whisper');
    }
  };

  const handleBarge = async (agentUsername) => {
    setError(null);
    try {
      const result = await barge(agentUsername).unwrap();
      if (!result.success) setError(result.error || 'Failed to barge in');
    } catch (err) {
      setError(err.data?.error || 'Failed to barge in');
    }
  };

  const handleLeave = async () => {
    setError(null);
    try {
      await leave().unwrap();
    } catch (err) {
      setError(err.data?.error || 'Failed to leave call');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Live Agent Wall</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Real-time agent monitoring and supervisor controls</p>
        </div>

        {/* Supervisor active status bar */}
        {supervisorState && (
          <div className={`flex items-center gap-3 rounded-lg px-4 py-3 shadow-sm ${
            supervisorState.mode === 'monitor' ? 'bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700' :
            supervisorState.mode === 'whisper' ? 'bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700' :
            'bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700'
          }`}>
            <div className="flex items-center gap-2">
              <span className="text-lg">
                {SUPERVISOR_MODE_CONFIG[supervisorState.mode]?.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {SUPERVISOR_MODE_CONFIG[supervisorState.mode]?.label} — @{supervisorState.agentUsername}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {supervisorState.mode === 'monitor' && 'You are listening silently'}
                  {supervisorState.mode === 'whisper' && 'Only the agent can hear you'}
                  {supervisorState.mode === 'barge' && 'All parties can hear you'}
                </p>
              </div>
            </div>
            <button
              onClick={handleLeave}
              disabled={leaveLoading}
              className="ml-4 rounded-lg bg-white dark:bg-gray-800 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 shadow-sm border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              {leaveLoading ? 'Leaving...' : 'Leave Call'}
            </button>
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700 ml-2">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total Agents" value={totalAgents} icon="👥" />
        <StatCard label="On Call" value={onCallAgents} icon="📞" accent="text-green-600 dark:text-green-400" />
        <StatCard label="Available" value={availableAgents} icon="✅" accent="text-blue-600 dark:text-blue-400" />
        <StatCard label="Offline" value={offlineAgents} icon="⏸" accent="text-gray-500" />
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 dark:border-gray-700 pb-px">
        {[
          { key: 'all', label: 'All' },
          { key: 'onCall', label: 'On Call' },
          { key: 'available', label: 'Available' },
          { key: 'offline', label: 'Offline' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              filter === key
                ? 'border-telnyx-green text-telnyx-green'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {label}
          </button>
        ))}
        <div className="ml-auto">
          <button
            onClick={() => refetch()}
            className="rounded-lg p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Refresh"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Agent grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-telnyx-green border-t-transparent rounded-full" />
        </div>
      ) : sortedAgents.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-3">🔍</div>
          <p className="text-gray-500 dark:text-gray-400">No agents found matching your filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sortedAgents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              supervisorState={supervisorState}
              onMonitor={handleMonitor}
              onWhisper={handleWhisper}
              onBarge={handleBarge}
              isActionLoading={isActionLoading}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Stat Card Component ───
function StatCard({ label, value, icon, accent }) {
  return (
    <div className="rounded-card bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="text-xl">{icon}</span>
        <div>
          <p className={`text-2xl font-bold ${accent || 'text-gray-900 dark:text-gray-100'}`}>{value}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        </div>
      </div>
    </div>
  );
}
