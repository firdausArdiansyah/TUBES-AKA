/**
 * Controller Aplikasi Web Satu Halaman:
 * Menginput nilai n langsung memperbarui data mahasiswa, pencarian, tabel perbandingan, dan grafik otomatis.
 */

(function () {
  'use strict';

  const ALGO = window.BinarySearchAlgorithms;
  const DATA = window.StudentData;
  const BENCH = window.BenchmarkEngine;
  const ChartClass = window.BenchmarkChart;

  const DEFAULT_REPS = 30000;

  const SCORE_KEY_LABELS = {
    average: 'Rata-Rata Ujian',
    math: 'Math Score',
    reading: 'Reading Score',
    writing: 'Writing Score'
  };

  const state = {
    n: 1000,
    scoreKey: 'average',
    customRecords: null,
    customFileName: '',
    students: [],
    currentPage: 1,
    pageSize: 10,
    highlightedIndex: -1,
    benchmarkResults: [],
    activeRunId: 0,
    debounceTimer: null
  };

  const els = {
    inputN: document.getElementById('input-n'),
    btnRunAll: document.getElementById('btn-run-all'),
    nPresets: document.querySelectorAll('.n-preset'),
    scoreKeySelect: document.getElementById('score-key-select'),
    scenarioSelect: document.getElementById('scenario-select'),
    searchTargetInput: document.getElementById('search-target'),
    btnSearchOnly: document.getElementById('btn-search-only'),

    benchProgressWrap: document.getElementById('bench-progress-wrap'),
    benchProgressBar: document.getElementById('bench-progress-bar'),
    benchProgressText: document.getElementById('bench-progress-text'),

    datasetMeta: document.getElementById('dataset-meta'),
    csvFileInput: document.getElementById('csv-file-input'),
    btnUploadCsv: document.getElementById('btn-upload-csv'),
    btnResetCsv: document.getElementById('btn-reset-csv'),
    btnToggleTable: document.getElementById('btn-toggle-table'),
    studentTableSection: document.getElementById('student-table-section'),
    searchResultBox: document.getElementById('search-result-box'),
    studentTableBody: document.getElementById('student-table-body'),
    btnPrevPage: document.getElementById('btn-prev-page'),
    btnNextPage: document.getElementById('btn-next-page'),
    pageIndicator: document.getElementById('page-indicator'),

    chartMaxN: document.getElementById('chart-max-n'),
    chartMetric: document.getElementById('chart-metric'),
    chartXScale: document.getElementById('chart-xscale'),
    btnExportPng: document.getElementById('btn-export-png'),
    btnClearChart: document.getElementById('btn-clear-chart'),
    chartCanvas: document.getElementById('benchmark-canvas'),
    chartTooltip: document.getElementById('chart-tooltip'),

    btnExportCsv: document.getElementById('btn-export-csv'),
    benchmarkTableHead: document.getElementById('benchmark-table-head'),
    benchmarkTableBody: document.getElementById('benchmark-table-body'),
    dynamicConclusion: document.getElementById('dynamic-conclusion')
  };

  let chart = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getSelectedMethod() {
    const checked = document.querySelector('input[name="algo-mode"]:checked');
    return checked ? checked.value : 'both';
  }

  function pickTargetForScenario(students, scenario) {
    const len = students.length;
    if (!len) return 0;
    if (scenario === 'best') {
      return students[(len - 1) >>> 1].nilaiAkhir;
    }
    if (scenario === 'worst') {
      const minVal = students[0].nilaiAkhir;
      const maxVal = students[len - 1].nilaiAkhir;
      return maxVal + 1.25 <= 100 ? Number((maxVal + 1.25).toFixed(2)) : Math.max(0.01, Number((minVal - 1.25).toFixed(2)));
    }
    const idx = Math.floor(len * 0.72);
    return students[idx].nilaiAkhir;
  }

  function formatScore(val, scoreKey) {
    if (scoreKey === 'average') {
      return Number(val).toFixed(2);
    }
    return Number.isInteger(val) ? String(val) : Number(val).toFixed(2);
  }

  function loadStudentsAndSearch(n, keepCustomTarget) {
    const parsedN = Number(n);
    const clamped = Number.isFinite(parsedN)
      ? Math.min(100000, Math.max(1, Math.floor(parsedN)))
      : 1000;
    state.n = clamped;
    state.scoreKey = els.scoreKeySelect ? els.scoreKeySelect.value : 'average';
    els.inputN.value = clamped;
    els.chartMaxN.textContent = clamped.toLocaleString('id-ID');

    state.students = DATA.generateStudentDataset(clamped, {
      scoreKey: state.scoreKey,
      customRecords: state.customRecords,
      strictUnique: false
    });
    state.currentPage = 1;
    state.highlightedIndex = -1;

    if (!keepCustomTarget) {
      const scenarioTarget = pickTargetForScenario(state.students, els.scenarioSelect.value);
      els.searchTargetInput.value = formatScore(scenarioTarget, state.scoreKey);
    }

    executeSearchOnly();
  }

  function renderStudentTable() {
    const total = state.students.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    state.currentPage = Math.min(totalPages, Math.max(1, state.currentPage));

    const start = (state.currentPage - 1) * state.pageSize;
    const end = Math.min(total, start + state.pageSize);
    const slice = state.students.slice(start, end);

    const minScore = total ? formatScore(state.students[0].nilaiAkhir, state.scoreKey) : '0';
    const maxScore = total ? formatScore(state.students[total - 1].nilaiAkhir, state.scoreKey) : '0';
    const keyLabel = SCORE_KEY_LABELS[state.scoreKey] || 'Rata-Rata Ujian';
    const sourceLabel = state.customRecords
      ? `CSV "${state.customFileName}" (${state.customRecords.length.toLocaleString('id-ID')} baris)`
      : `Dataset Kaggle Students Performance (${Math.min(total, DATA.KAGGLE_BASE_COUNT).toLocaleString('id-ID')} data asli${total > DATA.KAGGLE_BASE_COUNT ? ' + ekspansi deterministik' : ''})`;
    els.datasetMeta.textContent = `Total ${total.toLocaleString('id-ID')} siswa terurut ascending berdasar ${keyLabel} (${minScore} s.d. ${maxScore}) — Sumber: ${sourceLabel}.`;
    els.pageIndicator.textContent = `Hal ${state.currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = state.currentPage <= 1;
    els.btnNextPage.disabled = state.currentPage >= totalPages;

    els.studentTableBody.innerHTML = slice
      .map((s, offset) => {
        const idx = start + offset;
        const isHighlight = idx === state.highlightedIndex;
        const activeValStr = formatScore(s.nilaiAkhir, state.scoreKey);
        return `
          <tr class="${isHighlight ? 'highlight-row' : ''}">
            <td><code>${idx}</code></td>
            <td><code>${escapeHtml(s.id)}</code></td>
            <td>${escapeHtml(s.gender)}</td>
            <td>${escapeHtml(s.raceEthnicity)}</td>
            <td>${escapeHtml(s.parentalEducation)}</td>
            <td>${escapeHtml(s.lunch)}</td>
            <td>${escapeHtml(s.testPrep)}</td>
            <td>${s.mathScore}</td>
            <td>${s.readingScore}</td>
            <td>${s.writingScore}</td>
            <td><strong>${s.averageScore.toFixed(2)}</strong></td>
            <td><span class="badge badge-grade">${escapeHtml(s.grade)}</span></td>
            <td>${escapeHtml(s.performa)}</td>
            <td><button class="btn btn-outline btn-sm pick-score-btn" data-score="${activeValStr}" type="button">Cari Nilai Ini</button></td>
          </tr>
        `;
      })
      .join('');

    els.studentTableBody.querySelectorAll('.pick-score-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.searchTargetInput.value = btn.dataset.score;
        executeSearchOnly();
      });
    });
  }

  function measureSingleSearchNs(target, isRecursive) {
    const batch = 10000;
    const minMeasureMs = 2.0;
    const maxTotalRuns = batch * 40;
    const data = state.students;
    const n = data.length;
    let sink = 0;
    let totalRuns = 0;
    let elapsedMs = 0;

    const t0 = performance.now();
    if (isRecursive) {
      while (elapsedMs < minMeasureMs && totalRuns < maxTotalRuns) {
        for (let i = 0; i < batch; i++) {
          sink += ALGO.binarySearchRecursiveFast(data, target, 0, n - 1);
        }
        totalRuns += batch;
        elapsedMs = performance.now() - t0;
      }
    } else {
      while (elapsedMs < minMeasureMs && totalRuns < maxTotalRuns) {
        for (let i = 0; i < batch; i++) {
          sink += ALGO.binarySearchIterativeFast(data, target);
        }
        totalRuns += batch;
        elapsedMs = performance.now() - t0;
      }
    }
    return { avgNs: (Math.max(0.001, elapsedMs) * 1e6) / totalRuns, sink };
  }

  function executeSearchOnly() {
    if (!state.students.length) return;
    const rawTarget = els.searchTargetInput.value.trim();
    const target = Number(rawTarget);
    if (rawTarget === '' || !Number.isFinite(target)) {
      els.searchResultBox.innerHTML = `<p class="empty-note">Masukkan nilai target numerik yang valid terlebih dahulu.</p>`;
      return;
    }

    const method = getSelectedMethod();
    const iterTrace = method !== 'recursive' ? ALGO.binarySearchIterativeTraced(state.students, target) : null;
    const recTrace = method !== 'iterative' ? ALGO.binarySearchRecursiveTraced(state.students, target) : null;
    const iterBench = method !== 'recursive' ? measureSingleSearchNs(target, false) : null;
    const recBench = method !== 'iterative' ? measureSingleSearchNs(target, true) : null;

    const primary = iterTrace || recTrace;
    const matches = primary.found ? ALGO.collectMatchingRecords(state.students, primary.index) : [];

    if (primary.found) {
      state.highlightedIndex = primary.index;
      state.currentPage = Math.floor(primary.index / state.pageSize) + 1;
    } else {
      state.highlightedIndex = -1;
    }
    renderStudentTable();

    const targetLabel = formatScore(target, state.scoreKey);
    const keyLabel = SCORE_KEY_LABELS[state.scoreKey] || 'Rata-Rata Ujian';
    const statusBadge = primary.found
      ? `<span class="badge badge-success">Ditemukan pada indeks ${primary.index}</span>`
      : `<span class="badge badge-danger">Tidak Ditemukan (Target = ${targetLabel})</span>`;

    const metricCards = [];
    if (iterTrace) {
      metricCards.push(`
        <div class="metric-mini">
          <h4><span class="badge badge-iter">Iteratif</span></h4>
          <p>${iterTrace.comparisons} perbandingan (${iterBench.avgNs.toFixed(1)} ns)</p>
          <small class="hint">Ruang tambahan: O(1)</small>
        </div>
      `);
    }
    if (recTrace) {
      metricCards.push(`
        <div class="metric-mini">
          <h4><span class="badge badge-rec">Rekursif</span></h4>
          <p>${recTrace.comparisons} perbandingan (${recBench.avgNs.toFixed(1)} ns)</p>
          <small class="hint">Call stack: O(log n) (Depth: ${recTrace.maxDepth})</small>
        </div>
      `);
    }

    const matchesHtml = matches.length
      ? `
        <div class="student-match-list">
          ${matches
            .map(
              (m) => `
              <div class="student-match-item">
                <div><strong>${escapeHtml(m.id)}</strong> &bull; ${escapeHtml(m.gender)} (${escapeHtml(m.raceEthnicity)})<br><span class="hint">Ort: ${escapeHtml(m.parentalEducation)} &bull; Lunch: ${escapeHtml(m.lunch)} &bull; Prep: ${escapeHtml(m.testPrep)}</span></div>
                <div>${escapeHtml(keyLabel)}: <strong>${formatScore(m.nilaiAkhir, state.scoreKey)}</strong> (Grade <strong>${escapeHtml(m.grade)}</strong> &bull; ${escapeHtml(m.performa)})<br>Skor: Math <strong>${m.mathScore}</strong>, Reading <strong>${m.readingScore}</strong>, Writing <strong>${m.writingScore}</strong> (Avg <strong>${m.averageScore.toFixed(2)}</strong>)</div>
              </div>
            `
            )
            .join('')}
        </div>
      `
      : `<p class="empty-note">Tidak ada siswa dengan ${escapeHtml(keyLabel)} = ${targetLabel}. Pencarian berhenti setelah ${primary.comparisons} perbandingan (&le; &lfloor;log<sub>2</sub> ${state.students.length}&rfloor; + 1 = ${Math.floor(Math.log2(state.students.length)) + 1}).</p>`;

    const traceStepsHtml = primary.steps
      .map((st) => {
        const action =
          st.decision === 'MATCH'
            ? `Cocok (${st.midValue.toFixed(2)} == ${target.toFixed(2)})`
            : st.decision === 'GO_RIGHT'
              ? `${st.midValue.toFixed(2)} &lt; ${target.toFixed(2)} &rarr; kanan (low = ${st.mid + 1})`
              : `${st.midValue.toFixed(2)} &gt; ${target.toFixed(2)} &rarr; kiri (high = ${st.mid - 1})`;
        return `<li>Langkah ${st.stepNumber}: rentang <code>[${st.low}..${st.high}]</code>, <code>mid = ${st.mid}</code> (${st.midValue.toFixed(2)}) &rarr; ${action}</li>`;
      })
      .join('');

    const traceDetailsHtml = `
      <details class="trace-details">
        <summary>Lihat Jejak Langkah Binary Search (${primary.steps.length} langkah)</summary>
        <ol class="trace-list">${traceStepsHtml}</ol>
      </details>
    `;

    els.searchResultBox.innerHTML = `
      <div class="result-status">
        <div><strong>Hasil Pencarian pada n = ${state.students.length.toLocaleString('id-ID')}</strong></div>
        ${statusBadge}
      </div>
      <div class="metrics-mini-grid">${metricCards.join('')}</div>
      ${matchesHtml}
      ${traceDetailsHtml}
    `;
  }

  function renderBenchmarkTable(results) {
    if (!results.length) {
      els.benchmarkTableBody.innerHTML = `
        <tr><td colspan="11" class="empty-cell">Grafik dan tabel dihapus. Masukkan nilai <strong>n</strong> atau klik <strong>Proses &amp; Hitung</strong> untuk menampilkan lagi.</td></tr>
      `;
      return;
    }

    const hasIter = results.some((r) => Boolean(r.iterative));
    const hasRec = results.some((r) => Boolean(r.recursive));

    const headerCells = [
      '<th>Input Size (n)</th>',
      '<th>Skenario</th>',
      '<th>Kelas</th>'
    ];
    if (hasIter) {
      headerCells.push('<th>Iteratif (ns)</th>', '<th>Iteratif Batch (ms)</th>', '<th>Perbandingan Iteratif</th>');
    }
    if (hasRec) {
      headerCells.push('<th>Rekursif (ns)</th>', '<th>Rekursif Batch (ms)</th>', '<th>Perbandingan Rekursif</th>', '<th>Depth Stack</th>');
    }
    if (hasIter && hasRec) {
      headerCells.push('<th>Perbandingan Kecepatan</th>');
    }
    els.benchmarkTableHead.innerHTML = `<tr>${headerCells.join('')}</tr>`;

    els.benchmarkTableBody.innerHTML = results
      .map((r) => {
        const cells = [
          `<td><strong>${r.n.toLocaleString('id-ID')}</strong></td>`,
          `<td>${escapeHtml(r.scenario.toUpperCase())}</td>`,
          `<td><code>${escapeHtml(r.complexityClass)}</code></td>`
        ];

        if (hasIter) {
          cells.push(
            `<td><strong>${r.iterative.avgNs.toFixed(1)}</strong></td>`,
            `<td>${r.iterative.totalMs.toFixed(3)}</td>`,
            `<td>${r.iterative.comparisons}</td>`
          );
        }
        if (hasRec) {
          cells.push(
            `<td><strong>${r.recursive.avgNs.toFixed(1)}</strong></td>`,
            `<td>${r.recursive.totalMs.toFixed(3)}</td>`,
            `<td>${r.recursive.comparisons}</td>`,
            `<td>${r.recursive.stackDepth}</td>`
          );
        }
        if (hasIter && hasRec) {
          const ratio = r.recursive.avgNs / r.iterative.avgNs;
          let speedComparison = '<span class="badge badge-grade">Seimbang (1.00x)</span>';
          if (ratio >= 1.03) {
            speedComparison = `<span class="badge badge-iter">Iteratif ${ratio.toFixed(2)}x lebih cepat</span>`;
          } else if (ratio <= 0.97) {
            speedComparison = `<span class="badge badge-rec">Rekursif ${(1 / ratio).toFixed(2)}x lebih cepat</span>`;
          }
          cells.push(`<td>${speedComparison}</td>`);
        }

        return `<tr>${cells.join('')}</tr>`;
      })
      .join('');
  }

  function updateConclusion(results) {
    if (!results.length) {
      els.dynamicConclusion.innerHTML = `<p>Masukkan ukuran data <strong>n</strong> di atas untuk melihat ringkasan perbandingan efisiensi Iteratif vs Rekursif.</p>`;
      return;
    }

    const last = results[results.length - 1];
    if (last.iterative && last.recursive) {
      const avgIter = results.reduce((acc, r) => acc + r.iterative.avgNs, 0) / results.length;
      const avgRec = results.reduce((acc, r) => acc + r.recursive.avgNs, 0) / results.length;
      const faster = avgIter <= avgRec ? 'Iteratif' : 'Rekursif';
      const ratio = avgIter <= avgRec ? avgRec / avgIter : avgIter / avgRec;
      els.dynamicConclusion.innerHTML = `
        <p>
          Untuk rentang <strong>n = 1 s.d. ${last.n.toLocaleString('id-ID')}</strong> (${escapeHtml(last.scenarioLabel)}),
          kompleksitas waktu kedua algoritma sama-sama <code>${escapeHtml(last.complexityClass)}</code> (maksimal <strong>${last.iterative.comparisons}</strong> perbandingan pada n = ${last.n.toLocaleString('id-ID')}).
          Secara empiris, rata-rata <strong>${faster}</strong> tercatat <strong>${ratio.toFixed(2)}x</strong> lebih cepat (${avgIter.toFixed(1)} ns vs ${avgRec.toFixed(1)} ns), dan Iteratif lebih hemat memori (<code>O(1)</code> vs <code>O(log n)</code> call stack).
        </p>
      `;
    } else {
      const name = last.iterative ? 'Iteratif' : 'Rekursif';
      const metric = last.iterative || last.recursive;
      els.dynamicConclusion.innerHTML = `
        <p>
          Pengujian metode <strong>${name}</strong> hingga <strong>n = ${last.n.toLocaleString('id-ID')}</strong> (${escapeHtml(last.scenarioLabel)})
          membutuhkan <strong>${metric.comparisons}</strong> perbandingan dengan rata-rata waktu <strong>${metric.avgNs.toFixed(1)} ns</strong> (kompleksitas <code>${escapeHtml(last.complexityClass)}</code>).
        </p>
      `;
    }
  }

  async function runAutoBenchmark(n, method, scenario) {
    const runId = ++state.activeRunId;
    const sizes = BENCH.buildProgressionSizes(n);

    els.benchProgressWrap.hidden = false;
    els.benchProgressBar.style.width = '0%';

    const results = await BENCH.runBenchmarkSuite({
      sizes,
      mode: method,
      scenario,
      repetitions: DEFAULT_REPS,
      shouldCancel: () => runId !== state.activeRunId,
      onProgress: ({ currentIndex, total, size }) => {
        if (runId !== state.activeRunId) return;
        const pct = total ? Math.round((currentIndex / total) * 100) : 0;
        els.benchProgressBar.style.width = `${pct}%`;
        els.benchProgressText.textContent =
          currentIndex < total
            ? `Mengukur running time hingga n = ${n.toLocaleString('id-ID')} (titik n = ${size.toLocaleString('id-ID')}, ${currentIndex + 1}/${total})...`
            : `Selesai! Grafik dan tabel untuk n = 1 s.d. ${n.toLocaleString('id-ID')} diperbarui.`;
      }
    });

    if (runId !== state.activeRunId) return;

    state.benchmarkResults = results;
    renderBenchmarkTable(results);
    updateConclusion(results);
    els.btnClearChart.disabled = results.length === 0;

    chart.setData(results, {
      metric: els.chartMetric.value,
      xScale: els.chartXScale.value,
      showTheoretical: true,
      title: `Binary Search s.d. n = ${n.toLocaleString('id-ID')} (${BENCH.SCENARIO_LABELS[scenario]})`
    });
  }

  function processInputAndUpdateAll(keepCustomTarget) {
    const rawN = Number(els.inputN.value);
    const n = Number.isFinite(rawN) && rawN >= 1 ? Math.min(100000, Math.floor(rawN)) : 1;
    const method = getSelectedMethod();
    const scenario = els.scenarioSelect.value;

    loadStudentsAndSearch(n, keepCustomTarget);
    runAutoBenchmark(n, method, scenario);
  }

  function scheduleAutoUpdate() {
    clearTimeout(state.debounceTimer);
    state.debounceTimer = setTimeout(() => {
      const val = Number(els.inputN.value);
      if (Number.isFinite(val) && val >= 1) {
        processInputAndUpdateAll(false);
      }
    }, 350);
  }

  function clearChartAndTable() {
    state.activeRunId += 1;
    state.benchmarkResults = [];
    els.benchProgressWrap.hidden = true;
    els.benchProgressBar.style.width = '0%';
    els.chartTooltip.hidden = true;
    els.btnClearChart.disabled = true;
    renderBenchmarkTable([]);
    updateConclusion([]);
    chart.setData([]);
  }

  function exportCsv() {
    if (!state.benchmarkResults.length) {
      alert('Belum ada data tabel perbandingan untuk diunduh.');
      return;
    }

    const headers = [
      'InputSize_n',
      'Scenario',
      'ComplexityClass',
      'Iterative_AvgNs',
      'Iterative_BatchMs',
      'Iterative_Comparisons',
      'Recursive_AvgNs',
      'Recursive_BatchMs',
      'Recursive_Comparisons',
      'Recursive_StackDepth'
    ];

    const lines = [headers.join(',')];
    for (const r of state.benchmarkResults) {
      lines.push([
        r.n,
        r.scenario,
        r.complexityClass,
        r.iterative ? r.iterative.avgNs.toFixed(2) : '',
        r.iterative ? r.iterative.totalMs.toFixed(4) : '',
        r.iterative ? r.iterative.comparisons : '',
        r.recursive ? r.recursive.avgNs.toFixed(2) : '',
        r.recursive ? r.recursive.totalMs.toFixed(4) : '',
        r.recursive ? r.recursive.comparisons : '',
        r.recursive ? r.recursive.stackDepth : ''
      ].join(','));
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `perbandingan-binary-search-n${state.n}-${state.benchmarkResults[0].scenario}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    els.inputN.addEventListener('input', scheduleAutoUpdate);
    els.inputN.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        clearTimeout(state.debounceTimer);
        processInputAndUpdateAll(false);
      }
    });

    els.btnRunAll.addEventListener('click', () => {
      clearTimeout(state.debounceTimer);
      processInputAndUpdateAll(false);
    });

    els.nPresets.forEach((btn) => {
      btn.addEventListener('click', () => {
        clearTimeout(state.debounceTimer);
        els.inputN.value = btn.dataset.n;
        processInputAndUpdateAll(false);
      });
    });

    document.querySelectorAll('input[name="algo-mode"]').forEach((radio) => {
      radio.addEventListener('change', () => processInputAndUpdateAll(true));
    });

    if (els.scoreKeySelect) {
      els.scoreKeySelect.addEventListener('change', () => processInputAndUpdateAll(false));
    }

    if (els.btnUploadCsv && els.csvFileInput) {
      els.btnUploadCsv.addEventListener('click', () => {
        els.csvFileInput.value = '';
        els.csvFileInput.click();
      });

      els.csvFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = DATA.parseKaggleCsv(String(reader.result || ''), state.scoreKey);
            state.customRecords = parsed;
            state.customFileName = file.name;
            if (els.btnResetCsv) els.btnResetCsv.hidden = false;
            els.inputN.value = Math.min(100000, parsed.length);
            processInputAndUpdateAll(false);
          } catch (err) {
            alert(`Gagal membaca CSV: ${err && err.message ? err.message : 'Format CSV tidak valid.'}`);
          }
        };
        reader.onerror = () => {
          alert('Terjadi kesalahan saat membaca file CSV dari perangkat.');
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    if (els.btnResetCsv) {
      els.btnResetCsv.addEventListener('click', () => {
        state.customRecords = null;
        state.customFileName = '';
        els.btnResetCsv.hidden = true;
        els.inputN.value = DATA.KAGGLE_BASE_COUNT;
        processInputAndUpdateAll(false);
      });
    }

    els.scenarioSelect.addEventListener('change', () => processInputAndUpdateAll(false));

    els.btnSearchOnly.addEventListener('click', executeSearchOnly);
    els.searchTargetInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') executeSearchOnly();
    });

    els.btnToggleTable.addEventListener('click', () => {
      const hidden = els.studentTableSection.hidden;
      els.studentTableSection.hidden = !hidden;
      els.btnToggleTable.textContent = hidden ? 'Sembunyikan Tabel Data' : 'Tampilkan Tabel Data';
    });

    els.btnPrevPage.addEventListener('click', () => {
      if (state.currentPage > 1) {
        state.currentPage -= 1;
        renderStudentTable();
      }
    });

    els.btnNextPage.addEventListener('click', () => {
      const totalPages = Math.ceil(state.students.length / state.pageSize);
      if (state.currentPage < totalPages) {
        state.currentPage += 1;
        renderStudentTable();
      }
    });

    els.chartMetric.addEventListener('change', () => chart.setOptions({ metric: els.chartMetric.value }));
    els.chartXScale.addEventListener('change', () => chart.setOptions({ xScale: els.chartXScale.value }));

    els.btnExportPng.addEventListener('click', () => {
      if (!state.benchmarkResults.length) {
        alert('Belum ada grafik untuk diunduh.');
        return;
      }
      chart.exportPng(`grafik-binary-search-n${state.n}-${state.benchmarkResults[0].scenario}.png`);
    });

    els.btnClearChart.addEventListener('click', clearChartAndTable);
    els.btnExportCsv.addEventListener('click', exportCsv);
  }

  function bootstrap() {
    chart = new ChartClass(els.chartCanvas, els.chartTooltip);
    bindEvents();
    processInputAndUpdateAll(false);
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
