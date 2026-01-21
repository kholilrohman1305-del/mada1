function initLaporan() {
    // Set default date range (Hari ini)
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('report-start').value = today;
    document.getElementById('report-end').value = today;
}

function downloadExcel() {
    const start = document.getElementById('report-start').value;
    const end = document.getElementById('report-end').value;
    
    // Redirect langsung ke endpoint download
    window.open(`/api/report/download?startDate=${start}&endDate=${end}`, '_blank');
}