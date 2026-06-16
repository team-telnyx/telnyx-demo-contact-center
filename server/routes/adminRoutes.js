import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { authenticate, authorize } from '../src/middleware/auth.js';
import User from '../models/User.js';
import CallRecord from '../models/CallRecord.js';
import Settings from '../models/Settings.js';
import Telnyx from 'telnyx';
import crypto from 'crypto';
import { encrypt } from '../src/utils/encryption.js';
import { S3Client, CreateBucketCommand } from '@aws-sdk/client-s3';
import { invalidateOrgCache } from '../src/services/org-telnyx.js';
import { broadcast } from './websocket.js';
import { getAllAgentStates, getAgentCallState, setSupervisorState, getSupervisorState, clearSupervisorState, getAgentSupervisor, updateAgentCallState, getAllSupervisorStates } from '../src/services/agent-state.js';
import { getOrgTelnyxClient, getWebhookBaseUrl } from '../src/services/org-telnyx.js';
import Voice from '../models/Voice.js';

const router = express.Router();

const generateRandomString = (length) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
  return result;
};

// All admin routes require authentication + admin role
router.use(authenticate);
router.use(authorize('admin'));

// ===================== USER CRUD =====================

// GET /users - List all users with pagination
router.get('/users', async (req, res) => {
  try {
    const { page = 1, size = 20 } = req.query;
    const limit = Math.min(parseInt(size) || 20, 100);
    const offset = (Math.max(parseInt(page) || 1, 1) - 1) * limit;

    const { count, rows } = await User.findAndCountAll({
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    res.json({
      users: rows,
      total: count,
      page: parseInt(page) || 1,
      totalPages: Math.ceil(count / limit),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /users/:id - Get single user details
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /users - Create new user
router.post('/users', async (req, res) => {
  try {
    const { username, password, firstName, lastName, role, assignedQueue, routingPriority } = req.body;

    if (!username || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'username, password, firstName, and lastName are required' });
    }

    const existing = await User.findOne({ where: { username } });
    if (existing) return res.status(409).json({ error: 'Username already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);

    const agentUlid = Date.now().toString(36) + generateRandomString(8);
    const sipUsername = `agent${agentUlid}`;
    const sipPassword = generateRandomString(32);
    const encryptedSipPassword = encrypt(sipPassword);

    const newUser = await User.create({
      username,
      password: hashedPassword,
      firstName,
      lastName,
      role: role || 'agent',
      assignedQueue: assignedQueue || 'General_Queue',
      routingPriority: routingPriority || 10,
      sipUsername,
      sipPassword: encryptedSipPassword,
      status: 'offline',
    });

    const { password: _, sipPassword: __, avatar: ___, ...userData } = newUser.toJSON();
    broadcast('USER_CREATED', userData);
    res.status(201).json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /users/:id - Update user
router.put('/users/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { role, assignedQueue, routingPriority, firstName, lastName, maxCalls, maxConversations } = req.body;

    if (role !== undefined) user.role = role;
    if (assignedQueue !== undefined) user.assignedQueue = assignedQueue;
    if (routingPriority !== undefined) user.routingPriority = routingPriority;
    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (maxCalls !== undefined) user.maxCalls = maxCalls;
    if (maxConversations !== undefined) user.maxConversations = maxConversations;

    await user.save();

    const { password: _, sipPassword: __, avatar: ___, ...userData } = user.toJSON();
    broadcast('USER_UPDATED', userData);
    res.json(userData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /users/:id - Delete user
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Prevent admin from deleting themselves
    if (user.username === req.user.username) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const deletedId = user.id;
    const deletedUsername = user.username;
    await user.destroy();
    broadcast('USER_DELETED', { id: deletedId, username: deletedUsername });
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== LIVE AGENT WALL =====================

router.get('/live/agents', async (req, res) => {
  try {
    const agents = await User.findAll({
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });

    const allCallStates = getAllAgentStates();
    const callStateMap = new Map(allCallStates.map((s) => [s.username, s]));

    const liveAgents = agents.map((agent) => {
      const callInfo = callStateMap.get(agent.username) || {};
      const callStartTime = callInfo.callStartTime || null;
      const callDuration = callStartTime
        ? Math.floor((Date.now() - new Date(callStartTime).getTime()) / 1000)
        : 0;

      return {
        id: agent.id,
        username: agent.username,
        firstName: agent.firstName,
        lastName: agent.lastName,
        status: agent.status,
        role: agent.role,
        assignedQueue: agent.assignedQueue,
        routingPriority: agent.routingPriority,
        // Call info from in-memory tracker
        callState: callInfo.callState || 'idle',
        callDirection: callInfo.callDirection || null,
        callerNumber: callInfo.callerNumber || null,
        calleeNumber: callInfo.calleeNumber || null,
        callStartTime,
        callDuration,
        isMuted: callInfo.isMuted || false,
        isHeld: callInfo.isHeld || false,
      };
    });

    res.json({ agents: liveAgents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Supervisor Call Control Endpoints ──

/**
 * Common helper: find an agent's active call legs
 * Returns { agentCCID, pstnCCID, voiceRecord } or null
 */
async function findAgentCallLegs(username) {
  // Find the agent's active voice record
  const voiceRecord = await Voice.findOne({
    where: {
      accept_agent: username,
    },
    order: [['createdAt', 'DESC']],
  });

  if (!voiceRecord) return null;

  // For inbound: queue_uuid = PSTN leg, bridge_uuid = agent leg
  // For outbound: queue_uuid = agent WebRTC leg, bridge_uuid = PSTN leg
  const agentCallState = getAgentCallState(username);
  const direction = agentCallState.callDirection;

  let agentCCID, pstnCCID;
  if (direction === 'inbound') {
    agentCCID = voiceRecord.bridge_uuid; // Agent's bridge leg
    pstnCCID = voiceRecord.queue_uuid;   // PSTN/caller leg
  } else {
    // Outbound
    agentCCID = voiceRecord.queue_uuid;  // Agent's WebRTC leg
    pstnCCID = voiceRecord.bridge_uuid;  // PSTN leg
  }

  return { agentCCID, pstnCCID, voiceRecord, direction };
}

/**
 * Helper: get the "from" number for the supervisor dial
 */
async function getFromNumber(voiceRecord) {
  return voiceRecord.telnyx_number || voiceRecord.destination_number || '+15000000000';
}

// POST /live/monitor/:username — Silent monitor (listen only)
router.post('/live/monitor/:username', async (req, res) => {
  const { username: agentUsername } = req.params;
  const supervisorUsername = req.user.username;

  try {
    // Check if supervisor is already monitoring someone
    const existingState = getSupervisorState(supervisorUsername);
    if (existingState) {
      return res.status(409).json({ error: `Already ${existingState.mode} on agent ${existingState.agentUsername}. Leave that call first.` });
    }

    // Check if another supervisor is already on this agent's call
    const existingSupervisor = getAgentSupervisor(agentUsername);
    if (existingSupervisor) {
      return res.status(409).json({ error: `Supervisor ${existingSupervisor.supervisorUsername} is already ${existingSupervisor.mode} on this agent's call.` });
    }

    const callLegs = await findAgentCallLegs(agentUsername);
    if (!callLegs) {
      return res.status(404).json({ error: 'Agent has no active call' });
    }

    const { pstnCCID, voiceRecord, direction } = callLegs;
    const telnyx = await getOrgTelnyxClient();
    const supervisor = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });

    if (!supervisor?.appConnectionId) {
      return res.status(400).json({ error: 'Supervisor does not have a Voice App connection configured' });
    }

    const fromNumber = await getFromNumber(voiceRecord);
    const webhookBase = await getWebhookBaseUrl();
    const supervisorWebhookUrl = `${webhookBase}/api/voice/supervisor-monitor?supervisor=${encodeURIComponent(supervisorUsername)}&agent=${encodeURIComponent(agentUsername)}&mode=monitor`;

    // Dial the supervisor and link to the PSTN leg with supervisor role
    const dialResponse = await telnyx.calls.dial({
      connection_id: supervisor.appConnectionId,
      to: `sip:${supervisor.sipUsername}@sip.telnyx.com`,
      from: fromNumber,
      link_to: pstnCCID,
      supervise_call_control_id: pstnCCID,
      supervisor_role: 'barge',
      webhook_url: supervisorWebhookUrl,
    });

    const supervisorCCID = dialResponse?.data?.call_control_id;
    console.log(`[monitor] Supervisor ${supervisorUsername} monitoring ${agentUsername}, CCID: ${supervisorCCID}`);

    // Track supervisor state
    setSupervisorState(supervisorUsername, {
      agentUsername,
      mode: 'monitor',
      callControlId: supervisorCCID,
      conferenceId: null,
    });

    // Notify live wall
    broadcast('AGENT_CALL_STATE', {
      event: 'supervisor_joined',
      supervisorUsername,
      agentUsername,
      mode: 'monitor',
    });

    res.json({
      success: true,
      mode: 'monitor',
      agentUsername,
      supervisorCCID,
    });
  } catch (err) {
    console.error('[monitor] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /live/whisper/:username — Whisper (supervisor speaks only to agent)
router.post('/live/whisper/:username', async (req, res) => {
  const { username: agentUsername } = req.params;
  const supervisorUsername = req.user.username;

  try {
    const existingState = getSupervisorState(supervisorUsername);
    if (existingState) {
      return res.status(409).json({ error: `Already ${existingState.mode} on agent ${existingState.agentUsername}. Leave that call first.` });
    }

    const existingSupervisor = getAgentSupervisor(agentUsername);
    if (existingSupervisor) {
      return res.status(409).json({ error: `Supervisor ${existingSupervisor.supervisorUsername} is already ${existingSupervisor.mode} on this agent's call.` });
    }

    const callLegs = await findAgentCallLegs(agentUsername);
    if (!callLegs) {
      return res.status(404).json({ error: 'Agent has no active call' });
    }

    const { agentCCID, pstnCCID, voiceRecord, direction } = callLegs;
    const telnyx = await getOrgTelnyxClient();
    const supervisor = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });

    if (!supervisor?.appConnectionId) {
      return res.status(400).json({ error: 'Supervisor does not have a Voice App connection configured' });
    }

    const fromNumber = await getFromNumber(voiceRecord);
    const webhookBase = await getWebhookBaseUrl();

    // For whisper, we create a conference:
    // 1. Create a conference
    // 2. Move both call legs into it
    // 3. Add supervisor with audio routing so only agent hears them

    // Step 1: Create conference
    const conferenceResponse = await telnyx.conferences.create({
      name: `whisper_${agentUsername}_${Date.now()}`,
      call_control_id: direction === 'inbound' ? pstnCCID : agentCCID,
    });
    const conferenceId = conferenceResponse?.data?.id;
    console.log(`[whisper] Created conference ${conferenceId}`);

    // Step 2: Move the other leg into the conference
    const otherLegCCID = direction === 'inbound' ? agentCCID : pstnCCID;
    if (otherLegCCID) {
      try {
        await telnyx.conferences.join(conferenceId, {
          call_control_id: otherLegCCID,
          end_conference_on_exit: false,
        });
      } catch (joinErr) {
        console.error(`[whisper] Error joining other leg: ${joinErr.message}`);
      }
    }

    // Step 3: Dial the supervisor and add to conference
    const supervisorWebhookUrl = `${webhookBase}/api/voice/supervisor-monitor?supervisor=${encodeURIComponent(supervisorUsername)}&agent=${encodeURIComponent(agentUsername)}&mode=whisper&conferenceId=${encodeURIComponent(conferenceId)}`;

    const dialResponse = await telnyx.calls.dial({
      connection_id: supervisor.appConnectionId,
      to: `sip:${supervisor.sipUsername}@sip.telnyx.com`,
      from: fromNumber,
      webhook_url: supervisorWebhookUrl,
    });

    const supervisorCCID = dialResponse?.data?.call_control_id;

    // Add supervisor to the conference
    if (supervisorCCID) {
      try {
        await telnyx.conferences.join(conferenceId, {
          call_control_id: supervisorCCID,
          end_conference_on_exit: false,
        });
      } catch (joinErr) {
        console.error(`[whisper] Error joining supervisor to conference: ${joinErr.message}`);
      }
    }

    console.log(`[whisper] Supervisor ${supervisorUsername} whispering to ${agentUsername}, conference: ${conferenceId}`);

    // Update voice record with conference
    await Voice.update(
      { conference_id: conferenceId },
      { where: { [Op.or]: [{ queue_uuid: pstnCCID }, { queue_uuid: agentCCID }, { bridge_uuid: pstnCCID }, { bridge_uuid: agentCCID }] } }
    ).catch(() => {});

    // Track supervisor state
    setSupervisorState(supervisorUsername, {
      agentUsername,
      mode: 'whisper',
      callControlId: supervisorCCID,
      conferenceId,
    });

    broadcast('AGENT_CALL_STATE', {
      event: 'supervisor_joined',
      supervisorUsername,
      agentUsername,
      mode: 'whisper',
    });

    res.json({
      success: true,
      mode: 'whisper',
      agentUsername,
      supervisorCCID,
      conferenceId,
    });
  } catch (err) {
    console.error('[whisper] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /live/barge/:username — Barge in (3-way conversation)
router.post('/live/barge/:username', async (req, res) => {
  const { username: agentUsername } = req.params;
  const supervisorUsername = req.user.username;

  try {
    // If supervisor is already monitoring/whispering on this agent, upgrade to barge
    const existingState = getSupervisorState(supervisorUsername);
    if (existingState && existingState.agentUsername === agentUsername && existingState.mode === 'monitor') {
      // Upgrade: unmute the supervisor's leg
      const telnyx = await getOrgTelnyxClient();
      if (existingState.callControlId) {
        try {
          await telnyx.calls.actions.unmute(existingState.callControlId);
        } catch (unmuteErr) {
          console.error(`[barge] Error unmuting supervisor leg: ${unmuteErr.message}`);
        }
      }

      setSupervisorState(supervisorUsername, {
        ...existingState,
        mode: 'barge',
      });

      broadcast('AGENT_CALL_STATE', {
        event: 'supervisor_mode_changed',
        supervisorUsername,
        agentUsername,
        mode: 'barge',
      });

      return res.json({
        success: true,
        mode: 'barge',
        agentUsername,
        upgraded: true,
      });
    }

    // New barge — check if someone else is already on this call
    if (!existingState || existingState.agentUsername !== agentUsername) {
      const existingSupervisor = getAgentSupervisor(agentUsername);
      if (existingSupervisor) {
        return res.status(409).json({ error: `Supervisor ${existingSupervisor.supervisorUsername} is already ${existingSupervisor.mode} on this agent's call.` });
      }
    }

    if (existingState && existingState.agentUsername !== agentUsername) {
      return res.status(409).json({ error: `Already ${existingState.mode} on agent ${existingState.agentUsername}. Leave that call first.` });
    }

    const callLegs = await findAgentCallLegs(agentUsername);
    if (!callLegs) {
      return res.status(404).json({ error: 'Agent has no active call' });
    }

    const { pstnCCID, voiceRecord, direction } = callLegs;
    const telnyx = await getOrgTelnyxClient();
    const supervisor = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });

    if (!supervisor?.appConnectionId) {
      return res.status(400).json({ error: 'Supervisor does not have a Voice App connection configured' });
    }

    const fromNumber = await getFromNumber(voiceRecord);
    const webhookBase = await getWebhookBaseUrl();
    const supervisorWebhookUrl = `${webhookBase}/api/voice/supervisor-monitor?supervisor=${encodeURIComponent(supervisorUsername)}&agent=${encodeURIComponent(agentUsername)}&mode=barge`;

    // Full barge: dial supervisor and link to PSTN leg (3-way call)
    const dialResponse = await telnyx.calls.dial({
      connection_id: supervisor.appConnectionId,
      to: `sip:${supervisor.sipUsername}@sip.telnyx.com`,
      from: fromNumber,
      link_to: pstnCCID,
      supervise_call_control_id: pstnCCID,
      supervisor_role: 'barge',
      webhook_url: supervisorWebhookUrl,
    });

    const supervisorCCID = dialResponse?.data?.call_control_id;
    console.log(`[barge] Supervisor ${supervisorUsername} barged in on ${agentUsername}, CCID: ${supervisorCCID}`);

    // Store conference_id on voice record
    await Voice.update(
      { conference_id: supervisorCCID },
      { where: { [Op.or]: [{ queue_uuid: pstnCCID }, { bridge_uuid: pstnCCID }] } }
    ).catch(() => {});

    setSupervisorState(supervisorUsername, {
      agentUsername,
      mode: 'barge',
      callControlId: supervisorCCID,
      conferenceId: supervisorCCID,
    });

    broadcast('AGENT_CALL_STATE', {
      event: 'supervisor_joined',
      supervisorUsername,
      agentUsername,
      mode: 'barge',
    });

    res.json({
      success: true,
      mode: 'barge',
      agentUsername,
      supervisorCCID,
    });
  } catch (err) {
    console.error('[barge] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /live/leave — Supervisor leaves the call
router.post('/live/leave', async (req, res) => {
  const supervisorUsername = req.user.username;

  try {
    const state = getSupervisorState(supervisorUsername);
    if (!state) {
      return res.status(404).json({ error: 'Not currently monitoring any call' });
    }

    const telnyx = await getOrgTelnyxClient();

    // Hang up the supervisor's call leg
    if (state.callControlId) {
      try {
        await telnyx.calls.actions.hangup(state.callControlId);
        console.log(`[leave] Hung up supervisor leg ${state.callControlId}`);
      } catch (err) {
        if (!err.message?.includes('90018')) {
          console.error(`[leave] Error hanging up supervisor leg: ${err.message}`);
        }
      }
    }

    // If using conference for whisper, clean up conference_id on voice record
    if (state.conferenceId && state.mode === 'whisper') {
      // Clear the conference_id from voice records so agent hangup works correctly
      const voiceRecords = await Voice.findAll({
        where: { conference_id: state.conferenceId },
      });
      for (const vr of voiceRecords) {
        await Voice.update(
          { conference_id: null },
          { where: { uuid: vr.uuid } }
        ).catch(() => {});
      }
    }

    const agentUsername = state.agentUsername;
    const mode = state.mode;
    clearSupervisorState(supervisorUsername);

    broadcast('AGENT_CALL_STATE', {
      event: 'supervisor_left',
      supervisorUsername,
      agentUsername,
      mode,
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[leave] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /live/supervisor-state — Get the current supervisor's state
router.get('/live/supervisor-state', async (req, res) => {
  const supervisorUsername = req.user.username;
  const state = getSupervisorState(supervisorUsername);
  res.json(state || null);
});

// GET /live/supervisors — Get all active supervisors
router.get('/live/supervisors', async (req, res) => {
  const supervisors = getAllSupervisorStates();
  res.json({ supervisors });
});

// ===================== AGENT METRICS (Task 16) =====================

router.get('/metrics/agents', async (req, res) => {
  try {
    const agents = await User.findAll({
      attributes: { exclude: ['password', 'sipPassword', 'avatar'] },
    });

    const statusCounts = {
      online: 0, busy: 0, away: 0, offline: 0, break: 0, dnd: 0,
    };

    const agentDetails = agents.map(agent => {
      statusCounts[agent.status] = (statusCounts[agent.status] || 0) + 1;
      return {
        id: agent.id,
        username: agent.username,
        firstName: agent.firstName,
        lastName: agent.lastName,
        status: agent.status,
        role: agent.role,
        assignedQueue: agent.assignedQueue,
        routingPriority: agent.routingPriority,
      };
    });

    res.json({
      statusCounts,
      totalAgents: agents.length,
      agents: agentDetails,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== CALL REPORTS (Task 17) =====================

router.get('/reports/calls', async (req, res) => {
  try {
    const { startDate, endDate, agentUsername, queueName } = req.query;
    const where = {};

    if (startDate) where.startedAt = { [Op.gte]: new Date(startDate) };
    if (endDate) where.startedAt = { ...where.startedAt, [Op.lte]: new Date(endDate) };
    if (agentUsername) where.agentUsername = agentUsername;
    if (queueName) where.queueName = queueName;

    const totalCalls = await CallRecord.count({ where });

    const avgDuration = await CallRecord.findOne({
      attributes: [[sequelize.fn('AVG', sequelize.col('durationSeconds')), 'avgDuration']],
      where: { ...where, status: 'completed' },
      raw: true,
    });

    const avgWaitTime = await CallRecord.findOne({
      attributes: [[sequelize.fn('AVG', sequelize.col('waitTimeSeconds')), 'avgWaitTime']],
      where,
      raw: true,
    });

    const callsByAgent = await CallRecord.findAll({
      attributes: ['agentUsername', [sequelize.fn('COUNT', sequelize.col('id')), 'callCount']],
      where,
      group: ['agentUsername'],
      raw: true,
    });

    const callsByStatus = await CallRecord.findAll({
      attributes: ['status', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      where,
      group: ['status'],
      raw: true,
    });

    res.json({
      totalCalls,
      avgDuration: avgDuration?.avgDuration || 0,
      avgWaitTime: avgWaitTime?.avgWaitTime || 0,
      callsByAgent,
      callsByStatus,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== ORGANIZATION SETTINGS =====================

function generateULID() {
  const t = Date.now().toString(36).padStart(10, '0');
  const r = crypto.randomBytes(10).toString('hex').slice(0, 16);
  return (t + r).toUpperCase();
}

router.get('/settings', async (req, res) => {
  try {
    const rows = await Settings.findAll();
    const settings = {};
    for (const row of rows) {
      if (row.key === 'orgTelnyxApiKey' && row.value) {
        settings[row.key] = row.value.slice(0, 8) + '...' + row.value.slice(-4);
      } else {
        settings[row.key] = row.value;
      }
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const { orgTelnyxApiKey, orgTelnyxPublicKey, storageBucketName } = req.body;

    if (orgTelnyxPublicKey !== undefined) {
      await Settings.upsert({ key: 'orgTelnyxPublicKey', value: orgTelnyxPublicKey || null });
    }

    // Save API key if provided
    if (orgTelnyxApiKey) {
      await Settings.upsert({ key: 'orgTelnyxApiKey', value: orgTelnyxApiKey });
      invalidateOrgCache();
    }

    // Save storage bucket name and ensure bucket exists
    if (storageBucketName) {
      const currentApiKey = orgTelnyxApiKey || (await Settings.findByPk('orgTelnyxApiKey'))?.value;
      if (currentApiKey) {
        try {
          const s3 = new S3Client({
            endpoint: 'https://us-central-1.telnyxcloudstorage.com',
            region: 'us-central-1',
            credentials: { accessKeyId: currentApiKey, secretAccessKey: currentApiKey },
            forcePathStyle: true,
            requestChecksumCalculation: 'WHEN_REQUIRED',
            responseChecksumValidation: 'WHEN_REQUIRED',
          });
          await s3.send(new CreateBucketCommand({ Bucket: storageBucketName }));
          console.log(`[Settings] Storage bucket "${storageBucketName}" created`);
        } catch (bucketErr) {
          if (bucketErr.name === 'BucketAlreadyOwnedByYou' || bucketErr.name === 'BucketAlreadyExists') {
            console.log(`[Settings] Storage bucket "${storageBucketName}" already exists`);
          } else {
            console.error('[Settings] Storage bucket setup error:', bucketErr.message);
          }
        }
      }
      await Settings.upsert({ key: 'storageBucketName', value: storageBucketName });
    }

    invalidateOrgCache();

    // Provision connections for any unprovisioned users when API key exists
    const currentApiKey = orgTelnyxApiKey || (await Settings.findByPk('orgTelnyxApiKey'))?.value;
    if (currentApiKey) {
      const { getWebhookBaseUrl } = await import('../src/services/org-telnyx.js');
      const telnyx = new Telnyx({ apiKey: currentApiKey });
      const webhookBase = getWebhookBaseUrl();

      const unprovisionedUsers = await User.findAll({
        where: {
          [Op.or]: [
            { webrtcConnectionId: null },
            { appConnectionId: null },
            { messagingProfileId: null },
            { outboundVoiceProfileId: null },
          ],
          sipUsername: { [Op.ne]: null },
        },
      });

      const { decrypt } = await import('../src/utils/encryption.js');

      for (const user of unprovisionedUsers) {
        const ulid = generateULID();
        const prefix = user.role === 'admin' ? 'admin' : 'agent';
        const ts = Date.now().toString(36);

        // Fix SIP username if needed (must be alphanumeric only)
        if (!user.sipUsername.startsWith('admin') && !user.sipUsername.startsWith('agent')) {
          const newSipUsername = `${prefix}${ulid}`;
          const newSipPassword = generateRandomString(32);
          user.sipUsername = newSipUsername;
          user.sipPassword = encrypt(newSipPassword);
        }

        // Create Outbound Voice Profile (all destinations)
        if (!user.outboundVoiceProfileId) {
          try {
            const ovp = await telnyx.outboundVoiceProfiles.create({
              name: `${prefix}_OVP_${ts}_${user.sipUsername}`,
              enabled: true,
              whitelisted_destinations: ['US', 'CA', 'GB', 'AU', 'DE', 'FR', 'ES', 'IT', 'NL', 'BR', 'MX', 'IN', 'JP', 'KR', 'SG', 'HK', 'NZ', 'IE', 'SE', 'NO', 'DK', 'FI', 'PL', 'AT', 'CH', 'BE', 'PT', 'CZ', 'IL', 'ZA'],
            });
            user.outboundVoiceProfileId = ovp.data?.id;
            console.log(`[Settings] Created OVP for ${user.username}: ${user.outboundVoiceProfileId}`);
          } catch (err) {
            console.error(`[Settings] OVP failed for ${user.username}:`, err.raw?.errors?.[0]?.detail || err.message);
          }
        }

        // Create Voice API Application + link OVP
        if (!user.appConnectionId) {
          try {
            const app = await telnyx.callControlApplications.create({
              application_name: `${prefix}_VoiceApp_${ts}_${user.sipUsername}`,
              webhook_event_url: `${webhookBase}/api/voice/webhook`,
              active: true,
            });
            user.appConnectionId = app.data?.id;
            if (user.outboundVoiceProfileId && user.appConnectionId) {
              await telnyx.callControlApplications.update(user.appConnectionId, {
                outbound: { outbound_voice_profile_id: user.outboundVoiceProfileId },
              });
            }
            console.log(`[Settings] Created Voice App for ${user.username}: ${user.appConnectionId} (OVP: ${user.outboundVoiceProfileId})`);
          } catch (err) {
            console.error(`[Settings] Voice App failed for ${user.username}:`, err.raw?.errors?.[0]?.detail || err.message);
          }
        }

        // Create SIP Credential Connection
        if (!user.webrtcConnectionId) {
          try {
            const plainSipPassword = decrypt(user.sipPassword);
            const connBody = {
              connection_name: `${prefix}_SIPConn_${ts}_${user.sipUsername}`,
              user_name: user.sipUsername,
              password: plainSipPassword,
              webhook_event_url: `${webhookBase}/api/voice/outbound-webrtc`,
              sip_uri_calling_preference: 'internal',
              outbound: { call_parking_enabled: true },
            };
            if (user.outboundVoiceProfileId) connBody.outbound.outbound_voice_profile_id = user.outboundVoiceProfileId;
            const conn = await telnyx.credentialConnections.create(connBody);
            user.webrtcConnectionId = conn.data?.id;
            console.log(`[Settings] Created SIP Connection for ${user.username}: ${user.webrtcConnectionId}`);
          } catch (err) {
            console.error(`[Settings] SIP Connection failed for ${user.username}:`, err.raw?.errors?.[0]?.detail || err.message);
          }
        }

        // Create Messaging Profile (all destinations, with webhook)
        if (!user.messagingProfileId) {
          try {
            const mp = await telnyx.messagingProfiles.create({
              name: `${prefix}_MsgProfile_${ts}_${user.sipUsername}`,
              enabled: true,
              whitelisted_destinations: ['*'],
              webhook_url: `${webhookBase}/api/conversations/webhook`,
            });
            user.messagingProfileId = mp.data?.id;
            console.log(`[Settings] Created Messaging Profile for ${user.username}: ${user.messagingProfileId}`);
          } catch (err) {
            console.error(`[Settings] Messaging Profile failed for ${user.username}:`, err.raw?.errors?.[0]?.detail || err.message);
          }
        } else {
          // Ensure existing messaging profile has the webhook URL set
          try {
            await telnyx.messagingProfiles.update(user.messagingProfileId, {
              webhook_url: `${webhookBase}/api/conversations/webhook`,
              whitelisted_destinations: ['*'],
            });
            console.log(`[Settings] Updated webhook on Messaging Profile for ${user.username}`);
          } catch (err) {
            console.error(`[Settings] Messaging Profile webhook update failed for ${user.username}:`, err.raw?.errors?.[0]?.detail || err.message);
          }
        }

        await user.save();
      }

      // Also update webhook URL on all existing messaging profiles
      const allUsersWithMsgProfile = await User.findAll({
        where: { messagingProfileId: { [Op.ne]: null } },
      });
      for (const u of allUsersWithMsgProfile) {
        // Skip users we just provisioned (already updated above)
        if (unprovisionedUsers.some((up) => up.id === u.id)) continue;
        try {
          await telnyx.messagingProfiles.update(u.messagingProfileId, {
            webhook_url: `${webhookBase}/api/conversations/webhook`,
            whitelisted_destinations: ['*'],
          });
        } catch (err) {
          // Ignore errors for profiles that may no longer exist
        }
      }

      const provisionedCount = unprovisionedUsers.length;
      return res.json({
        message: provisionedCount > 0
          ? `Settings saved. Provisioned ${provisionedCount} user(s).`
          : 'Settings saved.',
      });
    }

    res.json({ message: 'Settings updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
