/**
 * Engine Benchmark Running Time & Analisis Operasi Binary Search (Iteratif vs Rekursif).
 *
 * Catatan Metodologi Pengukuran:
 * Karena Binary Search ber kompleksitas O(log n), satu kali eksekusi hanya memakan waktu
 * beberapa puluh hingga ratusan nanodetik (di bawah resolusi timer browser tunggal ~5-100 us).
 * Oleh karena itu, benchmark menjalankan warmup + R pengulangan per ukuran masukan (n),
 * lalu menghitung rata-rata waktu per eksekusi dalam nanodetik (ns) dan mikrodetik (us)
 * sekaligus mencatat total waktu batch (ms) serta jumlah perbandingan aktual.
 */

(function (global) {
  'use strict';

  const ALGO = global.BinarySearchAlgorithms;
  const DATA = global.StudentData;

  const SCENARIO_LABELS = {
    best: 'Best Case (Elemen Tengah)',
    average: 'Average Case (Sampel Acak Terdistribusi)',
    worst: 'Worst Case (Target Tidak Ditemukan)'
  };

  function yieldToUi() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  /**
   * Membangun array target berukuran 256 untuk menjaga kondisi skenario identik
   * sekaligus mencegah optimasi constant-folding oleh engine JIT.
   */
  function buildScenarioTargets(dataset, scenario) {
    const n = dataset.length;
    const targets = new Array(256);

    if (scenario === 'best') {
      const midIdx = (n - 1) >>> 1;
      const midVal = dataset[midIdx].nilaiAkhir;
      for (let i = 0; i < 256; i++) {
        targets[i] = midVal;
      }
      return targets;
    }

    if (scenario === 'worst') {
      const maxVal = dataset[n - 1].nilaiAkhir;
      for (let i = 0; i < 256; i++) {
        // Semua nilai > maxVal sehingga selalu menelusuri kedalaman maksimal lalu gagal
        targets[i] = maxVal + 1 + i * 0.01;
      }
      return targets;
    }

    // average case: sampel deterministik merata di seluruh indeks [0, n-1]
    const rng = DATA.createRng(98765 + n);
    for (let i = 0; i < 256; i++) {
      const idx = Math.floor(rng() * n);
      targets[i] = dataset[idx].nilaiAkhir;
    }
    return targets;
  }

  function measureMetrics(dataset, targets, scenario, useRecursive) {
    if (scenario === 'best' || scenario === 'worst') {
      const traced = useRecursive
        ? ALGO.binarySearchRecursiveTraced(dataset, targets[0])
        : ALGO.binarySearchIterativeTraced(dataset, targets[0]);
      return {
        avgComparisons: traced.comparisons,
        maxDepth: traced.maxDepth
      };
    }

    // Average: rata-rata dari 64 sampel target
    let totalComp = 0;
    let totalDepth = 0;
    const sampleCount = 64;
    for (let i = 0; i < sampleCount; i++) {
      const traced = useRecursive
        ? ALGO.binarySearchRecursiveTraced(dataset, targets[i])
        : ALGO.binarySearchIterativeTraced(dataset, targets[i]);
      totalComp += traced.comparisons;
      totalDepth += traced.maxDepth;
    }
    return {
      avgComparisons: Number((totalComp / sampleCount).toFixed(2)),
      maxDepth: Number((totalDepth / sampleCount).toFixed(2))
    };
  }

  function benchmarkSingleMethod(dataset, targets, repetitions, isRecursive) {
    const n = dataset.length;
    const warmupRuns = Math.min(2000, Math.max(200, Math.floor(repetitions * 0.1)));
    const minMeasureMs = 2.5;
    const maxTotalRuns = repetitions * 40;
    let sink = 0;

    if (isRecursive) {
      const high = n - 1;
      for (let i = 0; i < warmupRuns; i++) {
        sink += ALGO.binarySearchRecursiveFast(dataset, targets[i & 255], 0, high);
      }

      let totalRuns = 0;
      let elapsedMs = 0;
      const t0 = performance.now();
      while (elapsedMs < minMeasureMs && totalRuns < maxTotalRuns) {
        for (let i = 0; i < repetitions; i++) {
          sink += ALGO.binarySearchRecursiveFast(dataset, targets[i & 255], 0, high);
        }
        totalRuns += repetitions;
        elapsedMs = performance.now() - t0;
      }
      const rawMs = Math.max(0.001, elapsedMs);
      const avgNs = (rawMs * 1e6) / totalRuns;
      return {
        totalMs: (avgNs * repetitions) / 1e6,
        avgNs,
        avgUs: avgNs / 1e3,
        sink
      };
    }

    for (let i = 0; i < warmupRuns; i++) {
      sink += ALGO.binarySearchIterativeFast(dataset, targets[i & 255]);
    }

    let totalRuns = 0;
    let elapsedMs = 0;
    const t0 = performance.now();
    while (elapsedMs < minMeasureMs && totalRuns < maxTotalRuns) {
      for (let i = 0; i < repetitions; i++) {
        sink += ALGO.binarySearchIterativeFast(dataset, targets[i & 255]);
      }
      totalRuns += repetitions;
      elapsedMs = performance.now() - t0;
    }
    const rawMs = Math.max(0.001, elapsedMs);
    const avgNs = (rawMs * 1e6) / totalRuns;
    return {
      totalMs: (avgNs * repetitions) / 1e6,
      avgNs,
      avgUs: avgNs / 1e3,
      sink
    };
  }

  function prewarmJit() {
    const sample = DATA.generateBenchmarkDataset(64);
    const targets = buildScenarioTargets(sample, 'average');
    let sink = 0;
    for (let i = 0; i < 15000; i++) {
      const t = targets[i & 255];
      sink += ALGO.binarySearchIterativeFast(sample, t);
      sink += ALGO.binarySearchRecursiveFast(sample, t, 0, sample.length - 1);
    }
    return sink;
  }

  /**
   * Menjalankan rangkaian benchmark untuk daftar ukuran input `sizes`.
   *
   * @param {object} config
   * @param {number[]} config.sizes - Daftar ukuran masukan (misal [1, 10, 20, ..., 10000])
   * @param {'iterative'|'recursive'|'both'} config.mode
   * @param {'best'|'average'|'worst'} config.scenario
   * @param {number} config.repetitions - Jumlah pengulangan batch per ukuran n
   * @param {function} [config.onProgress] - Callback ({ currentIndex, total, size })
   * @param {function} [config.shouldCancel] - Opsional untuk membatalkan proses
   */
  async function runBenchmarkSuite(config) {
    const sizes = Array.from(new Set(config.sizes))
      .map((v) => Math.max(1, Math.floor(v)))
      .sort((a, b) => a - b);

    const mode = config.mode || 'both';
    const scenario = config.scenario || 'worst';
    const repetitions = Math.max(1000, Math.floor(config.repetitions || 50000));
    const results = [];

    prewarmJit();

    for (let i = 0; i < sizes.length; i++) {
      if (config.shouldCancel && config.shouldCancel()) {
        break;
      }

      const n = sizes[i];
      if (config.onProgress) {
        config.onProgress({
          currentIndex: i,
          total: sizes.length,
          size: n
        });
      }

      await yieldToUi();

      const dataset = DATA.generateBenchmarkDataset(n);
      const targets = buildScenarioTargets(dataset, scenario);

      let iterative = null;
      let recursive = null;

      // Bergantian urutan eksekusi berdasarkan indeks genap/ganjil untuk mengurangi bias JIT/cache
      const runIterFirst = i % 2 === 0;

      if (mode === 'both') {
        if (runIterFirst) {
          iterative = benchmarkSingleMethod(dataset, targets, repetitions, false);
          recursive = benchmarkSingleMethod(dataset, targets, repetitions, true);
        } else {
          recursive = benchmarkSingleMethod(dataset, targets, repetitions, true);
          iterative = benchmarkSingleMethod(dataset, targets, repetitions, false);
        }
      } else if (mode === 'iterative') {
        iterative = benchmarkSingleMethod(dataset, targets, repetitions, false);
      } else {
        recursive = benchmarkSingleMethod(dataset, targets, repetitions, true);
      }

      const iterMetrics = mode !== 'recursive' ? measureMetrics(dataset, targets, scenario, false) : null;
      const recMetrics = mode !== 'iterative' ? measureMetrics(dataset, targets, scenario, true) : null;

      const theoreticalMaxSteps = Math.floor(Math.log2(n)) + 1;
      const complexityClass = scenario === 'best' ? 'O(1)' : 'O(log n)';

      results.push({
        n,
        scenario,
        scenarioLabel: SCENARIO_LABELS[scenario],
        repetitions,
        theoreticalMaxSteps,
        complexityClass,
        iterative: iterative
          ? {
              totalMs: iterative.totalMs,
              avgNs: iterative.avgNs,
              avgUs: iterative.avgUs,
              comparisons: iterMetrics.avgComparisons,
              stackDepth: iterMetrics.maxDepth
            }
          : null,
        recursive: recursive
          ? {
              totalMs: recursive.totalMs,
              avgNs: recursive.avgNs,
              avgUs: recursive.avgUs,
              comparisons: recMetrics.avgComparisons,
              stackDepth: recMetrics.maxDepth
            }
          : null
      });
    }

    if (config.onProgress) {
      config.onProgress({
        currentIndex: sizes.length,
        total: sizes.length,
        size: sizes[sizes.length - 1] || 0
      });
    }

    return results;
  }

  /**
   * Mem-parse string daftar input size seperti "1, 10, 20, 50, 100, 1000, 10000"
   */
  function parseInputSizes(rawText) {
    if (!rawText || typeof rawText !== 'string') {
      return [];
    }
    const tokens = rawText.split(/[\s,;]+/).filter(Boolean);
    const parsed = [];
    for (const token of tokens) {
      const num = Number(token);
      if (Number.isFinite(num) && num >= 1 && num <= 500000) {
        parsed.push(Math.floor(num));
      }
    }
    return Array.from(new Set(parsed)).sort((a, b) => a - b);
  }

  /**
   * Membangun daftar ukuran masukan progresif dari 1 hingga `maxN`
   * agar ketika user menginput satu nilai `n`, grafik dan tabel langsung terbentuk otomatis.
   */
  function buildProgressionSizes(maxN) {
    const target = Math.min(100000, Math.max(1, Math.floor(maxN || 1)));
    if (target === 1) return [1];

    const anchors = [1, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
    const sizes = anchors.filter((v) => v < target);

    if (sizes.length <= 2 && target > 5) {
      const mid = Math.max(2, Math.floor(target / 2));
      if (!sizes.includes(mid)) sizes.push(mid);
    }

    sizes.push(target);
    return Array.from(new Set(sizes)).sort((a, b) => a - b);
  }

  global.BenchmarkEngine = {
    runBenchmarkSuite,
    parseInputSizes,
    buildProgressionSizes,
    SCENARIO_LABELS
  };
})(typeof window !== 'undefined' ? window : globalThis);
