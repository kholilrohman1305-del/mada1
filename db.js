const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// === TAMBAHAN: CEK KONEKSI SAAT STARTUP ===
pool.getConnection((err, connection) => {
    if (err) {
        console.error("❌ GAGAL KONEKSI DATABASE!");
        console.error("Pesan Error:", err.code);
        console.error("Penyebab:", err.sqlMessage);
    } else {
        console.log("✅ BERHASIL TERHUBUNG KE DATABASE!");
        connection.release();
    }
});

module.exports = pool.promise();