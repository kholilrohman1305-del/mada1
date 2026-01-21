CREATE DATABASE IF NOT EXISTS sekolah_db;
USE sekolah_db;

-- Tabel Siswa (Pengganti Sheet 'Data Siswa')
CREATE TABLE students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kelas VARCHAR(50) NOT NULL,
    nama VARCHAR(100) NOT NULL,
    UNIQUE KEY unique_siswa (kelas, nama)
);

-- Tabel Pembayaran (Pengganti Sheet 'Pembayaran')
CREATE TABLE payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trans_id VARCHAR(50),
    tanggal DATE,
    kelas VARCHAR(50),
    nama VARCHAR(100),
    jumlah_bayar DECIMAL(15, 2),
    penerima VARCHAR(100),
    keterangan TEXT,
    bill_id INT NULL, -- Relasi ke ID Tunggakan (jika ada)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabel Tunggakan (Pengganti Sheet 'Data Tunggakan')
CREATE TABLE bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_tagihan_code VARCHAR(50), -- ID Unik String (BILL-xxx)
    nama_tagihan VARCHAR(100),
    kelas VARCHAR(50),
    nama_siswa VARCHAR(100),
    total DECIMAL(15, 2) DEFAULT 0,
    terbayar DECIMAL(15, 2) DEFAULT 0,
    sisa DECIMAL(15, 2) DEFAULT 0,
    status ENUM('Lunas', 'Belum Lunas') DEFAULT 'Belum Lunas'
);

-- Tabel Beasiswa (Pengganti Sheet 'Beasiswa')
CREATE TABLE scholarships (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_beasiswa VARCHAR(50),
    tanggal DATE,
    kelas VARCHAR(50),
    nama_siswa VARCHAR(100),
    nama_beasiswa VARCHAR(100),
    nominal_diajukan DECIMAL(15, 2),
    nominal_terpakai DECIMAL(15, 2),
    sisa_beasiswa DECIMAL(15, 2),
    mode VARCHAR(50),
    catatan TEXT,
    admin VARCHAR(100)
);

-- Tabel Detail Pemakaian Beasiswa (Pengganti Sheet 'Detail Beasiswa')
CREATE TABLE scholarship_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_beasiswa VARCHAR(50),
    id_bill INT, -- Relasi ke tabel bills (Primary Key)
    id_tagihan_code VARCHAR(50),
    nama_tagihan VARCHAR(100),
    sisa_sebelum DECIMAL(15, 2),
    nominal_dipakai DECIMAL(15, 2),
    sisa_sesudah DECIMAL(15, 2)
);