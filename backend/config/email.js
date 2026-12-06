const https = require('https');

/**
 * Send email via Brevo Transactional Email HTTP API (port 443 — never blocked).
 * Docs: https://developers.brevo.com/reference/sendtransacemail
 *
 * Spam-prevention best practices applied:
 *  - replyTo header set
 *  - Both htmlContent AND textContent provided (plain-text fallback)
 *  - Proper sender name to build trust
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const senderEmail = process.env.SMTP_SENDER || '2bethel4u@gmail.com';
  const senderName = process.env.SMTP_FROM_NAME || 'LCU FindMe Portal';

  const payload = JSON.stringify({
    sender: {
      name: senderName,
      email: senderEmail
    },
    to: [{ email: to }],
    replyTo: {
      name: senderName,
      email: senderEmail
    },
    subject,
    htmlContent: html,
    textContent: text || html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
    headers: {
      'X-Mailer': 'LCU-FindMe-Portal/1.0',
      'Precedence': 'bulk'
    }
  });

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.brevo.com',
      path: '/v3/smtp/email',
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': process.env.BREVO_API_KEY,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`Brevo API error ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
};

const sendVerificationEmail = async (email, otp) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #2563eb; text-align: center;">LCU FindMe — Verify Your Account</h2>
      <p>Hello,</p>
      <p>Thank you for registering on the LCU Lost and Found Portal. Use the verification OTP code below to complete your registration:</p>
      <div style="text-align: center; margin: 30px 0;">
        <span style="font-size: 2.2rem; font-weight: 800; letter-spacing: 5px; color: #1e293b; background: #f1f5f9; padding: 10px 24px; border-radius: 4px; border: 1px solid #cbd5e1;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 0.85rem;">This code is valid for 15 minutes. If you did not create this account, please ignore this email.</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px;">
      <p style="text-align: center; font-size: 0.8rem; color: #94a3b8;">&copy; 2026 Lead City University Security Unit</p>
    </div>
  `;
  const text = `LCU FindMe — Verify Your Account\n\nHello,\n\nThank you for registering on the LCU Lost and Found Portal.\nYour verification code is: ${otp}\n\nThis code is valid for 15 minutes. If you did not create this account, please ignore this email.\n\n© 2026 Lead City University Security Unit`;

  await sendEmail({ to: email, subject: 'Verify your LCU FindMe Account', html, text });
};

const sendResetEmail = async (email, otp) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #2563eb; text-align: center;">LCU FindMe — Password Reset Request</h2>
      <p>Hello,</p>
      <p>We received a request to reset your password. Use the OTP code below to authorize this password reset:</p>
      <div style="text-align: center; margin: 30px 0;">
        <span style="font-size: 2.2rem; font-weight: 800; letter-spacing: 5px; color: #dc2626; background: #fef2f2; padding: 10px 24px; border-radius: 4px; border: 1px solid #fca5a5;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 0.85rem;">This code is valid for 10 minutes. If you did not request this, please change your security settings immediately.</p>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px;">
      <p style="text-align: center; font-size: 0.8rem; color: #94a3b8;">&copy; 2026 Lead City University Security Unit</p>
    </div>
  `;
  const text = `LCU FindMe — Password Reset Request\n\nHello,\n\nWe received a request to reset your password.\nYour password reset code is: ${otp}\n\nThis code is valid for 10 minutes. If you did not request this, please change your security settings immediately.\n\n© 2026 Lead City University Security Unit`;

  await sendEmail({ to: email, subject: 'Reset your LCU FindMe Password', html, text });
};

const sendWelcomeEmail = async (email, name) => {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px 24px; border: 1.5px solid #0f2b5c; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 15px rgba(0,0,0,0.06);">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 15px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.5rem; letter-spacing: 0.5px;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0 0; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Official Campus Lost &amp; Found Portal (LCU FindMe)</p>
      </div>

      <h2 style="color: #0f2b5c; text-align: center; margin-bottom: 15px; font-size: 1.35rem;">Welcome to LCU FindMe, ${name}! 🎉</h2>
      
      <p style="font-size: 0.95rem; color: #334155; line-height: 1.6;">
        Your student profile has been registered and verified on the official Lead City University item recovery network.
      </p>

      <!-- MANDATORY ACTIVATION NOTICE -->
      <div style="background: linear-gradient(135deg, #fef3c7 0%, #fffbeb 100%); border-left: 5px solid #d97706; border-radius: 8px; padding: 16px 18px; margin: 20px 0;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
          <span style="font-size: 1.1rem;">🔒</span>
          <strong style="color: #92400e; font-size: 0.95rem; text-transform: uppercase; letter-spacing: 0.5px;">Action Required: One-Time Account Activation</strong>
        </div>
        <p style="margin: 0; font-size: 0.9rem; color: #78350f; line-height: 1.55;">
          To safeguard student identities, prevent false claims, and enable certified campus security passes, <strong>you must complete a one-time &#8358;3,000 security clearance fee via Interswitch / Quickteller</strong> before you can make or log item reports.
        </p>
      </div>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <h4 style="margin: 0 0 10px 0; color: #0f2b5c; font-size: 0.92rem;">How to Activate Your Account:</h4>
        <ol style="margin: 0; padding-left: 20px; font-size: 0.88rem; color: #475569; line-height: 1.6;">
          <li>Log in to your dashboard at <a href="https://lcufindme.space" style="color: #1a56db; font-weight: 600;">lcufindme.space</a>.</li>
          <li>Click the <strong>"Pay &#8358;3,000 via Interswitch / Quickteller"</strong> button on your dashboard security gate.</li>
          <li>Complete your transaction using your Debit Card or Bank Transfer.</li>
          <li>Once paid, your account is <strong>permanently unlocked</strong> to log lost items, browse campus listings, and process recovery claims!</li>
        </ol>
      </div>

      <div style="text-align: center; margin: 25px 0;">
        <a href="https://lcufindme.space" style="display: inline-block; padding: 12px 32px; font-weight: 700; font-size: 0.95rem; color: #ffffff; background: #0f2b5c; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 10px rgba(15, 43, 92, 0.25);">Login &amp; Activate Account</a>
      </div>

      <p style="font-size: 0.82rem; color: #64748b; line-height: 1.5; text-align: center;">
        Need assistance with payment or campus security clearance? Contact the Directorate of Campus Security or Student Affairs.
      </p>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0 15px 0;">
      <p style="text-align: center; font-size: 0.78rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University &bull; Directorate of Campus Security &amp; Information Systems
      </p>
    </div>
  `;

  const text = `LEAD CITY UNIVERSITY - LCU FindMe Portal\n\nWelcome to LCU FindMe, ${name}!\n\nYour student account has been successfully registered.\n\nACTION REQUIRED: ONE-TIME ACCOUNT ACTIVATION\nTo safeguard student identities, prevent false claims, and enable certified security passes, you must complete a one-time ₦3,000 security clearance fee via Interswitch / Quickteller before you can make or log reports.\n\nHOW TO ACTIVATE:\n1. Log in to your portal: https://lcufindme.space\n2. Complete the ₦3,000 clearance payment via Interswitch / Quickteller.\n3. Once confirmed, full access to report items and verify claims is permanently unlocked.\n\n© 2026 Lead City University Security Directorate`;

  await sendEmail({ to: email, subject: 'Welcome to LCU FindMe — Action Required: Account Activation', html, text });
};

const sendActivationEmail = async (email, otp, name = 'Student', refCode = '') => {
  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; border: 1.5px solid #d4af37; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 15px rgba(0, 33, 71, 0.08);">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 15px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.6rem; letter-spacing: 0.5px;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 5px 0 0 0; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1.2px;">LCU FindMe Portal • Official Activation Key</p>
      </div>

      <p style="font-size: 1rem; color: #1e293b;">Hello <strong>${name}</strong>,</p>
      <p style="color: #334155; line-height: 1.6; font-size: 0.95rem;">
        Your payment for the <strong>LCU Student Portal Activation Key</strong> has been successfully authorized and recorded.
      </p>

      ${refCode ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 14px; font-size: 0.85rem; color: #475569; margin: 15px 0;">
        <strong>Transaction Reference:</strong> <span style="font-family: monospace; color: #0f2b5c; font-weight: 700;">${refCode}</span>
      </div>` : ''}

      <div style="text-align: center; margin: 25px 0; background: linear-gradient(135deg, rgba(26, 86, 219, 0.06), rgba(212, 175, 55, 0.1)); padding: 20px; border-radius: 10px; border: 1.5px dashed #1a56db;">
        <div style="font-size: 0.82rem; font-weight: 700; color: #1a56db; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">Your 6-Digit Activation Code</div>
        <span style="font-size: 2.5rem; font-weight: 800; letter-spacing: 8px; color: #0f2b5c; font-family: 'Courier New', monospace; display: inline-block;">${otp}</span>
      </div>

      <div style="background: #eff6ff; border-left: 4px solid #1a56db; padding: 12px 16px; border-radius: 4px; margin: 20px 0;">
        <p style="margin: 0; font-size: 0.88rem; color: #1e40af; line-height: 1.5;">
          <strong>Next Step:</strong> Return to your LCU FindMe dashboard and enter this code in the activation OTP card to permanently unlock item reporting, claim processing, and security verification passes.
        </p>
      </div>

      <p style="color: #64748b; font-size: 0.82rem; margin-top: 20px;">
        ⏳ This activation code is valid for <strong>15 minutes</strong>. If you did not request this activation code, please notify the campus Security Office immediately.
      </p>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0 15px 0;">
      <p style="text-align: center; font-size: 0.8rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University • Security & Student Affairs Directorate
      </p>
    </div>
  `;

  const text = `LEAD CITY UNIVERSITY - LCU FindMe Activation Key\n\nHello ${name},\n\nYour one-time portal activation payment was received.\nYour Activation OTP Code is: ${otp}\n${refCode ? `Transaction Reference: ${refCode}\n` : ''}\nValid for 15 minutes. Enter this code on your dashboard to unlock all features.\n\n© 2026 Lead City University Security Directorate`;

  await sendEmail({ to: email, subject: 'Your LCU FindMe Account Activation Key', html, text });
};

const sendOfficialWelcomeEmail = async (email, name = 'Student') => {
  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px 25px; border: 1.5px solid #10b981; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);">
      <div style="text-align: center; margin-bottom: 20px;">
        <div style="font-size: 2.8rem; margin-bottom: 5px;">🎓</div>
        <h2 style="color: #0f2b5c; margin: 0 0 8px 0; font-size: 1.5rem;">Welcome to the official lost and found platform widely for Lead City University students!</h2>
        <span style="display: inline-block; background: #ecfdf5; color: #059669; font-weight: 700; font-size: 0.8rem; padding: 4px 12px; border-radius: 20px; border: 1px solid #a7f3d0; text-transform: uppercase; letter-spacing: 0.5px;">Account Fully Activated</span>
      </div>

      <p style="font-size: 1rem; color: #1e293b; line-height: 1.6;">Hello <strong>${name}</strong>,</p>
      <p style="font-size: 0.95rem; color: #334155; line-height: 1.6;">
        Congratulations! Your student account has been completely and successfully activated on the <strong>official Lead City University Lost &amp; Found Portal (LCU FindMe)</strong>.
      </p>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin: 20px 0;">
        <h4 style="margin: 0 0 10px 0; color: #0f2b5c; font-size: 0.95rem;">You now have full access to:</h4>
        <ul style="margin: 0; padding-left: 20px; font-size: 0.9rem; color: #475569; line-height: 1.7;">
          <li><strong>Report Found or Lost Items:</strong> Instantly notify the campus community and security division.</li>
          <li><strong>Claim Verification:</strong> Request in-person claim verification at the Student Ambassador Unit.</li>
          <li><strong>Official Security Slips:</strong> Generate and print verified PDF security tags and QR passes.</li>
          <li><strong>Real-Time Notifications:</strong> Receive automated email alerts whenever a matching item is logged.</li>
        </ul>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="https://lcufindme.space/dashboard.html" style="display: inline-block; padding: 12px 32px; font-weight: 700; font-size: 0.95rem; color: #ffffff; background: linear-gradient(135deg, #0f2b5c, #1a56db); text-decoration: none; border-radius: 8px; box-shadow: 0 4px 12px rgba(26, 86, 219, 0.3);">Go To Your Dashboard</a>
      </div>

      <p style="font-size: 0.85rem; color: #64748b; line-height: 1.5;">
        Remember to always carry your valid Student ID Card when collecting verified items at the Security Ambassador Unit.
      </p>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0 15px 0;">
      <p style="text-align: center; font-size: 0.8rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University • Security Directorate
      </p>
    </div>
  `;

  const text = `Welcome to the official lost and found platform widely for Lead City University students!\n\nHello ${name},\n\nYour account has been fully activated. You can now report items, verify claims, and access full portal services.\n\nAccess Dashboard: https://lcufindme.space/dashboard.html\n\n© 2026 Lead City University Security Directorate`;

  await sendEmail({ to: email, subject: 'Welcome to the Official LCU Lost & Found Platform!', html, text });
};

const sendInquiryNotificationToAdmin = async ({ name, email, matricNumber, category, message }) => {
  const adminEmail = 'ifeanyichukwubethel1@gmail.com';
  const categoryNames = {
    general: 'General Question / Portal Help',
    activation: 'Account Activation & Payment',
    claim: 'Claim Dispute / Verification Review',
    urgent: 'Urgent Misplaced Sensitive Item (Passports/Laptops)'
  };
  const categoryLabel = categoryNames[category] || category;
  const isUrgent = category === 'urgent';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: auto; padding: 28px 24px; border: 1.5px solid ${isUrgent ? '#dc2626' : '#1a56db'}; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 18px rgba(0,0,0,0.06);">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 14px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.45rem;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0 0; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">LCU FindMe • Security &amp; Admin Support Desk</p>
      </div>

      <div style="background: ${isUrgent ? '#fef2f2' : '#eff6ff'}; border-left: 4px solid ${isUrgent ? '#dc2626' : '#1a56db'}; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px;">
        <span style="font-size: 0.82rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: ${isUrgent ? '#dc2626' : '#1a56db'};">
          ${isUrgent ? '🚨 URGENT INQUIRY RECEIVED' : '📬 NEW STUDENT INQUIRY RECEIVED'}
        </span>
      </div>

      <h3 style="color: #0f2b5c; margin: 0 0 16px 0; font-size: 1.15rem;">Inquiry From: ${name}</h3>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 0.9rem;">
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569; width: 35%;">Sender Name:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #1e293b;">${name}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569;">Email Address:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #1a56db; font-weight: 600;"><a href="mailto:${email}">${email}</a></td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569;">Matric / Reg No:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #1e293b; font-family: monospace; font-weight: 700;">${matricNumber || 'N/A'}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569;">Category:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #0f2b5c; font-weight: 700;">${categoryLabel}</td>
        </tr>
      </table>

      <div style="background: #f1f5f9; border-radius: 8px; padding: 16px; margin-bottom: 22px;">
        <strong style="color: #334155; font-size: 0.88rem; display: block; margin-bottom: 8px;">Message Content:</strong>
        <p style="margin: 0; color: #1e293b; font-size: 0.95rem; line-height: 1.6; white-space: pre-wrap;">${message}</p>
      </div>

      <div style="text-align: center; margin: 25px 0;">
        <a href="https://lcufindme.space/admin.html" style="display: inline-block; padding: 12px 30px; font-weight: 700; font-size: 0.95rem; color: #ffffff; background: #0f2b5c; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 10px rgba(15, 43, 92, 0.25);">
          Open Admin Support Console &amp; Reply
        </a>
      </div>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 14px 0;">
      <p style="text-align: center; font-size: 0.78rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University &bull; Automated Security Support Dispatcher
      </p>
    </div>
  `;

  const text = `LCU FindMe - New Student Inquiry\n\nSender: ${name} (${email})\nMatric: ${matricNumber || 'N/A'}\nCategory: ${categoryLabel}\n\nMessage:\n${message}\n\nReply via Admin Console: https://lcufindme.space/admin.html`;

  await sendEmail({ to: adminEmail, subject: `[LCU FindMe Support] ${isUrgent ? '🚨 URGENT: ' : ''}Inquiry from ${name} (${categoryLabel})`, html, text });
};

const sendInquiryReplyToUser = async ({ toEmail, name, category, originalMessage, adminReply }) => {
  const categoryNames = {
    general: 'General Question / Portal Help',
    activation: 'Account Activation & Payment',
    claim: 'Claim Dispute / Verification Review',
    urgent: 'Urgent Misplaced Sensitive Item (Passports/Laptops)'
  };
  const categoryLabel = categoryNames[category] || category;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: auto; padding: 28px 24px; border: 1.5px solid #10b981; border-radius: 12px; background: #ffffff; box-shadow: 0 4px 18px rgba(0,0,0,0.06);">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 14px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.45rem;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0 0; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">LCU FindMe • Security Support Desk Response</p>
      </div>

      <p style="font-size: 1rem; color: #1e293b;">Hello <strong>${name || 'Student'}</strong>,</p>
      <p style="font-size: 0.95rem; color: #334155; line-height: 1.6;">
        The Lead City University Security &amp; Portal Help Desk has reviewed and replied to your inquiry regarding <strong>${categoryLabel}</strong>:
      </p>

      <div style="background: #f0fdf4; border-left: 5px solid #10b981; border-radius: 8px; padding: 18px; margin: 20px 0;">
        <div style="font-size: 0.8rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #047857; margin-bottom: 8px;">
          🛡️ Campus Security Officer Response:
        </div>
        <p style="margin: 0; color: #064e3b; font-size: 0.98rem; font-weight: 500; line-height: 1.65; white-space: pre-wrap;">${adminReply}</p>
      </div>

      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 22px;">
        <span style="font-size: 0.8rem; color: #64748b; font-weight: 600; text-transform: uppercase; display: block; margin-bottom: 6px;">Your Original Inquiry:</span>
        <p style="margin: 0; color: #475569; font-size: 0.88rem; line-height: 1.5; font-style: italic;">&ldquo;${originalMessage}&rdquo;</p>
      </div>

      <div style="text-align: center; margin: 25px 0;">
        <a href="https://lcufindme.space/dashboard.html" style="display: inline-block; padding: 12px 30px; font-weight: 700; font-size: 0.95rem; color: #ffffff; background: linear-gradient(135deg, #0f2b5c, #1a56db); text-decoration: none; border-radius: 8px; box-shadow: 0 4px 12px rgba(26, 86, 219, 0.25);">
          View On Your Student Dashboard
        </a>
      </div>

      <p style="font-size: 0.82rem; color: #64748b; text-align: center; line-height: 1.5;">
        Need further assistance? You can reply directly to this email or visit Senate Security Post A.
      </p>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 14px 0;">
      <p style="text-align: center; font-size: 0.78rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University &bull; Directorate of Campus Security (Official Contact: ifeanyichukwubethel1@gmail.com)
      </p>
    </div>
  `;

  const text = `LCU FindMe Support Desk - Response to Your Inquiry\n\nHello ${name || 'Student'},\n\nOfficer Response:\n${adminReply}\n\nYour Original Message:\n${originalMessage}\n\nCheck Dashboard: https://lcufindme.space/dashboard.html\n\n© 2026 Lead City University Security Directorate`;

  await sendEmail({ to: toEmail, subject: `[LCU FindMe] Response to your Inquiry: ${categoryLabel}`, html, text });
};

const sendClaimSubmittedToAdminEmail = async ({ itemTitle, itemId, itemLocation, claimantName, claimantMatric, claimantEmail, claimDetails }) => {
  const adminEmail = 'ifeanyichukwubethel1@gmail.com';
  const refCode = `#${String(itemId).slice(-6).toUpperCase()}`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: auto; padding: 28px 24px; border: 1.5px solid #1a56db; border-radius: 12px; background: #ffffff;">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 14px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.4rem;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 1px;">LCU FindMe • New Claim Verification Request</p>
      </div>
      <div style="background: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 6px; margin-bottom: 18px;">
        <strong style="color: #92400e; font-size: 0.85rem;">⚠️ ACTION REQUIRED: Student Claim Pending Verification (${refCode})</strong>
      </div>
      <p style="font-size: 0.95rem; color: #1e293b;">A student has submitted an ownership claim for <strong>${itemTitle}</strong> (logged at ${itemLocation || 'Campus'}).</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 0.9rem;">
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569; width: 35%;">Claimant Name:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #1e293b;">${claimantName}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569;">Matric / Staff ID:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: 700;">${claimantMatric}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 600; color: #475569;">Email:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; color: #1a56db;">${claimantEmail || 'N/A'}</td>
        </tr>
      </table>
      <div style="background: #f1f5f9; border-radius: 8px; padding: 14px; margin-bottom: 20px;">
        <strong style="color: #334155; font-size: 0.85rem; display: block; margin-bottom: 6px;">Ownership Proof Provided:</strong>
        <p style="margin: 0; color: #1e293b; font-size: 0.92rem; line-height: 1.5; white-space: pre-wrap;">${claimDetails}</p>
      </div>
      <div style="text-align: center; margin: 22px 0;">
        <a href="https://lcufindme.space/admin.html" style="display: inline-block; padding: 12px 28px; font-weight: 700; font-size: 0.92rem; color: #ffffff; background: #0f2b5c; text-decoration: none; border-radius: 8px;">Review in Claims Inbox</a>
      </div>
    </div>
  `;
  const text = `New Ownership Claim (${refCode})\nItem: ${itemTitle}\nClaimant: ${claimantName} (${claimantMatric})\nProof: ${claimDetails}\n\nReview at: https://lcufindme.space/admin.html`;
  await sendEmail({ to: adminEmail, subject: `[LCU FindMe] New Claim Verification (${refCode}): ${itemTitle}`, html, text });
};

const sendClaimStatusEmail = async ({ toEmail, claimantName, itemTitle, itemId, action, adminNotes, officerName }) => {
  if (!toEmail) return;
  const isAccepted = action === 'accept';
  const refCode = `#${String(itemId).slice(-6).toUpperCase()}`;
  const accentColor = isAccepted ? '#10b981' : '#ef4444';
  const bgColor = isAccepted ? '#f0fdf4' : '#fef2f2';
  const textColor = isAccepted ? '#065f46' : '#991b1b';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: auto; padding: 28px 24px; border: 1.5px solid ${accentColor}; border-radius: 12px; background: #ffffff;">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 14px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.4rem;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 1px;">LCU FindMe • Ownership Verification Decision</p>
      </div>
      <p style="font-size: 1rem; color: #1e293b;">Hello <strong>${claimantName || 'Student'}</strong>,</p>
      <div style="background: ${bgColor}; border-left: 5px solid ${accentColor}; border-radius: 8px; padding: 16px; margin: 18px 0;">
        <strong style="color: ${textColor}; font-size: 0.95rem; display: block; margin-bottom: 6px;">
          ${isAccepted ? `✅ Your Ownership Claim Was Approved (${refCode})` : `❌ Your Ownership Claim Was Declined (${refCode})`}
        </strong>
        <p style="margin: 0; color: ${textColor}; font-size: 0.92rem; line-height: 1.55;">
          ${isAccepted
            ? `Student President (SAT) &amp; General Secretary (${officerName || 'President Uthman'}) has verified your claim for <strong>"${itemTitle}"</strong>. Your handover slip and custody record are ready.`
            : `Student President (SAT) &amp; General Secretary (${officerName || 'President Uthman'}) could not verify ownership for <strong>"${itemTitle}"</strong> based on the submitted details.`}
        </p>
      </div>
      ${adminNotes ? `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 18px;">
          <strong style="font-size: 0.8rem; text-transform: uppercase; color: #64748b; display: block; margin-bottom: 4px;">Security Officer Note:</strong>
          <p style="margin: 0; color: #1e293b; font-size: 0.92rem;">${adminNotes}</p>
        </div>
      ` : ''}
      ${isAccepted ? `
        <div style="background: #eff6ff; border-radius: 8px; padding: 14px; margin-bottom: 18px; font-size: 0.88rem; color: #1e40af; line-height: 1.55;">
          <strong>Next Step:</strong> Bring your official <strong>LCU Student ID Card</strong> and Reference Code <strong>${refCode}</strong> to <strong>Senate Security Post A / Student Ambassador Unit</strong> if physical handover has not yet been completed.
        </div>
      ` : `
        <p style="font-size: 0.88rem; color: #475569; line-height: 1.55;">
          If you believe this is your property and can provide stronger identifying proof (serial number, unlock code, purchase receipt), you may submit an updated claim or visit Senate Security Post A in person.
        </p>
      `}
      <div style="text-align: center; margin: 22px 0;">
        <a href="https://lcufindme.space/dashboard.html" style="display: inline-block; padding: 12px 28px; font-weight: 700; font-size: 0.92rem; color: #ffffff; background: #0f2b5c; text-decoration: none; border-radius: 8px;">Open Student Dashboard</a>
      </div>
    </div>
  `;
  const text = `LCU FindMe Claim Update (${refCode})\nItem: ${itemTitle}\nDecision: ${isAccepted ? 'APPROVED' : 'DECLINED'}\n${adminNotes ? `Officer Note: ${adminNotes}\n` : ''}\nOpen Dashboard: https://lcufindme.space/dashboard.html`;
  await sendEmail({ to: toEmail, subject: `[LCU FindMe] Claim ${isAccepted ? 'Approved' : 'Declined'}: ${itemTitle}`, html, text });
};

const sendStaffWelcomeEmail = async (email, name = 'Staff Member') => {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px 24px; border: 1.5px solid #10b981; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 15px rgba(0,0,0,0.06);">
      <div style="text-align: center; border-bottom: 2px solid #0f2b5c; padding-bottom: 15px; margin-bottom: 20px;">
        <h1 style="color: #0f2b5c; margin: 0; font-size: 1.5rem; letter-spacing: 0.5px;">LEAD CITY UNIVERSITY</h1>
        <p style="color: #d4af37; font-weight: 700; margin: 4px 0 0 0; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Official Staff &amp; Faculty Portal (LCU FindMe)</p>
      </div>

      <h2 style="color: #0f2b5c; text-align: center; margin-bottom: 15px; font-size: 1.35rem;">Welcome to LCU FindMe, ${name}! 🏛️</h2>
      <p style="font-size: 0.95rem; color: #334155; line-height: 1.6;">
        Your <strong>Staff &amp; Faculty account</strong> has been verified and is <strong>100% free and active immediately</strong> — no activation fee is required for Lead City University staff members.
      </p>

      <div style="background: #f0fdf4; border-left: 5px solid #10b981; border-radius: 8px; padding: 16px 18px; margin: 20px 0;">
        <strong style="color: #065f46; font-size: 0.92rem; display: block; margin-bottom: 4px;">✓ Full Staff Workspace Unlocked</strong>
        <p style="margin: 0; font-size: 0.88rem; color: #064e3b; line-height: 1.55;">
          Log found or misplaced items across campus, browse all active listings, coordinate directly with President Uthman (SAT) &amp; General Secretary, and track recovery claims from your dedicated Staff Portal.
        </p>
      </div>

      <div style="text-align: center; margin: 25px 0;">
        <a href="https://lcufindme.space/staff.html" style="display: inline-block; padding: 12px 32px; font-weight: 700; font-size: 0.95rem; color: #ffffff; background: #0f2b5c; text-decoration: none; border-radius: 8px;">Open Staff Workspace</a>
      </div>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0 15px 0;">
      <p style="text-align: center; font-size: 0.78rem; color: #94a3b8; margin: 0;">
        &copy; 2026 Lead City University &bull; LCU FindMe Lost &amp; Found Portal
      </p>
    </div>
  `;

  const text = `LEAD CITY UNIVERSITY - LCU FindMe Staff Portal\n\nWelcome, ${name}!\n\nYour Staff & Faculty account is verified and active for FREE (no ₦3,000 fee applies to staff).\n\nOpen your Staff Workspace: https://lcufindme.space/staff.html`;
  await sendEmail({ to: email, subject: 'Welcome to LCU FindMe — Staff Workspace Active (Free Access)', html, text });
};

/**
 * Send an urgent Campus Emergency Dispatch alert email to Admin / Security.
 */
const sendEmergencyAlertToAdmin = async (report) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'ifeanyichukwubethel1@gmail.com';
  const typeLabels = {
    fight: 'Fight / Physical Altercation',
    car_accident: 'Car / Vehicle Accident',
    robbery: 'Robbery / Active Theft',
    harassment: 'Harassment / Assault',
    medical: 'Medical / Fire Emergency',
    other: 'Critical Campus Incident'
  };
  const incidentLabel = typeLabels[report.incidentType] || report.incidentType;
  const levelLabel = String(report.alertLevel || 'high').toUpperCase();
  const isCar = report.incidentType === 'car_accident';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: auto; padding: 26px 22px; border: 2px solid #dc2626; border-radius: 12px; background: #ffffff;">
      <div style="background: #dc2626; color: #ffffff; padding: 14px 18px; border-radius: 8px; text-align: center; margin-bottom: 18px;">
        <div style="font-size: 0.78rem; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase;">LEAD CITY UNIVERSITY &bull; EMERGENCY DISPATCH</div>
        <h2 style="margin: 6px 0 0 0; font-size: 1.3rem;">&#128680; ${incidentLabel}</h2>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 0.9rem;">
        <tr>
          <td style="padding: 8px 10px; background: #fef2f2; border: 1px solid #fecaca; font-weight: 700; width: 38%;">Dispatch Code:</td>
          <td style="padding: 8px 10px; border: 1px solid #fecaca; font-family: monospace; font-weight: 800; color: #dc2626;">${report.dispatchCode}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 700;">Alert Level:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 800; color: #b91c1c;">${levelLabel}${report.medicalNeeded ? ' &bull; MEDICAL NEEDED' : ''}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 700;">Reporter:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0;">${report.reporterName} (${String(report.reporterRole || 'student').toUpperCase()}) &bull; ${report.reporterMatric || 'N/A'}</td>
        </tr>
        <tr>
          <td style="padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 700;">Campus Location:</td>
          <td style="padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 700;">${report.location}</td>
        </tr>
        ${isCar ? `
        <tr>
          <td style="padding: 8px 10px; background: #fffbeb; border: 1px solid #fde68a; font-weight: 700; color: #92400e;">Vehicle Plate Number:</td>
          <td style="padding: 8px 10px; border: 1px solid #fde68a; font-family: monospace; font-weight: 800; color: #92400e;">${report.vehiclePlateNumber || 'Not provided'}${report.vehicleDescription ? ` (${report.vehicleDescription})` : ''}</td>
        </tr>` : ''}
      </table>

      ${report.description ? `<div style="background: #f8fafc; border-left: 4px solid #dc2626; padding: 12px 14px; border-radius: 6px; margin-bottom: 18px;"><strong>Details:</strong><p style="margin: 6px 0 0; white-space: pre-wrap;">${report.description}</p></div>` : ''}

      <div style="text-align: center; margin-top: 20px;">
        <a href="https://lcufindme.space/admin.html" style="display: inline-block; padding: 12px 26px; background: #dc2626; color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 8px;">Open Security Dispatch Console</a>
      </div>
    </div>
  `;

  const text = `EMERGENCY DISPATCH [${report.dispatchCode}]\nType: ${incidentLabel}\nAlert Level: ${levelLabel}\nLocation: ${report.location}\nReporter: ${report.reporterName} (${report.reporterMatric || 'N/A'})${isCar ? `\nVehicle Plate: ${report.vehiclePlateNumber || 'N/A'}` : ''}\nDetails: ${report.description || 'None'}`;
  await sendEmail({ to: adminEmail, subject: `[URGENT DISPATCH ${report.dispatchCode}] ${incidentLabel} @ ${report.location}`, html, text });
};

module.exports = { 
  sendVerificationEmail, 
  sendResetEmail, 
  sendWelcomeEmail,
  sendStaffWelcomeEmail,
  sendActivationEmail, 
  sendOfficialWelcomeEmail,
  sendInquiryNotificationToAdmin,
  sendInquiryReplyToUser,
  sendClaimSubmittedToAdminEmail,
  sendClaimStatusEmail,
  sendEmergencyAlertToAdmin
};


