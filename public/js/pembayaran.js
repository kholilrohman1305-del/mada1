function initPembayaran() {
    // 1. Setup Tanggal Filter (Default: Hari ini)
    // Optional: Kosongkan jika ingin menampilkan semua history di awal
    // document.getElementById('filter-date-start').valueAsDate = new Date();
    // document.getElementById('filter-date-end').valueAsDate = new Date();
    
    // 2. Render Tabel History Awal
    renderPaymentHistory();

    // 3. Listener Search Siswa di Modal
    document.getElementById('pay-search-input').addEventListener('keyup', function(e) {
        filterStudentDropdown(e.target.value);
    });

    // 4. Listener Submit Form
    document.getElementById('form-pembayaran').addEventListener('submit', handlePaymentSubmit);
}

// --- FUNGSI MODAL ---
function openPaymentModal(isEdit = false) {
    const modal = document.getElementById('modal-payment');
    const title = document.getElementById('modal-pay-title');
    const form = document.getElementById('form-pembayaran');

    modal.classList.remove('hidden');

    if (!isEdit) {
        title.textContent = "Input Pembayaran Baru";
        form.reset();
        document.getElementById('pay-id').value = '';
        document.getElementById('pay-tanggal').valueAsDate = new Date();
        document.getElementById('pay-penerima').value = 'Admin'; // Default user
        
        // Reset Kolom Kanan
        resetInfoPanel();
    } else {
        title.textContent = "Edit Transaksi";
    }
}

function closePaymentModal() {
    document.getElementById('modal-payment').classList.add('hidden');
}

function resetInfoPanel() {
    document.getElementById('info-empty-state').classList.remove('hidden');
    document.getElementById('info-content-state').classList.add('hidden');
    document.getElementById('pay-tagihan').innerHTML = '<option value="">-- Deposit / Bebas --</option>';
}

// --- LOGIKA FORM SISWA & INFO TUNGGAKAN ---

function filterStudentDropdown(keyword) {
    const list = document.getElementById('pay-student-list');
    if (!list) return;

    // 1. Jika input kosong, sembunyikan dropdown
    if (!keyword || keyword.length < 1) { 
        list.classList.add('hidden');
        list.style.display = 'none'; 
        return; 
    }
    
    // 2. Amankan Data & Cek Ketersediaan
    const students = appData.rawStudents || [];
    
    // DEBUG: Jika data kosong, beri info di dropdown
    if(students.length === 0) {
        console.warn("Data siswa kosong/belum termuat");
        list.innerHTML = '<div class="px-4 py-3 text-red-500 text-sm bg-red-50">Data siswa belum siap. Coba refresh halaman.</div>';
        list.classList.remove('hidden');
        list.style.display = 'block';
        return;
    }

    // 3. Logika Filter (Cari di Nama, NIS, ID, atau Kelas)
    const searchKey = keyword.toLowerCase();
    
    const matches = students.filter(s => {
        // Amankan field agar tidak error jika null/undefined
        const textNama = s.nama ? s.nama.toLowerCase() : '';
        const textKelas = s.kelas ? s.kelas.toLowerCase() : '';
        const textNis = s.nis ? s.nis.toString() : ''; // Asumsi ada kolom NIS
        const textId = s.id ? s.id.toString() : '';    // Fallback ke ID database

        // Cek kecocokan di salah satu field
        return textNama.includes(searchKey) || 
               textNis.includes(searchKey) || 
               textId.includes(searchKey) ||
               textKelas.includes(searchKey);
    });
    
    // 4. Render Hasil
    if (matches.length > 0) {
        list.innerHTML = matches.slice(0, 5).map(s => `
            <div class="px-4 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0 transition-colors" 
                 onclick="selectStudent('${s.nama.replace(/'/g, "\\'")}', '${s.kelas}')">
                <div class="font-bold text-gray-800 text-sm">${s.nama}</div>
                <div class="flex items-center gap-2 mt-0.5">
                    <span class="text-xs font-medium text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">${s.kelas}</span>
                    ${s.nis ? `<span class="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">NIS: ${s.nis}</span>` : ''}
                </div>
            </div>
        `).join('');
    } else {
        list.innerHTML = '<div class="px-4 py-3 text-gray-500 text-sm italic text-center">Siswa tidak ditemukan</div>';
    }

    // 5. Tampilkan Dropdown
    list.classList.remove('hidden');
    list.style.display = 'block';
}
async function selectStudent(nama, kelas) {
    // 1. Isi Form Kiri
    document.getElementById('pay-nama').value = nama;
    document.getElementById('pay-kelas').value = kelas;
    document.getElementById('pay-search-input').value = nama;
    document.getElementById('pay-student-list').style.display = 'none';

    // 2. UI Loading State
    document.getElementById('info-empty-state').classList.add('hidden');
    document.getElementById('info-content-state').classList.remove('hidden');
    document.getElementById('info-total-arrears').innerHTML = '<i class="fas fa-spinner fa-spin text-sm"></i> Loading...';
    document.getElementById('info-bill-list').innerHTML = '<li class="text-center text-gray-400">Sedang memuat data...</li>';

    try {
        console.log(`🔍 Mengambil data untuk: ${nama} (${kelas})`);

        // Encode URI agar spasi tidak membuat error URL
        const qNama = encodeURIComponent(nama);
        const qKelas = encodeURIComponent(kelas);

        // 3. Fetch Data (Dipisah agar satu error tidak mematikan yang lain)
        let totalVal = 0;
        let billsData = [];

        // Call A: Total Tunggakan
        try {
            const resTotal = await apiCall(`/api/student/tunggakan_total?nama=${qNama}&kelas=${qKelas}`);
            console.log("✅ API Total Res:", resTotal);
            // Cek berbagai kemungkinan format response
            totalVal = resTotal.totalSisa || resTotal.total || 0;
        } catch (err) {
            console.error("❌ Gagal load total:", err);
            totalVal = 0;
        }

        // Call B: Rincian Tagihan
        try {
            const resBills = await apiCall(`/api/bills/student?nama=${qNama}&kelas=${qKelas}`);
            console.log("✅ API Bills Res:", resBills);
            billsData = Array.isArray(resBills) ? resBills : (resBills.data || []);
        } catch (err) {
            console.error("❌ Gagal load bills:", err);
        }

        // 4. Update UI Kanan
        document.getElementById('info-total-arrears').textContent = formatRp(totalVal);

        const billListEl = document.getElementById('info-bill-list');
        const selectTagihan = document.getElementById('pay-tagihan');
        
        // Reset Dropdown
        selectTagihan.innerHTML = '<option value="">-- Deposit / Bebas --</option>';

        if (billsData.length > 0) {
            // Render List Info
            billListEl.innerHTML = billsData.map(b => `
                <li class="bg-white p-3 rounded border border-gray-200 text-sm flex justify-between items-center shadow-sm">
                    <div>
                        <span class="font-semibold text-gray-700 block">${b.namaTagihan}</span>
                        <span class="text-xs text-gray-400">Total: ${formatRp(b.nominal)}</span>
                    </div>
                    <div class="text-right">
                        <span class="text-red-600 font-bold text-xs bg-red-50 px-2 py-1 rounded">Sisa: ${formatRp(b.sisa)}</span>
                    </div>
                </li>
            `).join('');

            // Isi Dropdown Tagihan
            billsData.forEach(b => {
                selectTagihan.innerHTML += `<option value="${b.rowId}">${b.namaTagihan} (Sisa: ${formatRp(b.sisa)})</option>`;
            });
        } else {
            billListEl.innerHTML = '<li class="text-center text-sm text-green-600 py-4 bg-green-50 rounded"><i class="fas fa-check-circle mr-1"></i> Tidak ada tunggakan.</li>';
        }

    } catch (globalError) {
        console.error("Critical Error:", globalError);
        document.getElementById('info-total-arrears').textContent = "Rp 0";
        document.getElementById('info-bill-list').innerHTML = '<li class="text-red-500 text-sm">Gagal koneksi ke server.</li>';
    }
}

// --- LOGIKA TABEL & FILTER ---

function resetPaymentFilter() {
    document.getElementById('filter-pay-search').value = '';
    document.getElementById('filter-date-start').value = '';
    document.getElementById('filter-date-end').value = '';
    renderPaymentHistory();
}

function renderPaymentHistory() {
    const tbody = document.getElementById('table-history');
    if(!tbody) return;
    
    // Ambil Value Filter
    const keyword = document.getElementById('filter-pay-search').value.toLowerCase();
    const startDateVal = document.getElementById('filter-date-start').value;
    const endDateVal = document.getElementById('filter-date-end').value;
    
    const startDate = startDateVal ? new Date(startDateVal) : null;
    const endDate = endDateVal ? new Date(endDateVal) : null;

    // Filter Logic
    const list = appData.payments || [];
    const filtered = list.filter(p => {
        // Filter Nama
        const matchName = p.nama.toLowerCase().includes(keyword) || 
                          p.trans_id.toLowerCase().includes(keyword);
        
        // Filter Tanggal
        let matchDate = true;
        if (p.tanggal) {
            const pDate = new Date(p.tanggal);
            // Reset jam agar perbandingan tanggal akurat
            pDate.setHours(0,0,0,0);
            if(startDate) startDate.setHours(0,0,0,0);
            if(endDate) endDate.setHours(0,0,0,0);

            if (startDate && pDate < startDate) matchDate = false;
            if (endDate && pDate > endDate) matchDate = false;
        }

        return matchName && matchDate;
    });
    
    // Render Empty State
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-gray-400 bg-white">Tidak ada data transaksi ditemukan</td></tr>`;
        return;
    }
    
    // Render Rows (Limit 50 agar tidak berat jika data banyak)
    tbody.innerHTML = filtered.slice(0, 50).map(p => `
        <tr class="bg-white hover:bg-gray-50 border-b transition group">
            <td class="px-6 py-4 font-mono text-xs text-gray-500">${p.trans_id}</td>
            <td class="px-6 py-4 text-gray-700">${p.tanggal ? p.tanggal.split('T')[0] : '-'}</td>
            <td class="px-6 py-4">
                <div class="font-medium text-gray-800">${p.nama}</div>
                <div class="text-xs text-gray-500">${p.kelas}</div>
            </td>
            <td class="px-6 py-4 text-xs text-gray-600">${p.tagihan_note || 'Deposit / Bebas'}</td>
            <td class="px-6 py-4 text-right font-bold text-emerald-600">${formatRp(p.jumlah_bayar)}</td>
            <td class="px-6 py-4 text-center">
                <div class="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="printStruk('${p.trans_id}')" class="text-gray-500 hover:text-gray-700 p-1" title="Cetak Struk">
                        <i class="fas fa-print"></i>
                    </button>
                    <button onclick="editPayment('${p.trans_id}')" class="text-blue-500 hover:text-blue-700 p-1" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="deletePayment('${p.trans_id}')" class="text-red-500 hover:text-red-700 p-1" title="Hapus">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// --- ACTION HANDLERS ---

async function handlePaymentSubmit(e) {
    e.preventDefault();
    const data = {
        id: document.getElementById('pay-id').value, // Jika ada ID, berarti edit
        nama: document.getElementById('pay-nama').value,
        kelas: document.getElementById('pay-kelas').value,
        jumlahBayar: document.getElementById('pay-jumlah').value,
        tanggal: document.getElementById('pay-tanggal').value,
        penerima: document.getElementById('pay-penerima').value,
        billRowId: document.getElementById('pay-tagihan').value
    };

    if(!data.nama) return alert("Silakan pilih siswa terlebih dahulu.");

    // Tentukan URL & Method
    const method = data.id ? 'PUT' : 'POST';
    const url = data.id ? `/api/payments/${data.id}` : '/api/payments';

    try {
        const res = await apiCall(url, method, data);
        if(res.success) {
            // alert('Transaksi Berhasil!'); // Opsional, modal close lebih smooth
            
            // Refresh Data
            const newData = await apiCall('/api/initial-data');
            appData = { ...appData, ...newData };
            
            closePaymentModal();
            renderPaymentHistory();
        } else {
            alert(res.message);
        }
    } catch (error) {
        console.error(error);
        alert('Gagal menyimpan transaksi.');
    }
}

async function deletePayment(id) {
    if(confirm(`Yakin hapus transaksi ${id}? Ini akan membatalkan pembayaran dan mengembalikan tagihan siswa.`)) {
        try {
            const res = await apiCall(`/api/payments/${id}`, 'DELETE');
            if(res.success) {
                const newData = await apiCall('/api/initial-data');
                appData = { ...appData, ...newData };
                renderPaymentHistory();
            } else {
                alert(res.message);
            }
        } catch (e) {
            alert('Gagal menghapus data');
        }
    }
}

function printStruk(transId) {
    // Membuka window baru untuk cetak
    // Pastikan backend memiliki route /print/struk/:id atau buat layout cetak sederhana via JS
    const url = `/print/struk?id=${transId}`;
    window.open(url, '_blank', 'width=400,height=600');
}

function editPayment(transId) {
    // Cari data lokal
    const p = appData.payments.find(x => x.trans_id == transId);
    if(!p) return alert("Data tidak ditemukan");

    openPaymentModal(true); // Mode Edit

    // Isi Form
    document.getElementById('pay-id').value = p.id; // Gunakan ID database, bukan Trans ID string
    document.getElementById('pay-nama').value = p.nama;
    document.getElementById('pay-kelas').value = p.kelas;
    document.getElementById('pay-jumlah').value = p.jumlah_bayar;
    document.getElementById('pay-tanggal').value = p.tanggal.split('T')[0];
    document.getElementById('pay-penerima').value = p.penerima || '';
    
    // Trigger Select Student manual untuk memuat ulang rincian tagihan di panel kanan
    selectStudent(p.nama, p.kelas);
    
    // Catatan: Dropdown tagihan mungkin perlu logika khusus saat edit 
    // untuk 'select' tagihan yang sedang diedit. 
    // Tapi untuk kesederhanaan, kita load ulang list tagihan siswa.
}