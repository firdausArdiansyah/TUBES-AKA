'use strict';

const assert = require('assert');
const path = require('path');

// Muat modul ke globalThis seperti pada browser
require(path.join(__dirname, '..', 'src', 'algorithms.js'));
require(path.join(__dirname, '..', 'src', 'data.js'));
require(path.join(__dirname, '..', 'src', 'benchmark.js'));

const ALGO = globalThis.BinarySearchAlgorithms;
const DATA = globalThis.StudentData;
const BENCH = globalThis.BenchmarkEngine;

async function main() {
  console.log('1. Verifikasi dataset terurut dan Binary Search pada berbagai ukuran...');
  for (const size of [1, 2, 10, 50, 500, 1000, 10000]) {
    const dataset = DATA.generateStudentDataset(size, { strictUnique: true });
    assert.strictEqual(dataset.length, size, `Ukuran dataset harus ${size}`);

    for (let i = 1; i < dataset.length; i++) {
      assert.ok(
        dataset[i].nilaiAkhir > dataset[i - 1].nilaiAkhir,
        `Dataset ukuran ${size} tidak terurut ketat pada indeks ${i}`
      );
    }

    // Uji elemen pertama, tengah (best case), terakhir, dan elemen tidak ada (worst case)
    const testIndices = [0, (size - 1) >>> 1, size - 1];
    for (const idx of testIndices) {
      const target = dataset[idx].nilaiAkhir;
      const iterIdx = ALGO.binarySearchIterativeFast(dataset, target);
      const recIdx = ALGO.binarySearchRecursiveFast(dataset, target, 0, size - 1);
      const iterTraced = ALGO.binarySearchIterativeTraced(dataset, target);
      const recTraced = ALGO.binarySearchRecursiveTraced(dataset, target);

      assert.strictEqual(iterIdx, idx, `Iteratif gagal menemukan indeks ${idx} pada n=${size}`);
      assert.strictEqual(recIdx, idx, `Rekursif gagal menemukan indeks ${idx} pada n=${size}`);
      assert.strictEqual(iterTraced.index, idx);
      assert.strictEqual(recTraced.index, idx);
      assert.strictEqual(iterTraced.comparisons, recTraced.comparisons);

      if (idx === ((size - 1) >>> 1)) {
        assert.strictEqual(iterTraced.comparisons, 1, `Best case harus 1 perbandingan pada n=${size}`);
      }
    }

    // Uji target tidak ditemukan (lebih kecil dari min & lebih besar dari max)
    for (const missingTarget of [dataset[0].nilaiAkhir - 5, dataset[size - 1].nilaiAkhir + 5]) {
      const iterMiss = ALGO.binarySearchIterativeTraced(dataset, missingTarget);
      const recMiss = ALGO.binarySearchRecursiveTraced(dataset, missingTarget);
      const maxTheoretical = Math.floor(Math.log2(size)) + 1;

      assert.strictEqual(iterMiss.found, false);
      assert.strictEqual(recMiss.found, false);
      assert.strictEqual(iterMiss.index, -1);
      assert.strictEqual(recMiss.index, -1);
      assert.strictEqual(iterMiss.comparisons, recMiss.comparisons);
      assert.ok(
        iterMiss.comparisons <= maxTheoretical,
        `Jumlah perbandingan (${iterMiss.comparisons}) melebihi batas teoretis (${maxTheoretical}) pada n=${size}`
      );
    }
  }

  console.log('1b. Verifikasi dataset asli Kaggle (StudentsPerformance.csv = 1.000 baris & 4 kolom kunci)...');
  const fs = require('fs');
  const csvPath = path.join(__dirname, '..', 'StudentsPerformance.csv');
  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsedCsv = DATA.parseKaggleCsv(csvText, 'average');
  assert.strictEqual(parsedCsv.length, 1000, 'CSV Kaggle harus memuat tepat 1.000 baris');

  const kaggleBase = DATA.getKaggleBaseRecords('average');
  assert.strictEqual(kaggleBase.length, 1000);
  for (let i = 0; i < 1000; i++) {
    assert.strictEqual(kaggleBase[i].gender, parsedCsv[i].gender);
    assert.strictEqual(kaggleBase[i].raceEthnicity, parsedCsv[i].raceEthnicity);
    assert.strictEqual(kaggleBase[i].parentalEducation, parsedCsv[i].parentalEducation);
    assert.strictEqual(kaggleBase[i].lunch, parsedCsv[i].lunch);
    assert.strictEqual(kaggleBase[i].testPrep, parsedCsv[i].testPrep);
    assert.strictEqual(kaggleBase[i].mathScore, parsedCsv[i].mathScore);
    assert.strictEqual(kaggleBase[i].readingScore, parsedCsv[i].readingScore);
    assert.strictEqual(kaggleBase[i].writingScore, parsedCsv[i].writingScore);
    assert.strictEqual(kaggleBase[i].averageScore, parsedCsv[i].averageScore);
  }

  for (const key of ['average', 'math', 'reading', 'writing']) {
    const sorted = DATA.generateStudentDataset(1000, { scoreKey: key });
    assert.strictEqual(sorted.length, 1000);
    for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i];
      const expected = DATA.getScoreByKey(s, key);
      assert.strictEqual(s.nilaiAkhir, expected, `Nilai kunci ${key} tidak cocok pada indeks ${i}`);
      if (i > 0) {
        assert.ok(s.nilaiAkhir >= sorted[i - 1].nilaiAkhir, `Urutan ascending gagal pada kunci ${key} indeks ${i}`);
      }
      const found = ALGO.binarySearchIterativeFast(sorted, s.nilaiAkhir);
      assert.ok(found >= 0 && sorted[found].nilaiAkhir === s.nilaiAkhir);
    }
  }

  assert.throws(() => DATA.parseKaggleCsv(''), /kosong/);
  assert.throws(() => DATA.parseKaggleCsv('a,b,c\n1,2,3'), /Header CSV tidak cocok/);

  const exp10k = DATA.generateStudentDataset(10000, { scoreKey: 'average' });
  assert.strictEqual(exp10k.length, 10000);
  for (let i = 1; i < exp10k.length; i++) {
    assert.ok(exp10k[i].nilaiAkhir >= exp10k[i - 1].nilaiAkhir);
  }
  console.log('   Contoh 3 baris terurut (Average Kaggle):', kaggleBase.slice(0, 3).map((s) => `${s.id} | ${s.gender} (${s.raceEthnicity}) | M:${s.mathScore} R:${s.readingScore} W:${s.writingScore} => Avg:${s.averageScore.toFixed(2)} (${s.grade})`).join(' || '));

  console.log('2. Verifikasi pengumpulan data duplikat (collectMatchingRecords)...');
  const dupDataset = [
    { nim: '1', nama: 'A', nilaiAkhir: 70 },
    { nim: '2', nama: 'B', nilaiAkhir: 80 },
    { nim: '3', nama: 'C', nilaiAkhir: 80 },
    { nim: '4', nama: 'D', nilaiAkhir: 80 },
    { nim: '5', nama: 'E', nilaiAkhir: 90 }
  ];
  const foundIdx = ALGO.binarySearchIterativeFast(dupDataset, 80);
  const matches = ALGO.collectMatchingRecords(dupDataset, foundIdx);
  assert.strictEqual(matches.length, 3);
  assert.deepStrictEqual(matches.map((m) => m.nim), ['2', '3', '4']);

  console.log('3. Verifikasi BenchmarkEngine (buildProgressionSizes + best, average, worst)...');
  assert.deepStrictEqual(BENCH.buildProgressionSizes(1), [1]);
  assert.deepStrictEqual(BENCH.buildProgressionSizes(50), [1, 10, 20, 50]);
  assert.deepStrictEqual(BENCH.buildProgressionSizes(1000), [1, 10, 20, 50, 100, 250, 500, 1000]);
  assert.deepStrictEqual(BENCH.buildProgressionSizes(10000), [1, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 10000]);
  for (const scenario of ['best', 'average', 'worst']) {
    const results = await BENCH.runBenchmarkSuite({
      sizes: [1, 10, 100, 1000, 10000],
      mode: 'both',
      scenario,
      repetitions: 10000
    });

    assert.strictEqual(results.length, 5);
    for (const r of results) {
      assert.ok(r.iterative.avgNs > 0, 'avgNs iteratif harus > 0');
      assert.ok(r.recursive.avgNs > 0, 'avgNs rekursif harus > 0');
      if (scenario === 'best') {
        assert.strictEqual(r.iterative.comparisons, 1);
        assert.strictEqual(r.recursive.comparisons, 1);
      }
      if (scenario === 'worst') {
        assert.ok(r.iterative.comparisons <= r.theoreticalMaxSteps);
        assert.ok(r.recursive.stackDepth >= 1 && r.recursive.stackDepth <= r.theoreticalMaxSteps + 1);
      }
    }
    const last = results[results.length - 1];
    console.log(
      `   [${scenario.toUpperCase()}] n=${last.n}: Iteratif=${last.iterative.avgNs.toFixed(1)} ns (${last.iterative.comparisons} comp) | Rekursif=${last.recursive.avgNs.toFixed(1)} ns (${last.recursive.comparisons} comp, depth=${last.recursive.stackDepth})`
    );
  }

  console.log('Semua verifikasi lolos tanpa error.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
