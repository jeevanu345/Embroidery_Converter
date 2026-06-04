import nodemailer from 'nodemailer';
import { config } from '@/config';
import { logger } from '@/utils/logger';

/** Escape HTML entities to prevent XSS in email templates. */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  if (!config.smtp.user || !config.smtp.pass) {
    logger.warn({ to: options.to, subject: options.subject }, 'SMTP not configured — skipping email');
    return;
  }

  try {
    await transporter.sendMail({
      from: config.smtp.from,
      ...options,
    });
    logger.info({ to: options.to, subject: options.subject }, 'Email sent');
  } catch (err) {
    logger.error({ err, to: options.to }, 'Failed to send email');
    throw err;
  }
}

export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  const safeName = escapeHtml(name);
  await sendEmail({
    to,
    subject: 'Welcome to Embroidery AI!',
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h1 style="color: #f59e0b;">Welcome to Embroidery AI, ${safeName}!</h1>
        <p>Your account has been created. You can now upload designs and convert them to machine-ready DST embroidery files.</p>
        <p>Get started by visiting your <a href="https://embroidery.ai/digitize">dashboard</a>.</p>
      </div>
    `,
  });
}

export async function sendJobCompleteEmail(
  to: string,
  name: string,
  designName: string,
  jobId: string
): Promise<void> {
  const safeName = escapeHtml(name);
  const safeDesignName = escapeHtml(designName);
  const safeJobId = encodeURIComponent(jobId);
  await sendEmail({
    to,
    subject: 'Your embroidery design is ready!',
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h1 style="color: #f59e0b;">Design Complete!</h1>
        <p>Hi ${safeName},</p>
        <p>Your design <strong>${safeDesignName}</strong> has been digitized and is ready for download.</p>
        <p><a href="https://embroidery.ai/jobs/${safeJobId}" style="background: #f59e0b; color: black; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">Download DST File</a></p>
      </div>
    `,
  });
}
