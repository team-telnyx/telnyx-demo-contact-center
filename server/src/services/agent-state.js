/**
 * In-memory agent call state tracker
 * Ephemeral data — resets on server restart (fine for a demo)
 */

// Map<username, AgentCallState>
const agentCallStates = new Map();

// Map<supervisorUsername, SupervisorState>
const supervisorStates = new Map();

/**
 * @typedef {Object} AgentCallState
 * @property {string} callState - idle | incoming | dialing | active | onHold
 * @property {string|null} callDirection - inbound | outbound
 * @property {string|null} callerNumber - Who is calling
 * @property {string|null} calleeNumber - Who is being called
 * @property {string|null} callStartTime - ISO string of when the call started
 * @property {boolean} isMuted
 * @property {boolean} isHeld
 * @property {string|null} callControlId - The call control ID for this agent's leg
 */

/**
 * @typedef {Object} SupervisorState
 * @property {string} agentUsername - Which agent the supervisor is monitoring
 * @property {string} mode - monitor | whisper | barge
 * @property {string|null} callControlId - The supervisor's call leg CCID
 * @property {string|null} conferenceId - The conference ID if using conferences
 */

const DEFAULT_STATE = {
  callState: 'idle',
  callDirection: null,
  callerNumber: null,
  calleeNumber: null,
  callStartTime: null,
  isMuted: false,
  isHeld: false,
  callControlId: null,
};

/**
 * Update an agent's call state (partial update — merges with existing)
 * @param {string} username
 * @param {Partial<AgentCallState>} state
 */
export function updateAgentCallState(username, state) {
  const existing = agentCallStates.get(username) || { ...DEFAULT_STATE };
  const updated = { ...existing, ...state, username };
  agentCallStates.set(username, updated);
  return updated;
}

/**
 * Get a single agent's call state
 * @param {string} username
 * @returns {AgentCallState & {username: string}}
 */
export function getAgentCallState(username) {
  return agentCallStates.get(username) || { ...DEFAULT_STATE, username };
}

/**
 * Get all agent call states
 * @returns {Array<AgentCallState & {username: string}>}
 */
export function getAllAgentStates() {
  return Array.from(agentCallStates.values());
}

/**
 * Clear an agent's call state (call ended)
 * @param {string} username
 */
export function clearAgentCallState(username) {
  agentCallStates.delete(username);
}

// ── Supervisor state management ──

/**
 * Set supervisor state
 * @param {string} supervisorUsername
 * @param {SupervisorState} state
 */
export function setSupervisorState(supervisorUsername, state) {
  supervisorStates.set(supervisorUsername, state);
}

/**
 * Get supervisor state
 * @param {string} supervisorUsername
 * @returns {SupervisorState|undefined}
 */
export function getSupervisorState(supervisorUsername) {
  return supervisorStates.get(supervisorUsername);
}

/**
 * Clear supervisor state
 * @param {string} supervisorUsername
 */
export function clearSupervisorState(supervisorUsername) {
  supervisorStates.delete(supervisorUsername);
}

/**
 * Find which agent a supervisor is monitoring (if any)
 * @param {string} supervisorUsername
 * @returns {string|null} agentUsername
 */
export function getSupervisorTarget(supervisorUsername) {
  return supervisorStates.get(supervisorUsername)?.agentUsername || null;
}

/**
 * Find which supervisor is monitoring a given agent (if any)
 * @param {string} agentUsername
 * @returns {{supervisorUsername: string, mode: string} | null}
 */
export function getAgentSupervisor(agentUsername) {
  for (const [supervisorUsername, state] of supervisorStates.entries()) {
    if (state.agentUsername === agentUsername) {
      return { supervisorUsername, mode: state.mode };
    }
  }
  return null;
}

/**
 * Get all active supervisor states
 * @returns {Array<{supervisorUsername: string, agentUsername: string, mode: string, callControlId: string|null}>}
 */
export function getAllSupervisorStates() {
  return Array.from(supervisorStates.entries()).map(([supervisorUsername, state]) => ({
    supervisorUsername,
    ...state,
  }));
}
