# Aplikasi Web: Binary Search Iteratif vs Rekursif (Dataset Kaggle: Students Performance in Exams)

Proyek ini dibuat untuk **Tugas Besar Analisis Kompleksitas Algoritma (Kelompok 11 — Semester Ganjil 2026/2027)** menggunakan dataset **Students Performance in Exams** (`kaggle.com/datasets/spscientist/students-performance-in-exams`).

## Fitur Utama (Sesuai 5 Syarat Aplikasi Panduan)

1. **Antarmuka Utama**: Aplikasi web satu halaman (*Burgundy & Cream*) responsif untuk laptop & HP tanpa instalasi.
2. **Pilihan Algoritma**: Pengguna dapat memilih **Iteratif**, **Rekursif**, atau **Keduanya**.
3. **Input Size (`n`) & Kolom Nilai**: Mendukung `1.000` data asli Kaggle (`StudentsPerformance.csv` terpasang offline + fitur *Muat CSV Kaggle*), ekspansi hingga `n = 100.000`, serta pemilihan kolom kunci (`Rata-Rata Ujian`, `Math Score`, `Reading Score`, `Writing Score`) dan skenario (`Worst`, `Average`, `Best Case`).
4. **Tabel Perbandingan Running Time**: Menampilkan perbandingan waktu eksekusi (`ns` dan batch `ms`), jumlah perbandingan, *depth stack*, dan rasio kecepatan, lengkap dengan tombol **Unduh CSV**.
5. **Visualisasi Grafik Running Time**: Grafik interaktif (HTML5 Canvas) yang tergambar otomatis saat `n` dimasukkan, lengkap dengan tombol **Unduh PNG** dan **Hapus Grafik**.

## Cara Menjalankan

Buka langsung `index.html` di browser (Chrome / Edge / Firefox) tanpa perlu instalasi atau koneksi internet. Untuk Google Apps Script, gunakan file bundle `apps-script/index.html` dan `apps-script/Code.gs`.

## Verifikasi Otomatis

```powershell
node tests/verify.js
```
