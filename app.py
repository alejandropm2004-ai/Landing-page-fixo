import os
import json
import sqlite3
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

DB_DIR = os.environ.get('DB_DIR', os.path.join(os.path.dirname(__file__), 'data'))
DB_PATH = os.path.join(DB_DIR, 'fixo.db')

def ensure_db():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute('''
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
      )
    ''')
    conn.commit()
    conn.close()

def insert_lead(payload):
    conn = sqlite3.connect(DB_PATH)
    conn.execute('PRAGMA journal_mode=WAL;')
    cur = conn.cursor()
    cur.execute('''
      INSERT INTO leads (name, email, phone, userType, interests, consent, utm, source, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        payload.get('name'),
        payload['email'],
        payload.get('phone'),
        payload.get('userType'),
        json.dumps(payload.get('interests', [])) if payload.get('interests') is not None else None,
        1 if payload.get('consent') else 0,
        json.dumps(payload.get('utm', {})) if payload.get('utm') is not None else None,
        payload.get('context', 'lead'),
        payload.get('timestamp') or datetime.utcnow().isoformat(),
    ))
    conn.commit()
    rowid = cur.lastrowid
    conn.close()
    return rowid

def list_leads(limit=100):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute('''
      SELECT id, name, email, phone, userType, interests, consent, utm, source, timestamp
      FROM leads
      ORDER BY id DESC
      LIMIT ?
    ''', (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    for r in rows:
        r['consent'] = bool(r['consent'])
        r['interests'] = json.loads(r['interests']) if r['interests'] else []
        r['utm'] = json.loads(r['utm']) if r['utm'] else {}
    return rows

ensure_db()

app = Flask(__name__)
ALLOWED_ORIGIN = os.environ.get('ALLOWED_ORIGIN', '*')
CORS(app, origins=ALLOWED_ORIGIN)

@app.get('/api/health')
def health():
    return jsonify({ 'ok': True, 'service': 'fixo-landing-api', 'version': '1.0.0' })

@app.post('/api/leads')
def create_lead():
    data = request.get_json(silent=True) or {}
    email = data.get('email')
    if not email or '@' not in email:
        return jsonify({ 'ok': False, 'message': 'Email inválido' }), 400
    try:
        lead_id = insert_lead(data)
        return jsonify({ 'ok': True, 'id': lead_id }), 201
    except Exception as e:
        print('Error insertando lead:', e)
        return jsonify({ 'ok': False, 'message': 'Error del servidor' }), 500

@app.get('/api/leads')
def get_leads():
    try:
        limit = int(request.args.get('limit', 100))
        items = list_leads(limit)
        return jsonify({ 'ok': True, 'items': items })
    except Exception as e:
        print('Error listando leads:', e)
        return jsonify({ 'ok': False, 'message': 'Error del servidor' }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5050))
    app.run(host='0.0.0.0', port=port)