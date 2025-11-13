const express = require('express');
const cors = require('cors');
const Joi = require('joi');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const app = express();

app.use(cors({
  origin: ['http://localhost:8000'],
}));
app.use(express.json({ limit: '1mb' }));

// Validación básica de leads
const leadSchema = Joi.object({
  name: Joi.string().allow(null, ''),
  email: Joi.string().email().required(),
  phone: Joi.string().allow(null, ''),
  userType: Joi.string().allow(null, ''),
  interests: Joi.array().items(Joi.string()).default([]),
  consent: Joi.boolean().default(false),
  utm: Joi.object().unknown(true).default({}),
  context: Joi.string().allow(null, ''),
  timestamp: Joi.string().isoDate().optional(),
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'fixo-landing-api', version: '1.0.0' });
});

app.post('/api/leads', (req, res) => {
  const { error, value } = leadSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ ok: false, message: 'Datos inválidos', details: error.details.map(d => d.message) });
  }
  try {
    const id = db.insertLead(value);
    res.status(201).json({ ok: true, id });
  } catch (e) {
    console.error('Error insertando lead:', e);
    res.status(500).json({ ok: false, message: 'Error del servidor' });
  }
});

app.get('/api/leads', (req, res) => {
  try {
    const limit = Number(req.query.limit || 100);
    const items = db.listLeads(limit);
    res.json({ ok: true, items });
  } catch (e) {
    console.error('Error listando leads:', e);
    res.status(500).json({ ok: false, message: 'Error del servidor' });
  }
});

app.listen(PORT, () => {
  console.log(`API de Fixo escuchando en http://localhost:${PORT}`);
});