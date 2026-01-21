const db = require('./db');

async function fixDatabase() {
    console.log("⏳ Sedang memperbaiki struktur database...");

    try {
        const conn = await db.getConnection();

        // 1. Buat Tabel KELAS
        await conn.query(`
            CREATE TABLE IF NOT EXISTS classes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nama_kelas VARCHAR(50) NOT NULL UNIQUE
            )
        `);
        console.log("✅ Tabel Classes: OK");

        // 2. Isi Data KELAS (Dummy)
        await conn.query(`
            INSERT IGNORE INTO classes (nama_kelas) VALUES 
            ('X-1'), ('X-2'), ('XI-IPA'), ('XI-IPS'), ('XII-IPA'), ('XII-IPS')
        `);
        console.log("✅ Data Kelas: OK");

        // 3. Tambah Kolom 'tanggal_buat' di Tabel Bills
        // Kita pakai try-catch khusus agar tidak error jika kolom sudah ada
        try {
            await conn.query(`ALTER TABLE bills ADD COLUMN tanggal_buat DATETIME DEFAULT CURRENT_TIMESTAMP`);
            console.log("✅ Kolom tanggal_buat: Berhasil ditambahkan");
        } catch (err) {
            if (err.code === 'ER_DUP_FIELDNAME') {
                console.log("✅ Kolom tanggal_buat: Sudah ada (Aman)");
            } else {
                throw err;
            }
        }

        // 4. Pastikan Tabel Lain Ada (Siswa, Pembayaran, Beasiswa)
        await conn.query(`
            CREATE TABLE IF NOT EXISTS students (
                id INT AUTO_INCREMENT PRIMARY KEY,
                kelas VARCHAR(50) NOT NULL,
                nama VARCHAR(100) NOT NULL,
                UNIQUE KEY unique_siswa (kelas, nama)
            )
        `);
        
        await conn.query(`
            CREATE TABLE IF NOT EXISTS payments (
                id INT AUTO_INCREMENT PRIMARY KEY,
                trans_id VARCHAR(50),
                tanggal DATE,
                kelas VARCHAR(50),
                nama VARCHAR(100),
                jumlah_bayar DECIMAL(15, 2),
                penerima VARCHAR(100),
                keterangan TEXT,
                bill_id INT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // 5. Isi Data Siswa Contoh
        await conn.query(`INSERT IGNORE INTO students (kelas, nama) VALUES ('X-1', 'Siswa Percobaan')`);
        console.log("✅ Data Dummy Siswa: OK");

        console.log("\n🎉 SUKSES! Database sudah diperbaiki.");
        process.exit(0);

    } catch (err) {
        console.error("\n❌ GAGAL MEMPERBAIKI DATABASE:", err.message);
        process.exit(1);
    }
}

fixDatabase();