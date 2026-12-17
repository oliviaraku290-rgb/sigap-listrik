import express from 'express';
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch {} // .env opsional
const { DB_HOST = 'localhost', DB_USER = 'root', DB_PASSWORD = '' } = process.env;
const akun = { host: DB_HOST, user: DB_USER, password: DB_PASSWORD };

// Buat database dan tabel otomatis
const awal = await mysql.createConnection({ ...akun, multipleStatements: true });
await awal.query(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
await awal.end();
const db = mysql.createPool({ ...akun, database: 'sigaplistrik' });
const app = express();
app.use(express.json({ limit: '2mb' }));

app.use(express.static(fileURLToPath(new URL('../client/dist', import.meta.url))));

app.get('/api/laporan', async (req, res) => {
  const [laporan] = await db.query('SELECT * FROM laporan ORDER BY id DESC');
  const [log] = await db.query('SELECT * FROM status_log');
  const [pesan] = await db.query('SELECT * FROM pesan ORDER BY id');
  res.json(laporan.map(l => ({
    ...l,
    waktuStatus: Object.fromEntries(log.filter(s => s.laporan_id === l.id).map(s => [s.status, s.waktu])),
    pesan: pesan.filter(p => p.laporan_id === l.id),
  })));
});

app.post('/api/laporan', async (req, res) => {
  const { jenis, lokasi, deskripsi = '', foto = null } = req.body;
  if (!jenis || !lokasi?.trim()) return res.status(400).json({ error: 'Jenis dan lokasi wajib diisi' });
  const [r] = await db.execute('INSERT INTO laporan (jenis, lokasi, deskripsi, foto) VALUES (?,?,?,?)',
    [jenis, lokasi.trim(), deskripsi.trim(), foto]);
  await db.execute('INSERT INTO status_log (laporan_id, status) VALUES (?,0)', [r.insertId]);
  res.status(201).json({ id: r.insertId });
});

app.patch('/api/laporan/:id/status', async (req, res) => {
  const { id } = req.params;
  const [r] = await db.execute('UPDATE laporan SET status = status + 1 WHERE id = ? AND status < 5', [id]);
  if (r.affectedRows) await db.execute(
    'INSERT INTO status_log (laporan_id, status) SELECT id, status FROM laporan WHERE id = ?', [id]);
  res.json({ ok: true });
});

app.post('/api/laporan/:id/pesan', async (req, res) => {
  const { dari, teks } = req.body;
  if (!teks?.trim()) return res.status(400).json({ error: 'Pesan kosong' });
  await db.execute('INSERT INTO pesan (laporan_id, dari, teks) VALUES (?,?,?)', [req.params.id, dari, teks.trim()]);
  res.status(201).json({ ok: true });
});

app.listen(3001, () => console.log('Buka http://localhost:3001 (jangan tutup jendela ini)'));
