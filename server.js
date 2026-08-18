import express from 'express';
import cors from 'cors';
import fs from 'fs';

const app = express();
const PORT = 5000;
const DB_FILE = './database.json';

app.use(cors());
app.use(express.json());

const initialData = {
  users: [
    { id: '1', name: 'Admin Operasional KP', nip: 'ADM-2026-001', username: 'admin', password: 'admin123', role: 'Admin' },
    { id: '2', name: 'Ahmad Fauzi (PIC Pelimpahan)', nip: '199801202601', username: 'pic_ahmad', password: 'pic123', role: 'PIC' }
  ],
  subMenus: [
    { id: 'pln', title: 'Pelimpahan PLN', parent: 'pelimpahan', icon: 'Zap' },
    { id: 'klaim_pln', title: 'Klaim Transaksi PLN', parent: 'klaim', icon: 'AlertCircle' }
  ],
  workflowData: {
    pln_H0: [
      { id: 1, title: "1. Tarik Mutasi Cut-Off Core Banking", role: "Maker", desc: "Mengecek total mutasi kredit rekening Escrow PLN sesi berjalan.", details: ["Login Core Banking menu Inquiry Escrow PLN.", "Pilih cut-off sesi (11:30 / 15:30 WIB).", "Download mutasi kredit transaksi berhasil."] },
      { id: 2, title: "2. Input Form Pelimpahan H-0", role: "Maker", desc: "Membuat nota permohonan pelimpahan dana termin berjalan.", details: ["Siapkan nomor batch rekon dan rekening tujuan PLN.", "Lampirkan summary hasil tarikan cut-off.", "Kirim berkas ke Section Head (Checker)."] },
      { id: 3, title: "3. Verifikasi Saldo & Berkas", role: "Checker", desc: "Pemeriksaan kesesuaian saldo escrow dengan formulir pelimpahan.", details: ["Cross-check saldo realtime rekening escrow.", "Pastikan tidak ada data duplikasi.", "Setujui untuk diteruskan ke Signer."] },
      { id: 4, title: "4. Otorisasi Pemindahan Dana", role: "Signer", desc: "Otorisasi eksekusi pemindahbukuan ke rekening PLN.", details: ["Review nota dan lembar verifikasi.", "Berikan otorisasi tanda tangan digital.", "Rilis approval di Core Banking/RTGS."] },
      { id: 5, title: "5. Eksekusi Overbooking & Posting GL", role: "Maker", desc: "Penyelesaian jurnal pemindahbukuan dan pencetakan bukti.", details: ["Debit Rekening Escrow PLN Sentral.", "Kredit Rekening Giro PLN.", "Arsipkan bukti transaksi."] }
    ],
    pln_H1: [
      { id: 1, title: "1. Unduh File Rekon Portal PLN", role: "Maker", desc: "Menarik data settlement transaksi H-1 dari portal PLN.", details: ["Login ke portal settlement PLN.", "Download file rekon final kemarin.", "Ekstrak rekap transaksi."] },
      { id: 2, title: "2. Rekonsiliasi & Hitung Net Pelimpahan", role: "Maker", desc: "Gross Transaksi dikurangi porsi Fee/Margin Bank BRK.", details: ["Cocokkan gross file rekon dengan mutasi GL.", "Hitung hak Fee Sharing Bank.", "Tetapkan nilai transfer bersih ke PLN."] },
      { id: 3, title: "3. Validasi & Approval Rekonsiliasi", role: "Checker", desc: "Memastikan angka rekon klop 100% tanpa selisih.", details: ["Validasi lembar kerja rekon.", "Pastikan sisa saldo H-0 klop.", "Teruskan ke Signer."] },
      { id: 4, title: "4. Otorisasi Final Pelimpahan", role: "Signer", desc: "Persetujuan pemindahan sisa dana tagihan ke PLN.", details: ["Review rekon final.", "Otorisasi pelepasan dana final.", "Disposisi ke Pembukuan GL."] },
      { id: 5, title: "5. Jurnal Pengakuan Fee & Tutup Buku", role: "Maker", desc: "Posting porsi Fee Bank ke Pendapatan Operasional.", details: ["Debit Escrow PLN sebesar net pelimpahan.", "Kredit Giro PLN.", "Kredit Pos Pendapatan Fee Bank BRK."] }
    ],
    klaim_pln: [
      { id: 1, title: "1. Penerimaan Tiket Komplain Cabang", role: "Maker", desc: "Menerima laporan token listrik gantung/tidak keluar.", details: ["Cek no. referensi core banking.", "Catat ID Pelanggan PLN.", "Cek mutasi debit rekening nasabah."] },
      { id: 2, title: "2. Investigasi Log ke Portal PLN", role: "Maker", desc: "Pengecekan respon transaksi di agregator PLN.", details: ["Cek status respon (Sukses/Gagal).", "Jika Sukses: Ambil 20 digit token listrik.", "Jika Gagal: Buat tiket Reversal GL."] },
      { id: 3, title: "3. Verifikasi Tindakan Checker", role: "Checker", desc: "Validasi Push Token atau persetujuan Reversal Saldo.", details: ["Pastikan saldo rekening perantara sesuai.", "Approve perintah reversal/token."] },
      { id: 4, title: "4. Eksekusi & Closing Tiket", role: "Signer / Maker", desc: "Kirim token ke nasabah atau reversal saldo tabungan.", details: ["Posting jurnal pengembalian dana.", "Kirim notifikasi penyelesaian ke cabang."] }
    ]
  },
  permissionRequest: {
    status: 'none',
    actionType: 'edit_workflow',
    targetModuleId: 'pln',
    targetModuleTitle: 'Pelimpahan PLN',
    newSubmenuParent: 'pelimpahan',
    newSubmenuName: '',
    picName: '',
    picNip: '',
    picNik: '',
    note: '',
    timestamp: ''
  }
};

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
}

app.get('/api/data', (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Gagal membaca database" });
  }
});

app.post('/api/save', (req, res) => {
  try {
    const current = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    const updated = { ...current, ...req.body };
    fs.writeFileSync(DB_FILE, JSON.stringify(updated, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Gagal menyimpan database" });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server database BRK-Flow berjalan pada port ${PORT}`);
});