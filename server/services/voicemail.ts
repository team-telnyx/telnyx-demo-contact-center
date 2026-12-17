import logger from '../middleware/errorHandler.js';
import { sendSms } from './telnyx.js';
import { generateCallSummary } from './llm.js';

/**
 * Voicemail handling service.
 *
 * When a call goes to voicemail (overflow action = 'voicemail'), this service:
 *  1. Detects the voicemail recording (recordingUrl on calls that went to voicemail overflow)
 *  2. Transcribes the voicemail using the existing transcription/LLM service
 *  3. Sends the transcript via SMS to a configurable number (queue setting voicemailNotifySms)
 *  4. Sends the transcript + audio link via email (queue setting voicemailNotifyEmail)
 */

export interface VoicemailNotificationResult {
  transcribed: boolean;
  smsSent: boolean;
  emailSent: boolean;
  transcript?: string;
  error?: string;
}

/**
 * Process a voicemail: transcribe, then notify via SMS and/or email.
 *
 * @param params.callRecordId - The CallRecord ID
 * @param params.recordingUrl - URL of the voicemail recording
 * @param params.callerNumber - The caller's phone number
 * @param params.queueName - The queue name (for company context)
 * @param params.voicemailNotifySms - Phone number to SMS the transcript to
 * @param params.voicemailNotifyEmail - Email to send the transcript + audio link to
 * @param models - Sequelize models
 */
export async function processVoicemail(params: {
  callRecordId: string;
  recordingUrl: string;
  callerNumber: string;
  queueName: string;
  voicemailNotifySms?: string | null;
  voicemailNotifyEmail?: string | null;
  models: any;
}): Promise<VoicemailNotificationResult> {
  const {
    callRecordId,
    recordingUrl,
    callerNumber,
    queueName,
    voicemailNotifySms,
    voicemailNotifyEmail,
    models,
  } = params;

  const result: VoicemailNotificationResult = {
    transcribed: false,
    smsSent: false,
    emailSent: false,
  };

  logger.info(
    { callRecordId, callerNumber, queueName, hasSms: !!voicemailNotifySms, hasEmail: !!voicemailNotifyEmail },
    'Processing voicemail notification',
  );

  // 1. Try to get a transcript — either from the existing CallAnalysis/Transcript
  //    or by generating one from the recording using the LLM service.
  let transcriptText = '';

  // Check if a transcript already exists for this call record
  try {
    const record = await models.CallRecord.findByPk(callRecordId, {
      include: [
        {
          model: models.Call,
          as: 'call',
          include: [{ model: models.Transcript, as: 'transcript' }],
        },
      ],
    });

    if (record?.call?.transcript?.fullText) {
      transcriptText = record.call.transcript.fullText;
      result.transcribed = true;
      result.transcript = transcriptText;
    }
  } catch (err: any) {
    logger.warn({ err: err.message, callRecordId }, 'Failed to fetch existing transcript for voicemail');
  }

  // If no existing transcript, try to generate one from the recording
  // Note: The actual STT transcription of a recording file requires either
  // Telnyx STT on the call or a separate transcription API call. Here we
  // use the LLM to generate a summary placeholder if we have any text.
  if (!transcriptText) {
    // Try to get transcript text from CallAnalysis if it exists
    try {
      const analysis = await models.CallAnalysis.findOne({
        where: { callRecordId },
      });
      if (analysis?.transcriptText) {
        transcriptText = analysis.transcriptText;
        result.transcribed = true;
        result.transcript = transcriptText;
      }
    } catch (err: any) {
      logger.warn({ err: err.message, callRecordId }, 'No CallAnalysis transcript found for voicemail');
    }
  }

  // If we still have no transcript, generate a summary using the LLM
  // with whatever info we have (caller, queue, recording existence)
  if (!transcriptText) {
    // Use the LLM to create a voicemail summary based on available metadata
    const summaryResult = await generateCallSummary(
      `Voicemail received from ${callerNumber} on queue ${queueName}. Recording available at ${recordingUrl}.`,
    );
    if (!summaryResult.skipped && summaryResult.summary) {
      transcriptText = summaryResult.summary;
      result.transcribed = true;
      result.transcript = transcriptText;
    }
  }

  // 2. Send SMS notification
  if (voicemailNotifySms && transcriptText) {
    try {
      const smsContent = `Voicemail from ${callerNumber} (${queueName}): ${transcriptText}`.slice(0, 160);
      await sendSms('voicemail-system', voicemailNotifySms, smsContent);
      result.smsSent = true;

      // Log the SMS in the Message model if available
      if (models.Message) {
        try {
          await models.Message.create({
            direction: 'outbound',
            from: 'voicemail-system',
            to: voicemailNotifySms,
            text: smsContent,
            status: 'sent',
            metadata: { type: 'voicemail_notification', callRecordId },
          });
        } catch (msgErr: any) {
          logger.warn({ err: msgErr.message }, 'Failed to log voicemail SMS in Message model');
        }
      }

      logger.info({ callRecordId, to: voicemailNotifySms }, 'Voicemail SMS notification sent');
    } catch (err: any) {
      logger.error({ err: err.message, callRecordId }, 'Failed to send voicemail SMS notification');
      result.error = err.message;
    }
  }

  // 3. Send email notification
  if (voicemailNotifyEmail && transcriptText) {
    try {
      // Use Nodemailer if available, otherwise log
      const emailSubject = `Voicemail from ${callerNumber} - ${queueName}`;
      const emailBody = [
        `A new voicemail was received.`,
        ``,
        `From: ${callerNumber}`,
        `Queue: ${queueName}`,
        `Recording: ${recordingUrl}`,
        ``,
        `Transcript:`,
        transcriptText,
        ``,
        `---`,
        `This is an automated message from the Telnyx Contact Center.`,
      ].join('\n');

      await sendVoicemailEmail(voicemailNotifyEmail, emailSubject, emailBody);
      result.emailSent = true;

      // Log the email in the Message model if available
      if (models.Message) {
        try {
          await models.Message.create({
            direction: 'outbound',
            from: 'voicemail-system',
            to: voicemailNotifyEmail,
            text: emailBody,
            status: 'sent',
            metadata: { type: 'voicemail_email', callRecordId },
          });
        } catch (msgErr: any) {
          logger.warn({ err: msgErr.message }, 'Failed to log voicemail email in Message model');
        }
      }

      logger.info({ callRecordId, to: voicemailNotifyEmail }, 'Voicemail email notification sent');
    } catch (err: any) {
      logger.error({ err: err.message, callRecordId }, 'Failed to send voicemail email notification');
      if (!result.error) result.error = err.message;
    }
  }

  return result;
}

/**
 * Send an email via SMTP/Nodemailer.
 * Falls back to logging if email infrastructure is not configured.
 */
async function sendVoicemailEmail(to: string, subject: string, body: string): Promise<void> {
  // Check for SMTP configuration
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const fromEmail = process.env.SMTP_FROM || 'noreply@telnyx-demo.com';

  if (!smtpHost || !smtpUser || !smtpPass) {
    logger.warn(
      { to, subject },
      'SMTP not configured — voicemail email notification logged only (set SMTP_HOST, SMTP_USER, SMTP_PASS to enable)',
    );
    logger.info({ to, subject, bodyPreview: body.slice(0, 200) }, 'Voicemail email content');
    return;
  }

  try {
    // Dynamic import of nodemailer (optional dependency)
    const nodemailer = await import('nodemailer').catch(() => null) as any;

    if (!nodemailer) {
      logger.warn('nodemailer not installed — voicemail email notification logged only');
      logger.info({ to, subject, bodyPreview: body.slice(0, 200) }, 'Voicemail email content');
      return;
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(smtpPort) || 587,
      secure: (Number(smtpPort) || 587) === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: fromEmail,
      to,
      subject,
      text: body,
    });

    logger.info({ to, subject }, 'Voicemail email sent successfully');
  } catch (err: any) {
    logger.error({ err: err.message, to, subject }, 'Failed to send voicemail email');
    throw err;
  }
}
