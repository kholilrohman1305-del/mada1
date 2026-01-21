// State Lokal untuk Halaman Kelas
let kelasState = {
    currentPage: 1,
    rowsPerPage: 10, // Mau tampil berapa baris per halaman?
    filteredData: []
};

function initKelas() {
    // Clone data kelas dari global state ke local state untuk manipulasi
    kelasState.filteredData = appData.classes || [];
    renderClassTable();
    
    // Setup Form Listener (Sama seperti sebelumnya, tapi di dalam modal)
    const form = document.getElementById('form-kelas');
    if (form) {
        const newForm = form.cloneNode(true);
        form.parentNode.replaceChild(newForm, form);
        newForm.addEventListener('submit', handleKelasSubmit);
    }
}

// === RENDER TABEL DENGAN PAGINATION ===
function renderClassTable() {
    const tbody = document.getElementById('table-kelas');
    if (!tbody) return;

    // Hitung Pagination
    const start = (kelasState.currentPage - 1) * kelasState.rowsPerPage;
    const end = start + kelasState.rowsPerPage;
    const paginatedItems = kelasState.filteredData.slice(start, end);

    if (paginatedItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-gray-400">Tidak ada data kelas</td></tr>';
        updatePaginationInfo(0);
        return;
    }

    tbody.innerHTML = paginatedItems.map(c => `
        <tr class="hover:bg-gray-50 transition-colors">
            <td class="p-4 font-bold text-gray-700">${c.nama_kelas}</td>
            <td class="p-4 text-center">
                <span class="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-bold">
                    ${c.jumlahSiswa || 0} Siswa
                </span>
            </td>
            <td class="p-4 text-center">
                <span class="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-xs font-bold">
                    ${c.lunas || 0} Lunas
                </span>
            </td>
            <td class="p-4 text-center">
                <span class="bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-bold">
                    ${c.nunggak || 0} Nunggak
                </span>
            </td>
            <td class="p-4 text-center">
                <button onclick="editKelas(${c.id}, '${c.nama_kelas}')" class="text-blue-600 hover:bg-blue-100 p-2 rounded-lg transition-all" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteKelas(${c.id})" class="text-red-600 hover:bg-red-100 p-2 rounded-lg ml-1 transition-all" title="Hapus">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    updatePaginationInfo(kelasState.filteredData.length);
}

// === FITUR PAGINATION ===
function updatePaginationInfo(totalItems) {
    const start = (kelasState.currentPage - 1) * kelasState.rowsPerPage + 1;
    const end = Math.min(start + kelasState.rowsPerPage - 1, totalItems);

    document.getElementById('page-info-start').textContent = totalItems === 0 ? 0 : start;
    document.getElementById('page-info-end').textContent = end;
    document.getElementById('page-info-total').textContent = totalItems;

    document.getElementById('btn-prev-kelas').disabled = kelasState.currentPage === 1;
    document.getElementById('btn-next-kelas').disabled = end >= totalItems;
}

function prevPageKelas() {
    if (kelasState.currentPage > 1) {
        kelasState.currentPage--;
        renderClassTable();
    }
}

function nextPageKelas() {
    const maxPage = Math.ceil(kelasState.filteredData.length / kelasState.rowsPerPage);
    if (kelasState.currentPage < maxPage) {
        kelasState.currentPage++;
        renderClassTable();
    }
}

// === FITUR SEARCH ===
function handleSearchKelas() {
    const keyword = document.getElementById('kelas-search').value.toLowerCase();
    const allData = appData.classes || [];
    
    // Filter data
    kelasState.filteredData = allData.filter(c => c.nama_kelas.toLowerCase().includes(keyword));
    
    // Reset ke halaman 1 setiap kali search
    kelasState.currentPage = 1;
    renderClassTable();
}

// === FITUR MODAL ===
function openKelasModal() {
    document.getElementById('modal-kelas').classList.remove('hidden');
    // Reset form untuk mode tambah
    document.getElementById('form-kelas').reset();
    document.getElementById('kelas-id').value = '';
    document.getElementById('modal-title').textContent = "Tambah Kelas Baru";
}

function closeKelasModal() {
    document.getElementById('modal-kelas').classList.add('hidden');
}

function editKelas(id, nama) {
    document.getElementById('modal-kelas').classList.remove('hidden');
    document.getElementById('kelas-id').value = id;
    document.getElementById('kelas-nama').value = nama;
    document.getElementById('modal-title').textContent = "Edit Kelas";
}

// === LOGIC SIMPAN (SAMA SEPERTI SEBELUMNYA) ===
async function handleKelasSubmit(e) {
    e.preventDefault();
    
    const id = document.getElementById('kelas-id').value;
    const nama = document.getElementById('kelas-nama').value;
    
    if (!nama) return alert("Nama kelas tidak boleh kosong");

    const method = id ? 'PUT' : 'POST';
    const url = id ? `/api/classes/${id}` : '/api/classes';
    
    try {
        const res = await apiCall(url, method, { nama_kelas: nama });
        
        if (res.success) {
            closeKelasModal(); // Tutup modal
            
            // Refresh Data Global
            const newData = await apiCall('/api/initial-data');
            appData = { ...appData, ...newData };
            
            // Refresh Tabel & Reset Search
            document.getElementById('kelas-search').value = '';
            kelasState.filteredData = appData.classes;
            renderClassTable();
            
            alert(res.message);
        } else {
            alert("Gagal: " + res.message);
        }
    } catch (error) {
        console.error(error);
        alert("Terjadi kesalahan sistem");
    }
}

async function deleteKelas(id) { 
    if(confirm('Hapus kelas ini? Data siswa di kelas ini mungkin akan error.')) { 
        try {
            await apiCall(`/api/classes/${id}`, 'DELETE'); 
            
            const newData = await apiCall('/api/initial-data');
            appData = { ...appData, ...newData };
            
            kelasState.filteredData = appData.classes; // Update local state
            renderClassTable(); 
        } catch (error) {
            alert("Gagal menghapus kelas");
        }
    } 
}