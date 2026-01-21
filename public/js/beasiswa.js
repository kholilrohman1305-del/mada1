// js/beasiswa.js

async function initBeasiswa() {
    loadMasterBeasiswa();
    
    // Setup Listeners
    document.getElementById('form-master').onsubmit = handleMasterSubmit;
    document.getElementById('form-recipient').onsubmit = handleRecipientSubmit;
    
    // Listener Search Siswa di Modal Add Recipient
    document.getElementById('recipient-search').addEventListener('keyup', handleSearchSiswa);
}

// 1. LOAD MAIN TABLE (PROGRAM BEASISWA)
async function loadMasterBeasiswa() {
    const tbody = document.getElementById('table-master-beasiswa');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center p-4"><i class="fas fa-spinner fa-spin"></i> Loading...</td></tr>';
    
    try {
        const data = await apiCall('/api/scholarships/types');
        
        let totalProg = data.length;
        let totalSiswa = 0;
        let totalUang = 0;

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center p-8 text-gray-400">Belum ada program beasiswa. Buat baru!</td></tr>';
        } else {
            tbody.innerHTML = data.map(d => {
                totalSiswa += d.jumlah_penerima;
                totalUang += Number(d.total_anggaran);

                return `
                <tr class="hover:bg-gray-50 border-b last:border-0 transition">
                    <td class="px-6 py-4">
                        <span class="font-bold text-gray-800">${d.nama_beasiswa}</span>
                    </td>
                    <td class="px-6 py-4 text-right font-mono text-gray-600">${formatRp(d.nominal_per_siswa)}</td>
                    <td class="px-6 py-4 text-center">
                        <span class="bg-blue-50 text-blue-600 px-2 py-1 rounded font-bold text-xs">${d.jumlah_penerima} Siswa</span>
                    </td>
                    <td class="px-6 py-4 text-right font-bold text-emerald-600">${formatRp(d.total_anggaran)}</td>
                    <td class="px-6 py-4 text-center flex justify-center gap-2">
                        <button onclick="openAddRecipient(${d.id}, '${d.nama_beasiswa}')" class="bg-blue-600 text-white p-2 rounded hover:bg-blue-700 text-xs flex items-center gap-1" title="Tambah Penerima">
                            <i class="fas fa-user-plus"></i> Tambah
                        </button>
                        <button onclick="openDetailList(${d.id}, '${d.nama_beasiswa}')" class="bg-gray-100 text-gray-600 p-2 rounded hover:bg-gray-200 text-xs flex items-center gap-1 border" title="Lihat Daftar Siswa">
                            <i class="fas fa-list"></i> Detail
                        </button>
                    </td>
                </tr>
            `}).join('');
        }

        // Update Cards
        document.getElementById('bea-total-program').innerText = totalProg;
        document.getElementById('bea-total-siswa').innerText = totalSiswa;
        document.getElementById('bea-total-anggaran').innerText = formatRp(totalUang);

    } catch (e) {
        console.error(e);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-red-500">Gagal memuat data.</td></tr>';
    }
}

// 2. HANDLER MODAL MASTER (TAMBAH PROGRAM)
function openMasterModal() {
    document.getElementById('form-master').reset();
    document.getElementById('modal-master').classList.remove('hidden');
}
function closeMasterModal() {
    document.getElementById('modal-master').classList.add('hidden');
}

async function handleMasterSubmit(e) {
    e.preventDefault();
    const body = {
        nama: document.getElementById('master-nama').value,
        nominal: document.getElementById('master-nominal').value
    };
    
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true; btn.innerHTML = "Menyimpan...";

    try {
        const res = await apiCall('/api/scholarships/types', 'POST', body);
        if(res.success) {
            closeMasterModal();
            loadMasterBeasiswa();
            alert("Program beasiswa berhasil dibuat!");
        }
    } catch (err) { alert("Gagal menyimpan."); } 
    finally { btn.disabled = false; btn.innerHTML = "Simpan"; }
}

// 3. HANDLER MODAL ADD RECIPIENT (TAMBAH SISWA PENERIMA)
function openAddRecipient(typeId, typeName) {
    document.getElementById('form-recipient').reset();
    document.getElementById('recipient-type-id').value = typeId;
    document.getElementById('recipient-title').innerText = "Tambah Penerima Beasiswa";
    document.getElementById('recipient-subtitle').innerText = typeName;
    document.getElementById('recipient-date').valueAsDate = new Date();
    document.getElementById('modal-add-recipient').classList.remove('hidden');
}

function handleSearchSiswa(e) {
    const keyword = e.target.value.toLowerCase();
    const list = document.getElementById('recipient-search-list');
    
    if(keyword.length < 1) { list.classList.add('hidden'); return; }
    
    const students = appData.rawStudents || [];
    const matches = students.filter(s => s.nama.toLowerCase().includes(keyword) || (s.nis && s.nis.toString().includes(keyword)));

    if(matches.length > 0) {
        list.innerHTML = matches.slice(0, 5).map(s => `
            <div class="p-2 hover:bg-gray-100 cursor-pointer border-b" onclick="selectRecipient('${s.nama}', '${s.kelas}', '${s.nis}')">
                <div class="font-bold text-sm">${s.nama}</div>
                <div class="text-xs text-gray-500">${s.kelas} - NIS: ${s.nis}</div>
            </div>
        `).join('');
        list.classList.remove('hidden');
    } else {
        list.classList.add('hidden');
    }
}

function selectRecipient(nama, kelas, nis) {
    document.getElementById('recipient-nama').value = nama;
    document.getElementById('recipient-kelas').value = kelas;
    document.getElementById('recipient-nis').value = nis;
    document.getElementById('recipient-search').value = nama;
    document.getElementById('recipient-search-list').classList.add('hidden');
}

async function handleRecipientSubmit(e) {
    e.preventDefault();
    const body = {
        typeId: document.getElementById('recipient-type-id').value,
        nama: document.getElementById('recipient-nama').value,
        kelas: document.getElementById('recipient-kelas').value,
        nis: document.getElementById('recipient-nis').value,
        tanggal: document.getElementById('recipient-date').value
    };

    if(!body.nama) return alert("Pilih siswa terlebih dahulu.");

    try {
        const res = await apiCall('/api/scholarships/recipients', 'POST', body);
        if(res.success) {
            document.getElementById('modal-add-recipient').classList.add('hidden');
            loadMasterBeasiswa(); // Refresh tabel utama agar jumlah bertambah
            alert("Siswa berhasil ditambahkan sebagai penerima.");
        } else {
            alert(res.message); // Misal: Siswa sudah menerima beasiswa ini
        }
    } catch (err) { alert("Error menyimpan data."); }
}

// 4. HANDLER DETAIL LIST (POPUP DAFTAR SISWA)
async function openDetailList(typeId, typeName) {
    const modal = document.getElementById('modal-detail-list');
    document.getElementById('detail-list-title').innerText = `Penerima: ${typeName}`;
    const tbody = document.getElementById('table-detail-list');
    tbody.innerHTML = '<tr><td colspan="4" class="text-center p-4">Loading...</td></tr>';
    
    modal.classList.remove('hidden');

    try {
        const list = await apiCall(`/api/scholarships/${typeId}/recipients`);
        
        if(list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center p-4 text-gray-400">Belum ada penerima.</td></tr>';
        } else {
            tbody.innerHTML = list.map(item => `
                <tr class="border-b hover:bg-gray-50">
                    <td class="p-4 font-bold text-gray-700">${item.nama_siswa}</td>
                    <td class="p-4 text-gray-600 text-xs">${item.kelas}</td>
                    <td class="p-4 text-gray-500 text-xs">${item.tanggal_terima ? item.tanggal_terima.split('T')[0] : '-'}</td>
                    <td class="p-4 text-center">
                        <button onclick="deleteRecipient(${item.id}, ${typeId}, '${typeName}')" class="text-red-500 hover:text-red-700">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) { console.error(e); }
}

async function deleteRecipient(id, typeId, typeName) {
    if(confirm("Hapus siswa ini dari daftar penerima beasiswa?")) {
        try {
            await apiCall(`/api/scholarships/recipients/${id}`, 'DELETE');
            openDetailList(typeId, typeName); // Refresh list
            loadMasterBeasiswa(); // Refresh statistik luar
        } catch (e) { alert("Gagal menghapus."); }
    }
}