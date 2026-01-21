const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./db'); 
const bcrypt = require('bcryptjs'); 
const { format } = require('date-fns');
const multer = require('multer');
const xlsx = require('xlsx');

const app = express();
const PORT = process.env.PORT || 3000;

// Konfigurasi Upload (Multer) untuk Import Excel
const upload = multer({ storage: multer.memoryStorage() });

// =========================================================
// MIDDLEWARE
// =========================================================
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Logger sederhana
app.use((req, res, next) => {
    console.log(`[REQUEST] ${req.method} ${req.url}`);
    next();
});

// =========================================================
// 1. INITIAL DATA & DASHBOARD (GLOBAL STATE)
// =========================================================
app.get('/api/initial-data', async (req, res) => {
    try {
        // 1. Data Siswa
        const [students] = await db.query(`
            SELECT * FROM students 
            ORDER BY FIELD(status, 'Aktif', 'Lulus', 'Pindah', 'Keluar'), kelas ASC, nama ASC
        `);
        
        // 2. Data Pembayaran (500 Terakhir)
        const [payments] = await db.query("SELECT * FROM payments ORDER BY tanggal DESC, id DESC LIMIT 500");
        
        // 3. Data Kelas & Statistik Lunas/Nunggak
        const [classesData] = await db.query("SELECT * FROM classes ORDER BY nama_kelas");
        const classStats = await Promise.all(classesData.map(async (c) => {
            const [studentsInClass] = await db.query("SELECT id, nama FROM students WHERE kelas = ?", [c.nama_kelas]);
            let totalSiswa = studentsInClass.length;
            let siswaNunggak = 0;
            for (let s of studentsInClass) {
                const [tagihan] = await db.query("SELECT SUM(sisa) as totalSisa FROM bills WHERE nama_siswa = ? AND kelas = ?", [s.nama, c.nama_kelas]);
                if (tagihan[0].totalSisa > 0) siswaNunggak++;
            }
            return { 
                ...c, 
                jumlahSiswa: totalSiswa, 
                lunas: totalSiswa - siswaNunggak, 
                nunggak: siswaNunggak 
            };
        }));

        // 4. Data Chart (Pemasukan per Kelas)
        const chartData = {};
        payments.forEach(p => { 
            if (p.kelas) chartData[p.kelas] = (chartData[p.kelas] || 0) + Number(p.jumlah_bayar); 
        });
        
        // 5. Riwayat Tagihan Massal
        const [existingBills] = await db.query(`
            SELECT 
                nama_tagihan, 
                total as nominal, 
                MAX(tanggal_buat) as tanggal_buat, 
                COUNT(id) as jumlah_siswa, 
                SUM(total) as total_potensi
            FROM bills 
            GROUP BY nama_tagihan, total, tanggal_buat
            ORDER BY MAX(id) DESC
        `);

        const billStats = {
            totalKali: existingBills.length,
            totalNominal: existingBills.reduce((acc, curr) => acc + Number(curr.total_potensi), 0),
            totalSiswaTerkena: existingBills.reduce((acc, curr) => acc + Number(curr.jumlah_siswa), 0)
        };

        res.json({ 
            payments, 
            classes: classStats, 
            rawStudents: students, 
            chartData, 
            existingBills, 
            billStats 
        });

    } catch (err) {
        console.error("❌ ERROR INITIAL DATA:", err);
        res.status(500).json({ error: err.message });
    }
});

// =========================================================
// 2. PENGATURAN SEKOLAH (SETTINGS)
// =========================================================
app.get('/api/settings', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM school_settings WHERE id = 1");
        const settings = rows.length > 0 ? rows[0] : { nama_sekolah: 'Sekolah Belum Disetting' };
        res.json(settings);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/settings', async (req, res) => {
    try {
        const { nama, alamat, telepon, email, website, footer } = req.body;
        const sql = `
            INSERT INTO school_settings (id, nama_sekolah, alamat_sekolah, telepon, email, website, footer_kwitansi) 
            VALUES (1, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
            nama_sekolah=?, alamat_sekolah=?, telepon=?, email=?, website=?, footer_kwitansi=?
        `;
        await db.query(sql, [nama, alamat, telepon, email, website, footer, nama, alamat, telepon, email, website, footer]);
        res.json({ success: true, message: "Pengaturan sekolah berhasil disimpan." });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// =========================================================
// 3. MANAJEMEN SISWA (CRUD + IMPORT EXCEL)
// =========================================================
app.get('/api/students', async (req, res) => {
    try { const [rows] = await db.query(`SELECT * FROM students ORDER BY FIELD(status, 'Aktif', 'Lulus', 'Pindah', 'Keluar'), kelas ASC, nama ASC`); res.json(rows); } 
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/students', async (req, res) => {
    try {
        const { nis, nisn, nama, username, password, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, nama_wali, no_hp_wali, kelas, status } = req.body;
        const plainPassword = password || nis; 
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(plainPassword, salt);
        const finalUsername = username || nis;

        await db.query(`INSERT INTO students (nis, nisn, username, password, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, nama_wali, no_hp_wali, kelas, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
            [nis, nisn || null, finalUsername, hashedPassword, nama, jenis_kelamin || 'L', tempat_lahir || null, tanggal_lahir || null, alamat || null, nama_wali || null, no_hp_wali || null, kelas, status || 'Aktif']);
        res.json({ success: true, message: "Siswa ditambahkan." });
    } catch (e) { 
        if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ success: false, message: "NIS sudah terdaftar!" });
        res.status(500).json({ success: false, message: e.message }); 
    }
});

app.put('/api/students/:id', async (req, res) => {
    const conn = await db.getConnection(); 
    try {
        await conn.beginTransaction();
        const studentId = req.params.id;
        const { nis, nisn, username, password, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, nama_wali, no_hp_wali, kelas, status } = req.body;

        const [oldData] = await conn.query("SELECT * FROM students WHERE id = ?", [studentId]);
        if (oldData.length === 0) { await conn.rollback(); return res.status(404).json({ success: false }); }
        const oldName = oldData[0].nama; const oldClass = oldData[0].kelas;

        let passwordQuery = ""; let params = [nis, nisn, username || nis, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, nama_wali, no_hp_wali, kelas, status];
        if (password && password.trim() !== "") {
            const salt = await bcrypt.genSalt(10); const hashedPassword = await bcrypt.hash(password, salt);
            passwordQuery = ", password=?"; params.push(hashedPassword);
        }
        params.push(studentId);

        await conn.query(`UPDATE students SET nis=?, nisn=?, username=?, nama=?, jenis_kelamin=?, tempat_lahir=?, tanggal_lahir=?, alamat=?, nama_wali=?, no_hp_wali=?, kelas=?, status=? ${passwordQuery} WHERE id=?`, params);

        // SYNC DATA JIKA NAMA/KELAS BERUBAH
        if (oldName !== nama || oldClass !== kelas) {
            await conn.query("UPDATE payments SET nama = ?, kelas = ? WHERE nama = ? AND kelas = ?", [nama, kelas, oldName, oldClass]);
            await conn.query("UPDATE bills SET nama_siswa = ?, kelas = ? WHERE nama_siswa = ? AND kelas = ?", [nama, kelas, oldName, oldClass]);
            await conn.query("UPDATE scholarship_recipients SET nama_siswa = ?, kelas = ? WHERE nama_siswa = ? AND kelas = ?", [nama, kelas, oldName, oldClass]);
        }
        await conn.commit(); res.json({ success: true });
    } catch (e) { await conn.rollback(); res.status(500).json({ success: false, message: e.message }); } finally { conn.release(); }
});

app.delete('/api/students/:id', async (req, res) => {
    try { await db.query("DELETE FROM students WHERE id=?", [req.params.id]); res.json({ success: true }); } catch (e) { res.status(500).json({success:false}); }
});

// --- FITUR IMPORT EXCEL ---
app.get('/api/students/template', (req, res) => {
    try {
        const wb = xlsx.utils.book_new();
        const headers = [{ "NIS": "1001", "NISN": "0012345678", "Nama Lengkap": "Contoh Siswa", "Kelas": "10 IPA", "Jenis Kelamin (L/P)": "L", "Tempat Lahir": "Jakarta", "Tanggal Lahir (YYYY-MM-DD)": "2010-01-01", "Alamat": "Jl. Contoh No. 1", "Nama Wali": "Bapak Contoh", "No HP Wali": "08123456789" }];
        const ws = xlsx.utils.json_to_sheet(headers);
        ws['!cols'] = [{wch:10}, {wch:15}, {wch:30}, {wch:10}, {wch:5}, {wch:15}, {wch:15}, {wch:30}, {wch:20}, {wch:15}];
        xlsx.utils.book_append_sheet(wb, ws, "Template Siswa");
        const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Disposition', 'attachment; filename="Template_Import_Siswa.xlsx"');
        res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
    } catch (err) { res.status(500).send(err.message); }
});

app.post('/api/students/import', upload.single('file'), async (req, res) => {
    const conn = await db.getConnection();
    try {
        if (!req.file) return res.status(400).json({ success: false, message: "File tidak ditemukan." });
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const rawData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
        if (rawData.length === 0) return res.status(400).json({ success: false, message: "File Excel kosong." });

        await conn.beginTransaction();
        let successCount = 0;
        let errors = [];

        for (const [index, row] of rawData.entries()) {
            const nis = row['NIS'];
            const nama = row['Nama Lengkap'];
            const kelas = row['Kelas'];
            
            if (!nis || !nama || !kelas) { errors.push(`Baris ${index + 2}: NIS/Nama/Kelas kosong.`); continue; }

            const [exist] = await conn.query("SELECT id FROM students WHERE nis = ?", [nis]);
            if (exist.length > 0) { errors.push(`Baris ${index + 2}: NIS ${nis} sudah ada.`); continue; }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(String(nis), salt);

            await conn.query(`INSERT INTO students (nis, nisn, username, password, nama, jenis_kelamin, tempat_lahir, tanggal_lahir, alamat, nama_wali, no_hp_wali, kelas, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Aktif')`, 
                [nis, row['NISN']||null, String(nis), hashedPassword, nama, row['Jenis Kelamin (L/P)']||'L', row['Tempat Lahir']||null, row['Tanggal Lahir (YYYY-MM-DD)']||null, row['Alamat']||null, row['Nama Wali']||null, row['No HP Wali']||null, kelas]);
            successCount++;
        }
        await conn.commit();
        res.json({ success: true, message: `Sukses import ${successCount} siswa.`, errors });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: "Format Excel salah." }); } finally { conn.release(); }
});

// --- FITUR KENAIKAN KELAS MASSAL ---
app.post('/api/students/promote', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const { studentIds, targetClass, targetStatus } = req.body;
        if (!studentIds || studentIds.length === 0) return res.status(400).json({ success: false, message: "Pilih siswa." });
        const [students] = await conn.query("SELECT id, nama, kelas FROM students WHERE id IN (?)", [studentIds]);
        
        for (let s of students) {
            await conn.query("UPDATE students SET kelas = ?, status = ? WHERE id = ?", [targetClass, targetStatus, s.id]);
            if (s.kelas !== targetClass) {
                await conn.query("UPDATE bills SET kelas = ? WHERE nama_siswa = ? AND kelas = ?", [targetClass, s.nama, s.kelas]);
                await conn.query("UPDATE payments SET kelas = ? WHERE nama = ? AND kelas = ?", [targetClass, s.nama, s.kelas]);
                await conn.query("UPDATE scholarship_recipients SET kelas = ? WHERE nama_siswa = ? AND kelas = ?", [targetClass, s.nama, s.kelas]);
            }
        }
        await conn.commit(); res.json({ success: true, message: `Berhasil memproses ${studentIds.length} siswa.` });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

// =========================================================
// 4. MANAJEMEN KELAS
// =========================================================
app.post('/api/classes', async (req, res) => { try { await db.query("INSERT INTO classes (nama_kelas) VALUES (?)", [req.body.nama_kelas]); res.json({ success: true }); } catch (err) { res.status(500).json({ success: false, message: err.message }); } });
app.put('/api/classes/:id', async (req, res) => { try { await db.query("UPDATE classes SET nama_kelas = ? WHERE id = ?", [req.body.nama_kelas, req.params.id]); res.json({ success: true }); } catch (err) { res.status(500).json({ success: false, message: err.message }); } });
app.delete('/api/classes/:id', async (req, res) => { try { await db.query("DELETE FROM classes WHERE id = ?", [req.params.id]); res.json({ success: true }); } catch (err) { res.status(500).json({ success: false, message: err.message }); } });

// =========================================================
// 5. MODUL BEASISWA (LOGIKA PERSEN & OTOMATIS)
// =========================================================
app.get('/api/scholarships/types', async (req, res) => {
    try {
        const sql = `SELECT t.id, t.nama_beasiswa, t.nominal_per_siswa, t.jenis_nilai, COUNT(r.id) as jumlah_penerima, (COUNT(r.id) * t.nominal_per_siswa) as total_anggaran FROM scholarship_types t LEFT JOIN scholarship_recipients r ON t.id = r.type_id GROUP BY t.id`;
        const [rows] = await db.query(sql); res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/scholarships/types', async (req, res) => {
    try {
        const { nama, nominal } = req.body;
        // Default jenis_nilai = nominal (jika mau persen, edit di DB manual sementara)
        await db.query("INSERT INTO scholarship_types (nama_beasiswa, nominal_per_siswa, jenis_nilai) VALUES (?, ?, 'nominal')", [nama, nominal]);
        res.json({ success: true, message: "Jenis beasiswa ditambahkan." });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/scholarships/:typeId/recipients', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM scholarship_recipients WHERE type_id = ? ORDER BY tanggal_terima DESC", [req.params.typeId]); res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/scholarships/recipients', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const { typeId, nama, kelas, nis, tanggal } = req.body;

        const [exist] = await conn.query("SELECT id FROM scholarship_recipients WHERE type_id = ? AND nis = ?", [typeId, nis]);
        if(exist.length > 0) { await conn.rollback(); return res.status(400).json({ success: false, message: "Siswa sudah menerima beasiswa ini." }); }

        const [typeInfo] = await conn.query("SELECT * FROM scholarship_types WHERE id = ?", [typeId]);
        const jenisNilai = typeInfo[0].jenis_nilai;
        const nilaiMaster = Number(typeInfo[0].nominal_per_siswa);
        const namaProgram = typeInfo[0].nama_beasiswa;

        // Ambil Tagihan Belum Lunas
        const [bills] = await conn.query("SELECT * FROM bills WHERE nama_siswa = ? AND kelas = ? AND sisa > 0 ORDER BY id ASC", [nama, kelas]);

        let nominalDidapat = 0;
        if (jenisNilai === 'nominal') {
            nominalDidapat = nilaiMaster;
        } else {
            // Persen: Hitung dari total sisa tagihan saat ini
            const totalHutang = bills.reduce((acc, curr) => acc + Number(curr.sisa), 0);
            nominalDidapat = totalHutang * (nilaiMaster / 100);
        }

        let sisaDana = nominalDidapat;
        let totalTerpakai = 0;

        for (let bill of bills) {
            if (sisaDana <= 0) break;
            
            let bayarKeBillIni = 0;
            if (jenisNilai === 'persen') {
                bayarKeBillIni = bill.sisa * (nilaiMaster / 100);
            } else {
                bayarKeBillIni = Math.min(bill.sisa, sisaDana);
            }

            await conn.query(`UPDATE bills SET terbayar = terbayar + ?, sisa = sisa - ?, status = CASE WHEN (sisa - ?) <= 0 THEN 'Lunas' ELSE 'Belum Lunas' END WHERE id = ?`, 
                [bayarKeBillIni, bayarKeBillIni, bayarKeBillIni, bill.id]);

            sisaDana -= bayarKeBillIni;
            totalTerpakai += bayarKeBillIni;
        }

        let paymentId = null;
        if (totalTerpakai > 0) {
            const transId = `BEA-${Date.now()}`;
            const [payResult] = await conn.query(`INSERT INTO payments (trans_id, tanggal, kelas, nama, jumlah_bayar, penerima, keterangan) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [transId, tanggal, kelas, nama, totalTerpakai, 'Sistem (Beasiswa)', `Otomatis: ${namaProgram} (${jenisNilai==='persen'?nilaiMaster+'%':''})`]);
            paymentId = payResult.insertId;
        }

        await conn.query("INSERT INTO scholarship_recipients (type_id, payment_id, nama_siswa, kelas, nis, tanggal_terima) VALUES (?, ?, ?, ?, ?, ?)", 
            [typeId, paymentId, nama, kelas, nis, tanggal]);

        await conn.commit(); res.json({ success: true, message: `Beasiswa diterapkan. Potongan: Rp ${totalTerpakai.toLocaleString('id-ID')}.` });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

app.delete('/api/scholarships/recipients/:id', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const recipientId = req.params.id;
        const [recipients] = await conn.query("SELECT * FROM scholarship_recipients WHERE id = ?", [recipientId]);
        if (recipients.length === 0) { await conn.rollback(); return res.status(404).json({ success: false, message: "Data tidak ditemukan." }); }
        
        const data = recipients[0];

        // Rollback Keuangan
        if (data.payment_id) {
            const [payments] = await conn.query("SELECT * FROM payments WHERE id = ?", [data.payment_id]);
            if (payments.length > 0) {
                const nominalDikembalikan = payments[0].jumlah_bayar;
                const [paidBills] = await conn.query("SELECT * FROM bills WHERE nama_siswa = ? AND kelas = ? AND terbayar > 0 ORDER BY id DESC", [data.nama_siswa, data.kelas]);

                let sisaRefund = nominalDikembalikan;
                for (let bill of paidBills) {
                    if (sisaRefund <= 0) break;
                    const tarikKembali = Math.min(bill.terbayar, sisaRefund);
                    await conn.query(`UPDATE bills SET terbayar = terbayar - ?, sisa = sisa + ?, status = 'Belum Lunas' WHERE id = ?`, [tarikKembali, tarikKembali, bill.id]);
                    sisaRefund -= tarikKembali;
                }
                await conn.query("DELETE FROM payments WHERE id = ?", [data.payment_id]);
            }
        }
        await conn.query("DELETE FROM scholarship_recipients WHERE id = ?", [recipientId]);
        await conn.commit(); res.json({ success: true, message: "Beasiswa dibatalkan. Tagihan dikembalikan." });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

// =========================================================
// 6. MANAJEMEN TAGIHAN & PEMBAYARAN
// =========================================================
app.get('/api/arrears', async (req, res) => {
    try {
        const keyword = req.query.search ? `%${req.query.search}%` : '%';
        const [rows] = await db.query(`SELECT nama_siswa as nama, kelas, SUM(total) as totalTagihan, SUM(terbayar) as terbayar, SUM(sisa) as sisa FROM bills WHERE nama_siswa LIKE ? OR kelas LIKE ? GROUP BY nama_siswa, kelas ORDER BY sisa DESC, nama ASC`, [keyword, keyword]);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/bills/generate', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const { billName, amount, targetClasses } = req.body; 
        if (!targetClasses || targetClasses.length === 0) return res.json({ success: false, message: "Pilih kelas." });
        const [students] = await conn.query("SELECT * FROM students WHERE kelas IN (?)", [targetClasses]);
        
        // Cek Beasiswa Persen
        const [scholarships] = await conn.query(`SELECT r.nis, t.nominal_per_siswa as persen FROM scholarship_recipients r JOIN scholarship_types t ON r.type_id = t.id WHERE t.jenis_nilai = 'persen'`);
        const discountMap = {}; scholarships.forEach(s => { discountMap[s.nis] = s.persen; });

        let count = 0; const now = new Date();
        for (let s of students) {
            const billCode = `BILL-${Math.floor(100000 + Math.random() * 900000)}`;
            let nominalTagihan = Number(amount);
            let terbayarAwal = 0;
            let statusAwal = 'Belum Lunas';
            let ketDiskon = null;

            if (discountMap[s.nis]) {
                const diskon = Number(discountMap[s.nis]);
                terbayarAwal = nominalTagihan * (diskon / 100);
                if (terbayarAwal >= nominalTagihan) statusAwal = 'Lunas';
                ketDiskon = `Potongan Otomatis ${diskon}%`;
            }

            const [billRes] = await conn.query(`INSERT INTO bills (id_tagihan_code, nama_tagihan, kelas, nama_siswa, total, terbayar, sisa, status, tanggal_buat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
                [billCode, billName, s.kelas, s.nama, nominalTagihan, terbayarAwal, nominalTagihan - terbayarAwal, statusAwal, now]);

            if (terbayarAwal > 0) {
                const transId = `AUTO-${Date.now()}-${count}`;
                await conn.query(`INSERT INTO payments (trans_id, tanggal, kelas, nama, jumlah_bayar, penerima, keterangan, bill_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [transId, now, s.kelas, s.nama, terbayarAwal, 'Sistem (Auto)', ketDiskon || 'Beasiswa Otomatis', billRes.insertId]);
            }
            count++;
        }
        await conn.commit(); res.json({ success: true, message: `Sukses generate tagihan untuk ${count} siswa.` });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

app.post('/api/bills/single', async (req, res) => {
    try {
        const { billName, amount, studentId } = req.body;
        const [student] = await db.query("SELECT * FROM students WHERE id = ?", [studentId]);
        if (student.length === 0) return res.status(404).json({ success: false, message: "Siswa tidak ditemukan." });
        const s = student[0];
        const billCode = `BILL-${Math.floor(100000 + Math.random() * 900000)}`;
        await db.query(`INSERT INTO bills (id_tagihan_code, nama_tagihan, kelas, nama_siswa, total, terbayar, sisa, status, tanggal_buat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [billCode, billName, s.kelas, s.nama, amount, 0, amount, 'Belum Lunas', new Date()]);
        res.json({ success: true, message: `Berhasil menambahkan tagihan untuk ${s.nama}.` });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.delete('/api/bills/batch', async (req, res) => {
    try {
        const { nama, date, nominal } = req.query; 
        const [check] = await db.query(`SELECT COUNT(id) as paid_count FROM bills WHERE nama_tagihan = ? AND tanggal_buat = ? AND total = ? AND terbayar > 0`, [nama, date, nominal]);
        if (check[0].paid_count > 0) return res.status(400).json({ success: false, message: `Gagal! Ada ${check[0].paid_count} siswa yang sudah membayar.` });
        const [result] = await db.query(`DELETE FROM bills WHERE nama_tagihan = ? AND tanggal_buat = ? AND total = ? AND terbayar = 0`, [nama, date, nominal]);
        res.json({ success: true, message: `Sukses! ${result.affectedRows} tagihan dibatalkan.` });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/student/details', async (req, res) => {
    try {
        const { nama, kelas } = req.query;
        const [student] = await db.query("SELECT * FROM students WHERE nama = ? AND kelas = ?", [nama, kelas]);
        const [payments] = await db.query("SELECT * FROM payments WHERE nama = ? AND kelas = ? ORDER BY tanggal DESC", [nama, kelas]);
        const [beasiswa] = await db.query(`SELECT t.nama_beasiswa, r.tanggal_terima FROM scholarship_recipients r JOIN scholarship_types t ON r.type_id = t.id WHERE r.nama_siswa = ? AND r.kelas = ?`, [nama, kelas]);
        res.json({ student: student[0] || {}, payments: payments || [], beasiswa: beasiswa[0] || null });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/student/tunggakan_total', async (req, res) => {
    try { const [rows] = await db.query("SELECT SUM(sisa) as totalSisa FROM bills WHERE nama_siswa = ? AND kelas = ?", [req.query.nama, req.query.kelas]); res.json({ totalSisa: rows[0].totalSisa || 0 }); } catch (err) { res.status(500).json({ error: err.message }); }
});
app.get('/api/bills/student', async (req, res) => {
    try { const [rows] = await db.query("SELECT id as rowId, nama_tagihan as namaTagihan, total as nominal, sisa FROM bills WHERE nama_siswa = ? AND kelas = ? AND sisa > 0 ORDER BY id DESC", [req.query.nama, req.query.kelas]); res.json(rows); } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/payments', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const { id, tanggal, kelas, nama, jumlahBayar, penerima, keterangan, billRowId } = req.body;
        if (id) {
             await conn.query("UPDATE payments SET jumlah_bayar=?, penerima=?, tanggal=? WHERE id=?", [jumlahBayar, penerima, tanggal, id]);
        } else {
            const transId = `TRX-${Date.now()}`;
            await conn.query("INSERT INTO payments (trans_id, tanggal, kelas, nama, jumlah_bayar, penerima, keterangan, bill_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [transId, tanggal, kelas, nama, jumlahBayar, penerima, keterangan, billRowId || null]);
            if (billRowId) {
                await conn.query(`UPDATE bills SET terbayar = terbayar + ?, sisa = total - (terbayar + ?), status = CASE WHEN (total - (terbayar + ?)) <= 0 THEN 'Lunas' ELSE 'Belum Lunas' END WHERE id = ?`, [jumlahBayar, jumlahBayar, jumlahBayar, billRowId]);
            }
        }
        await conn.commit(); res.json({ success: true });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

app.delete('/api/payments/:id', async (req, res) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const paymentId = req.params.id;
        const [payData] = await conn.query("SELECT * FROM payments WHERE id = ?", [paymentId]);
        if (payData.length === 0) { await conn.rollback(); return res.status(404).json({ success: false }); }
        const { jumlah_bayar, bill_id } = payData[0];
        if (bill_id) {
            await conn.query(`UPDATE bills SET terbayar = terbayar - ?, sisa = sisa + ?, status = 'Belum Lunas' WHERE id = ?`, [jumlah_bayar, jumlah_bayar, bill_id]);
        }
        await conn.query("DELETE FROM payments WHERE id = ?", [paymentId]);
        await conn.commit(); res.json({ success: true });
    } catch (err) { await conn.rollback(); res.status(500).json({ success: false, message: err.message }); } finally { conn.release(); }
});

app.get('/api/payments/:id', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM payments WHERE id = ?", [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: "Data tidak ditemukan" });
        res.json(rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ROUTE SPA
app.get(/.*/, (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
});