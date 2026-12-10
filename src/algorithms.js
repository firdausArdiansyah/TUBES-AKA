/**
 * Implementasi Algoritma Binary Search (Iteratif & Rekursif)
 * Studi Kasus: Pencarian data nilai dan performa mahasiswa terurut berdasarkan Nilai Akhir.
 *
 * Disediakan dua varian untuk masing-masing pendekatan:
 * 1. Varian Cepat (*Fast*): Tanpa alokasi array trace agar pengukuran running time akurat.
 * 2. Varian Trace (*Traced*): Mencatat setiap langkah (low, mid, high, nilaiMid) untuk visualisasi.
 */

(function (global) {
  'use strict';

  /**
   * Binary Search Iteratif (Fast - untuk benchmark running time).
   * Kompleksitas Waktu: Best O(1), Average O(log n), Worst O(log n)
   * Kompleksitas Ruang: O(1)
   *
   * @param {Array<{nilaiAkhir: number}>} data - Array objek mahasiswa terurut menaik (ascending)
   * @param {number} target - Nilai akhir yang dicari
   * @returns {number} Indeks ditemukan atau -1 jika tidak ditemukan
   */
  function binarySearchIterativeFast(data, target) {
    let low = 0;
    let high = data.length - 1;

    while (low <= high) {
      const mid = (low + high) >>> 1;
      const midVal = data[mid].nilaiAkhir;

      if (midVal === target) {
        return mid;
      }
      if (midVal < target) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return -1;
  }

  /**
   * Binary Search Rekursif (Fast - untuk benchmark running time).
   * Kompleksitas Waktu: Best O(1), Average O(log n), Worst O(log n)
   * Kompleksitas Ruang: O(log n) karena call stack rekursi
   *
   * @param {Array<{nilaiAkhir: number}>} data - Array objek mahasiswa terurut menaik (ascending)
   * @param {number} target - Nilai akhir yang dicari
   * @param {number} low - Batas bawah indeks
   * @param {number} high - Batas atas indeks
   * @returns {number} Indeks ditemukan atau -1 jika tidak ditemukan
   */
  function binarySearchRecursiveFast(data, target, low, high) {
    if (low > high) {
      return -1;
    }

    const mid = (low + high) >>> 1;
    const midVal = data[mid].nilaiAkhir;

    if (midVal === target) {
      return mid;
    }
    if (midVal < target) {
      return binarySearchRecursiveFast(data, target, mid + 1, high);
    }
    return binarySearchRecursiveFast(data, target, low, mid - 1);
  }

  /**
   * Binary Search Iteratif dengan pencatatan langkah (trace) untuk visualisasi & perhitungan operasi.
   */
  function binarySearchIterativeTraced(data, target) {
    let low = 0;
    let high = data.length - 1;
    let comparisons = 0;
    const steps = [];

    while (low <= high) {
      const mid = (low + high) >>> 1;
      const midRecord = data[mid];
      const midVal = midRecord.nilaiAkhir;
      comparisons += 1;

      let decision;
      if (midVal === target) {
        decision = 'MATCH';
      } else if (midVal < target) {
        decision = 'GO_RIGHT';
      } else {
        decision = 'GO_LEFT';
      }

      steps.push({
        stepNumber: steps.length + 1,
        low,
        mid,
        high,
        midValue: midVal,
        midName: midRecord.nama,
        midNim: midRecord.nim,
        decision,
        depth: 1
      });

      if (decision === 'MATCH') {
        return {
          found: true,
          index: mid,
          comparisons,
          maxDepth: 1,
          steps
        };
      }
      if (decision === 'GO_RIGHT') {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return {
      found: false,
      index: -1,
      comparisons,
      maxDepth: 1,
      steps
    };
  }

  /**
   * Binary Search Rekursif dengan pencatatan langkah (trace) dan kedalaman call stack.
   */
  function binarySearchRecursiveTraced(data, target) {
    const steps = [];
    let comparisons = 0;
    let maxDepth = 0;

    function recurse(low, high, depth) {
      if (depth > maxDepth) {
        maxDepth = depth;
      }
      if (low > high) {
        return -1;
      }

      const mid = (low + high) >>> 1;
      const midRecord = data[mid];
      const midVal = midRecord.nilaiAkhir;
      comparisons += 1;

      let decision;
      if (midVal === target) {
        decision = 'MATCH';
      } else if (midVal < target) {
        decision = 'GO_RIGHT';
      } else {
        decision = 'GO_LEFT';
      }

      steps.push({
        stepNumber: steps.length + 1,
        low,
        mid,
        high,
        midValue: midVal,
        midName: midRecord.nama,
        midNim: midRecord.nim,
        decision,
        depth
      });

      if (decision === 'MATCH') {
        return mid;
      }
      if (decision === 'GO_RIGHT') {
        return recurse(mid + 1, high, depth + 1);
      }
      return recurse(low, mid - 1, depth + 1);
    }

    const index = data.length > 0 ? recurse(0, data.length - 1, 1) : -1;

    return {
      found: index !== -1,
      index,
      comparisons,
      maxDepth,
      steps
    };
  }

  /**
   * Mengumpulkan semua mahasiswa di sekitar indeks hasil binary search jika terdapat nilai akhir yang identik.
   */
  function collectMatchingRecords(data, foundIndex) {
    if (foundIndex < 0 || foundIndex >= data.length) {
      return [];
    }
    const targetVal = data[foundIndex].nilaiAkhir;
    let left = foundIndex;
    let right = foundIndex;

    while (left - 1 >= 0 && data[left - 1].nilaiAkhir === targetVal) {
      left -= 1;
    }
    while (right + 1 < data.length && data[right + 1].nilaiAkhir === targetVal) {
      right += 1;
    }

    return data.slice(left, right + 1).map((record, offset) => ({
      ...record,
      index: left + offset
    }));
  }

  global.BinarySearchAlgorithms = {
    binarySearchIterativeFast,
    binarySearchRecursiveFast,
    binarySearchIterativeTraced,
    binarySearchRecursiveTraced,
    collectMatchingRecords
  };
})(typeof window !== 'undefined' ? window : globalThis);
