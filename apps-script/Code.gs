/**
 * Google Apps Script Entry Point
 * Web App: Analisis Kompleksitas Binary Search (Iteratif vs Rekursif)
 * Studi Kasus: Pencarian Data Nilai & Performa Mahasiswa Terurut
 */

function doGet(e) {
  var candidates = ['index', 'Index', 'index.html', 'Index.html'];
  for (var i = 0; i < candidates.length; i++) {
    try {
      return HtmlService.createHtmlOutputFromFile(candidates[i])
        .setTitle('Binary Search Akademik: Iteratif vs Rekursif')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    } catch (err) {
      // Lanjut cek kandidat nama file berikutnya
    }
  }

  throw new Error('File HTML belum ditemukan. Buat file HTML bernama "index" di panel Files Apps Script, simpan, lalu Deploy New version.');
}
