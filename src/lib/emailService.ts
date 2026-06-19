/**
 * emailService.ts
 *
 * Centralised email delivery for GDU Portal staff actions.
 * Uses Resend API (VITE_EMAIL_API_KEY + VITE_EMAIL_API_URL).
 * Every function returns { sent: boolean; error?: string } so
 * callers can surface accurate success/failure to the user.
 */

const FROM_ADDRESS = 'no-reply@gdu.gov.ng';
const FROM_NAME = 'GDU Portal';

function getApiConfig(): { apiUrl: string; apiKey: string | undefined } {
  const apiUrl =
    (typeof process !== 'undefined' && process.env?.VITE_EMAIL_API_URL) ||
    (import.meta.env?.VITE_EMAIL_API_URL as string) ||
    'https://api.resend.com/emails';
  const apiKey =
    (typeof process !== 'undefined' && process.env?.VITE_EMAIL_API_KEY) ||
    (import.meta.env?.VITE_EMAIL_API_KEY as string | undefined);
  return { apiUrl, apiKey };
}

async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { apiUrl, apiKey } = getApiConfig();

  if (!apiKey) {
    const msg = 'Email API key (VITE_EMAIL_API_KEY) is not configured.';
    console.warn('[emailService]', msg);
    return { sent: false, error: msg };
  }

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${FROM_ADDRESS}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      console.error('[emailService] Resend API error:', res.status, errText);
      return {
        sent: false,
        error: `Email provider returned ${res.status}. ${errText}`,
      };
    }

    const body = await res.json().catch(() => ({}));
    console.info('[emailService] Email sent OK. ID:', (body as any)?.id ?? '—', '→', params.to);
    return { sent: true };
  } catch (e: any) {
    console.error('[emailService] Network/fetch error:', e);
    return { sent: false, error: e?.message ?? 'Network error sending email.' };
  }
}

// ─── Email templates ────────────────────────────────────────────────────────

function baseLayout(title: string, body: string): string {
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <style>
      body { margin:0; padding:0; background:#f4f6fb; font-family:Arial,Helvetica,sans-serif; font-size:14px; color:#333; }
      .wrap { max-width:600px; margin:32px auto; background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 2px 16px rgba(0,0,0,.08); }
      .header { background:linear-gradient(135deg,#1e3a8a 0%,#1e40af 100%); padding:28px 32px; color:#fff; }
      .header h1 { margin:0; font-size:22px; font-weight:700; letter-spacing:.5px; }
      .header p  { margin:6px 0 0; font-size:13px; opacity:.85; }
      .body { padding:28px 32px; }
      .body p  { margin:0 0 14px; line-height:1.6; }
      .info-box { background:#f0f4ff; border-left:4px solid #1e40af; border-radius:6px; padding:16px 20px; margin:20px 0; }
      .info-box table { width:100%; border-collapse:collapse; }
      .info-box td { padding:5px 0; vertical-align:top; }
      .info-box td:first-child { font-weight:600; width:180px; color:#1e40af; }
      .btn { display:inline-block; background:linear-gradient(135deg,#1e3a8a,#2563eb); color:#fff; text-decoration:none;
             padding:12px 28px; border-radius:8px; font-weight:600; font-size:14px; margin:8px 0; }
      .warning { background:#fff7ed; border-left:4px solid #f97316; border-radius:6px; padding:12px 16px; margin:16px 0; font-size:13px; }
      .footer { background:#f0f4ff; padding:16px 32px; font-size:12px; color:#666; text-align:center; }
    </style>
  </head>
  <body>
  <div class="wrap">
    <div class="header">
      <h1>Kogi State GDU Portal</h1>
      <p>Official staff communication — ${new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}</p>
    </div>
    <div class="body">${body}</div>
    <div class="footer">This is an automated message from the Kogi State Government Digital Unit (GDU) Portal.<br/>Please do not reply to this email.</div>
  </div>
  </body>
  </html>`;
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Legacy invitation email (registration / OTP invite) */
export async function sendInvitationEmail(params: {
  staffId: string;
  email: string;
  otp: string;
  fullName: string;
  role: string;
  department: string;
}): Promise<void> {
  const { staffId, email, otp, fullName, role, department } = params;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gdu.gov.ng';
  const verificationLink = `${origin}/invite?staffId=${staffId}`;
  const loginLink = `${origin}/`;

  const html = baseLayout('Welcome to GDU Portal', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>Welcome to the <strong>Kogi State GDU Portal</strong>. Your staff account has been created.</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>Role</td><td>${role}</td></tr>
        <tr><td>Department</td><td>${department}</td></tr>
        <tr><td>Default Password</td><td>GDU@123</td></tr>
        <tr><td>One-Time Password</td><td><strong>${otp}</strong></td></tr>
      </table>
    </div>
    <p>Please click the button below, enter your OTP, and set a new password:</p>
    <p><a class="btn" href="${verificationLink}">Verify Your Account</a></p>
    <p>After verification, log in at: <a href="${loginLink}">${loginLink}</a></p>
    <div class="warning">⚠️ This OTP expires in <strong>10 minutes</strong>. Do not share it with anyone.</div>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);

  const { sent, error } = await sendEmail({ to: email, subject: 'Your GDU Portal Invitation', html });
  if (!sent) {
    console.error('[sendInvitationEmail] failed:', error);
  }
}

/** Reset password — notifies staff that a reset link was sent */
export async function sendPasswordResetEmail(params: {
  email: string;
  fullName: string;
  staffId: string;
  resetLink: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { email, fullName, staffId, resetLink } = params;
  const html = baseLayout('Password Reset Request', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>A password reset has been requested for your GDU Portal account.</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>Requested at</td><td>${new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}</td></tr>
      </table>
    </div>
    <p>Click the button below to set a new password:</p>
    <p><a class="btn" href="${resetLink}">Reset My Password</a></p>
    <div class="warning">⚠️ This link expires in <strong>10 minutes</strong>. If you did not request this, please contact your administrator immediately.</div>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);
  return sendEmail({ to: email, subject: 'GDU Portal — Password Reset Request', html });
}

/** Notify staff that password has been changed directly */
export async function sendPasswordChangedNotificationEmail(params: {
  email: string;
  fullName: string;
  staffId: string;
  newPassword?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { email, fullName, staffId, newPassword } = params;
  const html = baseLayout('Password Changed', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>Your GDU Portal account password has been updated by an administrator.</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>Updated at</td><td>${new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}</td></tr>
        ${newPassword ? `<tr><td>New Password</td><td><strong>${newPassword}</strong></td></tr>` : ''}
      </table>
    </div>
    <p>If you did not request or approve this change, please contact support immediately.</p>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);
  return sendEmail({ to: email, subject: 'GDU Portal — Password Changed Notification', html });
}


/** Reset to default — informs staff of their new default password */
export async function sendDefaultPasswordEmail(params: {
  email: string;
  fullName: string;
  staffId: string;
  defaultPassword: string;
  portalUrl: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { email, fullName, staffId, defaultPassword, portalUrl } = params;
  const html = baseLayout('Password Reset to Default', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>Your GDU Portal password has been <strong>reset to the default</strong> by an administrator.</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>Login Email</td><td>${email}</td></tr>
        <tr><td>New Password</td><td><strong>${defaultPassword}</strong></td></tr>
        <tr><td>Portal URL</td><td><a href="${portalUrl}">${portalUrl}</a></td></tr>
        <tr><td>Reset at</td><td>${new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}</td></tr>
      </table>
    </div>
    <div class="warning">⚠️ Please log in immediately and change your password for security.</div>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);
  return sendEmail({ to: email, subject: 'GDU Portal — Password Reset to Default', html });
}

/** OTP email — sends a new OTP to staff */
export async function sendOtpEmail(params: {
  email: string;
  fullName: string;
  staffId: string;
  otp: string;
  action?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { email, fullName, staffId, otp, action = 'verification' } = params;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gdu.gov.ng';
  const verifyLink = `${origin}/invite?staffId=${staffId}`;

  const html = baseLayout('Your GDU Portal OTP', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>Here is your one-time password (OTP) for <strong>${action}</strong> on the GDU Portal:</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>OTP</td><td style="font-size:22px;font-weight:700;letter-spacing:6px;color:#1e40af">${otp}</td></tr>
        <tr><td>Expires</td><td>10 minutes from now</td></tr>
      </table>
    </div>
    <p>Visit the portal to complete verification:</p>
    <p><a class="btn" href="${verifyLink}">Open Portal</a></p>
    <div class="warning">⚠️ Never share this OTP with anyone, including administrators.</div>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);
  return sendEmail({ to: email, subject: 'GDU Portal — Your OTP Code', html });
}

/** Login details — sent to staff after account creation or on request */
export async function sendLoginDetailsEmailTemplate(params: {
  email: string;
  fullName: string;
  staffId: string;
  portalUrl: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { email, fullName, staffId, portalUrl } = params;
  const html = baseLayout('Your GDU Portal Login Details', `
    <p>Dear <strong>${fullName}</strong>,</p>
    <p>Here are your GDU Portal login details:</p>
    <div class="info-box">
      <table>
        <tr><td>Staff ID</td><td>${staffId}</td></tr>
        <tr><td>Login Email</td><td>${email}</td></tr>
        <tr><td>Portal URL</td><td><a href="${portalUrl}">${portalUrl}</a></td></tr>
        <tr><td>Default Password</td><td>GDU@123 <em style="font-size:12px;color:#666">(if password was not changed)</em></td></tr>
      </table>
    </div>
    <p>To log in, visit the portal URL above and use your login email and password.</p>
    <p>If you have forgotten your password, click <a href="${portalUrl}/invite">Reset Password</a>.</p>
    <div class="warning">⚠️ If you did not request this email, please contact your administrator.</div>
    <p>Best regards,<br/><strong>GDU Admin Team</strong></p>
  `);
  return sendEmail({ to: email, subject: 'GDU Portal — Your Login Details', html });
}

/** Password reset link email */
export async function sendPasswordResetLinkEmail(params: {
  email: string;
  fullName: string;
  staffId: string;
}): Promise<{ sent: boolean; error?: string }> {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gdu.gov.ng';
  const resetLink = `${origin}/invite?staffId=${params.staffId}`;
  return sendPasswordResetEmail({
    email: params.email,
    fullName: params.fullName,
    staffId: params.staffId,
    resetLink,
  });
}
