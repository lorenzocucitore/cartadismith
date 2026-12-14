import {
  zToGamma,
  gammaToZ,
  rCircleParams,
  xCircleParams,
  cAbs,
  cArgDeg,
  fmtNum,
} from '../math/smith.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const R_LINES = [0, 0.2, 0.5, 1, 2, 5];
const X_LINES = [-5, -2, -1, -0.5, -0.2, 0, 0.2, 0.5, 1, 2, 5];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function tex(expr) {
  if (window.katex && typeof window.katex.renderToString === 'function') {
    return window.katex.renderToString(expr, { throwOnError: false });
  }
  return expr;
}

function fmtComplexTex(cVal, decimals = 2) {
  if (!Number.isFinite(cVal.re) || !Number.isFinite(cVal.im)) return '\\infty';
  const re = Math.abs(cVal.re) < 1e-9 ? 0 : cVal.re;
  const im = Math.abs(cVal.im) < 1e-9 ? 0 : cVal.im;
  const sign = im >= 0 ? '+' : '-';
  return `${re.toFixed(decimals)} ${sign} j${Math.abs(im).toFixed(decimals)}`;
}

function sampleRCurve(r, t) {
  const xSamples = [];
  for (let i = -60; i <= 60; i++) {
    const u = i / 60;
    const x = Math.sign(u) * Math.pow(Math.abs(u), 2.2) * 28;
    xSamples.push(x);
  }
  return xSamples.map((x) => morphPoint(r, x, t));
}

function sampleXCurve(x, t, showNegativeR = false) {
  const rSamples = [];
  const rMin = showNegativeR ? -0.5 : 0;
  for (let i = 0; i <= 70; i++) {
    const u = i / 70;
    const r = rMin + Math.pow(u, 2.3) * (28 - rMin);
    rSamples.push(r);
  }
  return rSamples.map((r) => morphPoint(r, x, t));
}

function morphPoint(r, x, t) {
  const w0 = { re: (r - 1) / 3.2, im: x / 3.2 };
  const w1 = zToGamma({ re: r, im: x });
  if (!Number.isFinite(w1.re) || !Number.isFinite(w1.im)) {
    return w0;
  }
  return {
    re: (1 - t) * w0.re + t * w1.re,
    im: (1 - t) * w0.im + t * w1.im,
  };
}

export function initGenesisSimulator(container) {
  if (!container) return;

  const state = {
    z: { re: 1.0, im: 1.0 },
    t: 1.0,
    showNegativeR: false,
    highlighted: null,
    draggingPane: null,
    animId: null,
  };

  container.innerHTML = `
    <div class="workbench__bar">
      <div>
        <h3 class="workbench__title">Trasformazione conforme dal piano $z$ al piano $\\Gamma$</h3>
        <div class="workbench__sub">Trascina il punto $z$ o muovi il cursore di deformazione per osservare la chiusura delle circonferenze.</div>
      </div>
      <div class="tool-group">
        <button type="button" class="btn btn--sm btn--primary" id="gen-animate-btn">Anima $0 \\to 1$</button>
        <label style="display:inline-flex; align-items:center; gap:0.35rem; font-family:var(--font-sans); font-size:0.83rem; color:var(--ink-secondary); margin-left:0.5rem; cursor:pointer;">
          <input type="checkbox" id="gen-neg-r" /> Mostra semipiano $r < 0$
        </label>
      </div>
    </div>

    <div class="genesis-grid">
      <div class="genesis-pane">
        <div class="genesis-pane__label">
          <strong>Piano delle impedenze $z = r + jx$</strong>
          <span class="num">Semipiano passivo $r \\ge 0$</span>
        </div>
        <svg class="genesis-svg" id="gen-svg-z" viewBox="-200 -180 400 360" aria-label="Piano delle impedenze normalizzate z"></svg>
      </div>
      <div class="genesis-pane">
        <div class="genesis-pane__label">
          <strong>Piano della riflessione $\\Gamma = p + jq$</strong>
          <span class="num" id="gen-morph-badge"></span>
        </div>
        <svg class="genesis-svg" id="gen-svg-g" viewBox="-225 -180 450 360" aria-label="Piano del coefficiente di riflessione Gamma"></svg>
      </div>
    </div>

    <div class="genesis-controls">
      <div class="slider-row">
        <div class="slider-row__head">
          <label for="gen-morph-slider"><strong>Parametro di deformazione $t$</strong> (da griglia cartesiana a Carta di Smith)</label>
          <span class="num" id="gen-morph-val"></span>
        </div>
        <input id="gen-morph-slider" type="range" min="0" max="1" step="0.01" value="1" />
      </div>

      <div class="genesis-readout" id="gen-readout">
        <div class="readout-item">
          <span class="readout-item__label">Impedenza $z = r + jx$</span>
          <span class="readout-item__val" id="gen-val-z"></span>
        </div>
        <div class="readout-item">
          <span class="readout-item__label">Riflessione $\\Gamma = p + jq$</span>
          <span class="readout-item__val" id="gen-val-g"></span>
        </div>
        <div class="readout-item">
          <span class="readout-item__label">Circonferenza $r = \\text{cost}$</span>
          <span class="readout-item__val" id="gen-val-rc"></span>
        </div>
        <div class="readout-item">
          <span class="readout-item__label">Circonferenza $x = \\text{cost}$</span>
          <span class="readout-item__val" id="gen-val-xc"></span>
        </div>
      </div>
    </div>

    <div class="preset-strip">
      <span><strong>Luoghi notevoli:</strong></span>
      <button type="button" class="btn btn--sm" data-gen-preset="cc">Cortocircuito ($z = 0$)</button>
      <button type="button" class="btn btn--sm" data-gen-preset="matched">Adattamento ($z = 1$)</button>
      <button type="button" class="btn btn--sm" data-gen-preset="inductive">Induttivo ($z = 1 + j1$)</button>
      <button type="button" class="btn btn--sm" data-gen-preset="capacitive">Capacitivo ($z = 0.5 - j1$)</button>
      <button type="button" class="btn btn--sm" data-gen-preset="reactive">Reattivo ($z = j1.5$)</button>
      <button type="button" class="btn btn--sm" data-gen-preset="open">Circuito aperto ($z \\to \\infty$)</button>
    </div>
  `;

  const svgZ = container.querySelector('#gen-svg-z');
  const svgG = container.querySelector('#gen-svg-g');
  const slider = container.querySelector('#gen-morph-slider');
  const morphVal = container.querySelector('#gen-morph-val');
  const morphBadge = container.querySelector('#gen-morph-badge');
  const negCheckbox = container.querySelector('#gen-neg-r');
  const animBtn = container.querySelector('#gen-animate-btn');

  const valZ = container.querySelector('#gen-val-z');
  const valG = container.querySelector('#gen-val-g');
  const valRC = container.querySelector('#gen-val-rc');
  const valXC = container.querySelector('#gen-val-xc');

  const Z_OX = -110;
  const Z_SCALE = 44;
  function zToSvg(r, x) {
    return { x: Z_OX + r * Z_SCALE, y: -x * Z_SCALE };
  }
  function svgToZ(sx, sy) {
    return { re: (sx - Z_OX) / Z_SCALE, im: -sy / Z_SCALE };
  }

  const G_SCALE = 135;
  function gToSvg(p, q) {
    return { x: p * G_SCALE, y: -q * G_SCALE };
  }
  function svgToG(sx, sy) {
    return { re: sx / G_SCALE, im: -sy / G_SCALE };
  }

  function clientToSvgPoint(svg, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    return {
      x: vb.x + ((clientX - rect.left) / rect.width) * vb.width,
      y: vb.y + ((clientY - rect.top) / rect.height) * vb.height,
    };
  }

  function renderZPane() {
    svgZ.innerHTML = '';

    svgZ.appendChild(
      svgEl('rect', {
        x: Z_OX,
        y: -180,
        width: 200 - Z_OX,
        height: 360,
        fill: 'rgba(29, 78, 111, 0.035)',
      })
    );

    if (state.showNegativeR) {
      svgZ.appendChild(
        svgEl('rect', {
          x: -200,
          y: -180,
          width: Z_OX + 200,
          height: 360,
          fill: 'rgba(176, 70, 38, 0.055)',
        })
      );
      const lbl = svgEl('text', {
        x: -188,
        y: -158,
        fill: '#b04626',
        'font-size': 11,
        'font-style': 'italic',
        'font-family': 'Newsreader, Georgia, serif',
      });
      lbl.textContent = 'r < 0';
      svgZ.appendChild(lbl);
    }

    svgZ.appendChild(
      svgEl('line', { x1: -200, y1: 0, x2: 200, y2: 0, stroke: '#9b958b', 'stroke-width': 1 })
    );
    svgZ.appendChild(
      svgEl('line', { x1: Z_OX, y1: -180, x2: Z_OX, y2: 180, stroke: '#58544d', 'stroke-width': 1.2 })
    );

    const rLbl = svgEl('text', {
      x: 184,
      y: -9,
      fill: '#1c1b19',
      'font-size': 12.5,
      'font-style': 'italic',
      'font-family': 'Newsreader, Georgia, serif',
    });
    rLbl.textContent = 'r';
    svgZ.appendChild(rLbl);

    const xLbl = svgEl('text', {
      x: Z_OX + 9,
      y: -162,
      fill: '#1c1b19',
      'font-size': 12.5,
      'font-style': 'italic',
      'font-family': 'Newsreader, Georgia, serif',
    });
    xLbl.textContent = 'jx';
    svgZ.appendChild(xLbl);

    for (const r of R_LINES) {
      const p1 = zToSvg(r, -4.1);
      const p2 = zToSvg(r, 4.1);
      const isHi = state.highlighted?.type === 'r' && state.highlighted.value === r;
      const line = svgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke: isHi ? '#1d4e6f' : 'rgba(29, 78, 111, 0.34)',
        'stroke-width': isHi ? 2.4 : r === 0 || r === 1 ? 1.45 : 0.95,
        'stroke-dasharray': r === 1 && !isHi ? '4 3' : 'none',
        style: 'cursor:pointer',
      });
      line.addEventListener('mouseenter', () => {
        state.highlighted = { type: 'r', value: r };
        render();
      });
      line.addEventListener('mouseleave', () => {
        if (!state.draggingPane) {
          state.highlighted = null;
          render();
        }
      });
      svgZ.appendChild(line);

      if (r === 0 || r >= 0.5) {
        const lbl = svgEl('text', {
          x: p1.x + (r === 0 ? -10 : 3),
          y: 13,
          fill: '#1d4e6f',
          'font-size': 10,
          'font-family': 'IBM Plex Sans, sans-serif',
        });
        lbl.textContent = r;
        svgZ.appendChild(lbl);
      }
    }

    const rLeft = state.showNegativeR ? -2 : 0;
    for (const x of X_LINES) {
      if (Math.abs(x) > 3.6) continue;
      const p1 = zToSvg(rLeft, x);
      const p2 = zToSvg(7.2, x);
      const isHi = state.highlighted?.type === 'x' && state.highlighted.value === x;
      const line = svgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke: isHi ? '#b04626' : 'rgba(176, 70, 38, 0.3)',
        'stroke-width': isHi ? 2.4 : x === 0 ? 1.25 : 0.95,
        style: 'cursor:pointer',
      });
      line.addEventListener('mouseenter', () => {
        state.highlighted = { type: 'x', value: x };
        render();
      });
      line.addEventListener('mouseleave', () => {
        if (!state.draggingPane) {
          state.highlighted = null;
          render();
        }
      });
      svgZ.appendChild(line);

      if (Math.abs(x) >= 0.5) {
        const lbl = svgEl('text', {
          x: Z_OX - 32,
          y: p1.y + 3.5,
          fill: '#b04626',
          'font-size': 10,
          'font-family': 'IBM Plex Sans, sans-serif',
        });
        lbl.textContent = `${x > 0 ? '+' : '−'}${Math.abs(x)}j`;
        svgZ.appendChild(lbl);
      }
    }

    const pt = zToSvg(state.z.re, state.z.im);
    const guideR1 = zToSvg(state.z.re, -4.1);
    const guideR2 = zToSvg(state.z.re, 4.1);
    const guideX1 = zToSvg(rLeft, state.z.im);
    const guideX2 = zToSvg(7.2, state.z.im);

    svgZ.appendChild(
      svgEl('line', {
        x1: guideR1.x,
        y1: guideR1.y,
        x2: guideR2.x,
        y2: guideR2.y,
        stroke: '#1d4e6f',
        'stroke-width': 1.4,
        'stroke-dasharray': '3 3',
      })
    );
    svgZ.appendChild(
      svgEl('line', {
        x1: guideX1.x,
        y1: guideX1.y,
        x2: guideX2.x,
        y2: guideX2.y,
        stroke: '#b04626',
        'stroke-width': 1.4,
        'stroke-dasharray': '3 3',
      })
    );

    if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
      const clampedX = Math.max(-192, Math.min(192, pt.x));
      const clampedY = Math.max(-172, Math.min(172, pt.y));
      svgZ.appendChild(
        svgEl('circle', {
          cx: clampedX,
          cy: clampedY,
          r: 6,
          fill: '#1c1b19',
          stroke: '#ffffff',
          'stroke-width': 2,
          style: 'cursor:grab',
        })
      );
      const tag = svgEl('text', {
        x: clampedX + 10,
        y: clampedY - 9,
        fill: '#1c1b19',
        'font-size': 13,
        'font-style': 'italic',
        'font-weight': 600,
        'font-family': 'Newsreader, Georgia, serif',
      });
      tag.textContent = 'z';
      svgZ.appendChild(tag);
    }
  }

  function renderGammaPane() {
    svgG.innerHTML = '';

    const defs = svgEl('defs');
    const clip = svgEl('clipPath', { id: 'gen-g-clip' });
    clip.appendChild(svgEl('rect', { x: -225, y: -180, width: 450, height: 360 }));
    defs.appendChild(clip);
    svgG.appendChild(defs);

    svgG.appendChild(
      svgEl('circle', {
        cx: 0,
        cy: 0,
        r: G_SCALE,
        fill: 'rgba(29, 78, 111, 0.03)',
        stroke: state.t > 0.98 ? '#1d4e6f' : '#c8c1b4',
        'stroke-width': state.t > 0.98 ? 1.45 : 1,
        'stroke-dasharray': state.t > 0.98 ? 'none' : '4 4',
      })
    );

    svgG.appendChild(
      svgEl('line', { x1: -225, y1: 0, x2: 225, y2: 0, stroke: '#9b958b', 'stroke-width': 0.9 })
    );
    svgG.appendChild(
      svgEl('line', { x1: 0, y1: -180, x2: 0, y2: 180, stroke: '#9b958b', 'stroke-width': 0.9 })
    );

    const pLbl = svgEl('text', {
      x: 208,
      y: -8,
      fill: '#1c1b19',
      'font-size': 12.5,
      'font-style': 'italic',
      'font-family': 'Newsreader, Georgia, serif',
    });
    pLbl.textContent = 'p';
    svgG.appendChild(pLbl);
    const qLbl = svgEl('text', {
      x: 8,
      y: -162,
      fill: '#1c1b19',
      'font-size': 12.5,
      'font-style': 'italic',
      'font-family': 'Newsreader, Georgia, serif',
    });
    qLbl.textContent = 'jq';
    svgG.appendChild(qLbl);

    const curvesGroup = svgEl('g', { 'clip-path': 'url(#gen-g-clip)' });

    for (const r of R_LINES) {
      const pts = sampleRCurve(r, state.t);
      const d = pts
        .map((pt, idx) => {
          const s = gToSvg(pt.re, pt.im);
          return `${idx === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
        })
        .join(' ');
      const isHi = state.highlighted?.type === 'r' && state.highlighted.value === r;
      const path = svgEl('path', {
        d,
        fill: 'none',
        stroke: isHi ? '#1d4e6f' : 'rgba(29, 78, 111, 0.42)',
        'stroke-width': isHi ? 2.5 : r === 0 || r === 1 ? 1.45 : 0.95,
        'stroke-dasharray': r === 1 && !isHi ? '4 3' : 'none',
        style: 'cursor:pointer',
      });
      path.addEventListener('mouseenter', () => {
        state.highlighted = { type: 'r', value: r };
        render();
      });
      path.addEventListener('mouseleave', () => {
        if (!state.draggingPane) {
          state.highlighted = null;
          render();
        }
      });
      curvesGroup.appendChild(path);
    }

    for (const x of X_LINES) {
      const pts = sampleXCurve(x, state.t, state.showNegativeR);
      const d = pts
        .map((pt, idx) => {
          const s = gToSvg(pt.re, pt.im);
          return `${idx === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
        })
        .join(' ');
      const isHi = state.highlighted?.type === 'x' && state.highlighted.value === x;
      const path = svgEl('path', {
        d,
        fill: 'none',
        stroke: isHi ? '#b04626' : 'rgba(176, 70, 38, 0.35)',
        'stroke-width': isHi ? 2.5 : x === 0 ? 1.15 : 0.95,
        style: 'cursor:pointer',
      });
      path.addEventListener('mouseenter', () => {
        state.highlighted = { type: 'x', value: x };
        render();
      });
      path.addEventListener('mouseleave', () => {
        if (!state.draggingPane) {
          state.highlighted = null;
          render();
        }
      });
      curvesGroup.appendChild(path);
    }

    if (Number.isFinite(state.z.re) && Number.isFinite(state.z.im)) {
      const rPts = sampleRCurve(state.z.re, state.t);
      curvesGroup.appendChild(
        svgEl('path', {
          d: rPts
            .map((pt, i) => {
              const s = gToSvg(pt.re, pt.im);
              return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
            })
            .join(' '),
          fill: 'none',
          stroke: '#1d4e6f',
          'stroke-width': 1.6,
          'stroke-dasharray': '3 3',
        })
      );

      const xPts = sampleXCurve(state.z.im, state.t, state.showNegativeR);
      curvesGroup.appendChild(
        svgEl('path', {
          d: xPts
            .map((pt, i) => {
              const s = gToSvg(pt.re, pt.im);
              return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
            })
            .join(' '),
          fill: 'none',
          stroke: '#b04626',
          'stroke-width': 1.6,
          'stroke-dasharray': '3 3',
        })
      );
    }

    svgG.appendChild(curvesGroup);

    if (state.t > 0.85) {
      const landmarks = [
        { p: -1, q: 0, text: 'CC (−1, 0)', dx: -8, dy: -11, anchor: 'end' },
        { p: 1, q: 0, text: 'CA (1, 0)', dx: 8, dy: -11, anchor: 'start' },
      ];
      for (const lm of landmarks) {
        const s = gToSvg(lm.p, lm.q);
        svgG.appendChild(svgEl('circle', { cx: s.x, cy: s.y, r: 2.6, fill: '#58544d' }));
        const tEl = svgEl('text', {
          x: s.x + lm.dx,
          y: s.y + lm.dy,
          'text-anchor': lm.anchor,
          fill: '#58544d',
          'font-size': 10,
          'font-family': 'Newsreader, Georgia, serif',
        });
        tEl.textContent = lm.text;
        svgG.appendChild(tEl);
      }
    }

    const mPt = Number.isFinite(state.z.re)
      ? morphPoint(state.z.re, state.z.im, state.t)
      : { re: 1, im: 0 };
    const sPt = gToSvg(mPt.re, mPt.im);

    if (state.t > 0.9) {
      svgG.appendChild(
        svgEl('line', {
          x1: 0,
          y1: 0,
          x2: sPt.x,
          y2: sPt.y,
          stroke: '#1c1b19',
          'stroke-width': 1.5,
        })
      );
    }

    svgG.appendChild(
      svgEl('circle', {
        cx: sPt.x,
        cy: sPt.y,
        r: 6,
        fill: state.z.re < 0 ? '#b04626' : '#1c1b19',
        stroke: '#ffffff',
        'stroke-width': 2,
        style: 'cursor:grab',
      })
    );

    const ptLabel = svgEl('text', {
      x: sPt.x + 9,
      y: sPt.y - 9,
      fill: '#1c1b19',
      'font-size': 13,
      'font-style': state.t > 0.9 ? 'normal' : 'italic',
      'font-weight': 600,
      'font-family': 'Newsreader, Georgia, serif',
    });
    ptLabel.textContent = state.t > 0.9 ? 'Γ' : 'w(t)';
    svgG.appendChild(ptLabel);
  }

  function updateReadout() {
    const z = state.z;
    const g = zToGamma(z);
    const mag = cAbs(g);
    const deg = cArgDeg(g);

    valZ.innerHTML = Number.isFinite(z.re)
      ? tex(fmtComplexTex(z, 2))
      : tex('\\infty \\text{ (CA)}');

    valG.innerHTML = tex(
      `${fmtComplexTex(g, 2)} \\quad (|\\Gamma| = ${fmtNum(mag, 2)},\\; ${fmtNum(deg, 1)}^\\circ)`
    );

    const rc = rCircleParams(z.re);
    valRC.innerHTML = Number.isFinite(z.re)
      ? tex(`\\text{Centro } (${fmtNum(rc.pc, 2)},\\, 0),\\; R = ${fmtNum(rc.R, 2)}`)
      : tex('\\text{Punto } (1.00,\\, 0)');

    const xc = xCircleParams(z.im);
    valXC.innerHTML = !Number.isFinite(z.re)
      ? tex('\\text{Punto } (1.00,\\, 0)')
      : xc
        ? tex(`\\text{Centro } (1.00,\\, ${fmtNum(xc.qc, 2)}),\\; R = ${fmtNum(xc.R, 2)}`)
        : tex('\\text{Asse reale } q = 0');

    morphVal.innerHTML = tex(`t = ${state.t.toFixed(2)}`);
    morphBadge.innerHTML =
      state.t >= 0.99
        ? tex('t = 1.00') + ' (Carta di Smith)'
        : state.t <= 0.01
          ? tex('t = 0.00') + ' (Griglia cartesiana)'
          : tex(`t = ${state.t.toFixed(2)}`) + ' (Deformazione)';
  }

  function render() {
    renderZPane();
    renderGammaPane();
    updateReadout();
  }

  function updateFromZPointer(e) {
    const pt = clientToSvgPoint(svgZ, e.clientX, e.clientY);
    const z = svgToZ(pt.x, pt.y);
    const minR = state.showNegativeR ? -0.45 : 0;
    state.z = {
      re: Math.max(minR, Math.min(6.5, z.re)),
      im: Math.max(-3.8, Math.min(3.8, z.im)),
    };
    render();
  }

  function updateFromGammaPointer(e) {
    const pt = clientToSvgPoint(svgG, e.clientX, e.clientY);
    let g = svgToG(pt.x, pt.y);
    const mag = cAbs(g);
    if (!state.showNegativeR && mag > 1) {
      g = { re: g.re / mag, im: g.im / mag };
    } else if (mag > 1.4) {
      g = { re: (g.re / mag) * 1.4, im: (g.im / mag) * 1.4 };
    }
    const z = gammaToZ(g);
    if (Number.isFinite(z.re) && Number.isFinite(z.im)) {
      state.z = {
        re: Math.max(state.showNegativeR ? -0.45 : 0, Math.min(20, z.re)),
        im: Math.max(-20, Math.min(20, z.im)),
      };
      render();
    }
  }

  svgZ.addEventListener('pointerdown', (e) => {
    state.draggingPane = 'z';
    svgZ.setPointerCapture(e.pointerId);
    updateFromZPointer(e);
  });
  svgZ.addEventListener('pointermove', (e) => {
    if (state.draggingPane === 'z') updateFromZPointer(e);
  });
  svgZ.addEventListener('pointerup', () => {
    state.draggingPane = null;
  });

  svgG.addEventListener('pointerdown', (e) => {
    state.draggingPane = 'gamma';
    svgG.setPointerCapture(e.pointerId);
    updateFromGammaPointer(e);
  });
  svgG.addEventListener('pointermove', (e) => {
    if (state.draggingPane === 'gamma') updateFromGammaPointer(e);
  });
  svgG.addEventListener('pointerup', () => {
    state.draggingPane = null;
  });

  slider.addEventListener('input', () => {
    if (state.animId) {
      cancelAnimationFrame(state.animId);
      state.animId = null;
    }
    state.t = parseFloat(slider.value);
    render();
  });

  negCheckbox.addEventListener('change', () => {
    state.showNegativeR = negCheckbox.checked;
    if (!state.showNegativeR && state.z.re < 0) {
      state.z.re = 0;
    }
    render();
  });

  animBtn.addEventListener('click', () => {
    if (state.animId) cancelAnimationFrame(state.animId);
    const start = performance.now();
    const duration = 2200;
    function step(now) {
      const raw = Math.min(1, (now - start) / duration);
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      state.t = eased;
      slider.value = eased.toFixed(3);
      render();
      if (raw < 1) {
        state.animId = requestAnimationFrame(step);
      } else {
        state.animId = null;
      }
    }
    state.t = 0;
    slider.value = '0';
    state.animId = requestAnimationFrame(step);
  });

  container.querySelectorAll('[data-gen-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.getAttribute('data-gen-preset');
      if (p === 'cc') state.z = { re: 0, im: 0 };
      if (p === 'matched') state.z = { re: 1, im: 0 };
      if (p === 'inductive') state.z = { re: 1, im: 1 };
      if (p === 'capacitive') state.z = { re: 0.5, im: -1 };
      if (p === 'reactive') state.z = { re: 0, im: 1.5 };
      if (p === 'open') state.z = { re: Infinity, im: 0 };
      render();
    });
  });

  render();
}
