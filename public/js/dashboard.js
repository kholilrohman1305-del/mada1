// js/dashboard.js

async function initDashboard() {
    // 1. Tampilkan Tanggal & Salam
    setupWelcomeMessage();

    // 2. Load Data (appData sudah diisi oleh loadPage/InitialData)
    // Jika appData kosong/belum siap, ambil dari API lagi
    if (!appData.rawStudents || !appData.payments) {
        const newData = await apiCall('/api/initial-data');
        Object.assign(appData, newData); // Merge data
    }

    renderDashboardStats();
    renderIncomeChart();
    renderRecentHistory();
    renderTopArrears();
}

// Fitur: Salam & Tanggal
function setupWelcomeMessage() {
    const dateEl = document.getElementById('current-date-display');
    const welcomeEl = document.getElementById('welcome-text');
    
    // Format Tanggal: Sabtu, 17 Januari 2026
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.innerText = now.toLocaleDateString('id-ID', options);

    // Salam
    const hour = now.getHours();
    let salam = 'Selamat Pagi';
    if (hour >= 11) salam = 'Selamat Siang';
    if (hour >= 15) salam = 'Selamat Sore';
    if (hour >= 18) salam = 'Selamat Malam';
    welcomeEl.innerText = `${salam}, Kelola keuangan sekolah dengan lebih mudah.`;
}

function renderDashboardStats() {
    // A. Total Siswa
    const students = appData.rawStudents || [];
    const activeStudents = students.filter(s => s.status === 'Aktif').length;
    document.getElementById('dash-total-siswa').innerText = students.length;
    document.getElementById('dash-siswa-aktif').innerText = activeStudents;

    // B. Keuangan (Hitung Manual dari Data Kelas & Payments)
    let totalPemasukan = 0;
    const payments = appData.payments || [];
    // Hitung total semua payment yang ada di DB (bukan cuma 500 terakhir jika API kirim semua, tapi ini sampel)
    // Untuk akurasi tinggi, biasanya API kirim total_sum terpisah, tapi kita pakai reduce chartData saja
    const chartData = appData.chartData || {};
    totalPemasukan = Object.values(chartData).reduce((a, b) => a + b, 0);
    
    document.getElementById('dash-total-uang').innerText = formatRp(totalPemasukan);

    // C. Tunggakan & Persentase
    let totalNunggak = 0;
    let totalSiswaNunggak = 0;
    const classes = appData.classes || [];
    
    // Kita harus hitung dari data classes yang dikirim server (sudah ada field nunggak/lunas)
    // Tapi server hanya kirim jumlah siswa nunggak, bukan nominal.
    // Untuk Nominal Tunggakan Global, idealnya server kirim. 
    // TAPI, kita bisa estimasi atau minta server update.
    // SEMENTARA: Kita ambil dari "Bills" kalau ada, atau tampilkan jumlah siswa nunggak dulu.
    
    // Agar presisi, mari kita hitung jumlah siswa yang nunggak dari data classes
    classes.forEach(c => totalSiswaNunggak += c.nunggak);
    
    // Tampilkan JUMLAH SISWA yang nunggak dulu (karena nominal global butuh query berat di server)
    document.getElementById('dash-total-nunggak').innerHTML = `<span class="text-xl">${totalSiswaNunggak}</span> <span class="text-sm font-normal text-gray-500">Siswa</span>`;

    // Persentase Kesehatan
    const totalActive = activeStudents || 1;
    const lunasCount = totalActive - totalSiswaNunggak;
    const persen = Math.round((lunasCount / totalActive) * 100);
    document.getElementById('dash-persen-lunas').innerText = `${persen}%`;
}

// Fitur: Grafik Batang (Chart.js)
let myChart = null;
function renderIncomeChart() {
    const ctx = document.getElementById('incomeChart').getContext('2d');
    const chartData = appData.chartData || {}; // { "10 IPA": 500000, ... }
    
    const labels = Object.keys(chartData);
    const dataValues = Object.values(chartData);

    // Hancurkan chart lama jika ada (saat refresh)
    if (myChart) myChart.destroy();

    // Gradient Warna Biru
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(37, 99, 235, 0.5)'); // Blue 600
    gradient.addColorStop(1, 'rgba(37, 99, 235, 0.0)');

    myChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pemasukan (Rp)',
                data: dataValues,
                backgroundColor: gradient,
                borderColor: '#2563EB',
                borderWidth: 2,
                borderRadius: 5,
                barPercentage: 0.6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#f3f4f6' },
                    ticks: { callback: function(value) { return 'Rp ' + (value/1000) + 'k'; } }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}

function renderRecentHistory() {
    const tbody = document.getElementById('dash-history-table');
    const list = (appData.payments || []).slice(0, 5); // Ambil 5 terakhir

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-gray-400">Belum ada transaksi.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(p => `
        <tr class="hover:bg-gray-50 transition">
            <td class="px-6 py-4 text-gray-500 font-mono text-xs">
                ${p.tanggal ? p.tanggal.split('T')[0] : '-'}
            </td>
            <td class="px-6 py-4 font-bold text-gray-700">${p.nama}</td>
            <td class="px-6 py-4 text-xs">
                <span class="bg-gray-100 text-gray-600 px-2 py-1 rounded border">${p.kelas}</span>
            </td>
            <td class="px-6 py-4 text-right font-bold text-emerald-600">+${formatRp(p.jumlah_bayar)}</td>
            <td class="px-6 py-4 text-center text-xs text-gray-500">${p.penerima || 'Sistem'}</td>
        </tr>
    `).join('');
}

function renderTopArrears() {
    // Mencari kelas dengan tunggakan (siswa nunggak) terbanyak
    const classes = appData.classes || [];
    // Sort descending by 'nunggak'
    const sorted = [...classes].sort((a, b) => b.nunggak - a.nunggak).slice(0, 4);
    
    const container = document.getElementById('top-arrears-list');
    
    if (sorted.length === 0) {
        container.innerHTML = '<p class="text-sm text-gray-400">Tidak ada data kelas.</p>';
        return;
    }

    container.innerHTML = sorted.map(c => {
        // Hitung persentase nunggak visual
        const total = c.jumlahSiswa || 1;
        const persenNunggak = Math.round((c.nunggak / total) * 100);
        
        return `
        <div>
            <div class="flex justify-between text-sm mb-1">
                <span class="font-bold text-gray-700">${c.nama_kelas}</span>
                <span class="text-rose-500 font-bold">${c.nunggak} Siswa Nunggak</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2">
                <div class="bg-rose-500 h-2 rounded-full" style="width: ${persenNunggak}%"></div>
            </div>
        </div>
        `;
    }).join('');
}