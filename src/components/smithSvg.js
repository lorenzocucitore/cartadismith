import { rCircleParams, xCircleParams, zToGamma } from '../math/smith.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const CHART_R = 205;

export function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Create an SVG <text> element with an italic variable symbol and subscript <tspan>
 * so diagram labels match printed textbook figures without monospace text.
 */
export function svgSubLabel(x, y, base, sub, attrs = {}) {
  const t = svgEl('text', {
    x,
    y,
    'font-family': 'Newsreader, Georgia, serif',
    'font-size': 12.5,
    'font-style': attrs.italic === false ? 'normal' : 'italic',
    'font-weight': attrs.weight || 600,
    fill: attrs.fill || '#1c1b19',
    ...attrs,
  });
  t.textContent = base;
  if (sub) {
    const ts = svgEl('tspan', {
      dy: 3,
      'font-size': 9,
      'font-style': 'italic',
      'font-weight': 500,
    });
    ts.textContent = sub;
    t.appendChild(ts);
  }
  return t;
}

export function gToSvg(p, q) {
  return { x: p * CHART_R, y: -q * CHART_R };
}

export function svgToG(x, y) {
  return { re: x / CHART_R, im: -y / CHART_R };
}

function rangeSteps(start, end, step) {
  const out = [];
  const count = Math.round((end - start) / step);
  for (let i = 0; i <= count; i++) {
    out.push(Number((start + i * step).toFixed(4)));
  }
  return out;
}

/**
 * Adaptive grid specification based on current zoom level.
 * Shared by both the SVG renderer and the magnetic grid snap engine.
 */
export function getAdaptiveGridSpec(zoom = 1) {
  if (zoom < 1.8) {
    return {
      rCircles: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 3, 4, 5, 10],
      rMajor: new Set([0, 0.2, 0.5, 1, 2, 5]),
      rLabels: [0, 0.2, 0.5, 1, 2, 5],
      xCircles: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 3, 4, 5, 10],
      xMajor: new Set([0.2, 0.5, 1, 2, 5]),
      xLabels: [0.2, 0.5, 1, 2, 5],
      secondaryR: [],
      secondaryX: [],
      labelDecimals: 1,
      wtgLabelStep: 0.05,
    };
  }
  if (zoom < 3.5) {
    const r1 = rangeSteps(0, 2.0, 0.1);
    const rC = Array.from(new Set([...r1, 2.5, 3, 4, 5, 10]));
    const rL = Array.from(new Set([...rangeSteps(0, 1.0, 0.1), 1.2, 1.5, 2, 3, 4, 5]));
    const xC = rC.filter((v) => v > 0);
    const xL = Array.from(new Set([...rangeSteps(0.1, 1.0, 0.1), 1.2, 1.5, 2, 3, 5]));
    const sec = [0.2, 0.4, 0.6, 0.8, 1.2, 1.5, 2];
    return {
      rCircles: rC,
      rMajor: new Set([0, 0.2, 0.5, 1, 1.5, 2, 3, 5]),
      rLabels: rL,
      xCircles: xC,
      xMajor: new Set([0.2, 0.5, 1, 1.5, 2, 3, 5]),
      xLabels: xL,
      secondaryR: sec,
      secondaryX: sec,
      labelDecimals: 1,
      wtgLabelStep: 0.02,
    };
  }
  if (zoom < 5.5) {
    const r05 = rangeSteps(0, 1.5, 0.05);
    const r1 = rangeSteps(1.6, 3.0, 0.1);
    const rC = Array.from(new Set([...r05, ...r1, 4, 5, 10]));
    const rL = Array.from(new Set([...rangeSteps(0, 1.5, 0.05), 1.8, 2, 2.5, 3, 4, 5]));
    const xC = rC.filter((v) => v > 0);
    const xL = Array.from(new Set([...rangeSteps(0.05, 1.0, 0.05), ...rangeSteps(1.2, 2.0, 0.2), 3, 5]));
    const sec = rangeSteps(0.1, 2.0, 0.1);
    return {
      rCircles: rC,
      rMajor: new Set(rangeSteps(0, 2.0, 0.1)),
      rLabels: rL,
      xCircles: xC,
      xMajor: new Set(rangeSteps(0.1, 2.0, 0.1)),
      xLabels: xL,
      secondaryR: sec,
      secondaryX: sec,
      labelDecimals: 2,
      wtgLabelStep: 0.01,
    };
  }
  // Very high zoom (>= 5.5): 0.01 precision (0.51, 0.52, 0.53...)
  const r01 = rangeSteps(0, 1.5, 0.01);
  const r05 = rangeSteps(1.55, 3.0, 0.05);
  const r2 = rangeSteps(3.2, 5.0, 0.2);
  const rC = Array.from(new Set([...r01, ...r05, ...r2, 10]));
  const rL = Array.from(new Set([...r01, ...rangeSteps(1.6, 5.0, 0.1)]));
  const xC = rC.filter((v) => v > 0);
  const xL = Array.from(new Set([...rangeSteps(0.02, 1.5, 0.02), ...rangeSteps(1.6, 3.0, 0.2), 4, 5]));
  const sec = rangeSteps(0.05, 2.0, 0.05);
  return {
    rCircles: rC,
    rMajor: new Set(rangeSteps(0, 2.0, 0.05)),
    rLabels: rL,
    xCircles: xC,
    xMajor: new Set(rangeSteps(0.05, 2.0, 0.05)),
    xLabels: xL,
    secondaryR: sec,
    secondaryX: sec,
    labelDecimals: 2,
    wtgLabelStep: 0.005,
  };
}

function circleInView(cx, cy, r, vb) {
  if (!vb) return true;
  return cx + r >= vb.x - 12 && cx - r <= vb.x + vb.w + 12 && cy + r >= vb.y - 12 && cy - r <= vb.y + vb.h + 12;
}

function pointInView(x, y, vb) {
  if (!vb) return true;
  return x >= vb.x - 16 && x <= vb.x + vb.w + 16 && y >= vb.y - 16 && y <= vb.y + vb.h + 16;
}

function fmtGridVal(v, maxDecimals) {
  if (Math.abs(v - Math.round(v)) < 1e-4) return String(Math.round(v));
  if (Math.abs(v * 10 - Math.round(v * 10)) < 1e-4) return v.toFixed(1);
  return v.toFixed(Math.min(2, maxDecimals));
}

export function buildSmithBackdrop(defsIdPrefix, options = {}) {
  const {
    showAdmittanceGrid = false,
    zoom = 1,
    viewBox = null,
    highlightCurves = null,
  } = options;
  const g = svgEl('g');

  const defs = svgEl('defs');
  const clip = svgEl('clipPath', { id: `${defsIdPrefix}-unit-clip` });
  clip.appendChild(svgEl('circle', { cx: 0, cy: 0, r: CHART_R }));
  defs.appendChild(clip);

  const mkMarker = (id, color) => {
    const m = svgEl('marker', {
      id,
      viewBox: '0 0 10 10',
      refX: 8,
      refY: 5,
      markerWidth: 6,
      markerHeight: 6,
      orient: 'auto-start-reverse',
    });
    m.appendChild(svgEl('path', { d: 'M 0 1.5 L 8.5 5 L 0 8.5 z', fill: color }));
    return m;
  };
  defs.appendChild(mkMarker(`${defsIdPrefix}-arrow-ink`, '#1c1b19'));
  defs.appendChild(mkMarker(`${defsIdPrefix}-arrow-ochre`, '#8c5e14'));
  defs.appendChild(mkMarker(`${defsIdPrefix}-arrow-sage`, '#2d6a4f'));
  defs.appendChild(mkMarker(`${defsIdPrefix}-arrow-terra`, '#b04626'));
  g.appendChild(defs);

  const zInv = 1 / Math.pow(Math.max(1, zoom), 0.88);
  const strokeScale = 1 / Math.pow(Math.max(1, zoom), 0.55);

  g.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: CHART_R,
      fill: '#ffffff',
      stroke: '#1c1b19',
      'stroke-width': 1.4 * strokeScale,
    })
  );

  const grid = svgEl('g', { 'clip-path': `url(#${defsIdPrefix}-unit-clip)` });
  const spec = getAdaptiveGridSpec(zoom);

  if (showAdmittanceGrid) {
    for (const r of [0.2, 0.5, 1, 2, 5]) {
      const { pc, R } = rCircleParams(r);
      grid.appendChild(
        svgEl('circle', {
          cx: -pc * CHART_R,
          cy: 0,
          r: R * CHART_R,
          fill: 'none',
          stroke: r === 1 ? 'rgba(45, 106, 79, 0.72)' : 'rgba(45, 106, 79, 0.24)',
          'stroke-width': (r === 1 ? 1.4 : 0.8) * strokeScale,
          'stroke-dasharray': r === 1 ? '5 3' : '2 3',
        })
      );
    }
    for (const x of [0.2, 0.5, 1, 2, 5]) {
      for (const sgn of [1, -1]) {
        const { pc, qc, R } = xCircleParams(sgn * x);
        grid.appendChild(
          svgEl('circle', {
            cx: -pc * CHART_R,
            cy: -qc * CHART_R,
            r: R * CHART_R,
            fill: 'none',
            stroke: 'rgba(45, 106, 79, 0.2)',
            'stroke-width': 0.8 * strokeScale,
            'stroke-dasharray': '2 3',
          })
        );
      }
    }
  }

  // Draw r circles (culled to viewBox for 60fps at high zoom)
  for (const r of spec.rCircles) {
    const { pc, R } = rCircleParams(r);
    const cx = pc * CHART_R;
    const rad = R * CHART_R;
    if (!circleInView(cx, 0, rad, viewBox)) continue;

    const isSnapHi = highlightCurves && highlightCurves.r !== null && Math.abs(highlightCurves.r - r) < 1e-4;
    const isOne = Math.abs(r - 1) < 1e-4;
    const isMajor = spec.rMajor.has(r);
    grid.appendChild(
      svgEl('circle', {
        cx,
        cy: 0,
        r: rad,
        fill: 'none',
        stroke: isSnapHi
          ? '#1d4e6f'
          : isOne
            ? 'rgba(29, 78, 111, 0.65)'
            : isMajor
              ? 'rgba(29, 78, 111, 0.36)'
              : 'rgba(29, 78, 111, 0.14)',
        'stroke-width': (isSnapHi ? 2.1 : isOne ? 1.2 : isMajor ? 0.85 : 0.55) * strokeScale,
      })
    );
  }

  // Draw x circles
  for (const xAbs of spec.xCircles) {
    const isMajor = spec.xMajor.has(xAbs);
    for (const sgn of [1, -1]) {
      const x = sgn * xAbs;
      const { pc, qc, R } = xCircleParams(x);
      const cx = pc * CHART_R;
      const cy = -qc * CHART_R;
      const rad = R * CHART_R;
      if (!circleInView(cx, cy, rad, viewBox)) continue;

      const isSnapHi = highlightCurves && highlightCurves.x !== null && Math.abs(highlightCurves.x - x) < 1e-4;
      grid.appendChild(
        svgEl('circle', {
          cx,
          cy,
          r: rad,
          fill: 'none',
          stroke: isSnapHi
            ? '#b04626'
            : isMajor
              ? 'rgba(176, 70, 38, 0.34)'
              : 'rgba(176, 70, 38, 0.14)',
          'stroke-width': (isSnapHi ? 2.1 : isMajor ? 0.85 : 0.55) * strokeScale,
        })
      );
    }
  }

  // Real axis (x = 0)
  const isX0Snap = highlightCurves && highlightCurves.x !== null && Math.abs(highlightCurves.x) < 1e-4;
  grid.appendChild(
    svgEl('line', {
      x1: -CHART_R,
      y1: 0,
      x2: CHART_R,
      y2: 0,
      stroke: isX0Snap ? '#b04626' : '#58544d',
      'stroke-width': (isX0Snap ? 2.0 : 1.0) * strokeScale,
    })
  );
  grid.appendChild(
    svgEl('line', {
      x1: 0,
      y1: -CHART_R,
      x2: 0,
      y2: CHART_R,
      stroke: 'rgba(28, 27, 25, 0.14)',
      'stroke-width': 0.7 * strokeScale,
      'stroke-dasharray': '3 3',
    })
  );

  // Resistance labels along horizontal axis (angled -65 deg at very high zoom >= 5.5)
  const rLblFontSize = 9 * zInv;
  const angleHighZoom = zoom >= 5.5;
  for (const r of spec.rLabels) {
    const pLeft = (r - 1) / (r + 1);
    const px = pLeft * CHART_R + (r === 0 ? 5 * zInv : 1.5 * zInv);
    const py = angleHighZoom ? -3.5 * zInv : -4 * zInv;
    if (pointInView(px, py, viewBox)) {
      const lblAttrs = {
        x: px,
        y: py,
        fill: '#1d4e6f',
        'font-size': angleHighZoom ? 8.2 * zInv : rLblFontSize,
        'font-family': 'Newsreader, Georgia, serif',
        'font-weight': r === 1 ? 600 : 400,
      };
      if (angleHighZoom) {
        lblAttrs.transform = `rotate(-65 ${px.toFixed(2)} ${py.toFixed(2)})`;
        lblAttrs['text-anchor'] = 'start';
      }
      const lbl = svgEl('text', lblAttrs);
      lbl.textContent = fmtGridVal(r, spec.labelDecimals);
      grid.appendChild(lbl);
    }
  }

  for (const r of spec.secondaryR) {
    for (const xAnchor of [0.5, -0.5]) {
      const gPt = zToGamma({ re: r, im: xAnchor });
      const sPt = gToSvg(gPt.re, gPt.im);
      if (pointInView(sPt.x, sPt.y, viewBox)) {
        const lbl2 = svgEl('text', {
          x: sPt.x + 2.5 * zInv,
          y: sPt.y - 3 * zInv,
          fill: 'rgba(29, 78, 111, 0.78)',
          'font-size': 7.5 * zInv,
          'font-family': 'Newsreader, Georgia, serif',
        });
        lbl2.textContent = fmtGridVal(r, spec.labelDecimals);
        grid.appendChild(lbl2);
      }
    }
  }

  // Reactance labels near outer rim
  const xLblFontSize = 9 * zInv;
  for (const xAbs of spec.xLabels) {
    for (const sgn of [1, -1]) {
      const val = sgn * xAbs;
      const den = 1 + val * val;
      const p = (val * val - 1) / den;
      const q = (2 * val) / den;
      const pos = gToSvg(p * 0.92, q * 0.92);
      if (pointInView(pos.x, pos.y, viewBox)) {
        const lbl = svgEl('text', {
          x: pos.x,
          y: pos.y + 3 * zInv,
          'text-anchor': 'middle',
          fill: '#b04626',
          'font-size': xLblFontSize,
          'font-style': 'italic',
          'font-family': 'Newsreader, Georgia, serif',
        });
        lbl.textContent = `${val > 0 ? '+' : '−'}${fmtGridVal(Math.abs(val), spec.labelDecimals)}j`;
        grid.appendChild(lbl);
      }
    }
  }

  // Sparse secondary interior x labels along r = 1 circle when zoomed in
  for (const xAbs of spec.secondaryX) {
    for (const sgn of [1, -1]) {
      const val = sgn * xAbs;
      const gPt = zToGamma({ re: 1, im: val });
      const sPt = gToSvg(gPt.re, gPt.im);
      if (pointInView(sPt.x, sPt.y, viewBox)) {
        const lblIn = svgEl('text', {
          x: sPt.x - 4 * zInv,
          y: sPt.y + (val > 0 ? -3.5 * zInv : 8 * zInv),
          'text-anchor': 'end',
          fill: 'rgba(176, 70, 38, 0.78)',
          'font-size': 7.5 * zInv,
          'font-style': 'italic',
          'font-family': 'Newsreader, Georgia, serif',
        });
        lblIn.textContent = `${val > 0 ? '+' : '−'}${fmtGridVal(Math.abs(val), spec.labelDecimals)}j`;
        grid.appendChild(lblIn);
      }
    }
  }

  g.appendChild(grid);

  // Outer Scale 1: Angle of Gamma in degrees
  const rDegIn = CHART_R + 4;
  const rDegLabel = CHART_R + 20;
  g.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: rDegIn,
      fill: 'none',
      stroke: '#e2ddd2',
      'stroke-width': 0.7 * strokeScale,
    })
  );

  const degStep = zoom >= 3.0 ? 5 : 10;
  const degLabelStep = zoom >= 3.0 ? 15 : 30;
  for (let deg = -180; deg < 180; deg += degStep) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % degLabelStep === 0;
    const len = isMajor ? 6 : 3;
    const x1 = Math.cos(rad) * rDegIn;
    const y1 = -Math.sin(rad) * rDegIn;
    const x2 = Math.cos(rad) * (rDegIn + len);
    const y2 = -Math.sin(rad) * (rDegIn + len);
    if (!pointInView(x1, y1, viewBox) && !pointInView(x2, y2, viewBox)) continue;
    g.appendChild(
      svgEl('line', {
        x1,
        y1,
        x2,
        y2,
        stroke: isMajor ? '#58544d' : '#a8a298',
        'stroke-width': (isMajor ? 0.9 : 0.6) * strokeScale,
      })
    );
    if (isMajor && deg !== -180) {
      const tx = Math.cos(rad) * rDegLabel;
      const ty = -Math.sin(rad) * rDegLabel;
      if (pointInView(tx, ty, viewBox)) {
        const t = svgEl('text', {
          x: tx,
          y: ty,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: '#58544d',
          'font-size': 7.5 * zInv,
          'font-family': 'IBM Plex Sans, sans-serif',
        });
        t.textContent = `${deg}°`;
        g.appendChild(t);
      }
    }
  }

  // Outer Scale 2: Wavelengths Toward Generator (adaptive precision on zoom)
  const rWtg = CHART_R + 31;
  g.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: rWtg,
      fill: 'none',
      stroke: '#c8c1b4',
      'stroke-width': 0.9 * strokeScale,
    })
  );

  const totalSteps = zoom >= 3.0 ? 500 : 100; // 0.001 lambda ticks at high zoom, 0.005 otherwise
  const stepIncrement = 0.5 / totalSteps;
  const labelEvery = Math.max(1, Math.round(spec.wtgLabelStep / stepIncrement));
  const majorTickEvery = Math.round(0.05 / stepIncrement);
  const midTickEvery = Math.round(0.01 / stepIncrement);

  for (let step = 0; step < totalSteps; step++) {
    const wtg = step * stepIncrement;
    const rad = Math.PI - 4 * Math.PI * wtg;
    const isMajor = step % majorTickEvery === 0;
    const isMid = step % midTickEvery === 0;
    const isLabeled = step % labelEvery === 0;
    const tickLen = isMajor ? 7 : isMid ? 4.5 : 2.5;
    const x1 = Math.cos(rad) * rWtg;
    const y1 = -Math.sin(rad) * rWtg;
    const x2 = Math.cos(rad) * (rWtg + tickLen);
    const y2 = -Math.sin(rad) * (rWtg + tickLen);
    if (!pointInView(x1, y1, viewBox) && !pointInView(x2, y2, viewBox)) continue;

    g.appendChild(
      svgEl('line', {
        x1,
        y1,
        x2,
        y2,
        stroke: isMajor ? '#1d4e6f' : '#847e75',
        'stroke-width': (isMajor ? 1.1 : 0.6) * strokeScale,
      })
    );
    if (isLabeled) {
      const tx = Math.cos(rad) * (rWtg + 16);
      const ty = -Math.sin(rad) * (rWtg + 16);
      if (pointInView(tx, ty, viewBox)) {
        const wtgDec = spec.wtgLabelStep < 0.01 ? 3 : 2;
        const t = svgEl('text', {
          x: tx,
          y: ty,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          fill: '#1d4e6f',
          'font-size': (isMajor ? 8.5 : 7.5) * zInv,
          'font-weight': isMajor ? 500 : 400,
          'font-family': 'IBM Plex Sans, sans-serif',
        });
        t.textContent = wtg.toFixed(wtgDec);
        g.appendChild(t);
      }
    }
  }

  const dirLabel = svgEl('text', {
    x: 0,
    y: -(rWtg + 29),
    'text-anchor': 'middle',
    fill: '#1d4e6f',
    'font-size': 7.8 * zInv,
    'font-family': 'IBM Plex Sans, sans-serif',
  });
  dirLabel.textContent = 'Allontanandosi dalla superficie di riflessione (verso il generatore, d/λ in senso orario)';
  g.appendChild(dirLabel);

  g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 2.3 * strokeScale, fill: '#1c1b19' }));

  // Bottom Linear Scales
  const scaleY1 = CHART_R + 62;
  const scaleY2 = CHART_R + 104;
  const xLeft = -CHART_R;

  if (!viewBox || viewBox.y + viewBox.h >= scaleY1 - 20) {
    g.appendChild(
      svgEl('line', { x1: xLeft, y1: scaleY1, x2: CHART_R, y2: scaleY1, stroke: '#58544d', 'stroke-width': 1 })
    );
    g.appendChild(
      svgEl('line', { x1: 0, y1: scaleY1 - 6, x2: 0, y2: scaleY1 + 6, stroke: '#1c1b19', 'stroke-width': 1.2 })
    );

    for (let i = 0; i <= 10; i++) {
      const val = i / 10;
      const x = -val * CHART_R;
      g.appendChild(
        svgEl('line', { x1: x, y1: scaleY1 - 4, x2: x, y2: scaleY1 + 4, stroke: '#1c1b19', 'stroke-width': i % 2 === 0 ? 1 : 0.6 })
      );
      if (i % 2 === 0) {
        const t = svgEl('text', {
          x: i === 0 ? -4 : x,
          y: scaleY1 + 13,
          'text-anchor': i === 0 ? 'end' : 'middle',
          fill: '#58544d',
          'font-size': 8,
          'font-family': 'IBM Plex Sans, sans-serif',
        });
        t.textContent = val.toFixed(1);
        g.appendChild(t);
      }
    }
    const gammaScaleTitle = svgEl('text', {
      x: -CHART_R / 2,
      y: scaleY1 - 8,
      'text-anchor': 'middle',
      fill: '#1c1b19',
      'font-size': 8.5,
      'font-family': 'Newsreader, Georgia, serif',
    });
    gammaScaleTitle.textContent = '|Γ| (scala lineare dall’origine O)';
    g.appendChild(gammaScaleTitle);

    const rosTicks = [1, 1.2, 1.5, 2, 3, 5, 10, Infinity];
    for (const ros of rosTicks) {
      const mag = Number.isFinite(ros) ? (ros - 1) / (ros + 1) : 1;
      const x = mag * CHART_R;
      g.appendChild(
        svgEl('line', { x1: x, y1: scaleY1 - 4, x2: x, y2: scaleY1 + 4, stroke: '#b04626', 'stroke-width': 0.9 })
      );
      const t = svgEl('text', {
        x: ros === 1 ? 4 : x,
        y: scaleY1 + 13,
        'text-anchor': ros === 1 ? 'start' : 'middle',
        fill: '#b04626',
        'font-size': 8,
        'font-family': 'IBM Plex Sans, sans-serif',
      });
      t.textContent = Number.isFinite(ros) ? String(ros) : '∞';
      g.appendChild(t);
    }
    const rosScaleTitle = svgEl('text', {
      x: CHART_R / 2,
      y: scaleY1 - 8,
      'text-anchor': 'middle',
      fill: '#b04626',
      'font-size': 8.5,
      'font-family': 'Newsreader, Georgia, serif',
    });
    rosScaleTitle.textContent = 'ROS';
    g.appendChild(rosScaleTitle);

    g.appendChild(
      svgEl('line', { x1: xLeft, y1: scaleY2, x2: CHART_R, y2: scaleY2, stroke: '#58544d', 'stroke-width': 1 })
    );
    g.appendChild(
      svgEl('line', { x1: 0, y1: scaleY2 - 6, x2: 0, y2: scaleY2 + 6, stroke: '#1c1b19', 'stroke-width': 1.2 })
    );

    for (const g2 of [0, 0.1, 0.25, 0.5, 0.75, 1.0]) {
      const mag = Math.sqrt(g2);
      const x = -mag * CHART_R;
      g.appendChild(
        svgEl('line', { x1: x, y1: scaleY2 - 4, x2: x, y2: scaleY2 + 4, stroke: '#1d4e6f', 'stroke-width': 0.9 })
      );
      const t = svgEl('text', {
        x: g2 === 0 ? -4 : x,
        y: scaleY2 + 13,
        'text-anchor': g2 === 0 ? 'end' : 'middle',
        fill: '#1d4e6f',
        'font-size': 8,
        'font-family': 'IBM Plex Sans, sans-serif',
      });
      t.textContent = g2.toFixed(2).replace(/\.00$/, '');
      g.appendChild(t);
    }
    const g2Title = svgEl('text', {
      x: -CHART_R / 2,
      y: scaleY2 - 8,
      'text-anchor': 'middle',
      fill: '#1d4e6f',
      'font-size': 8.5,
      'font-family': 'Newsreader, Georgia, serif',
    });
    g2Title.textContent = '|Γ|² (potenza riflessa)';
    g.appendChild(g2Title);

    for (const pr of [1, 0.9, 0.75, 0.5, 0.25, 0]) {
      const mag = Math.sqrt(1 - pr);
      const x = mag * CHART_R;
      g.appendChild(
        svgEl('line', { x1: x, y1: scaleY2 - 4, x2: x, y2: scaleY2 + 4, stroke: '#2d6a4f', 'stroke-width': 0.9 })
      );
      const t = svgEl('text', {
        x: pr === 1 ? 4 : x,
        y: scaleY2 + 13,
        'text-anchor': pr === 1 ? 'start' : 'middle',
        fill: '#2d6a4f',
        'font-size': 8,
        'font-family': 'IBM Plex Sans, sans-serif',
      });
      t.textContent = pr.toFixed(2).replace(/\.00$/, '');
      g.appendChild(t);
    }
    const prTitle = svgEl('text', {
      x: CHART_R / 2,
      y: scaleY2 - 8,
      'text-anchor': 'middle',
      fill: '#2d6a4f',
      'font-size': 8.5,
      'font-family': 'Newsreader, Georgia, serif',
    });
    prTitle.textContent = '1 − |Γ|²';
    g.appendChild(prTitle);
  }

  return g;
}

export function describeArcPath(cx, cy, radius, startRad, endRad, clockwise = true) {
  if (radius < 1e-3) return '';
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy - radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy - radius * Math.sin(endRad);

  let diff = clockwise ? startRad - endRad : endRad - startRad;
  diff = ((diff % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (diff < 1e-4) return '';
  if (diff > 2 * Math.PI - 1e-4) {
    const mid = startRad + (clockwise ? -Math.PI : Math.PI);
    const xm = cx + radius * Math.cos(mid);
    const ym = cy - radius * Math.sin(mid);
    const sweep = clockwise ? 1 : 0;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 ${sweep} ${xm.toFixed(2)} ${ym.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }
  const largeArc = diff > Math.PI ? 1 : 0;
  const sweep = clockwise ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
