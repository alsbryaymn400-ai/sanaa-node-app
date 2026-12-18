const path = require('path');
const os = require('os');
const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ذاكرة مؤقتة لسجل المهام/الرحلات (يمكن استبدالها بقاعدة بيانات أو ملف JSON)
const trips = [
  { id: 1, title: 'نقل حمولة 6 طن - صنعاء', status: 'جاهز' }
];

// فحص حالة الخادم ومعلومات الشبكة المحلية
app.get('/api/status', (req, res) => {
  const nets = os.networkInterfaces();
  const ips = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ interface: name, address: net.address });
      }
    }
  }

  res.json({
    ok: true,
    hostname: os.hostname(),
    port: PORT,
    ips
  });
});

// قراءة وإضافة مهام/رحلات
app.get('/api/trips', (req, res) => {
  res.json(trips);
});

app.post('/api/trips', (req, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title) {
    return res.status(400).json({ error: 'عنوان الرحلة مطلوب' });
  }
  const item = { id: Date.now(), title, status: 'قيد التنفيذ' };
  trips.unshift(item);
  res.status(201).json(item);
});

// التحقق من Webhook (WhatsApp / Messenger)
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// استقبال رسائل Webhook
app.post('/webhook', async (req, res) => {
  console.log('Webhook event:', JSON.stringify(req.body));

  // مثال اختياري لإرسال رد عبر WhatsApp Cloud API إذا توفرت المتغيرات
  try {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0];
    const msg = change?.value?.messages?.[0];

    if (msg && process.env.WHATSAPP_TOKEN && process.env.PHONE_NUMBER_ID) {
      await axios.post(
        `https://graph.facebook.com/v21.0/${process.env.PHONE_NUMBER_ID}/messages`,
        {
          messaging_product: 'whatsapp',
          to: msg.from,
          text: { body: 'تم استلام رسالتك بنجاح.' }
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json'
          }
        }
      );
    }
  } catch (err) {
    console.error('Send error:', err.message);
  }

  res.sendStatus(200);
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
