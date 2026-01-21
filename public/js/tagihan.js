// js/tagihan.js

async function initTagihan() {
    updateBillStats();
    renderHistoryTable();
    renderClassCheckboxes();

    const form = document.getElementById('form-generate-bill');
    if(form) form.onsubmit = handleGenerateBill;

    const formSingle = document.getElementById('form-single-bill');
    if(formSingle) formSingle.onsubmit = handleSingleBillSubmit;

    const searchInput = document.getElementById('single-search');
    if(searchInput) searchInput.addEventListener('keyup', handleSearchStudentBill);
}

function updateBillStats() {
    const stats = appData.billStats || { totalKali: 0, totalSiswaTerkena: 0, totalNominal: 0 };
    document.getElementById('bill-stat-count').innerText = stats.totalKali;
    document.getElementById('bill-stat-students').innerText = stats.totalSiswaTerkena.toLocaleString('id-ID');
    document.getElementById('bill-stat-money').innerText = formatRp(stats.totalNominal);
}

function renderHistoryTable() {
    const tbody = document.getElementById('table-history-bills');
    const history = appData.existingBills || [];

    if (history.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-8 text-gray-400">Belum ada riwayat pembuatan tagihan.</td></tr>';
        return;
    }

    tbody.innerHTML = history.map(h => {
        const safeNama = h.nama_tagihan.replace(/'/g, "\\'");
        const safeDate = h.tanggal_buat;
        
        return `
        <tr class="hover:bg-gray-50 border-b last:border-0 transition">
            <td class="px-6 py-4 text-gray-500 text-xs font-mono">
                ${h.tanggal_buat ? new Date(h.tanggal_buat).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric'}) : '-'}
            </td>
            <td class="px-6 py-4 font-bold text-gray-800">${h.nama_tagihan}</td>
            <td class="px-6 py-4 text-right text-gray-600">${formatRp(h.nominal)}</td>
            <td class="px-6 py-4 text-center">
                <span class="bg-blue-50 text-blue-600 px-2 py-1 rounded text-xs font-bold">${h.jumlah_siswa} Siswa</span>
            </td>
            <td class="px-6 py-4 text-right font-bold text-emerald-600">${formatRp(h.total_potensi)}</td>
            <td class="px-6 py-4 text-center">
                <div class="flex items-center justify-center gap-2">
                    <button onclick="openSingleBillModal('${safeNama}', ${h.nominal})" 
                        class="text-blue-500 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 p-2 rounded-lg transition" 
                        title="Tambah Siswa Susulan (+)"><i class="fas fa-user-plus"></i></button>

                    <button onclick="deleteBillBatch('${safeNama}', '${safeDate}', ${h.nominal})" 
                        class="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-2 rounded-lg transition" 
                        title="Hapus / Rollback"><i class="fas fa-trash-alt"></i></button>
                </div>
            </td>
        </tr>
    `}).join('');
}

function renderClassCheckboxes() {
    const container = document.getElementById('class-checkbox-container');
    const classes = appData.classes || [];

    if (classes.length === 0) {
        container.innerHTML = '<span class="text-red-500 text-xs col-span-3">Belum ada data kelas. Tambahkan di menu Manajemen Kelas.</span>';
    } else {
        container.innerHTML = classes.map(c => `
            <label class="flex items-center space-x-2 cursor-pointer hover:bg-blue-50 p-2 rounded transition border border-transparent hover:border-blue-100">
                <input type="checkbox" name="target_class" value="${c.nama_kelas}" class="w-4 h-4 text-primary-600 rounded border-gray-300 focus:ring-primary-500">
                <span class="text-sm text-gray-700 font-medium">${c.nama_kelas}</span>
            </label>
        `).join('');
    }
}

// LOGIKA MODAL MASSAL
function openBillModal() {
    document.getElementById('form-generate-bill').reset();
    document.querySelectorAll('input[name="target_class"]').forEach(cb => cb.checked = false);
    document.getElementById('modal-bill').classList.remove('hidden');
}
function closeBillModal() { document.getElementById('modal-bill').classList.add('hidden'); }

let isAllSelected = false;
function toggleSelectAllClasses() {
    const checkboxes = document.querySelectorAll('input[name="target_class"]');
    isAllSelected = !isAllSelected;
    checkboxes.forEach(cb => cb.checked = isAllSelected);
}

async function handleGenerateBill(e) {
    e.preventDefault();
    const billName = document.getElementById('bill-name').value;
    const amount = document.getElementById('bill-amount').value;
    const checkboxes = document.querySelectorAll('input[name="target_class"]:checked');
    const targetClasses = Array.from(checkboxes).map(cb => cb.value);

    if (!billName || !amount) return alert("Nama dan Nominal wajib diisi.");
    if (targetClasses.length === 0) return alert("Pilih minimal satu kelas target.");

    const btn = document.getElementById('btn-generate');
    btn.disabled = true; btn.innerHTML = 'Memproses...';

    try {
        const res = await apiCall('/api/bills/generate', 'POST', { billName, amount: Number(amount), targetClasses });
        if (res.success) {
            const newData = await apiCall('/api/initial-data');
            appData.existingBills = newData.existingBills;
            appData.billStats = newData.billStats;
            updateBillStats();
            renderHistoryTable();
            closeBillModal();
            alert(res.message);
        } else { alert(res.message); }
    } catch (error) { alert("Error koneksi."); } 
    finally { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane mr-2"></i> Terbitkan Tagihan'; }
}

async function deleteBillBatch(nama, date, nominal) {
    if(!confirm(`Yakin hapus tagihan "${nama}"? Hanya siswa yang belum bayar yang akan dihapus.`)) return;
    try {
        const res = await apiCall(`/api/bills/batch?nama=${encodeURIComponent(nama)}&date=${encodeURIComponent(date)}&nominal=${nominal}`, 'DELETE');
        if (res.success) {
            alert(res.message);
            const newData = await apiCall('/api/initial-data');
            appData.existingBills = newData.existingBills;
            appData.billStats = newData.billStats;
            updateBillStats();
            renderHistoryTable();
        } else { alert(res.message); }
    } catch (e) { alert("Gagal menghapus."); }
}

// LOGIKA MODAL SINGLE (SUSULAN)
function openSingleBillModal(billName, nominal) {
    document.getElementById('single-bill-name').textContent = billName;
    document.getElementById('single-bill-nominal-display').textContent = formatRp(nominal);
    document.getElementById('single-bill-nominal-value').value = nominal;
    document.getElementById('form-single-bill').reset();
    resetSelectedStudent();
    document.getElementById('modal-single-bill').classList.remove('hidden');
}
function closeSingleBillModal() { document.getElementById('modal-single-bill').classList.add('hidden'); }

function handleSearchStudentBill(e) {
    const keyword = e.target.value.toLowerCase();
    const resultBox = document.getElementById('single-search-results');
    if(keyword.length < 1) { resultBox.classList.add('hidden'); return; }

    const allStudents = appData.rawStudents || [];
    const filtered = allStudents.filter(s => s.nama.toLowerCase().includes(keyword) || (s.nis && s.nis.toString().includes(keyword)));

    if(filtered.length === 0) { resultBox.innerHTML = '<div class="p-3 text-sm text-gray-500 text-center">Tidak ditemukan</div>'; } 
    else {
        resultBox.innerHTML = filtered.slice(0, 5).map(s => `
            <div class="p-2 hover:bg-gray-100 cursor-pointer border-b flex justify-between items-center" onclick="selectStudentBill(${s.id}, '${s.nama.replace(/'/g, "\\'")}', '${s.kelas}')">
                <div><div class="font-bold text-sm text-gray-800">${s.nama}</div><div class="text-xs text-gray-500">${s.kelas} | NIS: ${s.nis}</div></div>
                <i class="fas fa-plus-circle text-primary-600"></i>
            </div>
        `).join('');
    }
    resultBox.classList.remove('hidden');
}

function selectStudentBill(id, nama, kelas) {
    document.getElementById('single-search').value = '';
    document.getElementById('single-search-results').classList.add('hidden');
    document.getElementById('selected-student-id').value = id;
    document.getElementById('selected-student-nama').textContent = nama;
    document.getElementById('selected-student-kelas').textContent = kelas;
    document.getElementById('selected-student-container').classList.remove('hidden');
    document.getElementById('single-search').classList.add('hidden');
}

function resetSelectedStudent() {
    document.getElementById('selected-student-id').value = '';
    document.getElementById('selected-student-container').classList.add('hidden');
    document.getElementById('single-search').classList.remove('hidden');
    document.getElementById('single-search').value = '';
}

async function handleSingleBillSubmit(e) {
    e.preventDefault();
    const billName = document.getElementById('single-bill-name').textContent;
    const amount = document.getElementById('single-bill-nominal-value').value;
    const studentId = document.getElementById('selected-student-id').value;

    if(!studentId) return alert("Pilih siswa terlebih dahulu.");

    try {
        const res = await apiCall('/api/bills/single', 'POST', { billName, amount: Number(amount), studentId });
        if(res.success) {
            alert(res.message);
            closeSingleBillModal();
            const newData = await apiCall('/api/initial-data');
            appData.existingBills = newData.existingBills;
            appData.billStats = newData.billStats;
            updateBillStats();
        } else { alert(res.message); }
    } catch (err) { alert("Gagal menyimpan."); }
}