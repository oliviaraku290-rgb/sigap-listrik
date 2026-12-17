import { useEffect, useRef, useState } from 'react';

const LANGKAH = ['Laporan diterima', 'Laporan diverifikasi', 'Petugas ditugaskan', 'Petugas menuju lokasi', 'Sedang ditangani', 'Selesai'];
const BALASAN = ['Laporan Anda sudah kami terima dan akan segera diverifikasi.', 'Laporan sedang diverifikasi. Petugas akan segera ditugaskan.', 'Petugas sudah ditugaskan dan sedang bersiap berangkat.', 'Petugas sedang menuju lokasi. Mohon ditunggu ya.', 'Petugas sedang menangani gangguan di lokasi Anda.', 'Laporan sudah selesai ditangani. Terima kasih.'];
const JENIS = ['Listrik padam', 'Listrik berkedip', 'Kabel putus atau jatuh', 'Meteran bermasalah', 'Lainnya'];
const MENU = [['lapor', '📝', 'Lapor'], ['status', '📍', 'Status'], ['chat', '💬', 'Chat'], ['riwayat', '🕘', 'Riwayat'], ['petugas', '👷', 'Petugas']];
const jam = t => new Date(t).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

async function api(url, method = 'GET', body) {
  const r = await fetch('/api/laporan' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error('Gagal terhubung ke server');
  return r.json();
}

async function kecilkanFoto(file) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, 600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * s; c.height = img.height * s;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}

const Lencana = ({ s }) => <span className={'lencana s' + (s === 0 ? 0 : s >= 5 ? 2 : 1)}>{LANGKAH[s]}</span>;

function FormLapor({ kirim }) {
  const [foto, setFoto] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  async function pilih(e) {
    const f = e.target.files[0];
    try { setFoto(f ? await kecilkanFoto(f) : null); } catch { setFoto(null); e.target.value = ''; alert('Foto tidak bisa dibaca'); }
  }
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    setSibuk(true);
    await kirim({ ...data, foto });
    setSibuk(false);
  }
  return <form onSubmit={submit}>
    <label>Jenis gangguan</label>
    <select name="jenis">{JENIS.map(j => <option key={j}>{j}</option>)}</select>
    <label>Lokasi</label>
    <input name="lokasi" required pattern=".*\S.*" maxLength="255" placeholder="Contoh: Jl. Yos Sudarso, Manokwari" />
    <label>Keterangan</label>
    <textarea name="deskripsi" rows="3" placeholder="Ceritakan singkat kondisinya" />
    <label>Foto (opsional)</label>
    <input type="file" accept="image/*" onChange={pilih} />
    {foto && <img className="foto" src={foto} alt="Pratinjau foto" />}
    <button className="utama" disabled={sibuk}>{sibuk ? 'Mengirim...' : 'Kirim laporan'}</button>
  </form>;
}

function Chat({ l, kirim, mengetik }) {
  const [teks, setTeks] = useState('');
  const bawah = useRef(null);
  useEffect(() => { bawah.current?.scrollIntoView(); }, [l.pesan.length, mengetik]);
  const kirimTeks = e => { e.preventDefault(); if (teks.trim()) { kirim(teks); setTeks(''); } };
  return <>
    <div className="chathead"><b>Petugas PLN</b> <Lencana s={l.status} /><br /><small>{l.jenis} - {l.lokasi}</small></div>
    <div className="chatlist">
      {!l.pesan.length && <p className="kosong">Belum ada pesan. Tulis pesan pertama ke petugas.</p>}
      {l.pesan.map(p => <div key={p.id} className={'gelembung dari-' + p.dari}>{p.teks}<small>{p.dari === 'petugas' ? 'Petugas' : 'Anda'} - {jam(p.waktu)}</small></div>)}
      {mengetik && <div className="ketik">Petugas sedang mengetik...</div>}
      <div ref={bawah} />
    </div>
    <div className="chips">{['Kapan petugas tiba?', 'Listrik masih padam', 'Terima kasih'].map(c => <button key={c} onClick={() => kirim(c)}>{c}</button>)}</div>
    <form className="chatinput" onSubmit={kirimTeks}>
      <input value={teks} onChange={e => setTeks(e.target.value)} maxLength="1000" placeholder="Tulis pesan ke petugas" />
      <button aria-label="Kirim">➤</button>
    </form>
  </>;
}

export default function App() {
  const [laporan, setLaporan] = useState([]);
  const [aktifId, setAktifId] = useState(null);
  const [halaman, setHalaman] = useState('lapor');
  const [toast, setToast] = useState('');
  const [mengetik, setMengetik] = useState(null);
  const l = laporan.find(x => x.id === aktifId) || laporan[0];

  const muat = async () => setLaporan(await api(''));
  const jalankan = async fn => { try { await fn(); await muat(); } catch (e) { setToast(e.message); } };
  useEffect(() => { jalankan(async () => {}); const t = setInterval(() => muat().catch(() => {}), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);

  const buatLaporan = data => jalankan(async () => {
    const { id } = await api('', 'POST', data);
    setAktifId(id); setHalaman('status'); setToast('Laporan terkirim');
  });
  const kirimPesan = (id, dari, teks) => jalankan(() => api(`/${id}/pesan`, 'POST', { dari, teks }));
  const kirimPelanggan = async teks => {
    const { id, status } = l;
    await kirimPesan(id, 'pelanggan', teks);
    setMengetik(id);
    setTimeout(async () => { await kirimPesan(id, 'petugas', BALASAN[status]); setMengetik(null); }, 1600);
  };

  let isi;
  if (halaman === 'lapor') isi = <FormLapor kirim={buatLaporan} />;
  else if (!l) isi = <p className="kosong">Belum ada laporan.<br />Buat laporan di menu Lapor.</p>;
  else if (halaman === 'chat') isi = <Chat key={l.id} l={l} kirim={kirimPelanggan} mengetik={mengetik === l.id} />;
  else if (halaman === 'riwayat') isi = laporan.map(x => <button key={x.id} className="kartu" onClick={() => { setAktifId(x.id); setHalaman('status'); }}>
    {x.foto && <img className="mini" src={x.foto} alt="" />}<b>{x.jenis}</b> <Lencana s={x.status} /><br />{x.lokasi}<br /><small>{jam(x.waktu)}</small></button>);
  else {
    const kartu = <div className="kartu"><b>{l.jenis}</b><br />{l.lokasi}<br /><small>{jam(l.waktu)}</small><br />{l.deskripsi}{l.foto && <img className="foto" src={l.foto} alt="Foto laporan" />}</div>;
    isi = halaman === 'status' ? <>
      {kartu}
      <div className="langkah">{LANGKAH.map((n, i) => <div key={n} className={`tahap ${i <= l.status ? 'selesai' : ''} ${i < l.status ? 'lanjut' : ''} ${i === l.status ? 'sekarang' : ''}`}>{n}{l.waktuStatus[i] && <small>{jam(l.waktuStatus[i])}</small>}</div>)}</div>
      <button className="tombolchat" onClick={() => setHalaman('chat')}>💬 Chat dengan petugas{l.pesan.length > 0 && ` (${l.pesan.length} pesan)`}</button>
    </> : <>
      <p><small>Halaman simulasi sisi petugas.</small></p>
      {kartu}<Lencana s={l.status} /><br />
      <button className="kecil" disabled={l.status >= 5} onClick={() => jalankan(() => api(`/${l.id}/status`, 'PATCH'))}>{l.status >= 5 ? 'Semua status sudah selesai' : 'Ubah ke: ' + LANGKAH[l.status + 1]}</button>
      <label>Balasan cepat</label>
      {[['Laporan diterima', 'Laporan diterima. Petugas segera ke lokasi.'], ['Estimasi 2 jam', 'Estimasi listrik menyala kembali sekitar 2 jam.'], ['Sudah ditangani', 'Gangguan sudah ditangani. Mohon dicek kembali.']].map(([n, t]) =>
        <button key={n} className="kecil" onClick={() => kirimPesan(l.id, 'petugas', t).then(() => setToast('Balasan terkirim'))}>{n}</button>)}
    </>;
  }

  return <div className="hp">
    <header><h1>SigapListrik</h1><small>Usulan perbaikan fitur Pengaduan PLN Mobile</small></header>
    <div className="banner">Prototipe usulan untuk tugas kuliah. Bukan aplikasi resmi PLN.</div>
    <main className={halaman === 'chat' && l ? 'chatmode' : ''}>{isi}</main>
    <nav>{MENU.map(([k, ikon, n]) => <button key={k} className={halaman === k ? 'aktif' : ''} onClick={() => setHalaman(k)}><span>{ikon}</span>{n}</button>)}</nav>
    {toast && <div id="toast">{toast}</div>}
  </div>;
}
