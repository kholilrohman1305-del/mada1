// js/app.js

// 1. GLOBAL STATE
const appData = {
    rawStudents: [],
    classes: [],
    payments: [],
    chartData: {},
    settings: null 
};

// 2. INITIALIZATION
document.addEventListener('DOMContentLoaded', async () => {
    // Set Tahun Copyright Otomatis
    const yearEl = document.getElementById('copyright-year');
    if(yearEl) yearEl.innerText = new Date().getFullYear();

    // Load Halaman Awal
    loadPage('dashboard');

    // Fetch Initial Data
    try {
        const data = await apiCall('/api/initial-data');
        if (data) Object.assign(appData, data);
        
        const settings = await apiCall('/api/settings');
        if (settings) appData.settings = settings;

        // Re-init dashboard jika sudah terbuka
        if (document.getElementById('dash-total-siswa')) initDashboard();
    } catch (e) {
        console.error("Initial load error:", e);
    }
});

// 3. ROUTER UTAMA
async function loadPage(page) {
    // Update Sidebar Active State
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const activeNav = document.getElementById(`nav-${page}`);
    if (activeNav) activeNav.classList.add('active');

    // AUTO CLOSE SIDEBAR (Khusus Mobile)
    // Jika layar kecil (< 1024px), tutup sidebar setelah klik menu
    if (window.innerWidth < 1024) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (!sidebar.classList.contains('-translate-x-full')) {
            sidebar.classList.add('-translate-x-full'); // Sembunyikan
            if(overlay) overlay.classList.add('hidden'); // Sembunyikan overlay
        }
    }

    // Target Container
    const container = document.getElementById('page-container');
    
    // Show Loading Animation
    container.innerHTML = `
        <div class="flex flex-col items-center justify-center h-[60vh] text-gray-400 animate-pulse">
            <i class="fas fa-circle-notch fa-spin text-3xl mb-3 text-primary-500"></i>
            <span class="text-sm font-medium">Memuat Halaman...</span>
        </div>
    `;

    try {
        // Fetch HTML File
        const response = await fetch(`pages/${page}.html`);
        if (!response.ok) throw new Error("Halaman tidak ditemukan");
        
        const html = await response.text();
        container.innerHTML = html;

        // Initialize Page Logic (Memanggil fungsi dari file js lain)
        switch (page) {
            case 'dashboard': if(typeof initDashboard === 'function') initDashboard(); break;
            case 'pembayaran': if(typeof initPembayaran === 'function') initPembayaran(); break;
            case 'tagihan': if(typeof initTagihan === 'function') initTagihan(); break;
            case 'tunggakan': if(typeof initTunggakan === 'function') initTunggakan(); break;
            case 'kelas': if(typeof initKelas === 'function') initKelas(); break;
            case 'siswa': if(typeof initSiswa === 'function') initSiswa(); break;
            case 'kenaikan': if(typeof initKenaikan === 'function') initKenaikan(); break;
            case 'beasiswa': if(typeof initBeasiswa === 'function') initBeasiswa(); break;
            case 'laporan': if(typeof initLaporan === 'function') initLaporan(); break;
            case 'pengaturan': if(typeof initPengaturan === 'function') initPengaturan(); break;
        }

    } catch (error) {
        container.innerHTML = `<div class="p-10 text-center text-red-500 font-bold">Error: ${error.message}</div>`;
    }
}

// 4. SIDEBAR TOGGLE LOGIC (Robust Version)
window.toggleSidebar = function() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');
    const overlay = document.getElementById('sidebar-overlay');

    if (!sidebar || !mainContent) return;

    // Cek apakah mode Mobile atau Desktop
    const isMobile = window.innerWidth < 1024; // 1024px adalah breakpoint 'lg' Tailwind

    if (isMobile) {
        // === LOGIKA MOBILE ===
        // Sidebar default-nya tersembunyi (-translate-x-full)
        if (sidebar.classList.contains('-translate-x-full')) {
            // BUKA SIDEBAR
            sidebar.classList.remove('-translate-x-full');
            if(overlay) overlay.classList.remove('hidden');
        } else {
            // TUTUP SIDEBAR
            sidebar.classList.add('-translate-x-full');
            if(overlay) overlay.classList.add('hidden');
        }
    } else {
        // === LOGIKA DESKTOP ===
        // Sidebar default-nya muncul (lg:translate-x-0)
        
        // Kita cek apakah sidebar sedang 'hidden' secara manual 
        // (artinya memiliki class lg:-translate-x-full)
        const isClosed = sidebar.classList.contains('lg:-translate-x-full');

        if (isClosed) {
            // BUKA KEMBALI
            sidebar.classList.remove('lg:-translate-x-full');
            sidebar.classList.add('lg:translate-x-0');
            
            // Kembalikan margin konten utama
            mainContent.classList.remove('lg:ml-0');
            mainContent.classList.add('lg:ml-64');
        } else {
            // TUTUP (Full Screen Mode)
            sidebar.classList.remove('lg:translate-x-0');
            sidebar.classList.add('lg:-translate-x-full');
            
            // Hilangkan margin konten utama
            mainContent.classList.remove('lg:ml-64');
            mainContent.classList.add('lg:ml-0');
        }
    }
};

// 5. HELPER FUNCTIONS
async function apiCall(url, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (body) options.body = JSON.stringify(body);

    const res = await fetch(url, options);
    return await res.json();
}

function formatRp(value) {
    return "Rp " + Number(value).toLocaleString('id-ID');
}