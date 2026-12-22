const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const language = String(body.language || 'ku');

    if (!email || !email.includes('@') || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ ok: false, error: 'INVALID_PARAMS' });
    }

    const subject =
      language === 'ar'
        ? 'رمز استعادة كلمة المرور — جزدانكم'
        : language === 'en'
        ? 'Jzdanakam — Password Reset Code'
        : 'کۆدی گەڕاندنەوەی وشەی نهێنی — جزدانەکەم';

    const heading =
      language === 'ar'
        ? 'استعادة كلمة المرور'
        : language === 'en'
        ? 'Password Reset Verification'
        : 'گەڕاندنەوەی وشەی نهێنی';

    const intro =
      language === 'ar'
        ? 'استخدم الرمز التالي لإعادة تعيين كلمة المرور لحسابك في تطبيق جزدانكم (صالح لمدة 10 دقائق):'
        : language === 'en'
        ? 'Use the verification code below to reset your Jzdanakam password (valid for 10 minutes):'
        : 'ئەم کۆدە ٦ ژمارەییە بەکاربهێنە بۆ دانانی وشەی نهێنی نوێ لە ئەپی جزدانەکەم (بۆ ماوەی ١٠ خولەک کارایە):';

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:16px;text-align:center;">
        <img src="https://jzdanakam-bexdre.vercel.app/logo.png" alt="Jzdanakam" style="width:56px;height:56px;border-radius:14px;margin-bottom:12px;" />
        <h2 style="margin:0 0 12px;color:#38bdf8;">${heading}</h2>
        <p style="font-size:14px;line-height:1.7;color:#cbd5e1;">${intro}</p>
        <div style="margin:20px auto;padding:14px 24px;background:#1e293b;border:1px solid #38bdf8;border-radius:12px;font-size:32px;font-weight:bold;letter-spacing:8px;color:#ffffff;display:inline-block;">
          ${code}
        </div>
        <p style="font-size:12px;color:#94a3b8;margin-top:16px;">جزدانەکەم • Jzdanakam</p>
      </div>
    `;

    if (process.env.RESEND_API_KEY) {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || 'جزدانەکەم • Jzdanakam <noreply@bexdre.com>',
          to: [email],
          subject,
          html,
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        return res.status(502).json({ ok: false, error: errText });
      }
      return res.status(200).json({ ok: true, provider: 'resend' });
    }

    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });
      await transporter.sendMail({
        from: `"جزدانەکەم • Jzdanakam" <${process.env.GMAIL_USER}>`,
        replyTo: 'noreply@bexdre.com',
        to: email,
        subject,
        html,
      });
      return res.status(200).json({ ok: true, provider: 'gmail' });
    }

    return res.status(503).json({
      ok: false,
      error: 'EMAIL_NOT_CONFIGURED',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
};
