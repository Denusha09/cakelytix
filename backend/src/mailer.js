const net = require('node:net');
const tls = require('node:tls');
const { business } = require('./config');

const smtpConfig = {
  host: process.env.MAIL_HOST || process.env.SMTP_HOST,
  port: Number(process.env.MAIL_PORT || process.env.SMTP_PORT || 587),
  username: process.env.MAIL_USERNAME || process.env.SMTP_USERNAME,
  password: (process.env.MAIL_PASSWORD || process.env.SMTP_PASSWORD || '').replace(/^"|"$/g, '').trim(),
  encryption: (process.env.MAIL_ENCRYPTION || process.env.SMTP_ENCRYPTION || 'tls').toLowerCase(),
  fromAddress: process.env.MAIL_FROM_ADDRESS || process.env.MAIL_USERNAME || business.adminEmail,
  fromName: (process.env.MAIL_FROM_NAME || business.name).replace(/^"|"$/g, '').trim(),
};

const resendConfig = {
  apiKey: process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY,
  fromAddress: process.env.RESEND_FROM_ADDRESS || process.env.MAIL_FROM_ADDRESS || 'onboarding@resend.dev',
  fromName: (process.env.MAIL_FROM_NAME || business.name).replace(/^"|"$/g, '').trim(),
  testRecipient: process.env.RESEND_TEST_RECIPIENT || process.env.EMAIL_TEST_RECIPIENT,
};

const notifyLkConfig = {
  userId: process.env.NOTIFY_LK_USER_ID || process.env.NOTIFYLK_USER_ID || '',
  apiKey: process.env.NOTIFY_LK_API_KEY || process.env.NOTIFYLK_API_KEY || process.env.SMS_API_KEY || '',
  senderId: process.env.NOTIFY_LK_SENDER_ID || process.env.NOTIFYLK_SENDER_ID || process.env.SMS_SENDER_ID || 'NotifyDEMO',
  apiUrl: process.env.NOTIFY_LK_API_URL || process.env.NOTIFYLK_API_URL || 'https://app.notify.lk/api/v1/send',
  enabled: String(process.env.NOTIFY_LK_ENABLED || process.env.NOTIFYLK_ENABLED || '').toLowerCase() === 'true'
    || String(process.env.SMS_PROVIDER || '').toLowerCase() === 'notify_lk',
};

function smtpReady() {
  return Boolean(smtpConfig.host && smtpConfig.username && smtpConfig.password && smtpConfig.fromAddress);
}

function resendReady() {
  return Boolean(resendConfig.apiKey && resendConfig.fromAddress);
}

function notifyLkReady() {
  return Boolean(notifyLkConfig.enabled && notifyLkConfig.userId && notifyLkConfig.apiKey && notifyLkConfig.senderId && notifyLkConfig.apiUrl);
}

function activeEmailProvider() {
  const provider = (process.env.EMAIL_PROVIDER || process.env.MAIL_MAILER || '').toLowerCase();
  if (provider === 'smtp') return 'smtp';
  if (provider === 'resend') return 'resend';
  if (smtpReady()) return 'smtp';
  if (resendReady()) return 'resend';
  return 'none';
}

function encodeHeader(value) {
  return /[^\x20-\x7e]/.test(value) ? `=?UTF-8?B?${Buffer.from(value).toString('base64')}?=` : value;
}

function escapeData(value) {
  return value.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function messageMeta(template) {
  const meta = {
    'password-reset': {
      emoji: '🔐',
      eyebrow: 'Account security',
      title: 'Reset your Cakelytix password',
      accent: '#7c3aed',
      image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=80',
      action: 'Keep your account safe',
    },
    'order-created': {
      emoji: '🎂',
      eyebrow: 'Order received',
      title: 'Your custom cake order is confirmed',
      accent: '#d65a3a',
      image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1200&q=80',
      action: 'We are preparing your bakery queue',
    },
    'order-processing': {
      emoji: '👩‍🍳',
      eyebrow: 'Bakery update',
      title: 'Your cake is now in production',
      accent: '#f59e0b',
      image: 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=1200&q=80',
      action: 'Our bakers are working on it',
    },
    'order-ready': {
      emoji: '✨',
      eyebrow: 'Ready for handoff',
      title: 'Your cake is ready',
      accent: '#16a34a',
      image: 'https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=1200&q=80',
      action: 'Delivery handoff is next',
    },
    'delivery-assigned': {
      emoji: '🚚',
      eyebrow: 'Delivery assignment',
      title: 'A cake delivery has been assigned',
      accent: '#2563eb',
      image: 'https://images.unsplash.com/photo-1526367790999-0150786686a2?auto=format&fit=crop&w=1200&q=80',
      action: 'Please collect carefully',
    },
    'delivery-ready': {
      emoji: '📦',
      eyebrow: 'Delivery ready',
      title: 'Cake ready for delivery pickup',
      accent: '#0891b2',
      image: 'https://images.unsplash.com/photo-1514517220039-16a0a6f207df?auto=format&fit=crop&w=1200&q=80',
      action: 'Collect from bakery',
    },
    'delivery-started': {
      emoji: '🛵',
      eyebrow: 'On the way',
      title: 'Your cake is out for delivery',
      accent: '#ea580c',
      image: 'https://images.unsplash.com/photo-1607083206968-13611e3d76db?auto=format&fit=crop&w=1200&q=80',
      action: 'Get ready to receive it',
    },
    'delivery-delivered': {
      emoji: '🥳',
      eyebrow: 'Delivered',
      title: 'Your cake has been delivered',
      accent: '#db2777',
      image: 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1200&q=80',
      action: 'Thank you for choosing us',
    },
  };
  return meta[template] || {
    emoji: '🍰',
    eyebrow: 'Cakelytix update',
    title: 'You have a new Cakelytix update',
    accent: '#d65a3a',
    image: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=1200&q=80',
    action: 'View your latest update',
  };
}

function renderEmailHtml({ template = 'notification', subject, text, to }) {
  const meta = messageMeta(template);
  const lines = String(text || '').split(/\r?\n/).filter((line) => line.trim());
  const paragraphs = lines.map((line) => `<p style="margin:0 0 14px;color:#5f463d;font-size:16px;line-height:1.65;">${escapeHtml(line)}</p>`).join('');
  const safeBusinessName = escapeHtml(business.name || 'Cakelytix');
  const safeSubject = escapeHtml(subject);
  const safeTo = escapeHtml(to);
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${safeSubject}</title>
  </head>
  <body style="margin:0;background:#fff7f2;font-family:Arial,Helvetica,sans-serif;color:#2b1712;">
    <div style="display:none;max-height:0;overflow:hidden;color:transparent;">${escapeHtml(meta.title)} from ${safeBusinessName}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:linear-gradient(135deg,#fff7f2 0%,#ffe7dc 48%,#fffaf3 100%);padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:30px;overflow:hidden;box-shadow:0 20px 60px rgba(87,39,24,.18);">
            <tr>
              <td style="background:${meta.accent};padding:0;">
                <img src="${meta.image}" width="640" alt="${safeBusinessName} cake" style="display:block;width:100%;max-height:230px;object-fit:cover;border:0;">
              </td>
            </tr>
            <tr>
              <td style="padding:28px 34px 10px;background:linear-gradient(180deg,#fff 0%,#fff9f5 100%);">
                <div style="display:inline-block;padding:9px 14px;border-radius:999px;background:#fff1ea;color:${meta.accent};font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;">
                  ${escapeHtml(meta.eyebrow)}
                </div>
                <h1 style="margin:18px 0 8px;font-size:32px;line-height:1.15;color:#2b1712;">
                  <span style="font-size:34px;">${meta.emoji}</span> ${escapeHtml(meta.title)}
                </h1>
                <p style="margin:0;color:#926f63;font-size:15px;">A warm update from <strong>${safeBusinessName}</strong></p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 34px 4px;">
                <div style="background:#fff7f2;border:1px solid #f6d6c9;border-radius:22px;padding:22px;">
                  ${paragraphs}
                  <div style="margin-top:18px;padding:16px 18px;border-radius:18px;background:#ffffff;border-left:5px solid ${meta.accent};">
                    <div style="color:#2b1712;font-weight:800;font-size:16px;">${escapeHtml(meta.action)}</div>
                    <div style="color:#8a6d63;font-size:13px;margin-top:4px;">Recipient: ${safeTo}</div>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 34px 30px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-radius:22px;background:#2b1712;color:#fff;overflow:hidden;">
                  <tr>
                    <td style="padding:20px 22px;">
                      <div style="font-size:22px;font-weight:900;">${safeBusinessName}</div>
                      <div style="font-size:13px;color:#f7c8b8;margin-top:5px;">Custom cakes, smart bakery workflow, and careful delivery.</div>
                      <div style="font-size:13px;color:#ffe4da;margin-top:12px;">${escapeHtml(business.phone || '')} ${business.deliveryArea ? `• ${escapeHtml(business.deliveryArea)}` : ''}</div>
                    </td>
                    <td align="right" style="padding:20px 22px;font-size:44px;">🍰</td>
                  </tr>
                </table>
                <p style="margin:16px 0 0;text-align:center;color:#aa8a7f;font-size:12px;">This email was sent automatically by ${safeBusinessName}.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function templateMessage(template, payload = {}) {
  const order = payload.orderId ? `#${payload.orderId}` : '';
  const messages = {
    'password-reset': {
      subject: `${business.name} password reset`,
      body: `A password reset was requested for your ${business.name} account.\n\nReset token: ${payload.token || 'created'}\n\nIf this was not you, please ignore this email.`,
    },
    'order-created': {
      subject: `${business.name} order ${order} received`,
      body: `Thank you for your cake order ${order}.\n\nYour order has been received and will appear in the bakery production queue. We will update you when preparation starts.`,
    },
    'order-processing': {
      subject: `${business.name} order ${order} is now in production`,
      body: `Good news! Your cake order ${order} is now being prepared by our bakery team.`,
    },
    'order-ready': {
      subject: `${business.name} order ${order} is ready`,
      body: `Your cake order ${order} is ready for delivery handoff. We will update you again when delivery starts.`,
    },
    'delivery-assigned': {
      subject: `${business.name} delivery assigned for order ${order}`,
      body: `A cake delivery has been assigned to you for order ${order}. Current status: ${payload.deliveryStatus || 'Preparing'}.`,
    },
    'delivery-ready': {
      subject: `${business.name} order ${order} is ready for delivery`,
      body: `Order ${order} is ready. Please collect the cake from the bakery and begin delivery when assigned.`,
    },
    'delivery-started': {
      subject: `${business.name} order ${order} is out for delivery`,
      body: `Your cake order ${order} is on the way.${payload.estimatedTime ? `\n\nEstimated time: ${payload.estimatedTime}` : ''}`,
    },
    'payment-confirmed': {
      subject: `${business.name} payment confirmed`,
      body: `Payment confirmed for ${payload.orderIds?.length > 1 ? `orders ${payload.orderIds.map((id) => `#${id}`).join(', ')}` : `order #${payload.orderIds?.[0] || payload.orderId || ''}`}. Thank you for choosing ${business.name}.`,
    },
    'delivery-delivered': {
      subject: `${business.name} order ${order} delivered`,
      body: `Your cake order ${order} has been delivered. Thank you for choosing ${business.name}!`,
    },
  };
  return messages[template] || {
    subject: `${business.name} notification`,
    body: `You have a new ${business.name} update.\n\n${JSON.stringify(payload, null, 2)}`,
  };
}

function readResponse(socket) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1] || '';
      if (/^\d{3} /.test(last)) {
        socket.off('data', onData);
        socket.off('error', onError);
        resolve({ code: Number(last.slice(0, 3)), text: buffer });
      }
    };
    const onError = (error) => {
      socket.off('data', onData);
      socket.off('error', onError);
      reject(error);
    };
    socket.on('data', onData);
    socket.on('error', onError);
  });
}

async function command(socket, line, expected) {
  socket.write(`${line}\r\n`);
  const response = await readResponse(socket);
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(response.code)) throw new Error(`SMTP command failed: ${line} -> ${response.text}`);
  return response;
}

function connectPlain() {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: smtpConfig.host, port: smtpConfig.port }, () => resolve(socket));
    socket.once('error', reject);
    socket.setTimeout(20000, () => {
      socket.destroy(new Error('SMTP connection timed out'));
    });
  });
}

function connectImplicitTls() {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: smtpConfig.host, port: smtpConfig.port, servername: smtpConfig.host }, () => resolve(socket));
    socket.once('error', reject);
    socket.setTimeout(20000, () => {
      socket.destroy(new Error('SMTP SSL connection timed out'));
    });
  });
}

function connectTls(socket) {
  return new Promise((resolve, reject) => {
    const secure = tls.connect({ socket, servername: smtpConfig.host }, () => resolve(secure));
    secure.once('error', reject);
  });
}

async function sendMail({ to, subject, text, template }) {
  if (activeEmailProvider() === 'resend') return sendResendMail({ to, subject, text, template });
  if (!smtpReady()) throw new Error('SMTP is not configured');

  let socket = smtpConfig.encryption === 'ssl' || smtpConfig.port === 465 ? await connectImplicitTls() : await connectPlain();
  await readResponse(socket);
  await command(socket, `EHLO ${business.name.replace(/\s+/g, '-').toLowerCase()}.local`, 250);

  if (smtpConfig.encryption === 'tls' || smtpConfig.port === 587) {
    await command(socket, 'STARTTLS', 220);
    socket = await connectTls(socket);
    await command(socket, `EHLO ${business.name.replace(/\s+/g, '-').toLowerCase()}.local`, 250);
  }

  await command(socket, 'AUTH LOGIN', 334);
  await command(socket, Buffer.from(smtpConfig.username).toString('base64'), 334);
  await command(socket, Buffer.from(smtpConfig.password).toString('base64'), 235);
  await command(socket, `MAIL FROM:<${smtpConfig.fromAddress}>`, 250);
  await command(socket, `RCPT TO:<${to}>`, [250, 251]);
  await command(socket, 'DATA', 354);

  const boundary = `cakelytix-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const html = renderEmailHtml({ template, subject, text, to });
  const message = [
    `From: ${encodeHeader(smtpConfig.fromName)} <${smtpConfig.fromAddress}>`,
    `To: <${to}>`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    text,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    html,
    '',
    `--${boundary}--`,
  ].join('\r\n');
  socket.write(`${escapeData(message)}\r\n.\r\n`);
  const dataResponse = await readResponse(socket);
  if (dataResponse.code !== 250) throw new Error(`SMTP send failed: ${dataResponse.text}`);
  await command(socket, 'QUIT', 221).catch(() => {});
  socket.end();
}

async function sendResendMail({ to, subject, text, template }) {
  if (!resendReady()) throw new Error('Resend is not configured');
  const actualRecipient = resendConfig.testRecipient || to;
  const bodyText = resendConfig.testRecipient && resendConfig.testRecipient !== to
    ? `[Cakelytix test redirect]\nOriginal recipient: ${to}\n\n${text}`
    : text;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendConfig.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `${resendConfig.fromName} <${resendConfig.fromAddress}>`,
      to: [actualRecipient],
      subject,
      text: bodyText,
      html: renderEmailHtml({ template, subject, text: bodyText, to: actualRecipient }),
    }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Resend send failed: ${response.status} ${body}`);
}

function maskPhone(phone) {
  const str = String(phone || '').trim();
  if (str.length <= 4) return '****';
  return `${str.slice(0, 4)}***${str.slice(-4)}`;
}

function normalizeSriLankanMobile(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+947\d{8}$/.test(digits)) return digits.slice(1);
  if (/^947\d{8}$/.test(digits)) return digits;
  if (/^07\d{8}$/.test(digits)) return `94${digits.slice(1)}`;
  return null;
}

async function sendNotifyLkSms({ to, text }) {
  if (!notifyLkReady()) throw new Error('Notify.lk is not configured');
  const recipient = normalizeSriLankanMobile(to);
  if (!recipient) throw new Error('SMS recipient phone number is invalid');
  const params = new URLSearchParams({
    user_id: notifyLkConfig.userId,
    api_key: notifyLkConfig.apiKey,
    sender_id: notifyLkConfig.senderId,
    to: recipient,
    message: String(text || '').slice(0, 480),
  });
  let response;
  try {
    response = await fetch(notifyLkConfig.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new Error('Notify.lk request timed out after 8000ms');
    }
    throw new Error(`Notify.lk network request failed: ${err.message}`);
  }
  const body = await response.text();
  if (!response.ok) throw new Error(`Notify.lk send failed: ${response.status} ${body}`);
  let parsed = null;
  try { parsed = JSON.parse(body); } catch {}
  if (!parsed || (parsed.status && String(parsed.status).toLowerCase() !== 'success')) {
    throw new Error(`Notify.lk send failed: ${parsed?.data?.message || parsed?.message || body}`);
  }
}

const BACKOFF_SECONDS = [60, 300, 900];

async function processNotificationOutbox(pool, limit = 10) {
  const emailProvider = activeEmailProvider();
  const channels = [];
  if ((emailProvider === 'smtp' && smtpReady()) || (emailProvider === 'resend' && resendReady())) channels.push('email');
  if (notifyLkReady()) channels.push('sms');
  if (!channels.length) return { sent: 0, skipped: true };

  const client = typeof pool.connect === 'function' ? await pool.connect() : {
    query: (sql, values) => pool.query(sql, values),
    release: () => {},
  };
  let sent = 0;
  try {
    await client.query('BEGIN');
    const claimRes = await client.query(
      `SELECT id,recipient,template,payload,channel,attempts
       FROM notification_outbox
       WHERE status IN ('Pending','Failed')
         AND channel = ANY($1::VARCHAR[])
         AND attempts < 3
         AND next_attempt_at <= NOW()
       ORDER BY created_at ASC
       LIMIT $2
       FOR UPDATE SKIP LOCKED`,
      [channels, limit],
    );

    if (!claimRes.rows.length) {
      await client.query('COMMIT');
      return { sent: 0, skipped: false };
    }

    const items = claimRes.rows;
    await client.query('COMMIT');

    for (const item of items) {
      const nextAttemptNumber = (item.attempts || 0) + 1;
      try {
        const message = templateMessage(item.template, item.payload || {});
        if (item.channel === 'sms') {
          await sendNotifyLkSms({ to: item.recipient, text: message.body });
        } else {
          await sendMail({ to: item.recipient, subject: message.subject, text: message.body, template: item.template });
        }
        await client.query(
          "UPDATE notification_outbox SET status='Sent',sent_at=NOW(),processed_at=NOW(),attempts=$1,last_error=NULL WHERE id=$2",
          [nextAttemptNumber, item.id],
        );
        sent += 1;
      } catch (error) {
        const safeError = String(error?.message || 'Unknown error').replace(notifyLkConfig.apiKey, '[MASKED]');
        console.error(`Notification ${item.id} (${item.channel}) failed attempt ${nextAttemptNumber}: ${safeError} for ${maskPhone(item.recipient)}`);
        if (nextAttemptNumber >= 3) {
          await client.query(
            "UPDATE notification_outbox SET status='Failed',attempts=$1,last_error=$2,processed_at=NOW() WHERE id=$3",
            [nextAttemptNumber, safeError, item.id],
          );
        } else {
          const delaySec = BACKOFF_SECONDS[nextAttemptNumber - 1] || 60;
          await client.query(
            `UPDATE notification_outbox
             SET status='Failed',attempts=$1,last_error=$2,processed_at=NOW(),
                 next_attempt_at=NOW() + ($3 || ' seconds')::INTERVAL
             WHERE id=$4`,
            [nextAttemptNumber, safeError, delaySec, item.id],
          );
        }
      }
    }
  } finally {
    client.release();
  }
  return { sent, skipped: false };
}

function startNotificationWorker(pool) {
  const provider = activeEmailProvider();
  const smsReady = notifyLkReady();
  if (provider === 'none' && !smsReady) {
    console.log('Notification worker using outbox only; delivery providers are not enabled.');
    return null;
  }
  if (provider === 'smtp' && !smtpReady()) {
    console.warn('SMTP notification worker not started because MAIL_* settings are incomplete.');
    if (!smsReady) return null;
  }
  if (provider === 'resend' && !resendReady()) {
    console.warn('Resend notification worker not started because RESEND_API_KEY is missing.');
    if (!smsReady) return null;
  }

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processNotificationOutbox(pool);
    } catch (error) {
      console.error('Notification worker error:', error.message);
    } finally {
      running = false;
    }
  };

  tick();
  const timer = setInterval(tick, Number(process.env.NOTIFICATION_POLL_MS || 30000));
  timer.unref?.();
  console.log(`${provider === 'resend' ? 'Resend' : provider === 'smtp' ? 'SMTP' : ''}${smsReady ? `${provider === 'none' ? '' : ' + '}Notify.lk SMS` : ''} notification worker started.`);
  return timer;
}

module.exports = { processNotificationOutbox, sendMail, sendNotifyLkSms, startNotificationWorker, templateMessage, normalizeSriLankanMobile };
