const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const baseTemplate = (title, preheader, body) => `
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting"><title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f2f5f7;font-family:Arial,Helvetica,sans-serif;color:#152334;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f2f5f7;padding:34px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border:1px solid #e5ebef;border-radius:18px;overflow:hidden;box-shadow:0 14px 40px rgba(15,35,54,.08);">
        <tr><td style="padding:26px 34px;background:#0c1b2b;border-bottom:4px solid #10a77b;">
          <div style="font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#6ee7b7;">EXPRO GROUP</div>
          <h1 style="margin:10px 0 0;font-size:24px;line-height:1.25;color:#fff;">${escapeHtml(title)}</h1>
        </td></tr>
        <tr><td style="padding:34px;color:#354659;font-size:15px;line-height:1.75;">${body}</td></tr>
        <tr><td style="padding:20px 34px;background:#f8fafb;border-top:1px solid #e8eef1;color:#718092;font-size:12px;line-height:1.6;">
          This is an automated message from Expro Group. If you did not request this, you can safely ignore it.<br>
          &copy; ${new Date().getFullYear()} Expro Group. All rights reserved.
        </td></tr>
      </table>
      <div style="padding:16px 8px;color:#8491a0;font-size:11px;">Secure account services · Expro Group</div>
    </td></tr>
  </table>
</body>
</html>`;

const primaryButton = (href, label) => `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:28px auto;"><tr><td align="center" bgcolor="#07845f" style="border-radius:10px;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:15px 28px;color:#fff;text-decoration:none;font-size:15px;font-weight:700;border-radius:10px;">${escapeHtml(label)}</a></td></tr></table>`;

export const templates = {
  otp: (otp, purpose = 'verification') => {
    const login = purpose === 'login';
    const title = login ? 'Confirm your sign-in' : 'Your verification code';
    return baseTemplate(
      title,
      'Your secure Expro Group verification code is ready.',
      `<p>Hello,</p><p>${login ? 'Use this one-time code to finish signing in to your Expro Group admin account.' : 'Use this one-time code to verify your request.'}</p>
       <div style="margin:26px 0;padding:20px;text-align:center;background:#f1f8f5;border:1px solid #d7eee4;border-radius:14px;">
         <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#547366;">ONE-TIME CODE</div>
         <div style="margin-top:8px;font-size:36px;font-weight:800;letter-spacing:9px;color:#0c1b2b;">${escapeHtml(otp)}</div>
       </div>
       <p>This code expires in <strong>5 minutes</strong> and can be used once. Expro staff will never ask you to share it.</p>`
    );
  },

  passwordResetLink: ({ fullName, resetUrl }) => baseTemplate(
    'Reset your password',
    'Use the secure link to choose a new Expro Group password.',
    `<p>Hello <strong>${escapeHtml(fullName || 'there')}</strong>,</p>
     <p>We received a request to reset the password for your Expro Group admin account. Use the button below to choose a new password.</p>
     ${primaryButton(resetUrl, 'Create a new password')}
     <p style="margin-top:20px;color:#657589;font-size:13px;">This secure link expires in <strong>30 minutes</strong> and can be used once. If you did not request a reset, ignore this email; your current password will remain unchanged.</p>
     <p style="margin-top:20px;font-size:12px;color:#748294;word-break:break-all;">If the button does not work, copy this link into your browser:<br>${escapeHtml(resetUrl)}</p>`
  ),

  passwordResetSuccess: ({ fullName }) => baseTemplate(
    'Your password was changed',
    'Password reset completed for your Expro Group account.',
    `<p>Hello <strong>${escapeHtml(fullName || 'there')}</strong>,</p>
     <p>Your Expro Group admin password has been changed successfully. All existing sign-in sessions have been signed out.</p>
     <p>If you did not make this change, contact your super administrator immediately.</p>`
  ),

  contactForm: ({ name, email, subject, message, date }) => baseTemplate(
    'New contact form message',
    'A visitor has sent a new message to Expro Group.',
    `<p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
     <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
     <p><strong>Date:</strong> ${escapeHtml(date)}</p>
     <hr style="border:0;border-top:1px solid #e5ebef;margin:22px 0;">
     <p style="white-space:pre-wrap;">${escapeHtml(message)}</p>`
  ),

  adminInvitation: ({ fullName, username, tempPassword, loginUrl }) => baseTemplate(
    'Your admin account is ready',
    'You have been invited to Expro Group Administration.',
    `<p>Hello <strong>${escapeHtml(fullName)}</strong>,</p>
     <p>You have been invited to the Expro Group Admin Panel. Sign in with your username and temporary password, then change your password immediately.</p>
     <div style="padding:18px;background:#f4f7f8;border:1px solid #e4eaed;border-radius:12px;">
       <p style="margin:4px 0;"><strong>Username:</strong> ${escapeHtml(username)}</p>
       <p style="margin:4px 0;"><strong>Temporary password:</strong> <code>${escapeHtml(tempPassword)}</code></p>
     </div>
     ${primaryButton(loginUrl, 'Open admin sign-in')}`
  ),

  welcome: ({ fullName }) => baseTemplate(
    'Welcome to Expro Group',
    'Your Expro Group admin account is ready.',
    `<p>Hello <strong>${escapeHtml(fullName)}</strong>,</p><p>Your Expro Group admin account has been created successfully. Welcome to the management team.</p>`
  ),

  emailTest: () => baseTemplate(
    'Email delivery is connected',
    'Your Expro Group Resend integration is working.',
    `<div style="padding:20px;text-align:center;background:#effaf5;border:1px solid #cdeedd;border-radius:12px;color:#087653;font-size:18px;font-weight:700;">Resend API connected successfully</div>
     <p style="margin-top:20px;">This test confirms that Expro Group can deliver email through your configured Resend account.</p>`
  ),

  contactConfirmation: ({ name, subject }) => baseTemplate(
    'We received your message',
    'Expro Group has received your inquiry.',
    `<p>Hi <strong>${escapeHtml(name)}</strong>,</p>
     <p>Thank you for contacting Expro Group. Our team has received your message regarding <strong>${escapeHtml(subject)}</strong> and will review it shortly.</p>
     <p style="color:#657589;font-size:13px;">This is an automated confirmation. Please do not reply to this email.</p>`
  ),
};

export default templates;
