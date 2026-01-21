// js/print-helper.js

async function printReceipt(paymentId) {
    try {
        // 1. Ambil Data Pembayaran
        const payment = await apiCall(`/api/payments/${paymentId}`);
        if (!payment) return alert("Data pembayaran tidak ditemukan.");

        // 2. Ambil Data Pengaturan Sekolah (Cek Global State dulu, kalau kosong baru fetch)
        let settings = appData.settings;
        if (!settings) {
            settings = await apiCall('/api/settings');
            appData.settings = settings; // Simpan ke cache
        }

        // Default value jika kosong
        const sekolah = settings.nama_sekolah || "SKS ADMIN";
        const alamat = settings.alamat_sekolah || "-";
        const kontak = [settings.telepon, settings.email].filter(Boolean).join(' | ');
        const footerNote = settings.footer_kwitansi || "Simpan tanda terima ini sebagai bukti pembayaran yang sah.";

        // Format Data
        const tgl = new Date(payment.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
        const terbilang = katakan(payment.jumlah_bayar) + " Rupiah";

        // HTML Kwitansi
        const receiptWindow = window.open('', '', 'width=800,height=600');
        const content = `
        <html>
        <head>
            <title>Kwitansi - ${payment.trans_id}</title>
            <style>
                body { font-family: 'Courier New', Courier, monospace; padding: 40px; color: #000; }
                .container { border: 2px solid #333; padding: 30px; position: relative; max-width: 800px; margin: auto; }
                .header { text-align: center; border-bottom: 2px double #333; padding-bottom: 15px; margin-bottom: 25px; }
                .school-name { font-size: 26px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px; }
                .address { font-size: 12px; margin-top: 5px; }
                .title { text-align: center; font-size: 20px; font-weight: bold; text-decoration: underline; margin: 20px 0; letter-spacing: 1px; }
                .row { display: flex; margin-bottom: 12px; font-size: 14px; }
                .label { width: 180px; font-weight: bold; }
                .sep { width: 20px; }
                .value { flex: 1; border-bottom: 1px dotted #ccc; text-transform: uppercase; }
                .amount-box { margin-top: 30px; padding: 15px; border: 2px solid #000; font-weight: bold; font-size: 22px; display: inline-block; background: #f0f0f0; box-shadow: 3px 3px 0px #ccc; }
                .footer { margin-top: 50px; display: flex; justify-content: space-between; }
                .signature { text-align: center; width: 250px; }
                .sign-line { margin-top: 70px; border-bottom: 1px solid #000; }
                .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-15deg); font-size: 100px; color: rgba(0,0,0,0.03); font-weight: bold; border: 8px solid rgba(0,0,0,0.03); padding: 20px 60px; z-index: -1; }
                .small-note { font-size: 10px; font-style: italic; margin-top: 5px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="watermark">LUNAS</div>
                
                <div class="header">
                    <div class="school-name">${sekolah}</div>
                    <div class="address">${alamat} <br> ${kontak}</div>
                </div>

                <div class="title">KWITANSI PEMBAYARAN</div>

                <div class="row">
                    <div class="label">No. Transaksi</div><div class="sep">:</div>
                    <div class="value">${payment.trans_id}</div>
                </div>
                <div class="row">
                    <div class="label">Terima Dari</div><div class="sep">:</div>
                    <div class="value"><b>${payment.nama}</b> (Kelas ${payment.kelas})</div>
                </div>
                <div class="row">
                    <div class="label">Uang Sejumlah</div><div class="sep">:</div>
                    <div class="value" style="font-style:italic; text-transform: capitalize;"># ${terbilang} #</div>
                </div>
                <div class="row">
                    <div class="label">Guna Pembayaran</div><div class="sep">:</div>
                    <div class="value">${payment.keterangan || 'Pembayaran Sekolah'}</div>
                </div>

                <div class="amount-box">Rp ${Number(payment.jumlah_bayar).toLocaleString('id-ID')}</div>

                <div class="footer">
                    <div class="signature" style="text-align: left; font-size: 11px;">
                        <b>Catatan:</b><br>
                        ${footerNote}
                    </div>
                    <div class="signature">
                        ${tgl}<br>
                        Penerima,<br><br>
                        <div class="sign-line"></div>
                        ${payment.penerima || 'Admin Keuangan'}
                    </div>
                </div>
            </div>
            <script>
                window.onload = function() { window.print(); }
            </script>
        </body>
        </html>
        `;

        receiptWindow.document.write(content);
        receiptWindow.document.close();

    } catch (e) {
        console.error(e);
        alert("Gagal mencetak kwitansi.");
    }
}

// ... (Fungsi exportToExcel & katakan TETAP SAMA seperti sebelumnya) ...
function exportToExcel(dataArray, filename = 'Laporan.xlsx') {
    if (!dataArray || dataArray.length === 0) return alert("Tidak ada data untuk diexport.");
    const ws = XLSX.utils.json_to_sheet(dataArray);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Laporan");
    XLSX.writeFile(wb, filename);
}

function katakan(nilai) {
    const angka = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
    let n = Math.floor(Math.abs(nilai));
    let hasil = "";
    if (n < 12) hasil = " " + angka[n];
    else if (n < 20) hasil = katakan(n - 10) + " Belas";
    else if (n < 100) hasil = katakan(n / 10) + " Puluh" + katakan(n % 10);
    else if (n < 200) hasil = " Seratus" + katakan(n - 100);
    else if (n < 1000) hasil = katakan(n / 100) + " Ratus" + katakan(n % 100);
    else if (n < 2000) hasil = " Seribu" + katakan(n - 1000);
    else if (n < 1000000) hasil = katakan(n / 1000) + " Ribu" + katakan(n % 1000);
    else if (n < 1000000000) hasil = katakan(n / 1000000) + " Juta" + katakan(n % 1000000);
    return hasil;
}