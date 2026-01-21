// js/tunggakan.js

// 1. STATE MANAGEMENT
let tunggakanState = {
    data: [],           
    currentPage: 1,     
    rowsPerPage: 10     
};

// 2. INITIALIZATION
async function initTunggakan() {
    loadTunggakanData();
}

// 3. DATA LOADING
async function loadTunggakanData() {
    const tbody = document.getElementById('table-tunggakan');
    
    tbody.innerHTML = `
        <tr>
            <td colspan="7" class="text-center py-12">
                <div class="flex flex-col items-center justify-center text-primary-600">
                    <i class="fas fa-circle-notch fa-spin text-3xl mb-3"></i>
                    <span class="text-sm font-medium">Sedang memuat data tunggakan...</span>
                </div>
            </td>
        </tr>
    `;

    try {
        const data = await apiCall('/api/arrears'); 
        tunggakanState.data = data || [];
        updateSummaryCards();
        renderTunggakanTable(1); 
    } catch (error) {
        console.error("Gagal memuat tunggakan:", error);
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-red-500">Gagal memuat data.</td></tr>`;
    }
}

// 4. SUMMARY CARDS
function updateSummaryCards() {
    const total = tunggakanState.data.length;
    // Anggap lunas jika sisa <= 0
    // Pastikan konversi ke Number agar aman
    const lunas = tunggakanState.data.filter(t => Number(t.sisa) <= 0).length;
    const nunggak = total - lunas;

    document.getElementById('card-total-siswa').textContent = total.toLocaleString('id-ID');
    document.getElementById('card-lunas').textContent = lunas.toLocaleString('id-ID');
    document.getElementById('card-nunggak').textContent = nunggak.toLocaleString('id-ID');
}

// 5. TABLE RENDERING
function renderTunggakanTable(page = 1) {
    tunggakanState.currentPage = page;
    const searchInput = document.getElementById('tunggakan-search');
    const search = searchInput ? searchInput.value.toLowerCase() : '';
    
    const filtered = tunggakanState.data.filter(t => 
        (t.nama && t.nama.toLowerCase().includes(search)) || 
        (t.kelas && t.kelas.toLowerCase().includes(search))
    );

    const totalRows = filtered.length;
    const totalPages = Math.ceil(totalRows / tunggakanState.rowsPerPage);
    
    if (page < 1) page = 1;
    if (page > totalPages && totalPages > 0) page = totalPages;

    const start = (page - 1) * tunggakanState.rowsPerPage;
    const end = start + tunggakanState.rowsPerPage;
    const paginated = filtered.slice(start, end);

    const tbody = document.getElementById('table-tunggakan');
    
    if (totalRows === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-10 text-gray-400">Tidak ada data ditemukan</td></tr>`;
    } else {
        tbody.innerHTML = paginated.map(t => {
            const sisaNum = Number(t.sisa) || 0;
            const isLunas = sisaNum <= 0;
            
            const statusBadge = isLunas 
                ? `<span class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-200"><i class="fas fa-check-circle"></i> Lunas</span>`
                : `<span class="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2.5 py-1 rounded-full text-xs font-bold border border-red-200"><i class="fas fa-clock"></i> Belum Lunas</span>`;

            const safeNama = t.nama.replace(/'/g, "\\'");

            return `
            <tr class="hover:bg-gray-50 border-b transition">
                <td class="px-6 py-4 font-bold text-gray-700">${t.nama}</td>
                <td class="px-6 py-4"><span class="bg-gray-100 border border-gray-200 text-gray-600 px-2 py-1 rounded text-xs font-mono font-bold">${t.kelas}</span></td>
                <td class="px-6 py-4 text-right text-gray-500 font-medium">${formatRp(t.totalTagihan || 0)}</td>
                <td class="px-6 py-4 text-right text-emerald-600 font-medium">${formatRp(t.terbayar || 0)}</td>
                <td class="px-6 py-4 text-right"><span class="${isLunas ? 'text-gray-400' : 'text-red-600 font-bold'}">${formatRp(sisaNum)}</span></td>
                <td class="px-6 py-4 text-center">${statusBadge}</td>
                <td class="px-6 py-4 text-center">
                    <button onclick="openDetailTunggakan('${safeNama}', '${t.kelas}')" class="group bg-white border border-primary-200 text-primary-600 hover:bg-primary-600 hover:text-white px-3 py-1.5 rounded-lg text-xs shadow-sm font-medium transition-all flex items-center justify-center gap-2 mx-auto">
                        <i class="fas fa-eye"></i> Detail
                    </button>
                </td>
            </tr>
        `}).join('');
    }

    // Pagination Controls
    const infoEl = document.getElementById('tunggakan-info');
    const controlsEl = document.getElementById('tunggakan-controls');

    if (totalRows > 0) {
        infoEl.innerText = `Menampilkan ${start + 1} - ${Math.min(end, totalRows)} dari ${totalRows} siswa`;
        controlsEl.innerHTML = `
            <button onclick="renderTunggakanTable(${page - 1})" ${page === 1 ? 'disabled class="px-3 py-1 text-gray-300"' : 'class="px-3 py-1 bg-white border hover:bg-gray-100 text-gray-600"'}><i class="fas fa-chevron-left"></i></button>
            <span class="px-3 py-1 bg-primary-50 text-primary-700 font-bold border border-primary-100 rounded text-sm">${page}</span>
            <button onclick="renderTunggakanTable(${page + 1})" ${page >= totalPages ? 'disabled class="px-3 py-1 text-gray-300"' : 'class="px-3 py-1 bg-white border hover:bg-gray-100 text-gray-600"'}><i class="fas fa-chevron-right"></i></button>
        `;
    } else {
        infoEl.innerText = '';
        controlsEl.innerHTML = '';
    }
}

// 6. MODAL & DETAIL LOGIC (INI YANG DIPERBAIKI)
async function openDetailTunggakan(nama, kelas) {
    const modal = document.getElementById('modal-detail-tunggakan');
    
    // Set Header
    document.getElementById('detail-nama').textContent = nama;
    document.getElementById('detail-kelas').textContent = kelas;
    
    // Reset Loading State
    document.getElementById('detail-total-sisa').innerHTML = '<i class="fas fa-spinner fa-spin text-gray-400"></i>';
    document.getElementById('detail-list-bills').innerHTML = '<tr><td colspan="3" class="text-center p-4 text-gray-400">Memuat tagihan...</td></tr>';
    document.getElementById('detail-list-history').innerHTML = '<tr><td colspan="3" class="text-center p-4 text-gray-400">Memuat riwayat...</td></tr>';
    document.getElementById('detail-beasiswa').textContent = '...';
    document.getElementById('detail-beasiswa-ket').textContent = '...';

    modal.classList.remove('hidden');

    try {
        const [billsRes, detailRes] = await Promise.all([
            apiCall(`/api/bills/student?nama=${encodeURIComponent(nama)}&kelas=${encodeURIComponent(kelas)}`),
            apiCall(`/api/student/details?nama=${encodeURIComponent(nama)}&kelas=${encodeURIComponent(kelas)}`)
        ]);

        // --- A. TABEL TAGIHAN & HITUNG TOTAL SISA (PERBAIKAN RpNaN) ---
        const bills = billsRes || [];
        const tbodyBills = document.getElementById('detail-list-bills');
        
        if (bills.length === 0) {
            tbodyBills.innerHTML = `<tr><td colspan="3" class="text-center p-6 bg-emerald-50/50 text-emerald-600 font-bold">LUNAS / Tidak ada tagihan.</td></tr>`;
            document.getElementById('detail-total-sisa').textContent = "LUNAS";
            document.getElementById('detail-total-sisa').className = "text-3xl font-extrabold mt-2 text-emerald-500";
        } else {
            let totalSisaCalc = 0;
            
            tbodyBills.innerHTML = bills.map(b => {
                // Konversi Paksa ke Number agar tidak error "RpNaN"
                const sisaVal = Number(b.sisa) || 0;
                totalSisaCalc += sisaVal; 

                return `
                <tr class="hover:bg-gray-50 border-b border-gray-100 last:border-0">
                    <td class="p-3 text-gray-700 font-medium">${b.namaTagihan}</td>
                    <td class="p-3 text-right text-gray-500 text-xs">${formatRp(b.nominal)}</td>
                    <td class="p-3 text-right text-red-600 font-bold">${formatRp(sisaVal)}</td>
                </tr>`;
            }).join('');
            
            document.getElementById('detail-total-sisa').textContent = formatRp(totalSisaCalc);
            document.getElementById('detail-total-sisa').className = "text-3xl font-extrabold mt-2 text-red-600";
        }

        // --- B. RIWAYAT PEMBAYARAN ---
        const payments = detailRes.payments || [];
        const tbodyHist = document.getElementById('detail-list-history');
        
        if (payments.length === 0) {
            tbodyHist.innerHTML = '<tr><td colspan="3" class="text-center p-6 text-gray-400 italic">Belum ada riwayat pembayaran.</td></tr>';
        } else {
            tbodyHist.innerHTML = payments.map(p => `
                <tr class="hover:bg-gray-50 border-b border-gray-100 last:border-0">
                    <td class="p-3 text-gray-700 text-xs font-mono">${p.tanggal ? p.tanggal.split('T')[0] : '-'}</td>
                    <td class="p-3 text-gray-500 text-xs">${p.penerima || 'Sistem'}</td>
                    <td class="p-3 text-right text-emerald-600 font-bold">+${formatRp(p.jumlah_bayar)}</td>
                </tr>`).join('');
        }

        // --- C. INFO BEASISWA (PERBAIKAN LOGIKA) ---
        // Kita ambil data beasiswa dari root object response (detailRes.beasiswa), bukan dari dalam student
        const beasiswaData = detailRes.beasiswa; 

        const beasiswaEl = document.getElementById('detail-beasiswa');
        const beasiswaKetEl = document.getElementById('detail-beasiswa-ket');

        if (beasiswaData && beasiswaData.nama_beasiswa) {
             beasiswaEl.textContent = beasiswaData.nama_beasiswa; // Nama Beasiswa
             beasiswaEl.className = "text-xl font-bold text-purple-600 mt-2";
             beasiswaKetEl.textContent = `Diterima: ${beasiswaData.tanggal_terima ? beasiswaData.tanggal_terima.split('T')[0] : '-'}`;
        } else {
             beasiswaEl.textContent = "Non-Beasiswa";
             beasiswaEl.className = "text-xl font-bold text-gray-400 mt-2";
             beasiswaKetEl.textContent = "Siswa Reguler";
        }

    } catch (e) {
        console.error("Error Detail Modal:", e);
        alert("Gagal memuat detail data siswa.");
        closeDetailModal();
    }
}

function closeDetailModal() {
    document.getElementById('modal-detail-tunggakan').classList.add('hidden');
}