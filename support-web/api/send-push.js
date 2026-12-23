const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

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
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages = rawMessages
      .filter((m) => m && typeof m.to === 'string' && m.to.startsWith('ExponentPushToken['))
      .map((m) => ({
          to: m.to,
          sound: m.sound || 'default',
          title: String(m.title || 'جزدانەکەم').slice(0, 120),
          body: String(m.body || '').slice(0, 500),
          channelId: m.channelId || 'admin_alerts',
          priority: 'high',
          ...(m.data ? { data: m.data } : {}),
        }));

    if (messages.length === 0) {
      return res.status(200).json({ ok: true, total: 0, sent: 0, errors: 0, details: [] });
    }

    let sent = 0;
    let errors = 0;
    const details = [];

    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const expoRes = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });

      const data = await expoRes.json().catch(() => ({}));
      const tickets = Array.isArray(data.data) ? data.data : [];
      if (!expoRes.ok) {
        errors += chunk.length;
        details.push({ status: expoRes.status, error: data });
        continue;
      }

      for (const t of tickets) {
        if (t && t.status === 'ok') {
          sent += 1;
        } else {
          errors += 1;
          details.push(t);
        }
      }
    }

    return res.status(200).json({
      ok: true,
      total: messages.length,
      sent,
      errors,
      details: details.slice(0, 10),
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'PUSH_FAILED',
    });
  }
};
