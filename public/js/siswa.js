// js/siswa.js

async function initSiswa() {
    renderClassOptionsSiswa();
    loadStudents();

    // Attach Import Listener
    const formImport = document.getElementById('form-import');
    if (formImport) {
        // Hapus listener lama jika ada (untuk menghindari double submit jika navigasi bolak-balik)
        const newForm = formImport.cloneNode(true);
        formImport.parentNode.replaceChild(newForm, formImport);
        newForm.onsubmit = handleImportSubmit;
    }
}

// 1. RENDER & LOAD DATA
function renderClassOptionsSiswa() {
    const classes = appData.classes || [];
    const filterSelect = document.getElementById('filter-kelas');
    const modalSelect = document.getElementById('siswa-kelas');

    const options = classes.map(c => `<option value="${c.nama_kelas}">${c.nama_kelas}</option>`).join('');
    
    if(filterSelect) filterSelect.innerHTML = '<option value="">Semua Kelas</option>' + options;
    if(modalSelect) modalSelect.innerHTML = '<option value="">-- Pilih Kelas --</option>' + options;
}

async function loadStudents() {
    // Refresh Data Global
    const newData = await apiCall('/api/initial-data');
    appData.rawStudents = newData.rawStudents; // Update state
    renderSiswaTable();
}

function renderSiswaTable() {
    const tbody = document.getElementById('table-siswa');
    const filterKelas = document.getElementById('filter-kelas').value;
    const search = document.getElementById('search-siswa').value.toLowerCase();
    
    let students = appData.rawStudents || [];

    // Filter
    if (filterKelas) students = students.filter(s => s.kelas === filterKelas);
    if (search) students = students.filter(s => s.nama.toLowerCase().includes(search) || String(s.nis).includes(search));

    if (students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-gray-400">Tidak ada data siswa.</td></tr>';
        return;
    }

    // Limit display agar tidak berat (Pagination idealnya di server, tapi client-side limit ok untuk < 1000 siswa)
    const displayData = students.slice(0, 100); 

    tbody.innerHTML = displayData.map(s => {
        let statusBadge = '';
        if(s.status === 'Aktif') statusBadge = '<span class="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">Aktif</span>';
        else if(s.status === 'Lulus') statusBadge = '<span class="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">Lulus</span>';
        else statusBadge = '<span class="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">'+s.status+'</span>';

        return `
        <tr class="hover:bg-gray-50 border-b last:border-0 transition">
            <td class="px-6 py-4 font-mono text-gray-500">${s.nis}</td>
            <td class="px-6 py-4 font-bold text-gray-700">${s.nama}</td>
            <td class="px-6 py-4"><span class="bg-gray-100 border border-gray-200 px-2 py-1 rounded text-xs">${s.kelas}</span></td>
            <td class="px-6 py-4">${statusBadge}</td>
            <td class="px-6 py-4 text-center flex justify-center gap-2">
                <button onclick="editSiswa(${s.id})" class="text-blue-500 hover:bg-blue-50 p-2 rounded transition"><i class="fas fa-edit"></i></button>
                <button onclick="deleteSiswa(${s.id})" class="text-red-500 hover:bg-red-50 p-2 rounded transition"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `}).join('');
}

// 2. MODAL LOGIC (CRUD MANUAL)
function openModalSiswa() {
    document.getElementById('form-siswa').reset();
    document.getElementById('siswa-id').value = '';
    document.getElementById('modal-siswa-title').innerText = "Tambah Siswa";
    document.getElementById('modal-siswa').classList.remove('hidden');
}

function closeModalSiswa() {
    document.getElementById('modal-siswa').classList.add('hidden');
}

function editSiswa(id) {
    const s = appData.rawStudents.find(x => x.id === id);
    if(!s) return;

    document.getElementById('siswa-id').value = s.id;
    document.getElementById('siswa-nis').value = s.nis;
    document.getElementById('siswa-nisn').value = s.nisn;
    document.getElementById('siswa-nama').value = s.nama;
    document.getElementById('siswa-kelas').value = s.kelas;
    document.getElementById('siswa-status').value = s.status;
    document.getElementById('siswa-jk').value = s.jenis_kelamin;
    document.getElementById('siswa-tgl').value = s.tanggal_lahir ? s.tanggal_lahir.split('T')[0] : '';
    document.getElementById('siswa-wali').value = s.nama_wali;

    document.getElementById('modal-siswa-title').innerText = "Edit Data Siswa";
    document.getElementById('modal-siswa').classList.remove('hidden');
}

async function handleSiswaSubmit() {
    const id = document.getElementById('siswa-id').value;
    const body = {
        nis: document.getElementById('siswa-nis').value,
        nisn: document.getElementById('siswa-nisn').value,
        nama: document.getElementById('siswa-nama').value,
        kelas: document.getElementById('siswa-kelas').value,
        status: document.getElementById('siswa-status').value,
        jenis_kelamin: document.getElementById('siswa-jk').value,
        tanggal_lahir: document.getElementById('siswa-tgl').value,
        nama_wali: document.getElementById('siswa-wali').value
    };

    if(!body.nis || !body.nama || !body.kelas) return alert("NIS, Nama, dan Kelas wajib diisi.");

    const url = id ? `/api/students/${id}` : '/api/students';
    const method = id ? 'PUT' : 'POST';

    try {
        const res = await apiCall(url, method, body);
        if(res.success) {
            alert("Data berhasil disimpan.");
            closeModalSiswa();
            loadStudents();
        } else {
            alert("Gagal: " + res.message);
        }
    } catch(e) { console.error(e); alert("Terjadi kesalahan."); }
}

async function deleteSiswa(id) {
    if(!confirm("Yakin hapus siswa ini? Data tagihan dan pembayaran terkait mungkin akan terpengaruh.")) return;
    try {
        const res = await apiCall(`/api/students/${id}`, 'DELETE');
        if(res.success) {
            alert("Siswa dihapus.");
            loadStudents();
        }
    } catch(e) { alert("Gagal hapus."); }
}

// 3. LOGIC IMPORT EXCEL
function openImportModal() {
    const form = document.getElementById('form-import');
    if(form) form.reset();
    document.getElementById('import-result').classList.add('hidden');
    document.getElementById('import-result').innerHTML = '';
    document.getElementById('modal-import').classList.remove('hidden');
}

function closeImportModal() {
    document.getElementById('modal-import').classList.add('hidden');
}

async function handleImportSubmit(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('file-import');
    if(fileInput.files.length === 0) return alert("Pilih file terlebih dahulu.");

    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append('file', file);

    const btn = document.getElementById('btn-import-submit');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengupload...';

    const resultBox = document.getElementById('import-result');
    resultBox.classList.add('hidden');

    try {
        const response = await fetch('/api/students/import', {
            method: 'POST',
            body: formData
        });
        const res = await response.json();

        if (res.success) {
            alert(res.message);
            closeImportModal();
            loadStudents();
        } else {
            if(res.errors && res.errors.length > 0) {
                resultBox.innerHTML = `<strong>Gagal Import:</strong><br><ul class="list-disc pl-4 mt-1">${res.errors.map(e => `<li>${e}</li>`).join('')}</ul>`;
                resultBox.classList.remove('hidden');
            } else {
                alert(res.message);
            }
        }
    } catch (err) {
        console.error(err);
        alert("Gagal upload file.");
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}