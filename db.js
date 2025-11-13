const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'fixo.db');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
  }
}

ensureDataDir();
const db = new Database(DB_FILE);

db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT NOT NULL,
    phone TEXT,
    userType TEXT,
    interests TEXT,
    consent INTEGER,
    utm TEXT,
    source TEXT,
    timestamp TEXT
  );
`);

const insertStmt = db.prepare(`
  INSERT INTO leads (name, email, phone, userType, interests, consent, utm, source, timestamp)
  VALUES (@name, @email, @phone, @userType, @interests, @consent, @utm, @source, @timestamp)
`);

function insertLead(payload) {
  const row = {
    name: payload.name || null,
    email: payload.email,
    phone: payload.phone || null,
    userType: payload.userType || null,
    interests: payload.interests ? JSON.stringify(payload.interests) : null,
    consent: payload.consent ? 1 : 0,
    utm: payload.utm ? JSON.stringify(payload.utm) : null,
    source: payload.context || 'lead',
    timestamp: payload.timestamp || new Date().toISOString(),
  };
  const info = insertStmt.run(row);
  return info.lastInsertRowid;
}

const listStmt = db.prepare(`
  SELECT id, name, email, phone, userType, interests, consent, utm, source, timestamp
  FROM leads
  ORDER BY id DESC
  LIMIT ?
`);

function listLeads(limit = 100) {
  const rows = listStmt.all(limit);
  return rows.map(r => ({
    ...r,
    interests: r.interests ? JSON.parse(r.interests) : [],
    consent: !!r.consent,
    utm: r.utm ? JSON.parse(r.utm) : {},
  }));
}

module.exports = { insertLead, listLeads };