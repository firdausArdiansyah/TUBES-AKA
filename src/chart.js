/**
 * Renderer Grafik Perbandingan Running Time & Operasi (HTML5 Canvas High-DPI).
 * Tidak bergantung pada CDN eksternal sehingga berjalan 100% offline dan mendukung ekspor PNG.
 */

(function (global) {
  'use strict';

  class BenchmarkChart {
    constructor(canvas, tooltipEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.tooltipEl = tooltipEl;
      this.results = [];
      this.options = {
        metric: 'avgNs', // 'avgNs' | 'totalMs' | 'comparisons'
        xScale: 'linear', // 'linear' | 'log'
        showTheoretical: false,
        title: 'Perbandingan Running Time: Iteratif vs Rekursif'
      };
      this.points = [];
      this.hoveredIndex = -1;

      this._bindEvents();
    }

    _bindEvents() {
      this.canvas.addEventListener('mousemove', (e) => this._updateHoverFromClientX(e.clientX));
      this.canvas.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length) {
          this._updateHoverFromClientX(e.touches[0].clientX);
        }
      }, { passive: true });
      this.canvas.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length) {
          this._updateHoverFromClientX(e.touches[0].clientX);
        }
      }, { passive: true });
      this.canvas.addEventListener('mouseleave', () => this._clearHover());
      window.addEventListener('resize', () => this.render());
    }

    _clearHover() {
      this.hoveredIndex = -1;
      if (this.tooltipEl) {
        this.tooltipEl.hidden = true;
      }
      this.render();
    }

    setData(results, options) {
      this.results = Array.isArray(results) ? results : [];
      if (options) {
        this.options = { ...this.options, ...options };
      }
      this.hoveredIndex = -1;
      this.render();
    }

    setOptions(options) {
      this.options = { ...this.options, ...options };
      this.render();
    }

    _getMetricValue(entry, method) {
      const target = entry[method];
      if (!target) return null;
      if (this.options.metric === 'totalMs') return target.totalMs;
      if (this.options.metric === 'comparisons') return target.comparisons;
      return target.avgNs;
    }

    _getYAxisLabel() {
      if (this.options.metric === 'totalMs') return 'Total Waktu Batch (ms)';
      if (this.options.metric === 'comparisons') return 'Jumlah Perbandingan (Operasi)';
      return 'Rata-rata Running Time (ns / pencarian)';
    }

    _formatValue(val) {
      if (val === null || val === undefined) return '-';
      if (this.options.metric === 'comparisons') return Number(val).toFixed(val % 1 === 0 ? 0 : 2);
      if (this.options.metric === 'totalMs') return `${Number(val).toFixed(3)} ms`;
      return `${Number(val).toFixed(1)} ns`;
    }

    render() {
      const canvas = this.canvas;
      const parent = canvas.parentElement;
      const width = Math.max(240, parent ? parent.clientWidth : 760);
      const isCompact = width < 540;
      const height = isCompact ? 300 : 380;
      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Latar Cream (#FFF5E1) selaras dengan kartu palet Burgundy & Cream
      ctx.fillStyle = '#FFF5E1';
      ctx.fillRect(0, 0, width, height);

      if (!this.results.length) {
        ctx.fillStyle = '#5E0F1A';
        ctx.font = `500 ${isCompact ? 12 : 14}px system-ui, -apple-system, Segoe UI, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('Jalankan benchmark untuk menampilkan grafik.', width / 2, height / 2);
        this.points = [];
        return;
      }

      const pad = isCompact
        ? { top: 58, right: 24, bottom: 48, left: 54 }
        : { top: 44, right: 28, bottom: 56, left: 74 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;

      // Judul di dalam kanvas
      ctx.fillStyle = '#3B0A12';
      ctx.font = `600 ${isCompact ? 11.5 : 13}px system-ui, -apple-system, Segoe UI, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(this.options.title, isCompact ? 12 : pad.left, 20, width - (isCompact ? 24 : pad.left + 200));

      const nValues = this.results.map((r) => r.n);
      const minN = Math.min(...nValues);
      const maxN = Math.max(...nValues);

      const iterValues = this.results.map((r) => this._getMetricValue(r, 'iterative')).filter((v) => v !== null);
      const recValues = this.results.map((r) => this._getMetricValue(r, 'recursive')).filter((v) => v !== null);
      const allY = [...iterValues, ...recValues];

      let theoValues = [];
      if (this.options.showTheoretical && allY.length > 0) {
        const refVal = Math.max(...allY);
        const maxLog = Math.max(1, Math.log2(maxN) + 1);
        theoValues = this.results.map((r) => {
          const steps = r.scenario === 'best' ? 1 : Math.log2(r.n) + 1;
          return this.options.metric === 'comparisons' ? steps : (steps / maxLog) * refVal;
        });
        allY.push(...theoValues);
      }

      const maxYRaw = allY.length ? Math.max(...allY) : 10;
      const maxY = maxYRaw <= 0 ? 10 : maxYRaw * 1.15;
      const minY = 0;

      const mapX = (n) => {
        if (this.results.length === 1 || minN === maxN) {
          return pad.left + plotW / 2;
        }
        if (this.options.xScale === 'log') {
          const logMin = Math.log10(Math.max(1, minN));
          const logMax = Math.log10(Math.max(1, maxN));
          const ratio = (Math.log10(Math.max(1, n)) - logMin) / Math.max(0.0001, logMax - logMin);
          return pad.left + ratio * plotW;
        }
        // Gunakan posisi indeks merata jika banyak titik kecil + titik besar, atau skala linear sesungguhnya
        const ratio = (n - minN) / (maxN - minN);
        return pad.left + ratio * plotW;
      };

      const mapY = (val) => {
        const ratio = (val - minY) / Math.max(0.0001, maxY - minY);
        return pad.top + plotH - ratio * plotH;
      };

      // Grid Horizontal & Label Y
      const yTicks = 5;
      ctx.strokeStyle = '#DCC8A3';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#5E0F1A';
      ctx.font = '11px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'right';

      for (let t = 0; t <= yTicks; t++) {
        const val = minY + ((maxY - minY) * t) / yTicks;
        const y = mapY(val);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();

        const label =
          this.options.metric === 'comparisons'
            ? val.toFixed(1)
            : this.options.metric === 'totalMs'
              ? val.toFixed(2)
              : val >= 1000
                ? `${(val / 1000).toFixed(1)}k`
                : val.toFixed(0);
        ctx.fillText(label, pad.left - 8, y + 4);
      }

      // Garis sumbu utama
      ctx.strokeStyle = '#5E0F1A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pad.left, pad.top);
      ctx.lineTo(pad.left, pad.top + plotH);
      ctx.lineTo(pad.left + plotW, pad.top + plotH);
      ctx.stroke();

      // Label X (tampilkan subset terjarak agar tidak bertumpuk)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#5E0F1A';
      let lastLabelX = -Infinity;
      this.points = [];

      this.results.forEach((entry, idx) => {
        const x = mapX(entry.n);
        const iterVal = this._getMetricValue(entry, 'iterative');
        const recVal = this._getMetricValue(entry, 'recursive');
        this.points.push({
          idx,
          x,
          entry,
          iterY: iterVal !== null ? mapY(iterVal) : null,
          recY: recVal !== null ? mapY(recVal) : null
        });

        if (x - lastLabelX >= (isCompact ? 56 : 48) || idx === this.results.length - 1) {
          ctx.strokeStyle = '#DCC8A3';
          ctx.beginPath();
          ctx.moveTo(x, pad.top + plotH);
          ctx.lineTo(x, pad.top + plotH + 5);
          ctx.stroke();
          const labelX = idx === this.results.length - 1 ? Math.min(width - 20, x) : x;
          ctx.fillText(entry.n.toLocaleString('id-ID'), labelX, pad.top + plotH + 19);
          lastLabelX = x;
        }
      });

      // Judul Sumbu X & Y
      ctx.fillStyle = '#3B0A12';
      ctx.font = `600 ${isCompact ? 10.5 : 11.5}px system-ui, -apple-system, Segoe UI, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(
        `Ukuran Masukan (n) (Skala ${this.options.xScale === 'log' ? 'Logaritmik' : 'Linear'})`,
        pad.left + plotW / 2,
        height - 12
      );

      ctx.save();
      ctx.translate(isCompact ? 13 : 18, pad.top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(this._getYAxisLabel(), 0, 0);
      ctx.restore();

      // Kurva Teoretis O(log n) opsional
      if (this.options.showTheoretical && theoValues.length) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(155, 29, 48, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        this.results.forEach((r, idx) => {
          const x = mapX(r.n);
          const y = mapY(theoValues[idx]);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Gambar Seri Iteratif (#3B0A12 Dark Burgundy)
      if (iterValues.length) {
        this._drawSeries(
          this.points.filter((p) => p.iterY !== null).map((p) => ({ x: p.x, y: p.iterY })),
          '#3B0A12',
          'circle'
        );
      }

      // Gambar Seri Rekursif (#B0303C Wine Red)
      if (recValues.length) {
        this._drawSeries(
          this.points.filter((p) => p.recY !== null).map((p) => ({ x: p.x, y: p.recY })),
          '#B0303C',
          'square'
        );
      }

      // Highlight titik hover
      if (this.hoveredIndex >= 0 && this.hoveredIndex < this.points.length) {
        const pt = this.points[this.hoveredIndex];
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#800020';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, pad.top);
        ctx.lineTo(pt.x, pad.top + plotH);
        ctx.stroke();
        ctx.restore();

        if (pt.iterY !== null) {
          ctx.fillStyle = '#3B0A12';
          ctx.beginPath();
          ctx.arc(pt.x, pt.iterY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFF5E1';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (pt.recY !== null) {
          ctx.fillStyle = '#B0303C';
          ctx.fillRect(pt.x - 5.5, pt.recY - 5.5, 11, 11);
          ctx.strokeStyle = '#FFF5E1';
          ctx.lineWidth = 2;
          ctx.strokeRect(pt.x - 5.5, pt.recY - 5.5, 11, 11);
        }
      }

      // Legenda di kanan atas (turun di bawah judul pada layar HP agar tidak bertumpuk)
      this._drawLegend(ctx, width - pad.right, isCompact ? 36 : 16, iterValues.length > 0, recValues.length > 0);
    }

    _drawSeries(pts, color, shape) {
      const ctx = this.ctx;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      pts.forEach((p) => {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#FFF5E1';
        ctx.lineWidth = 1.5;
        if (shape === 'square') {
          ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
          ctx.strokeRect(p.x - 3.5, p.y - 3.5, 7, 7);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      });
    }

    _drawLegend(ctx, rightX, topY, hasIter, hasRec) {
      const items = [];
      if (hasIter) items.push({ label: 'Iteratif', color: '#3B0A12', dashed: false });
      if (hasRec) items.push({ label: 'Rekursif', color: '#B0303C', dashed: false });
      if (this.options.showTheoretical) items.push({ label: 'Referensi O(log n)', color: 'rgba(155, 29, 48, 0.5)', dashed: true });

      ctx.font = '600 11.5px system-ui, -apple-system, Segoe UI, sans-serif';
      let cursorX = rightX;

      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        const textW = ctx.measureText(item.label).width;
        cursorX -= textW;
        ctx.fillStyle = '#3B0A12';
        ctx.textAlign = 'left';
        ctx.fillText(item.label, cursorX, topY + 6);

        cursorX -= 22;
        ctx.save();
        if (item.dashed) ctx.setLineDash([4, 3]);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cursorX, topY + 2);
        ctx.lineTo(cursorX + 16, topY + 2);
        ctx.stroke();
        ctx.restore();

        cursorX -= 16;
      }
    }

    _updateHoverFromClientX(clientX) {
      if (!this.points.length) return;
      const rect = this.canvas.getBoundingClientRect();
      const mouseX = clientX - rect.left;

      let closestIdx = -1;
      let minDist = Infinity;
      this.points.forEach((p, idx) => {
        const d = Math.abs(p.x - mouseX);
        if (d < minDist) {
          minDist = d;
          closestIdx = idx;
        }
      });

      if (closestIdx === -1 || minDist > 42) {
        this._clearHover();
        return;
      }

      if (this.hoveredIndex !== closestIdx) {
        this.hoveredIndex = closestIdx;
        this.render();
      }

      if (this.tooltipEl) {
        const pt = this.points[closestIdx];
        const r = pt.entry;
        const lines = [`<strong>n = ${r.n.toLocaleString('id-ID')}</strong> (${r.complexityClass})`];
        if (r.iterative) {
          lines.push(
            `<span style="color:#3B0A12">●</span> Iteratif: <b>${r.iterative.avgNs.toFixed(1)} ns</b> (${r.iterative.comparisons} perbandingan)`
          );
        }
        if (r.recursive) {
          lines.push(
            `<span style="color:#B0303C">■</span> Rekursif: <b>${r.recursive.avgNs.toFixed(1)} ns</b> (${r.recursive.comparisons} perbandingan, depth ${r.recursive.stackDepth})`
          );
        }
        this.tooltipEl.innerHTML = lines.join('<br>');
        this.tooltipEl.hidden = false;

        const tooltipW = this.tooltipEl.offsetWidth || 210;
        const leftPos = Math.max(8, Math.min(rect.width - tooltipW - 8, pt.x + 10));
        this.tooltipEl.style.left = `${leftPos}px`;
        this.tooltipEl.style.top = rect.width < 540 ? '48px' : '18px';
      }
    }

    exportPng(filename) {
      const link = document.createElement('a');
      link.download = filename || 'grafik-binary-search.png';
      link.href = this.canvas.toDataURL('image/png');
      link.click();
    }
  }

  global.BenchmarkChart = BenchmarkChart;
})(typeof window !== 'undefined' ? window : globalThis);
