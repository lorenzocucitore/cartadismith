import {
  zToGamma,
  gammaToZ,
  gammaToY,
  gammaToT,
  rCircleParams,
  xCircleParams,
  rotateGamma,
  rotateGammaLossy,
  sampleLossySpiral,
  dbPerKmToNpPerKm,
  dbPerKmToNpPerM,
  npPerMToDbPerKm,
  gammaToWTG,
  gammaToWTL,
  vswrFromMag,
  returnLossDb,
  powerTransferRatio,
  cAbs,
  cArgDeg,
  cArgRad,
  fmtNum,
} from '../math/smith.js';
import {
  CHART_R,
  svgEl,
  svgSubLabel,
  gToSvg,
  svgToG,
  getAdaptiveGridSpec,
  buildSmithBackdrop,
  describeArcPath,
} from './smithSvg.js';

const BASE_VB = { x: -292, y: -286, w: 584, h: 628 };

const ITEM_COLORS = [
  '#c0392b', // Rosso carminio
  '#1d4ed8', // Blu cobalto
  '#0f766e', // Verde petrolio
  '#d97706', // Ambra intenso
  '#7c3aed', // Viola intenso
  '#be185d', // Magenta
  '#0284c7', // Azzurro vivo
  '#4d7c0f', // Verde oliva vivo
];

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

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CHALLENGES = [
  {
    id: 'ex-line',
    title: 'Linea ideale: spostamento allontanandosi dalla superficie di riflessione',
    promptHtml:
      'Carico $Z_L = 100 + j50\\,\\Omega$ su linea ideale con $Z_C = 50\\,\\Omega$ ($z_L = 2 + j1$). Piazza $P_L$, traccia col compasso il cerchio a $|\\Gamma|$ costante e individua $P_d$ a $d = 0.15\\,\\lambda$ allontanandosi dalla superficie di riflessione (verso il generatore).',
    Zc: 50,
    ZL: { re: 100, im: 50 },
    dOverLambda: 0.15,
    direction: 'generator',
    lossy: false,
    alphaDbPerKm: 0,
    lambdaMeters: 1000,
    targetType: 'moved-point',
  },
  {
    id: 'ex-admittance',
    title: 'Linea ideale: ammettenza e quarto d’onda',
    promptHtml:
      'Carico $Z_L = 25 - j50\\,\\Omega$ su $Z_C = 50\\,\\Omega$ ($z_L = 0.5 - j1$). Piazza $P_L$, traccia col righello il diametro passante per $O(0,0)$ e trova il punto simmetrico $y_L$ ($d = \\lambda/4$).',
    Zc: 50,
    ZL: { re: 25, im: -50 },
    dOverLambda: 0.25,
    direction: 'generator',
    lossy: false,
    alphaDbPerKm: 0,
    lambdaMeters: 1000,
    targetType: 'admittance-point',
  },
  {
    id: 'ex-transmission',
    title: 'Linea ideale: coefficiente di trasmissione',
    promptHtml:
      'Carico normalizzato $z_L = 0.5 - j0.8$ ($Z_C = 50\\,\\Omega$). Piazza $P_L$ e traccia col righello il vettore $T_L = 1 + \\Gamma_L$ dal punto di cortocircuito $C(-1,0)$ fino a $P_L$.',
    Zc: 50,
    ZL: { re: 25, im: -40 },
    dOverLambda: 0,
    direction: 'generator',
    lossy: false,
    alphaDbPerKm: 0,
    lambdaMeters: 1000,
    targetType: 'transmission-point',
  },
  {
    id: 'ex-lossy-spiral',
    title: 'Linea con perdite: metodo con spirale',
    promptHtml:
      'Carico $Z_L = 100 + j50\\,\\Omega$, $Z_C = 50\\,\\Omega$, attenuazione $A = 6\\text{ dB/km}$ e $\\lambda = 1000\\text{ m}$. Piazza $P_L$ e usa lo strumento Spirale fino a $d = 0.20\\,\\lambda$ ($0.20\\text{ km}$) allontanandosi dalla superficie di riflessione (verso il generatore) per trovare $P_d$.',
    Zc: 50,
    ZL: { re: 100, im: 50 },
    dOverLambda: 0.20,
    direction: 'generator',
    lossy: true,
    alphaDbPerKm: 6,
    lambdaMeters: 1000,
    targetType: 'lossy-point',
  },
  {
    id: 'ex-lossy-two-step',
    title: 'Linea con perdite: cerchio e attenuazione radiale',
    promptHtml:
      'Carico $Z_L = 25 - j50\\,\\Omega$, $Z_C = 50\\,\\Omega$, attenuazione $A = 8\\text{ dB/km}$ e $\\lambda = 1000\\text{ m}$. Traccia col Compasso il cerchio $|\\Gamma_L|$ costante, ruota col Righello di $d = 0.25\\,\\lambda$ fino al punto $P\'$, poi usa Attenuazione radiale verso $O$ per trovare $P_d$.',
    Zc: 50,
    ZL: { re: 25, im: -50 },
    dOverLambda: 0.25,
    direction: 'generator',
    lossy: true,
    alphaDbPerKm: 8,
    lambdaMeters: 1000,
    targetType: 'lossy-point',
  },
];

export function initLabSimulator(container) {
  if (!container) return;

  const urlParams = new URLSearchParams(window.location.search);
  const pZc = parseFloat(urlParams.get('zc'));
  const pRl = parseFloat(urlParams.get('rl'));
  const pXl = parseFloat(urlParams.get('xl'));

  const state = {
    mode: 'auto', // 'auto' | 'manual' | 'challenge'
    Zc: Number.isFinite(pZc) && pZc > 0 ? pZc : 50,
    ZL: {
      re: Number.isFinite(pRl) && pRl >= 0 ? pRl : 100,
      im: Number.isFinite(pXl) ? pXl : 50,
    },
    dOverLambda: 0.15,
    direction: 'generator',
    lossy: false,
    attenUnit: 'db_km', // 'db_km' | 'np_m'
    alphaDbPerKm: 6,
    lambdaMeters: 1000,
    lossyView: 'both',
    overlays: {
      vswrCircle: true,
      admittance: true,
      gammaVec: true,
      transmissionVec: false,
      admittanceGrid: false,
    },
    tool: 'point', // 'point' | 'compass' | 'ruler' | 'arc' | 'scale' | 'spiral' | 'attenuate' | 'pan'
    arcDirection: 'cw', // 'cw' (orario, verso generatore) | 'ccw' (antiorario, verso carico)
    compareLossyMethods: true,
    points: [], // { id, name, color, g }
    circles: [], // { id, name, color, center, radius }
    rays: [], // { id, name, color, from, to }
    arcs: [], // { id, name, color, startG, endG, radius, deltaWtgCW }
    scaleMarks: [], // { id, name, color, mag }
    spirals: [], // { id, name, color, startG, dOverLambda, alphaDbPerKm, lambdaMeters, direction }
    attenuations: [], // { id, name, color, fromG, toG, factor }
    history: [],
    colorIdx: 0,
    hoveredItemId: null,
    editingItemId: null,
    draftCompassCenter: null,
    draftRulerStart: null,
    draftArcStart: null,
    draftSpiralStart: null,
    draftAttenStart: null,
    pointerG: null,
    pointerSvg: null,
    snapTarget: null,
    altKeyPressed: false,
    draggingAutoPoint: false,
    panning: false,
    panStartClient: null,
    panStartVb: null,
    zoom: 1,
    pan: { x: 0, y: 0 },
    challengeIdx: 0,
    verificationResult: null,
    showExactOverlay: false,
  };

  container.innerHTML = `
    <div class="workbench__bar">
      <div>
        <h3 class="workbench__title">Laboratorio Carta di Smith</h3>
        <div class="workbench__sub" id="lab-mode-desc"></div>
      </div>
      <div class="tab-bar" role="tablist" aria-label="Modalità del simulatore">
        <button type="button" class="tab-btn is-active" data-lab-mode="auto">Automatico</button>
        <button type="button" class="tab-btn" data-lab-mode="manual">Manuale (Compasso e Riga)</button>
        <button type="button" class="tab-btn" data-lab-mode="challenge">Sfide e Verifica</button>
      </div>
    </div>

    <div class="lab-layout">
      <div class="lab-canvas-col">
        <div class="lab-toolbar">
          <div class="tool-group" id="lab-manual-tools" style="display:none;">
            <button type="button" class="btn btn--sm is-active" data-tool="point" title="Segna un punto sulla carta">Puntina $P$</button>
            <button type="button" class="btn btn--sm" data-tool="compass" title="Fissa centro e raggio">Compasso</button>
            <button type="button" class="btn btn--sm" data-tool="ruler" title="Traccia una retta e leggi l'angolo θ">Righello</button>
            <button type="button" class="btn btn--sm" data-tool="arc" title="Misura Δ(d/λ) lungo il cerchio dal punto di partenza">Arco $\\Delta(d/\\lambda)$</button>
            <button type="button" class="btn btn--sm" data-tool="scale" title="Misura |Γ|, ROS, |Γ|² e 1-|Γ|² sulle scale inferiori">Scala $|\\Gamma|$</button>
            <button type="button" class="btn btn--sm" data-tool="spiral" id="tool-spiral-btn" style="display:none;" title="Traccia la spirale con perdite">Spirale</button>
            <button type="button" class="btn btn--sm" data-tool="attenuate" id="tool-atten-btn" style="display:none;" title="Riduci il raggio verso l'origine">Attenuazione</button>
            <button type="button" class="btn btn--sm btn--icon" data-tool="pan" title="Sposta la vista" aria-label="Sposta la vista">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
                <path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v6" />
                <path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
            </button>
            <span class="tool-group--actions">
              <button type="button" class="btn btn--sm" id="lab-undo-btn" title="Annulla ultima costruzione">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 14L4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                </svg>
                <span>Annulla</span>
              </button>
              <button type="button" class="btn btn--sm btn--danger-subtle" id="lab-clear-btn" title="Pulisci tutte le costruzioni">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                <span>Pulisci</span>
              </button>
            </span>
          </div>

          <div class="tool-group" id="lab-auto-hint">
            <span style="font-family:var(--font-sans); font-size:0.82rem; color:var(--ink-secondary);">
              Trascina $P_L$ direttamente sulla carta oppure usa Ctrl e rotella per ingrandire.
            </span>
          </div>

          <div class="tool-group">
            <button type="button" class="btn btn--sm" id="lab-zoom-out" title="Riduci zoom">−</button>
            <span class="zoom-readout" id="lab-zoom-val">1.0×</span>
            <button type="button" class="btn btn--sm" id="lab-zoom-in" title="Ingrandisci zoom">+</button>
            <button type="button" class="btn btn--sm btn--icon" id="lab-fullscreen-btn" title="Schermo intero" aria-label="Schermo intero" aria-pressed="false">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 3h6v6" />
                <path d="M9 21H3v-6" />
                <path d="M21 3l-7 7" />
                <path d="M3 21l7-7" />
              </svg>
            </button>
          </div>
        </div>

        <div class="tool-hint-bar" id="lab-tool-hint" style="display:none;"></div>

        <div class="smith-stage" id="lab-stage">
          <svg
            class="smith-svg"
            id="lab-svg"
            viewBox="${BASE_VB.x} ${BASE_VB.y} ${BASE_VB.w} ${BASE_VB.h}"
            aria-label="Carta di Smith interattiva"
          ></svg>

          <div class="loupe-box" id="lab-loupe">
            <div class="loupe-box__title">
              <span>Lente 3×</span>
              <span id="loupe-snap-tag"></span>
            </div>
            <svg id="lab-loupe-svg" viewBox="-45 -45 90 90" width="166" height="108" style="display:block; border:1px solid var(--hairline); background:#ffffff;"></svg>
            <div class="loupe-box__readout" id="loupe-readout"></div>
          </div>
        </div>
      </div>

      <aside class="lab-sidebar" id="lab-sidebar"></aside>
    </div>
  `;

  const svg = container.querySelector('#lab-svg');
  const stage = container.querySelector('#lab-stage');
  const sidebar = container.querySelector('#lab-sidebar');
  const modeDesc = container.querySelector('#lab-mode-desc');
  const manualToolsGroup = container.querySelector('#lab-manual-tools');
  const autoHint = container.querySelector('#lab-auto-hint');
  const toolHintBar = container.querySelector('#lab-tool-hint');
  const spiralBtn = container.querySelector('#tool-spiral-btn');
  const attenBtn = container.querySelector('#tool-atten-btn');
  const zoomValEl = container.querySelector('#lab-zoom-val');
  const loupeBox = container.querySelector('#lab-loupe');
  const loupeSvg = container.querySelector('#lab-loupe-svg');
  const loupeReadout = container.querySelector('#loupe-readout');
  const loupeSnapTag = container.querySelector('#loupe-snap-tag');

  function nextColor() {
    const col = ITEM_COLORS[state.colorIdx % ITEM_COLORS.length];
    state.colorIdx += 1;
    return col;
  }

  function getActiveLossyParams() {
    const dir = state.arcDirection === 'ccw' ? 'load' : 'generator';
    if (state.mode === 'challenge') {
      const ch = CHALLENGES[state.challengeIdx];
      return {
        lossy: ch.lossy,
        alphaDbPerKm: ch.alphaDbPerKm,
        lambdaMeters: ch.lambdaMeters,
        direction: dir,
      };
    }
    return {
      lossy: state.lossy,
      alphaDbPerKm: state.alphaDbPerKm,
      lambdaMeters: state.lambdaMeters,
      direction: dir,
    };
  }

  function syncLossyToolVisibility() {
    const isManualLike = state.mode === 'manual' || state.mode === 'challenge';
    const lp = getActiveLossyParams();
    const showLossyTools = isManualLike && lp.lossy;
    spiralBtn.style.display = showLossyTools ? 'inline-flex' : 'none';
    attenBtn.style.display = showLossyTools ? 'inline-flex' : 'none';
    if (!showLossyTools && (state.tool === 'spiral' || state.tool === 'attenuate')) {
      state.tool = 'point';
      container.querySelectorAll('[data-tool]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-tool') === 'point');
      });
    }
  }

  function clearDrafts() {
    state.draftCompassCenter = null;
    state.draftRulerStart = null;
    state.draftArcStart = null;
    state.draftSpiralStart = null;
    state.draftAttenStart = null;
  }

  function updateModeDesc() {
    if (state.mode === 'auto') {
      modeDesc.innerHTML = 'Modalità analitica: imposta i parametri o trascina ' + tex('P_L') + ' sulla carta.';
    } else if (state.mode === 'manual') {
      modeDesc.innerHTML = 'Tavolo da disegno: aggancio magnetico alle curve, misura su scale e distanza percorsa in ' + tex('\\lambda') + '.';
    } else {
      modeDesc.innerHTML = 'Esercizi guidati: esegui la costruzione manuale e confrontala con il tracciato esatto.';
    }
  }

  function updateToolHint() {
    if (state.mode === 'auto') {
      toolHintBar.style.display = 'none';
      return;
    }
    toolHintBar.style.display = 'block';
    const buildDirectionToggle = (ariaLabel) => `
      <span class="arc-dir-toggle" role="group" aria-label="${ariaLabel}">
        <span class="arc-dir-toggle__label">Verso:</span>
        <button type="button" class="btn btn--sm ${state.arcDirection === 'cw' ? 'is-active' : ''}" data-arc-dir="cw" title="Allontanandosi dalla superficie di riflessione (verso il generatore)">Orario</button>
        <button type="button" class="btn btn--sm ${state.arcDirection === 'ccw' ? 'is-active' : ''}" data-arc-dir="ccw" title="Avvicinandosi alla superficie di riflessione (verso il carico)">Antiorario</button>
      </span>`;

    const bindDirectionToggle = () => {
      toolHintBar.querySelectorAll('[data-arc-dir]').forEach((dirBtn) => {
        dirBtn.addEventListener('click', () => {
          state.arcDirection = dirBtn.getAttribute('data-arc-dir');
          updateToolHint();
          renderChart();
          renderLoupe();
        });
      });
    };

    if (state.tool === 'point') {
      toolHintBar.innerHTML =
        '<strong>Puntina:</strong> clicca vicino a una circonferenza o intersezione per agganciarla magneticamente (tieni Alt per posizionamento libero).';
    } else if (state.tool === 'compass') {
      toolHintBar.innerHTML = state.draftCompassCenter
        ? '<strong>Compasso (passo 2 di 2):</strong> muovi fino al raggio desiderato e clicca per tracciare il cerchio.'
        : '<strong>Compasso (passo 1 di 2):</strong> clicca il centro del cerchio (aggancio automatico in ' + tex('O') + ').';
    } else if (state.tool === 'ruler') {
      toolHintBar.innerHTML = state.draftRulerStart
        ? '<strong>Righello (passo 2 di 2):</strong> clicca il secondo punto per fissare la retta e visualizzare l’angolo ' +
          tex('\\theta') +
          '.'
        : '<strong>Righello (passo 1 di 2):</strong> clicca il primo punto della retta, ad esempio ' +
          tex('O(0,0)') +
          ', ' +
          tex('C(-1,0)') +
          ' o un punto già segnato.';
    } else if (state.tool === 'arc') {
      const dirText = state.arcDirection === 'ccw'
        ? 'antiorario (avvicinandosi al carico)'
        : 'orario (allontanandosi dal carico)';
      const stepHtml = state.draftArcStart
        ? '<span><strong>Arco ' +
          tex('\\Delta(d/\\lambda)') +
          ' (passo 2 di 2):</strong> ruota lungo il cerchio in senso ' +
          dirText +
          ' e clicca sul punto di arrivo.</span>'
        : '<span><strong>Arco ' +
          tex('\\Delta(d/\\lambda)') +
          ' (passo 1 di 2):</strong> clicca sul punto di partenza sul cerchio (es. ' +
          tex('P_1') +
          ').</span>';
      toolHintBar.innerHTML = `${stepHtml}${buildDirectionToggle("Verso dell'arco")}`;
      bindDirectionToggle();
    } else if (state.tool === 'scale') {
      toolHintBar.innerHTML =
        '<strong>Scala ' +
        tex('|\\Gamma|') +
        ':</strong> clicca un punto o un cerchio per riportarne il raggio sulle scale inferiori, oppure scorri e clicca direttamente sulle scale inferiori per leggere ' +
        tex('|\\Gamma|') +
        ', ' +
        tex('\\text{ROS}') +
        ', ' +
        tex('|\\Gamma|^2') +
        ' e ' +
        tex('1-|\\Gamma|^2') +
        '.';
    } else if (state.tool === 'spiral') {
      const dirText = state.arcDirection === 'ccw'
        ? 'antiorario (avvicinandosi al carico)'
        : 'orario (allontanandosi dal carico)';
      const spStepHtml = state.draftSpiralStart
        ? '<span><strong>Spirale con perdite (passo 2 di 2):</strong> ruota attorno a ' +
          tex('O') +
          ' in senso ' +
          dirText +
          ' per leggere ' +
          tex('d/\\lambda') +
          ' in tempo reale e clicca.</span>'
        : '<span><strong>Spirale con perdite (passo 1 di 2):</strong> clicca sul punto di partenza ' +
          tex('P_L') +
          '.</span>';
      toolHintBar.innerHTML = `${spStepHtml}${buildDirectionToggle('Verso della spirale')}`;
      bindDirectionToggle();
    } else if (state.tool === 'attenuate') {
      toolHintBar.innerHTML = state.draftAttenStart
        ? '<strong>Attenuazione radiale (passo 2 di 2):</strong> muoviti verso ' +
          tex('O') +
          ' per leggere il cerchio di arrivo ' +
          tex('|\\Gamma|') +
          ' sulle scale e il fattore ' +
          tex('e^{-2\\alpha d}') +
          ', poi clicca per fissare ' +
          tex('P_d') +
          '.'
        : '<strong>Attenuazione radiale (passo 1 di 2):</strong> clicca sul punto ruotato ' +
          tex("P'") +
          ' già individuato sul cerchio a ' +
          tex('|\\Gamma|') +
          ' costante.';
    } else {
      toolHintBar.innerHTML = '<strong>Sposta vista:</strong> trascina sulla carta per spostare la vista.';
    }
  }

  function getViewBox() {
    const w = BASE_VB.w / state.zoom;
    const h = BASE_VB.h / state.zoom;
    const cx = BASE_VB.x + BASE_VB.w / 2 + state.pan.x;
    const cy = BASE_VB.y + BASE_VB.h / 2 + state.pan.y;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  function applyViewBox() {
    const vb = getViewBox();
    svg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
    if (zoomValEl) zoomValEl.textContent = `${state.zoom.toFixed(1)}×`;
  }

  function clientToSvg(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vb = getViewBox();
    return {
      x: vb.x + ((clientX - rect.left) / rect.width) * vb.w,
      y: vb.y + ((clientY - rect.top) / rect.height) * vb.h,
    };
  }

  function clampToUnitDisk(g) {
    const mag = cAbs(g);
    if (mag > 1) return { re: g.re / mag, im: g.im / mag };
    return g;
  }

  function getRaySegmentInGamma(ray) {
    const dx = ray.to.re - ray.from.re;
    const dy = ray.to.im - ray.from.im;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return null;
    const ux = dx / len;
    const uy = dy / len;
    const crossOriginDist = Math.abs(ray.from.re * uy - ray.from.im * ux);
    if (crossOriginDist * CHART_R < 4) {
      const pRef = cAbs(ray.to) >= cAbs(ray.from) ? ray.to : ray.from;
      const rLen = cAbs(pRef);
      const rx = rLen > 1e-6 ? pRef.re / rLen : ux;
      const ry = rLen > 1e-6 ? pRef.im / rLen : uy;
      return {
        a: { re: -rx * 1.04, im: -ry * 1.04 },
        b: { re: rx * 1.04, im: ry * 1.04 },
        passesOrigin: true,
      };
    }
    return { a: ray.from, b: ray.to, passesOrigin: false };
  }

  function closestPointOnSegment(pt, a, b) {
    const dx = b.re - a.re;
    const dy = b.im - a.im;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-12) return { pt: a, dist: Math.hypot(pt.re - a.re, pt.im - a.im) };
    const t = Math.max(0, Math.min(1, ((pt.re - a.re) * dx + (pt.im - a.im) * dy) / lenSq));
    const proj = { re: a.re + t * dx, im: a.im + t * dy };
    return { pt: proj, dist: Math.hypot(pt.re - proj.re, pt.im - proj.im) };
  }

  function isPointOnArcSweep(arc, ptG) {
    const isCcw = arc.direction === 'ccw';
    const arcSweep = isCcw ? arc.deltaWtgCCW : arc.deltaWtgCW;
    const ptSweep = computeSweepDeltaWTG(arc.startG, ptG);
    const ptDelta = isCcw ? ptSweep.ccw : ptSweep.cw;
    return ptDelta <= arcSweep + 0.002;
  }

  function intersectSegmentCircle(a, b, center, radius) {
    const dx = b.re - a.re;
    const dy = b.im - a.im;
    const fx = a.re - center.re;
    const fy = a.im - center.im;
    const A = dx * dx + dy * dy;
    if (A < 1e-12) return [];
    const B = 2 * (fx * dx + fy * dy);
    const C = fx * fx + fy * fy - radius * radius;
    const disc = B * B - 4 * A * C;
    if (disc < 0) return [];
    const sqrtDisc = Math.sqrt(disc);
    const out = [];
    for (const t of [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)]) {
      if (t >= -1e-4 && t <= 1 + 1e-4) {
        const pt = { re: a.re + t * dx, im: a.im + t * dy };
        if (cAbs(pt) <= 1.005) out.push(clampToUnitDisk(pt));
      }
    }
    return out;
  }

  function intersectCircles(c1, r1, c2, r2) {
    const d = Math.hypot(c2.re - c1.re, c2.im - c1.im);
    if (d < 1e-6 || d > r1 + r2 + 1e-6 || d < Math.abs(r1 - r2) - 1e-6) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const hSq = Math.max(0, r1 * r1 - a * a);
    const h = Math.sqrt(hSq);
    const ux = (c2.re - c1.re) / d;
    const uy = (c2.im - c1.im) / d;
    const mx = c1.re + a * ux;
    const my = c1.im + a * uy;
    const candidates =
      h < 1e-6
        ? [{ re: mx, im: my }]
        : [
            { re: mx + h * -uy, im: my + h * ux },
            { re: mx - h * -uy, im: my - h * ux },
          ];
    return candidates.filter((p) => cAbs(p) <= 1.005).map(clampToUnitDisk);
  }

  function intersectSegments(a1, b1, a2, b2) {
    const dx1 = b1.re - a1.re;
    const dy1 = b1.im - a1.im;
    const dx2 = b2.re - a2.re;
    const dy2 = b2.im - a2.im;
    const det = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((a2.re - a1.re) * dy2 - (a2.im - a1.im) * dx2) / det;
    const u = ((a2.re - a1.re) * dy1 - (a2.im - a1.im) * dx1) / det;
    if (t < -1e-4 || t > 1 + 1e-4 || u < -1e-4 || u > 1 + 1e-4) return null;
    const pt = { re: a1.re + t * dx1, im: a1.im + t * dy1 };
    return cAbs(pt) <= 1.005 ? clampToUnitDisk(pt) : null;
  }

  function getSnapCandidate(rawG) {
    if (state.altKeyPressed) return null;

    const pointThresh = 0.045 / Math.sqrt(state.zoom);
    const gridThresh = 0.022 / Math.sqrt(state.zoom);

    if (state.tool === 'attenuate' && state.draftAttenStart) {
      const target = computeRadialAttenTarget(state.draftAttenStart, rawG);
      if (cAbs(target.g) < pointThresh) {
        return { g: { re: 0, im: 0 }, label: 'O(0,0)', highlight: null };
      }
      const mag0 = cAbs(state.draftAttenStart);
      if (mag0 > 1e-6) {
        const ux = state.draftAttenStart.re / mag0;
        const uy = state.draftAttenStart.im / mag0;
        for (const cItem of state.circles) {
          const hits = intersectSegmentCircle({ re: 0, im: 0 }, state.draftAttenStart, cItem.center, cItem.radius);
          for (const h of hits) {
            if (Math.hypot(h.re - target.g.re, h.im - target.g.im) < gridThresh) {
              return { g: h, label: cItem.name, highlight: null };
            }
          }
        }
        for (const sc of state.scaleMarks) {
          if (sc.mag <= mag0 + 1e-4 && Math.abs(cAbs(target.g) - sc.mag) < gridThresh) {
            return { g: { re: ux * sc.mag, im: uy * sc.mag }, label: sc.name, highlight: null };
          }
        }
      }
      return null;
    }

    const anchors = [
      { g: { re: 0, im: 0 }, label: 'O(0,0)' },
      { g: { re: -1, im: 0 }, label: 'C(−1,0)' },
      { g: { re: 1, im: 0 }, label: 'CA(1,0)' },
    ];
    for (const pt of state.points) {
      anchors.push({ g: pt.g, label: pt.name });
    }
    for (const arc of state.arcs) {
      anchors.push({ g: arc.endG, label: `fine ${arc.name}` });
      anchors.push({ g: arc.startG, label: `inizio ${arc.name}` });
    }
    for (const sp of state.spirals) {
      const spEnd = rotateGammaLossy(
        sp.startG,
        sp.dOverLambda,
        sp.alphaDbPerKm,
        sp.lambdaMeters,
        sp.direction
      ).gamma;
      anchors.push({ g: spEnd, label: `fine ${sp.name}` });
      anchors.push({ g: sp.startG, label: `inizio ${sp.name}` });
    }
    for (const at of state.attenuations) {
      anchors.push({ g: at.toG, label: `fine ${at.name}` });
      anchors.push({ g: at.fromG, label: `inizio ${at.name}` });
    }

    let bestAnchor = null;
    let bestAnchorDist = pointThresh;
    for (const a of anchors) {
      const d = Math.hypot(rawG.re - a.g.re, rawG.im - a.g.im);
      if (d < bestAnchorDist - 1e-6) {
        bestAnchorDist = d;
        bestAnchor = a;
      }
    }
    if (bestAnchor) {
      return { g: bestAnchor.g, label: bestAnchor.label, highlight: null };
    }

    const interThresh = 0.032 / Math.sqrt(state.zoom);
    let bestInter = null;
    let bestInterDist = interThresh;
    const checkInter = (pt, label) => {
      const d = Math.hypot(rawG.re - pt.re, rawG.im - pt.im);
      if (d < bestInterDist) {
        bestInterDist = d;
        bestInter = { g: pt, label, highlight: null };
      }
    };

    const raySegments = state.rays
      .map((ray) => ({ ray, seg: getRaySegmentInGamma(ray) }))
      .filter((entry) => entry.seg !== null);

    for (const { ray, seg } of raySegments) {
      for (const cItem of state.circles) {
        for (const pt of intersectSegmentCircle(seg.a, seg.b, cItem.center, cItem.radius)) {
          checkInter(pt, `${cItem.name} ∩ ${ray.name}`);
        }
      }
      for (const arc of state.arcs) {
        for (const pt of intersectSegmentCircle(seg.a, seg.b, { re: 0, im: 0 }, arc.radius)) {
          if (isPointOnArcSweep(arc, pt)) {
            checkInter(pt, `${arc.name} ∩ ${ray.name}`);
          }
        }
      }
    }
    for (let i = 0; i < raySegments.length; i += 1) {
      for (let j = i + 1; j < raySegments.length; j += 1) {
        const pt = intersectSegments(raySegments[i].seg.a, raySegments[i].seg.b, raySegments[j].seg.a, raySegments[j].seg.b);
        if (pt) checkInter(pt, `${raySegments[i].ray.name} ∩ ${raySegments[j].ray.name}`);
      }
    }
    for (let i = 0; i < state.circles.length; i += 1) {
      for (let j = i + 1; j < state.circles.length; j += 1) {
        const c1 = state.circles[i];
        const c2 = state.circles[j];
        for (const pt of intersectCircles(c1.center, c1.radius, c2.center, c2.radius)) {
          checkInter(pt, `${c1.name} ∩ ${c2.name}`);
        }
      }
    }
    if (bestInter) {
      return bestInter;
    }

    const mag = cAbs(rawG);
    if (mag > 1.03) return null;

    let bestCurve = null;
    let bestCurveDist = gridThresh;

    for (const cItem of state.circles) {
      const distToCenter = Math.hypot(rawG.re - cItem.center.re, rawG.im - cItem.center.im);
      const dCurve = Math.abs(distToCenter - cItem.radius);
      if (dCurve < bestCurveDist && distToCenter > 1e-6) {
        const ux = (rawG.re - cItem.center.re) / distToCenter;
        const uy = (rawG.im - cItem.center.im) / distToCenter;
        bestCurveDist = dCurve;
        bestCurve = {
          kind: 'circle',
          center: cItem.center,
          radius: cItem.radius,
          g: clampToUnitDisk({ re: cItem.center.re + ux * cItem.radius, im: cItem.center.im + uy * cItem.radius }),
          label: cItem.name,
        };
      }
    }

    for (const arc of state.arcs) {
      if (mag > 1e-6) {
        const dArc = Math.abs(mag - arc.radius);
        if (dArc < bestCurveDist) {
          const proj = { re: (rawG.re / mag) * arc.radius, im: (rawG.im / mag) * arc.radius };
          if (isPointOnArcSweep(arc, proj)) {
            bestCurveDist = dArc;
            bestCurve = {
              kind: 'circle',
              center: { re: 0, im: 0 },
              radius: arc.radius,
              g: clampToUnitDisk(proj),
              label: arc.name,
            };
          }
        }
      }
    }

    for (const { ray, seg } of raySegments) {
      const { pt, dist } = closestPointOnSegment(rawG, seg.a, seg.b);
      if (dist < bestCurveDist && cAbs(pt) <= 1.005) {
        bestCurveDist = dist;
        bestCurve = { kind: 'ray', seg, g: clampToUnitDisk(pt), label: ray.name };
      }
    }

    const spec = getAdaptiveGridSpec(state.zoom);

    let bestR = null;
    let bestRDist = gridThresh;
    for (const r of spec.rCircles) {
      const { pc, R } = rCircleParams(r);
      const dist = Math.abs(Math.hypot(rawG.re - pc, rawG.im) - R);
      if (dist < bestRDist) {
        bestRDist = dist;
        bestR = r;
      }
    }

    let bestX = null;
    let bestXDist = gridThresh;
    if (Math.abs(rawG.im) < bestXDist) {
      bestXDist = Math.abs(rawG.im);
      bestX = 0;
    }
    for (const xAbs of spec.xCircles) {
      for (const sgn of [1, -1]) {
        const x = sgn * xAbs;
        const { pc, qc, R } = xCircleParams(x);
        const dist = Math.abs(Math.hypot(rawG.re - pc, rawG.im - qc) - R);
        if (dist < bestXDist) {
          bestXDist = dist;
          bestX = x;
        }
      }
    }

    if (bestCurve) {
      const gridChecks = [];
      if (bestR !== null) {
        const { pc, R } = rCircleParams(bestR);
        gridChecks.push({ label: `r=${bestR}`, highlight: { r: bestR, x: null }, center: { re: pc, im: 0 }, radius: R });
      }
      if (bestX !== null) {
        if (bestX === 0) {
          gridChecks.push({ label: 'x=0', highlight: { r: null, x: 0 }, seg: { a: { re: -1, im: 0 }, b: { re: 1, im: 0 } } });
        } else {
          const { pc, qc, R } = xCircleParams(bestX);
          gridChecks.push({ label: `x=${bestX}`, highlight: { r: null, x: bestX }, center: { re: pc, im: qc }, radius: R });
        }
      }
      const crossThresh = gridThresh * 1.45;
      for (const gc of gridChecks) {
        let hits = [];
        if (bestCurve.kind === 'circle') {
          hits = gc.seg
            ? intersectSegmentCircle(gc.seg.a, gc.seg.b, bestCurve.center, bestCurve.radius)
            : intersectCircles(bestCurve.center, bestCurve.radius, gc.center, gc.radius);
        } else if (bestCurve.kind === 'ray') {
          if (gc.seg) {
            const p = intersectSegments(bestCurve.seg.a, bestCurve.seg.b, gc.seg.a, gc.seg.b);
            if (p) hits = [p];
          } else {
            hits = intersectSegmentCircle(bestCurve.seg.a, bestCurve.seg.b, gc.center, gc.radius);
          }
        }
        for (const h of hits) {
          if (Math.hypot(rawG.re - h.re, rawG.im - h.im) < crossThresh) {
            return { g: h, label: `${bestCurve.label} ∩ ${gc.label}`, highlight: gc.highlight };
          }
        }
      }
      return { g: bestCurve.g, label: bestCurve.label, highlight: null };
    }

    if (bestR !== null && bestX !== null) {
      const exactG = zToGamma({ re: bestR, im: bestX });
      if (Number.isFinite(exactG.re) && cAbs(exactG) <= 1.001) {
        return {
          g: exactG,
          label: `r=${bestR}, x=${bestX}`,
          highlight: { r: bestR, x: bestX },
        };
      }
    }

    if (bestR !== null) {
      const { pc, R } = rCircleParams(bestR);
      const d = Math.hypot(rawG.re - pc, rawG.im);
      if (d > 1e-6) {
        const proj = clampToUnitDisk({
          re: pc + ((rawG.re - pc) / d) * R,
          im: (rawG.im / d) * R,
        });
        return { g: proj, label: `r=${bestR}`, highlight: { r: bestR, x: null } };
      }
    }

    if (bestX !== null) {
      if (bestX === 0) {
        const proj = { re: Math.max(-1, Math.min(1, rawG.re)), im: 0 };
        return { g: proj, label: 'x=0', highlight: { r: null, x: 0 } };
      }
      const { pc, qc, R } = xCircleParams(bestX);
      const d = Math.hypot(rawG.re - pc, rawG.im - qc);
      if (d > 1e-6) {
        const proj = clampToUnitDisk({
          re: pc + ((rawG.re - pc) / d) * R,
          im: qc + ((rawG.im - qc) / d) * R,
        });
        return { g: proj, label: `x=${bestX}`, highlight: { r: null, x: bestX } };
      }
    }

    return null;
  }

  function getActiveProblem() {
    if (state.mode === 'challenge') {
      const ch = CHALLENGES[state.challengeIdx];
      return {
        Zc: ch.Zc,
        ZL: ch.ZL,
        dOverLambda: ch.dOverLambda,
        direction: ch.direction,
        lossy: ch.lossy,
        alphaDbPerKm: ch.alphaDbPerKm,
        lambdaMeters: ch.lambdaMeters,
        challenge: ch,
      };
    }
    return {
      Zc: state.Zc,
      ZL: state.ZL,
      dOverLambda: state.dOverLambda,
      direction: state.direction,
      lossy: state.lossy,
      alphaDbPerKm: state.alphaDbPerKm,
      lambdaMeters: state.lambdaMeters,
      challenge: null,
    };
  }

  function computeRadialAttenTarget(startG, rawG) {
    const mag0 = cAbs(startG);
    if (mag0 < 1e-6) return { g: { re: 0, im: 0 }, factor: 1 };
    const ux = startG.re / mag0;
    const uy = startG.im / mag0;
    const proj = rawG.re * ux + rawG.im * uy;
    const clampedProj = Math.max(0, Math.min(1, proj));
    return {
      g: { re: ux * clampedProj, im: uy * clampedProj },
      factor: clampedProj / mag0,
    };
  }

  function computeSweepDeltaWTG(startG, curG) {
    const wtg1 = gammaToWTG(startG);
    const wtg2 = gammaToWTG(curG);
    const cw = ((wtg2 - wtg1) % 0.5 + 0.5) % 0.5;
    const ccw = ((0.5 - cw) % 0.5 + 0.5) % 0.5;
    return { cw, ccw };
  }

  function computeSpiralSweepDistance(startG, curG, direction) {
    const startRad = cArgRad(startG);
    const curRad = cArgRad(curG);
    let deltaRad;
    if (direction === 'generator') {
      deltaRad = ((startRad - curRad) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    } else {
      deltaRad = ((curRad - startRad) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    }
    return deltaRad / (4 * Math.PI);
  }

  function getScaleHoverMag() {
    if (state.tool !== 'scale' || !state.pointerSvg) return null;
    if (state.pointerSvg.y >= CHART_R + 40) {
      return Math.min(1, Math.abs(state.pointerSvg.x) / CHART_R);
    }
    if (state.snapTarget) {
      return Math.min(1, cAbs(state.snapTarget.g));
    }
    if (state.pointerG && cAbs(state.pointerG) <= 1.03) {
      return Math.min(1, cAbs(state.pointerG));
    }
    return null;
  }

  function renderChart() {
    applyViewBox();
    const vb = getViewBox();
    svg.innerHTML = '';

    const prob = getActiveProblem();
    const showAdmGrid = state.mode === 'auto' ? state.overlays.admittanceGrid : false;
    const highlightCurves = state.mode !== 'auto' ? state.snapTarget?.highlight || null : null;

    svg.appendChild(
      buildSmithBackdrop('lab', {
        showAdmittanceGrid: showAdmGrid,
        zoom: state.zoom,
        viewBox: vb,
        highlightCurves,
      })
    );

    const dyn = svgEl('g');
    if (state.mode === 'auto') {
      renderAutoOverlay(dyn, prob);
    } else {
      renderManualConstructions(dyn);
      if (state.mode === 'challenge' && state.showExactOverlay) {
        renderChallengeExactOverlay(dyn, prob);
      }
    }
    svg.appendChild(dyn);
    renderLoupe();
  }

  function renderAutoOverlay(layer, prob) {
    const zL = { re: prob.ZL.re / prob.Zc, im: prob.ZL.im / prob.Zc };
    const gammaL = zToGamma(zL);
    const rho = cAbs(gammaL);
    const pL = gToSvg(gammaL.re, gammaL.im);
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);

    if (state.overlays.vswrCircle && rho > 1e-4) {
      layer.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r: rho * CHART_R,
          fill: 'none',
          stroke: 'rgba(176, 70, 38, 0.5)',
          'stroke-width': 1.3 * zInv,
          'stroke-dasharray': '5 3',
        })
      );
    }

    if (state.overlays.admittance) {
      const gammaY = { re: -gammaL.re, im: -gammaL.im };
      const pY = gToSvg(gammaY.re, gammaY.im);
      layer.appendChild(
        svgEl('line', {
          x1: pL.x,
          y1: pL.y,
          x2: pY.x,
          y2: pY.y,
          stroke: 'rgba(45, 106, 79, 0.5)',
          'stroke-width': 1.1 * zInv,
          'stroke-dasharray': '3 3',
        })
      );
      layer.appendChild(
        svgEl('circle', { cx: pY.x, cy: pY.y, r: 4.8 * zInv, fill: '#2d6a4f', stroke: '#ffffff', 'stroke-width': 1.5 * zInv })
      );
      layer.appendChild(svgSubLabel(pY.x + 8 * zInv, pY.y + 5 * zInv, 'y', 'L', { fill: '#2d6a4f', 'font-size': 12.5 * zInv }));
    }

    if (state.overlays.gammaVec && rho > 1e-3) {
      layer.appendChild(
        svgEl('line', {
          x1: 0,
          y1: 0,
          x2: pL.x,
          y2: pL.y,
          stroke: '#1c1b19',
          'stroke-width': 1.45 * zInv,
          'marker-end': 'url(#lab-arrow-ink)',
        })
      );
    }

    if (state.overlays.transmissionVec) {
      const pC = gToSvg(-1, 0);
      layer.appendChild(
        svgEl('line', {
          x1: pC.x,
          y1: pC.y,
          x2: pL.x,
          y2: pL.y,
          stroke: '#8c5e14',
          'stroke-width': 1.7 * zInv,
          'marker-end': 'url(#lab-arrow-ochre)',
        })
      );
      const midX = (pC.x + pL.x) / 2;
      const midY = (pC.y + pL.y) / 2;
      layer.appendChild(svgSubLabel(midX - 10 * zInv, midY - 9 * zInv, 'T', 'L', { fill: '#8c5e14', 'font-size': 12.5 * zInv }));
    }

    if (prob.dOverLambda > 1e-4 && rho > 1e-4) {
      if (!prob.lossy) {
        const gammaD = rotateGamma(gammaL, prob.dOverLambda, prob.direction);
        const pD = gToSvg(gammaD.re, gammaD.im);
        const arcD = describeArcPath(
          0,
          0,
          rho * CHART_R,
          cArgRad(gammaL),
          cArgRad(gammaD),
          prob.direction === 'generator'
        );
        if (arcD) {
          layer.appendChild(
            svgEl('path', {
              d: arcD,
              fill: 'none',
              stroke: '#b04626',
              'stroke-width': 2.1 * zInv,
              'marker-end': 'url(#lab-arrow-terra)',
            })
          );
        }
        layer.appendChild(
          svgEl('line', {
            x1: 0,
            y1: 0,
            x2: pD.x,
            y2: pD.y,
            stroke: 'rgba(176, 70, 38, 0.45)',
            'stroke-width': 1.1 * zInv,
            'stroke-dasharray': '3 2',
          })
        );
        layer.appendChild(
          svgEl('circle', { cx: pD.x, cy: pD.y, r: 5.2 * zInv, fill: '#b04626', stroke: '#ffffff', 'stroke-width': 1.8 * zInv })
        );
        layer.appendChild(svgSubLabel(pD.x + 8 * zInv, pD.y - 8 * zInv, 'P', 'd', { fill: '#b04626', 'font-size': 12.5 * zInv }));
      } else {
        const lossyRes = rotateGammaLossy(
          gammaL,
          prob.dOverLambda,
          prob.alphaDbPerKm,
          prob.lambdaMeters,
          prob.direction
        );
        const pD0 = gToSvg(lossyRes.losslessGamma.re, lossyRes.losslessGamma.im);
        const pD = gToSvg(lossyRes.gamma.re, lossyRes.gamma.im);

        if (state.lossyView === 'both' || state.lossyView === 'circle-atten') {
          const arcD = describeArcPath(
            0,
            0,
            rho * CHART_R,
            cArgRad(gammaL),
            cArgRad(lossyRes.losslessGamma),
            prob.direction === 'generator'
          );
          if (arcD) {
            layer.appendChild(
              svgEl('path', {
                d: arcD,
                fill: 'none',
                stroke: '#b04626',
                'stroke-width': 1.75 * zInv,
                'stroke-dasharray': '5 3',
                'marker-end': 'url(#lab-arrow-terra)',
              })
            );
          }
          layer.appendChild(
            svgEl('line', {
              x1: 0,
              y1: 0,
              x2: pD0.x,
              y2: pD0.y,
              stroke: 'rgba(28, 27, 25, 0.25)',
              'stroke-width': 0.9 * zInv,
              'stroke-dasharray': '2 3',
            })
          );
          layer.appendChild(
            svgEl('line', {
              x1: pD0.x,
              y1: pD0.y,
              x2: pD.x,
              y2: pD.y,
              stroke: '#2d6a4f',
              'stroke-width': 2.0 * zInv,
              'marker-end': 'url(#lab-arrow-sage)',
            })
          );
          layer.appendChild(
            svgEl('circle', { cx: pD0.x, cy: pD0.y, r: 4.2 * zInv, fill: '#ffffff', stroke: '#b04626', 'stroke-width': 1.6 * zInv })
          );
          layer.appendChild(svgSubLabel(pD0.x + 8 * zInv, pD0.y - 8 * zInv, 'P′', '', { fill: '#b04626', 'font-size': 12 * zInv }));
        }

        if (state.lossyView === 'both' || state.lossyView === 'spiral') {
          const pts = sampleLossySpiral(
            gammaL,
            prob.dOverLambda,
            prob.alphaDbPerKm,
            prob.lambdaMeters,
            prob.direction,
            108
          );
          const spiralD = pts
            .map((pt, i) => {
              const s = gToSvg(pt.re, pt.im);
              return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
            })
            .join(' ');
          layer.appendChild(
            svgEl('path', {
              d: spiralD,
              fill: 'none',
              stroke: '#1d4e6f',
              'stroke-width': 2.2 * zInv,
              'marker-end': 'url(#lab-arrow-ink)',
            })
          );
        }

        layer.appendChild(
          svgEl('circle', { cx: pD.x, cy: pD.y, r: 5.5 * zInv, fill: '#1d4e6f', stroke: '#ffffff', 'stroke-width': 1.8 * zInv })
        );
        layer.appendChild(svgSubLabel(pD.x + 8 * zInv, pD.y + 13 * zInv, 'P', 'd', { fill: '#1d4e6f', 'font-size': 12.5 * zInv }));
      }
    }

    layer.appendChild(
      svgEl('circle', {
        cx: pL.x,
        cy: pL.y,
        r: 6.5 * zInv,
        fill: '#1c1b19',
        stroke: '#ffffff',
        'stroke-width': 2 * zInv,
        style: 'cursor:grab',
        'data-auto-handle': 'pl',
      })
    );
    layer.appendChild(svgSubLabel(pL.x + 10 * zInv, pL.y - 9 * zInv, 'P', 'L', { fill: '#1c1b19', 'font-size': 12.5 * zInv }));
  }

  function drawItemTag(layer, x, y, text, color, scale = 1) {
    const lbl = svgEl('text', {
      x,
      y,
      fill: color,
      'font-size': 11 * scale,
      'font-weight': 600,
      'font-family': 'IBM Plex Sans, sans-serif',
      style: 'paint-order: stroke; stroke: #ffffff; stroke-width: 3px; stroke-linejoin: round;',
    });
    lbl.textContent = text;
    layer.appendChild(lbl);
  }

  function drawRulerGeometry(layer, fromG, toG, isPreview, color = '#b04626', isHighlighted = false, labelName = '') {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);
    const p1 = gToSvg(fromG.re, fromG.im);
    const p2 = gToSvg(toG.re, toG.im);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    const ux = dx / len;
    const uy = dy / len;
    const crossOriginDist = Math.abs(p1.x * uy - p1.y * ux);
    const passesOrigin = crossOriginDist < 4;
    const sw = (isHighlighted ? 2.8 : isPreview ? 1.3 : 1.75) * zInv;

    if (passesOrigin) {
      const pRef = Math.hypot(p2.x, p2.y) >= Math.hypot(p1.x, p1.y) ? p2 : p1;
      const rLen = Math.hypot(pRef.x, pRef.y);
      const rx = rLen > 1 ? pRef.x / rLen : ux;
      const ry = rLen > 1 ? pRef.y / rLen : uy;

      const fwdEnd = { x: rx * (CHART_R + 31), y: ry * (CHART_R + 31) };
      layer.appendChild(
        svgEl('line', {
          x1: 0,
          y1: 0,
          x2: fwdEnd.x,
          y2: fwdEnd.y,
          stroke: color,
          'stroke-opacity': isPreview ? 0.65 : 1,
          'stroke-width': sw,
          'stroke-dasharray': isPreview ? '4 3' : 'none',
        })
      );
      layer.appendChild(svgEl('circle', { cx: fwdEnd.x, cy: fwdEnd.y, r: (isHighlighted ? 4 : 3) * zInv, fill: color }));

      // Draw crisp angle arc from +Re axis (0 deg) to ray angle at radius 28*zInv
      const rayMathRad = Math.atan2(-ry, rx);
      const deg = (rayMathRad * 180) / Math.PI;
      if (Math.abs(rayMathRad) > 0.03) {
        const arcR = 28 * zInv;
        const arcD = describeArcPath(0, 0, arcR, 0, rayMathRad, rayMathRad < 0);
        if (arcD) {
          layer.appendChild(
            svgEl('path', {
              d: arcD,
              fill: 'none',
              stroke: color,
              'stroke-opacity': isPreview ? 0.55 : 0.85,
              'stroke-width': 1.25 * zInv,
            })
          );
          const midRad = rayMathRad / 2;
          const ax = Math.cos(midRad) * (arcR + 14 * zInv);
          const ay = -Math.sin(midRad) * (arcR + 14 * zInv) + 3 * zInv;
          drawItemTag(layer, ax, ay, `${deg.toFixed(1)}°`, color, zInv * 0.85);
        }
      }

      if (labelName && !isPreview) {
        drawItemTag(layer, rx * (CHART_R + 40), ry * (CHART_R + 40) + 3 * zInv, labelName, color, zInv * 0.9);
      }

      const oppEnd = { x: -rx * (CHART_R + 10), y: -ry * (CHART_R + 10) };
      layer.appendChild(
        svgEl('line', {
          x1: 0,
          y1: 0,
          x2: oppEnd.x,
          y2: oppEnd.y,
          stroke: color,
          'stroke-opacity': isPreview ? 0.35 : 0.6,
          'stroke-width': (isHighlighted ? 2.0 : 1.2) * zInv,
          'stroke-dasharray': '4 3',
        })
      );
    } else {
      layer.appendChild(
        svgEl('line', {
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          stroke: color,
          'stroke-opacity': isPreview ? 0.65 : 1,
          'stroke-width': sw,
          'stroke-dasharray': isPreview ? '4 3' : 'none',
        })
      );
      if (labelName && !isPreview) {
        drawItemTag(layer, (p1.x + p2.x) / 2 + 6 * zInv, (p1.y + p2.y) / 2 - 6 * zInv, labelName, color, zInv * 0.9);
      }
    }

    if (isPreview) {
      layer.appendChild(svgEl('circle', { cx: p1.x, cy: p1.y, r: 3.5 * zInv, fill: color }));
    }
  }

  function drawArcMeasurement(layer, startG, endG, direction, color, isPreview, isHighlighted, labelName) {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);
    const radius = cAbs(startG);
    if (radius < 1e-4) return;
    const isClockwise = direction !== 'ccw';
    const startRad = cArgRad(startG);
    const endRad = cArgRad(endG);
    const { cw, ccw } = computeSweepDeltaWTG(startG, endG);
    const deltaWtg = isClockwise ? cw : ccw;
    const sw = (isHighlighted ? 3.2 : isPreview ? 1.8 : 2.3) * zInv;

    const arcChart = describeArcPath(0, 0, radius * CHART_R, startRad, endRad, isClockwise);
    if (arcChart) {
      layer.appendChild(
        svgEl('path', {
          d: arcChart,
          fill: 'none',
          stroke: color,
          'stroke-opacity': isPreview ? 0.7 : 1,
          'stroke-width': sw,
          'stroke-dasharray': isPreview ? '4 3' : 'none',
        })
      );
    }

    // Outer arc along d/lambda perimeter ring so the swept delta is visually clear
    const arcOuter = describeArcPath(0, 0, CHART_R + 31, startRad, endRad, isClockwise);
    if (arcOuter) {
      layer.appendChild(
        svgEl('path', {
          d: arcOuter,
          fill: 'none',
          stroke: color,
          'stroke-opacity': isPreview ? 0.45 : 0.75,
          'stroke-width': 2.2 * zInv,
        })
      );
    }

    const pEnd = gToSvg(radius * Math.cos(endRad), radius * Math.sin(endRad));
    layer.appendChild(
      svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 4 * zInv, fill: color, stroke: '#ffffff', 'stroke-width': 1.3 * zInv })
    );

    const sweepAngle = deltaWtg * 4 * Math.PI;
    const midRad = isClockwise ? startRad - sweepAngle / 2 : startRad + sweepAngle / 2;
    const tagR = Math.max(24, radius * CHART_R + 12 * zInv);
    const tx = Math.cos(midRad) * tagR;
    const ty = -Math.sin(midRad) * tagR;
    const tagTxt = labelName ? `${labelName} (${deltaWtg.toFixed(3)}λ)` : `${deltaWtg.toFixed(3)}λ`;
    drawItemTag(layer, tx, ty, tagTxt, color, zInv * 0.9);
  }

  function drawScaleCaliper(layer, mag, color, isPreview, isHighlighted, labelName) {
    const scaleY1 = CHART_R + 62;
    const scaleY2 = CHART_R + 104;
    const xLeft = -mag * CHART_R;
    const xRight = mag * CHART_R;
    const sw = isHighlighted ? 2.2 : isPreview ? 1.2 : 1.5;

    // Left vertical drop line across |Gamma| and |Gamma|^2
    layer.appendChild(
      svgEl('line', {
        x1: xLeft,
        y1: scaleY1 - 12,
        x2: xLeft,
        y2: scaleY2 + 16,
        stroke: color,
        'stroke-opacity': isPreview ? 0.7 : 0.95,
        'stroke-width': sw,
        'stroke-dasharray': isPreview ? '3 2' : 'none',
      })
    );
    // Horizontal caliper bar [0 -> -mag] on Scale 1
    layer.appendChild(
      svgEl('line', {
        x1: 0,
        y1: scaleY1,
        x2: xLeft,
        y2: scaleY1,
        stroke: color,
        'stroke-width': sw + 0.6,
      })
    );

    // Right vertical drop line across ROS and 1 - |Gamma|^2
    layer.appendChild(
      svgEl('line', {
        x1: xRight,
        y1: scaleY1 - 12,
        x2: xRight,
        y2: scaleY2 + 16,
        stroke: color,
        'stroke-opacity': isPreview ? 0.7 : 0.95,
        'stroke-width': sw,
        'stroke-dasharray': isPreview ? '3 2' : 'none',
      })
    );
    layer.appendChild(
      svgEl('line', {
        x1: 0,
        y1: scaleY1,
        x2: xRight,
        y2: scaleY1,
        stroke: color,
        'stroke-width': sw + 0.6,
      })
    );

    if (labelName && !isPreview) {
      drawItemTag(layer, xLeft - 4, scaleY2 + 25, labelName, color, 0.85);
    }
  }

  function resolveCompanionForAttenuation(at, lp) {
    let startG = at.companionStartG || null;
    let direction = at.companionDir || lp.direction;
    let deltaWtg = at.companionDeltaWtg || 0;
    let impliedFromAtten = Boolean(at.companionImplied);

    if (!startG) {
      for (let i = state.arcs.length - 1; i >= 0; i -= 1) {
        const arc = state.arcs[i];
        if (Math.hypot(arc.endG.re - at.fromG.re, arc.endG.im - at.fromG.im) < 0.045) {
          startG = arc.startG;
          direction = arc.direction === 'ccw' ? 'load' : 'generator';
          const { cw, ccw } = computeSweepDeltaWTG(startG, at.fromG);
          deltaWtg = direction === 'load' ? ccw : cw;
          impliedFromAtten = false;
          break;
        }
      }
    }

    if (!startG) {
      const rFrom = cAbs(at.fromG);
      for (let i = state.points.length - 1; i >= 0; i -= 1) {
        const pt = state.points[i].g;
        const dr = Math.abs(cAbs(pt) - rFrom);
        const dist = Math.hypot(pt.re - at.fromG.re, pt.im - at.fromG.im);
        if (dr < 0.035 && dist > 0.045) {
          startG = pt;
          direction = lp.direction;
          const { cw, ccw } = computeSweepDeltaWTG(startG, at.fromG);
          deltaWtg = direction === 'load' ? ccw : cw;
          impliedFromAtten = false;
          break;
        }
      }
    }

    if (!startG) {
      const alphaNp = dbPerKmToNpPerKm(lp.alphaDbPerKm);
      if (alphaNp > 1e-6 && at.factor > 0.02 && at.factor < 0.998) {
        const dKm = -Math.log(at.factor) / (2 * alphaNp);
        deltaWtg = (dKm * 1000) / Math.max(0.001, lp.lambdaMeters);
        const oppDir = lp.direction === 'load' ? 'generator' : 'load';
        startG = rotateGamma(at.fromG, deltaWtg, oppDir);
        direction = lp.direction;
        impliedFromAtten = true;
      }
    }

    if (!startG || deltaWtg < 1e-4) return null;
    return { startG, direction, deltaWtg, impliedFromAtten };
  }

  function sampleEquivalentSpiralToPoint(startG, endFactor, deltaWtg, direction, steps = 84) {
    const startRad = cArgRad(startG);
    const r0 = cAbs(startG);
    const sign = direction === 'load' ? 1 : -1;
    const totalAngle = sign * 4 * Math.PI * deltaWtg;
    const clampedFactor = Math.max(0.01, Math.min(1, endFactor));
    const pts = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const rad = startRad + totalAngle * t;
      const r = r0 * Math.pow(clampedFactor, t);
      pts.push({ re: r * Math.cos(rad), im: r * Math.sin(rad) });
    }
    return pts;
  }

  function drawSpiralGeometry(layer, sp, isPreview, isHighlighted = false) {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);
    const isClockwise = sp.direction !== 'load';
    const pts = sampleLossySpiral(
      sp.startG,
      sp.dOverLambda,
      sp.alphaDbPerKm,
      sp.lambdaMeters,
      sp.direction,
      84
    );
    if (pts.length < 2) return;
    const endG = pts[pts.length - 1];
    const startRad = cArgRad(sp.startG);
    const endRad = cArgRad(endG);

    const d = pts
      .map((pt, i) => {
        const s = gToSvg(pt.re, pt.im);
        return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
      })
      .join(' ');
    const color = sp.color || '#1d4e6f';
    layer.appendChild(
      svgEl('path', {
        d,
        fill: 'none',
        stroke: color,
        'stroke-opacity': isPreview ? 0.72 : 1,
        'stroke-width': (isHighlighted ? 3.1 : isPreview ? 1.8 : 2.3) * zInv,
        'stroke-dasharray': isPreview ? '4 3' : 'none',
      })
    );

    // Outer perimeter ring highlight matching the swept d/lambda
    const arcOuter = describeArcPath(0, 0, CHART_R + 31, startRad, endRad, isClockwise);
    if (arcOuter) {
      layer.appendChild(
        svgEl('path', {
          d: arcOuter,
          fill: 'none',
          stroke: color,
          'stroke-opacity': isPreview ? 0.45 : 0.75,
          'stroke-width': 2.2 * zInv,
        })
      );
    }

    const pEnd = gToSvg(endG.re, endG.im);
    layer.appendChild(
      svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 4 * zInv, fill: color, stroke: '#ffffff', 'stroke-width': 1.3 * zInv })
    );

    const mid = pts[Math.floor(pts.length / 2)];
    const ms = gToSvg(mid.re, mid.im);
    const tagTxt = !isPreview && sp.name ? `${sp.name} (${sp.dOverLambda.toFixed(3)}λ)` : `${sp.dOverLambda.toFixed(3)}λ`;
    drawItemTag(layer, ms.x + 8 * zInv, ms.y - 8 * zInv, tagTxt, color, zInv * 0.9);

    // Companion comparison: 2-step method (constant-|Gamma| circle + radial attenuation)
    if (state.compareLossyMethods) {
      const res = rotateGammaLossy(sp.startG, sp.dOverLambda, sp.alphaDbPerKm, sp.lambdaMeters, sp.direction);
      const r0 = cAbs(sp.startG);
      const compColor = '#b04626';
      const arcConst = describeArcPath(0, 0, r0 * CHART_R, startRad, endRad, isClockwise);
      if (arcConst) {
        layer.appendChild(
          svgEl('path', {
            d: arcConst,
            fill: 'none',
            stroke: compColor,
            'stroke-opacity': isPreview ? 0.55 : 0.72,
            'stroke-width': 1.45 * zInv,
            'stroke-dasharray': '5 3',
          })
        );
      }
      const pLossless = gToSvg(res.losslessGamma.re, res.losslessGamma.im);
      layer.appendChild(
        svgEl('line', {
          x1: pLossless.x,
          y1: pLossless.y,
          x2: pEnd.x,
          y2: pEnd.y,
          stroke: compColor,
          'stroke-opacity': isPreview ? 0.65 : 0.85,
          'stroke-width': 1.55 * zInv,
          'stroke-dasharray': '4 3',
        })
      );
      layer.appendChild(
        svgEl('circle', {
          cx: pLossless.x,
          cy: pLossless.y,
          r: 3.5 * zInv,
          fill: '#faf8f3',
          stroke: compColor,
          'stroke-width': 1.5 * zInv,
        })
      );
      drawItemTag(
        layer,
        (pLossless.x + pEnd.x) / 2 + 6 * zInv,
        (pLossless.y + pEnd.y) / 2 + 11 * zInv,
        `2 passi (×${res.reflFactor.toFixed(3)})`,
        compColor,
        zInv * 0.82
      );
    }
  }

  function drawAttenuationGeometry(layer, at, lp, isPreview, isHighlighted = false) {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);
    const color = at.color || '#2d6a4f';
    const p1 = gToSvg(at.fromG.re, at.fromG.im);
    const p2 = gToSvg(at.toG.re, at.toG.im);
    const newMag = cAbs(at.toG);

    // Intuitive arriving constant-|Gamma| target circle around O(0,0)
    if (newMag > 0.005) {
      layer.appendChild(
        svgEl('circle', {
          cx: 0,
          cy: 0,
          r: newMag * CHART_R,
          fill: 'none',
          stroke: color,
          'stroke-opacity': isPreview ? 0.78 : isHighlighted ? 0.75 : 0.36,
          'stroke-width': (isPreview ? 1.45 : isHighlighted ? 1.7 : 1.1) * zInv,
          'stroke-dasharray': '4 3',
        })
      );
    }

    if (isPreview) {
      layer.appendChild(
        svgEl('line', {
          x1: p1.x,
          y1: p1.y,
          x2: 0,
          y2: 0,
          stroke: 'rgba(45, 106, 79, 0.3)',
          'stroke-width': 1 * zInv,
          'stroke-dasharray': '3 3',
        })
      );
    }

    // Drop a caliper preview onto the bottom |Gamma| / ROS / |Gamma|^2 scales during drag or hover
    if (isPreview || isHighlighted) {
      drawScaleCaliper(layer, newMag, color, true, false, '');
    }

    layer.appendChild(
      svgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke: color,
        'stroke-opacity': isPreview ? 0.85 : 1,
        'stroke-width': (isHighlighted ? 3.0 : isPreview ? 1.9 : 2.1) * zInv,
        'stroke-dasharray': isPreview ? '4 2' : 'none',
        'marker-end': 'url(#lab-arrow-sage)',
      })
    );
    layer.appendChild(
      svgEl('circle', {
        cx: p2.x,
        cy: p2.y,
        r: 4.2 * zInv,
        fill: color,
        stroke: '#ffffff',
        'stroke-width': 1.2 * zInv,
      })
    );

    const tagTxt = isPreview
      ? `|Γ| = ${newMag.toFixed(3)} (×${at.factor.toFixed(3)})`
      : `${at.name} (|Γ|=${newMag.toFixed(3)})`;
    drawItemTag(layer, (p1.x + p2.x) / 2 + 8 * zInv, (p1.y + p2.y) / 2 - 8 * zInv, tagTxt, color, zInv * 0.88);

    // Companion comparison: continuous spiral leading from start point directly to at.toG
    if (state.compareLossyMethods) {
      const comp = resolveCompanionForAttenuation(at, lp);
      if (comp) {
        const spColor = '#1d4e6f';
        const spPts = sampleEquivalentSpiralToPoint(comp.startG, at.factor, comp.deltaWtg, comp.direction, 84);
        if (spPts.length >= 2) {
          const d = spPts
            .map((pt, i) => {
              const s = gToSvg(pt.re, pt.im);
              return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
            })
            .join(' ');
          layer.appendChild(
            svgEl('path', {
              d,
              fill: 'none',
              stroke: spColor,
              'stroke-opacity': isPreview ? 0.72 : 0.82,
              'stroke-width': 1.65 * zInv,
              'stroke-dasharray': '5 3',
            })
          );
          if (comp.impliedFromAtten) {
            const r0 = cAbs(comp.startG);
            const arcRef = describeArcPath(
              0,
              0,
              r0 * CHART_R,
              cArgRad(comp.startG),
              cArgRad(at.fromG),
              comp.direction !== 'load'
            );
            if (arcRef) {
              layer.appendChild(
                svgEl('path', {
                  d: arcRef,
                  fill: 'none',
                  stroke: spColor,
                  'stroke-opacity': 0.35,
                  'stroke-width': 1.1 * zInv,
                  'stroke-dasharray': '2 3',
                })
              );
            }
            const p0 = gToSvg(comp.startG.re, comp.startG.im);
            layer.appendChild(
              svgEl('circle', {
                cx: p0.x,
                cy: p0.y,
                r: 3.3 * zInv,
                fill: '#faf8f3',
                stroke: spColor,
                'stroke-width': 1.4 * zInv,
              })
            );
          }
          const spMid = spPts[Math.floor(spPts.length * 0.45)];
          const ms = gToSvg(spMid.re, spMid.im);
          drawItemTag(
            layer,
            ms.x - 10 * zInv,
            ms.y + 12 * zInv,
            `Spirale (${comp.deltaWtg.toFixed(3)}λ)`,
            spColor,
            zInv * 0.82
          );
        }
      }
    }
  }

  function renderManualConstructions(layer) {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);

    for (const cItem of state.circles) {
      const isHi = state.hoveredItemId === cItem.id;
      const cSvg = gToSvg(cItem.center.re, cItem.center.im);
      const rPx = cItem.radius * CHART_R;
      layer.appendChild(
        svgEl('circle', {
          cx: cSvg.x,
          cy: cSvg.y,
          r: rPx,
          fill: 'none',
          stroke: cItem.color,
          'stroke-width': (isHi ? 2.8 : 1.7) * zInv,
          'stroke-dasharray': isHi ? 'none' : '6 3',
        })
      );
      layer.appendChild(svgEl('circle', { cx: cSvg.x, cy: cSvg.y, r: 2.5 * zInv, fill: cItem.color }));
      drawItemTag(
        layer,
        cSvg.x + rPx * Math.cos(Math.PI / 4) + 4 * zInv,
        cSvg.y - rPx * Math.sin(Math.PI / 4) - 4 * zInv,
        cItem.name,
        cItem.color,
        zInv * 0.9
      );
    }

    for (const rItem of state.rays) {
      const isHi = state.hoveredItemId === rItem.id;
      drawRulerGeometry(layer, rItem.from, rItem.to, false, rItem.color, isHi, rItem.name);
    }

    for (const arcItem of state.arcs) {
      const isHi = state.hoveredItemId === arcItem.id;
      drawArcMeasurement(layer, arcItem.startG, arcItem.endG, arcItem.direction || 'cw', arcItem.color, false, isHi, arcItem.name);
    }

    for (const sm of state.scaleMarks) {
      const isHi = state.hoveredItemId === sm.id;
      drawScaleCaliper(layer, sm.mag, sm.color, false, isHi, sm.name);
    }

    for (const sp of state.spirals) {
      const isHi = state.hoveredItemId === sp.id;
      drawSpiralGeometry(layer, sp, false, isHi);
    }

    const lp = getActiveLossyParams();
    for (const at of state.attenuations) {
      const isHi = state.hoveredItemId === at.id;
      drawAttenuationGeometry(layer, at, lp, false, isHi);
    }

    // Live previews
    if (state.tool === 'compass' && state.draftCompassCenter && state.pointerG) {
      const targetG = state.snapTarget ? state.snapTarget.g : state.pointerG;
      const cSvg = gToSvg(state.draftCompassCenter.re, state.draftCompassCenter.im);
      const rPx =
        Math.hypot(targetG.re - state.draftCompassCenter.re, targetG.im - state.draftCompassCenter.im) *
        CHART_R;
      layer.appendChild(
        svgEl('circle', {
          cx: cSvg.x,
          cy: cSvg.y,
          r: rPx,
          fill: 'none',
          stroke: 'rgba(29, 78, 111, 0.55)',
          'stroke-width': 1.3 * zInv,
          'stroke-dasharray': '3 3',
        })
      );
    }

    if (state.tool === 'ruler' && state.draftRulerStart && state.pointerG) {
      const targetG = state.snapTarget ? state.snapTarget.g : state.pointerG;
      drawRulerGeometry(layer, state.draftRulerStart, targetG, true, '#b04626', false, '');
    }

    if (state.tool === 'arc' && state.draftArcStart && state.pointerG) {
      const targetG = state.snapTarget ? state.snapTarget.g : state.pointerG;
      drawArcMeasurement(layer, state.draftArcStart, targetG, state.arcDirection, '#7c3aed', true, false, '');
    }

    if (state.tool === 'scale') {
      const hoverMag = getScaleHoverMag();
      if (hoverMag !== null) {
        drawScaleCaliper(layer, hoverMag, '#1d4e6f', true, false, '');
      }
    }

    if (state.tool === 'spiral' && state.draftSpiralStart && state.pointerG) {
      const targetG = state.snapTarget ? state.snapTarget.g : state.pointerG;
      const d = computeSpiralSweepDistance(state.draftSpiralStart, targetG, lp.direction);
      drawSpiralGeometry(
        layer,
        {
          startG: state.draftSpiralStart,
          dOverLambda: d,
          alphaDbPerKm: lp.alphaDbPerKm,
          lambdaMeters: lp.lambdaMeters,
          direction: lp.direction,
          color: '#1d4e6f',
        },
        true
      );
    }

    if (state.tool === 'attenuate' && state.draftAttenStart && state.pointerG) {
      const targetG = state.snapTarget ? state.snapTarget.g : state.pointerG;
      const target = computeRadialAttenTarget(state.draftAttenStart, targetG);
      drawAttenuationGeometry(
        layer,
        {
          fromG: state.draftAttenStart,
          toG: target.g,
          factor: target.factor,
          color: '#2d6a4f',
        },
        lp,
        true
      );
    }

    if (state.snapTarget) {
      const sp = gToSvg(state.snapTarget.g.re, state.snapTarget.g.im);
      layer.appendChild(
        svgEl('circle', {
          cx: sp.x,
          cy: sp.y,
          r: 7.5 * zInv,
          fill: 'rgba(45, 106, 79, 0.14)',
          stroke: '#2d6a4f',
          'stroke-width': 1.5 * zInv,
        })
      );
    }

    for (const pt of state.points) {
      const isHi = state.hoveredItemId === pt.id;
      const s = gToSvg(pt.g.re, pt.g.im);
      if (isHi) {
        layer.appendChild(
          svgEl('circle', {
            cx: s.x,
            cy: s.y,
            r: 9.5 * zInv,
            fill: 'none',
            stroke: pt.color,
            'stroke-width': 1.6 * zInv,
          })
        );
      }
      layer.appendChild(
        svgEl('circle', {
          cx: s.x,
          cy: s.y,
          r: (isHi ? 6.5 : 5.2) * zInv,
          fill: pt.color,
          stroke: '#ffffff',
          'stroke-width': 1.8 * zInv,
        })
      );
      drawItemTag(layer, s.x + 8 * zInv, s.y - 8 * zInv, pt.name, pt.color, zInv);
    }
  }

  function renderChallengeExactOverlay(layer, prob) {
    const zInv = 1 / Math.pow(Math.max(1, state.zoom), 0.6);
    const zL = { re: prob.ZL.re / prob.Zc, im: prob.ZL.im / prob.Zc };
    const gammaL = zToGamma(zL);
    const rho = cAbs(gammaL);
    const pL = gToSvg(gammaL.re, gammaL.im);

    layer.appendChild(
      svgEl('circle', {
        cx: 0,
        cy: 0,
        r: rho * CHART_R,
        fill: 'none',
        stroke: '#2d6a4f',
        'stroke-width': 1.5 * zInv,
        'stroke-dasharray': '4 3',
      })
    );
    layer.appendChild(
      svgEl('circle', { cx: pL.x, cy: pL.y, r: 5.8 * zInv, fill: 'none', stroke: '#2d6a4f', 'stroke-width': 2 * zInv })
    );

    const ch = prob.challenge;
    let targetG = gammaL;
    let base = 'P';
    let sub = 'L';

    if (ch.targetType === 'moved-point') {
      targetG = rotateGamma(gammaL, ch.dOverLambda, ch.direction);
      base = 'P';
      sub = 'd';
    } else if (ch.targetType === 'admittance-point') {
      targetG = { re: -gammaL.re, im: -gammaL.im };
      base = 'y';
      sub = 'L';
      const pT = gToSvg(targetG.re, targetG.im);
      layer.appendChild(
        svgEl('line', { x1: pL.x, y1: pL.y, x2: pT.x, y2: pT.y, stroke: '#2d6a4f', 'stroke-width': 1.5 * zInv })
      );
    } else if (ch.targetType === 'transmission-point') {
      const pC = gToSvg(-1, 0);
      layer.appendChild(
        svgEl('line', { x1: pC.x, y1: pC.y, x2: pL.x, y2: pL.y, stroke: '#2d6a4f', 'stroke-width': 1.8 * zInv })
      );
    } else if (ch.targetType === 'lossy-point') {
      const lossyRes = rotateGammaLossy(
        gammaL,
        ch.dOverLambda,
        ch.alphaDbPerKm,
        ch.lambdaMeters,
        ch.direction
      );
      targetG = lossyRes.gamma;
      base = 'P';
      sub = 'd';

      const pts = sampleLossySpiral(
        gammaL,
        ch.dOverLambda,
        ch.alphaDbPerKm,
        ch.lambdaMeters,
        ch.direction,
        96
      );
      const spD = pts
        .map((pt, i) => {
          const s = gToSvg(pt.re, pt.im);
          return `${i === 0 ? 'M' : 'L'}${s.x.toFixed(2)},${s.y.toFixed(2)}`;
        })
        .join(' ');
      layer.appendChild(svgEl('path', { d: spD, fill: 'none', stroke: '#2d6a4f', 'stroke-width': 1.9 * zInv }));

      const pD0 = gToSvg(lossyRes.losslessGamma.re, lossyRes.losslessGamma.im);
      const pD = gToSvg(lossyRes.gamma.re, lossyRes.gamma.im);
      layer.appendChild(
        svgEl('circle', { cx: pD0.x, cy: pD0.y, r: 4 * zInv, fill: '#ffffff', stroke: '#2d6a4f', 'stroke-width': 1.5 * zInv })
      );
      layer.appendChild(
        svgEl('line', {
          x1: pD0.x,
          y1: pD0.y,
          x2: pD.x,
          y2: pD.y,
          stroke: '#2d6a4f',
          'stroke-width': 1.5 * zInv,
          'stroke-dasharray': '3 2',
        })
      );
    }

    const pTarget = gToSvg(targetG.re, targetG.im);
    layer.appendChild(
      svgEl('circle', {
        cx: pTarget.x,
        cy: pTarget.y,
        r: 7 * zInv,
        fill: 'rgba(45,106,79,0.2)',
        stroke: '#2d6a4f',
        'stroke-width': 2 * zInv,
      })
    );
    layer.appendChild(svgSubLabel(pTarget.x + 9 * zInv, pTarget.y + 12 * zInv, base, sub, { fill: '#2d6a4f', 'font-size': 12.5 * zInv }));
  }

  function renderLoupe() {
    if (state.mode === 'auto' || !state.pointerG) {
      loupeBox.classList.remove('is-visible');
      return;
    }
    loupeBox.classList.add('is-visible');
    const g = state.snapTarget ? state.snapTarget.g : state.pointerG;
    const lp = getActiveLossyParams();

    let focusG = g;
    let readoutHtml = '';

    if (state.tool === 'scale') {
      const hoverMag = getScaleHoverMag();
      const m = hoverMag !== null ? hoverMag : Math.min(1, cAbs(g));
      const m2 = m * m;
      const tr = 1 - m2;
      const ros = vswrFromMag(m);
      readoutHtml =
        `${tex(`|\\Gamma| = ${fmtNum(m, 3)},\\; \\text{ROS} = ${fmtNum(ros, 2)}`)}<br>` +
        `${tex(`|\\Gamma|^2 = ${fmtNum(m2, 3)},\\; 1 - |\\Gamma|^2 = ${fmtNum(tr, 3)}`)}`;
    } else if (state.tool === 'arc' && state.draftArcStart) {
      const { cw, ccw } = computeSweepDeltaWTG(state.draftArcStart, g);
      if (state.arcDirection === 'ccw') {
        const degCcw = ccw * 720;
        readoutHtml =
          `${tex(`\\Delta(d/\\lambda)_{\\text{antiorario}} = ${fmtNum(ccw, 3)}\\lambda\\; (${fmtNum(degCcw, 1)}^\\circ)`)}<br>` +
          `${tex(`\\Delta(d/\\lambda)_{\\text{orario}} = ${fmtNum(cw, 3)}\\lambda`)}`;
      } else {
        const degCw = cw * 720;
        readoutHtml =
          `${tex(`\\Delta(d/\\lambda)_{\\text{orario}} = ${fmtNum(cw, 3)}\\lambda\\; (${fmtNum(degCw, 1)}^\\circ)`)}<br>` +
          `${tex(`\\Delta(d/\\lambda)_{\\text{antiorario}} = ${fmtNum(ccw, 3)}\\lambda`)}`;
      }
    } else if (state.tool === 'spiral' && state.draftSpiralStart) {
      const d = computeSpiralSweepDistance(state.draftSpiralStart, g, lp.direction);
      const res = rotateGammaLossy(state.draftSpiralStart, d, lp.alphaDbPerKm, lp.lambdaMeters, lp.direction);
      focusG = res.gamma;
      const zS = gammaToZ(res.gamma);
      const dirSub = lp.direction === 'load' ? '\\text{antiorario}' : '\\text{orario}';
      readoutHtml =
        `${tex(`\\Delta(d/\\lambda)_{${dirSub}} = ${fmtNum(d, 3)}\\lambda\\; (${fmtNum(res.dKm, 3)}\\text{ km})`)}<br>` +
        `${tex(`|\\Gamma| = ${fmtNum(cAbs(res.gamma), 3)}\\; (\\times ${fmtNum(res.reflFactor, 3)}),\\; z = ${fmtComplexTex(zS, 2)}`)}`;
    } else if (state.tool === 'attenuate' && state.draftAttenStart) {
      const target = computeRadialAttenTarget(state.draftAttenStart, g);
      focusG = target.g;
      const oldMag = cAbs(state.draftAttenStart);
      const newMag = cAbs(target.g);
      const k = target.factor;
      const zAtt = gammaToZ(target.g);
      readoutHtml =
        `${tex(`|\\Gamma|: ${fmtNum(oldMag, 3)} \\to ${fmtNum(newMag, 3)}\\; (\\text{ROS} = ${fmtNum(vswrFromMag(newMag), 2)})`)}<br>` +
        `${tex(`e^{-2\\alpha d} = ${fmtNum(k, 3)},\\; z = ${fmtComplexTex(zAtt, 2)}`)}`;
    } else if (state.tool === 'compass' && state.draftCompassCenter) {
      const rComp = Math.hypot(g.re - state.draftCompassCenter.re, g.im - state.draftCompassCenter.im);
      readoutHtml = `${tex(`|\\Gamma| = ${fmtNum(rComp, 3)}`)}<br>${tex(`\\text{ROS} = ${fmtNum(vswrFromMag(rComp), 2)}`)}`;
    } else if (cAbs(g) <= 1.02) {
      const z = gammaToZ(g);
      const wtg = gammaToWTG(g);
      const deg = cArgDeg(g);
      readoutHtml = `${tex(`z = ${fmtComplexTex(z, 2)}`)}<br>${tex(`d/\\lambda = ${fmtNum(wtg, 3)}\\; (\\theta = ${fmtNum(deg, 1)}^\\circ)`)}`;
    } else {
      const wtg = gammaToWTG(g);
      const deg = cArgDeg(g);
      readoutHtml = `${tex(`d/\\lambda = ${fmtNum(wtg, 3)}`)}<br>${tex(`\\theta = ${fmtNum(deg, 1)}^\\circ`)}`;
    }

    const ptSvg = state.tool === 'scale' && state.pointerSvg && state.pointerSvg.y >= CHART_R + 40
      ? { x: Math.max(-CHART_R, Math.min(CHART_R, state.pointerSvg.x)), y: CHART_R + 83 }
      : gToSvg(focusG.re, focusG.im);
    const loupeVb = { x: ptSvg.x - 32, y: ptSvg.y - 32, w: 64, h: 64 };
    loupeSnapTag.textContent = state.snapTarget ? `Aggancio ${state.snapTarget.label}` : '';
    loupeSvg.setAttribute('viewBox', `${loupeVb.x.toFixed(1)} ${loupeVb.y.toFixed(1)} 64 64`);
    loupeSvg.innerHTML = '';
    loupeSvg.appendChild(
      buildSmithBackdrop('loupe', {
        zoom: Math.min(2.4, Math.max(1.8, state.zoom)),
        viewBox: loupeVb,
        highlightCurves: state.snapTarget?.highlight || null,
      })
    );
    loupeSvg.appendChild(
      svgEl('line', { x1: ptSvg.x - 10, y1: ptSvg.y, x2: ptSvg.x + 10, y2: ptSvg.y, stroke: '#b04626', 'stroke-width': 0.8 })
    );
    loupeSvg.appendChild(
      svgEl('line', { x1: ptSvg.x, y1: ptSvg.y - 10, x2: ptSvg.x, y2: ptSvg.y + 10, stroke: '#b04626', 'stroke-width': 0.8 })
    );
    loupeReadout.innerHTML = readoutHtml;
  }

  function renderSidebar() {
    if (state.mode === 'auto') {
      renderAutoSidebar();
    } else if (state.mode === 'manual') {
      renderManualSidebar();
    } else {
      renderChallengeSidebar();
    }
  }

  function getAutoTelemetryRows() {
    const zL = { re: state.ZL.re / state.Zc, im: state.ZL.im / state.Zc };
    const gammaL = zToGamma(zL);
    const rho = cAbs(gammaL);
    const thetaL = cArgDeg(gammaL);
    const yL = gammaToY(gammaL);
    const tL = gammaToT(gammaL);
    const ros = vswrFromMag(rho);
    const rl = returnLossDb(rho);
    const pRatio = powerTransferRatio(rho);
    const wtgL = gammaToWTG(gammaL);
    const wtlL = gammaToWTL(gammaL);

    let gammaFinal = rotateGamma(gammaL, state.dOverLambda, state.direction);
    let lossyInfo = null;
    if (state.lossy) {
      lossyInfo = rotateGammaLossy(
        gammaL,
        state.dOverLambda,
        state.alphaDbPerKm,
        state.lambdaMeters,
        state.direction
      );
      gammaFinal = lossyInfo.gamma;
    }

    const zIn = gammaToZ(gammaFinal);
    const ZIn = { re: zIn.re * state.Zc, im: zIn.im * state.Zc };

    const rows = [
      { label: 'Normalizzata $z_L = Z_L / Z_C$', val: tex(fmtComplexTex(zL, 3)) },
      { label: 'Ammettenza $y_L = 1 / z_L$', val: tex(fmtComplexTex(yL, 3)) },
      { label: 'Riflessione al carico $\\Gamma_L$', val: tex(`${fmtNum(rho, 3)}\\,\\angle\\,${fmtNum(thetaL, 1)}^\\circ`) },
      { label: 'Trasmissione $T_L = 1 + \\Gamma_L$', val: tex(`${fmtNum(cAbs(tL), 3)}\\,\\angle\\,${fmtNum(cArgDeg(tL), 1)}^\\circ`) },
      { label: 'Rapporto d’onda stazionaria $\\text{ROS}$', val: tex(fmtNum(ros, 2)) },
      { label: 'Attenuazione di riflessione', val: Number.isFinite(rl) ? tex(`${fmtNum(rl, 2)}\\text{ dB}`) : tex('\\infty') },
      { label: 'Frazione di potenza $1 - |\\Gamma_L|^2$', val: tex(`${fmtNum(pRatio * 100, 1)}\\%`) },
      { label: 'Scala allontanandosi / avvicinandosi alla superficie di riflessione', val: tex(`${fmtNum(wtgL, 3)}\\lambda \\; / \\; ${fmtNum(wtlL, 3)}\\lambda`) },
    ];

    if (lossyInfo) {
      const dRow =
        state.attenUnit === 'np_m'
          ? { label: 'Distanza fisica $d$', val: tex(`${fmtNum(lossyInfo.dKm * 1000, 2)}\\text{ m}`) }
          : { label: 'Distanza fisica $d$', val: tex(`${fmtNum(lossyInfo.dKm, 3)}\\text{ km}`) };
      const alphaRow =
        state.attenUnit === 'np_m'
          ? {
              label: 'Attenuazione equivalente $A$',
              val: tex(`${fmtNum(state.alphaDbPerKm, 2)}\\text{ dB/km}`),
            }
          : {
              label: 'Costante $\\alpha$',
              val: tex(`${fmtNum(lossyInfo.alphaNpPerKm, 3)}\\text{ Np/km}`),
            };
      rows.push(
        dRow,
        alphaRow,
        { label: 'Fattore d’onda $e^{-\\alpha d}$', val: tex(fmtNum(lossyInfo.waveFactor, 4)) },
        { label: 'Fattore su $\\Gamma$ ($e^{-2\\alpha d}$)', val: tex(fmtNum(lossyInfo.reflFactor, 4)) },
        { label: 'Modulo attenuato $|\\Gamma(d)|$', val: tex(fmtNum(cAbs(gammaFinal), 3)) }
      );
    }

    rows.push(
      { label: 'Impedenza normalizzata $z_{\\text{in}}(d)$', val: tex(fmtComplexTex(zIn, 3)) },
      { label: 'Impedenza di ingresso $Z_{\\text{in}}(d)$', val: tex(`${fmtComplexTex(ZIn, 1)}\\,\\Omega`) }
    );
    return rows;
  }

  function buildLossyAlphaFieldHtml(inputId, alphaDbPerKm, unit) {
    const isNpM = unit === 'np_m';
    const label = isNpM ? 'Costante $\\alpha$ (Np/m)' : 'Attenuazione $A$ (dB/km)';
    const step = isNpM ? '0.001' : '0.5';
    const val = isNpM
      ? parseFloat(dbPerKmToNpPerM(alphaDbPerKm).toFixed(6))
      : parseFloat(alphaDbPerKm.toFixed(4));
    return `
      <div class="field" style="grid-column: 1 / -1;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <label for="${inputId}">${label}</label>
          <span class="arc-dir-toggle" role="group" aria-label="Unità attenuazione">
            <button type="button" class="btn btn--sm ${!isNpM ? 'is-active' : ''}" data-atten-unit="db_km">dB/km</button>
            <button type="button" class="btn btn--sm ${isNpM ? 'is-active' : ''}" data-atten-unit="np_m">Np/m</button>
          </span>
        </div>
        <input id="${inputId}" type="number" step="${step}" min="0" value="${val}" />
      </div>
    `;
  }

  function formatAlphaConversionTex(alphaDbPerKm, unit) {
    if (unit === 'np_m') {
      return `A = 20\\log_{10}(e)\\cdot 1000\\,\\alpha = ${fmtNum(alphaDbPerKm, 2)}\\text{ dB/km}`;
    }
    const aKm = dbPerKmToNpPerKm(alphaDbPerKm);
    const aM = dbPerKmToNpPerM(alphaDbPerKm);
    return `\\alpha = \\frac{A}{20\\log_{10} e} = ${fmtNum(aKm, 3)}\\text{ Np/km}\\;(${fmtNum(aM, 6)}\\text{ Np/m})`;
  }

  function parseAlphaInputToDbPerKm(rawValue, unit) {
    const v = Math.max(0, parseFloat(rawValue) || 0);
    return unit === 'np_m' ? npPerMToDbPerKm(v) : v;
  }

  function renderAutoSidebar() {
    const rows = getAutoTelemetryRows();
    const maxDist = state.lossy ? 1.0 : 0.5;
    if (state.dOverLambda > maxDist) state.dOverLambda = maxDist;

    const lossyControlsHtml = state.lossy
      ? `
      <div class="input-grid" style="margin-top:0.7rem;">
        ${buildLossyAlphaFieldHtml('inp-alpha', state.alphaDbPerKm, state.attenUnit)}
        <div class="field" style="grid-column: 1 / -1;">
          <label for="inp-lambda">Lunghezza d’onda $\\lambda$ (m)</label>
          <input id="inp-lambda" type="number" step="any" min="0.001" value="${state.lambdaMeters}" />
        </div>
      </div>
      <div class="field" style="margin-top:0.6rem;">
        <label for="inp-lossy-view">Metodo grafico per le perdite</label>
        <select id="inp-lossy-view">
          <option value="both" ${state.lossyView === 'both' ? 'selected' : ''}>Entrambi i metodi a confronto</option>
          <option value="spiral" ${state.lossyView === 'spiral' ? 'selected' : ''}>Metodo della spirale</option>
          <option value="circle-atten" ${state.lossyView === 'circle-atten' ? 'selected' : ''}>Cerchio |Γ| costante e attenuazione</option>
        </select>
      </div>
      `
      : '';

    sidebar.innerHTML = `
      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Parametri della linea e del carico</h4>
        <div class="input-grid">
          <div class="field" style="grid-column: 1 / -1;">
            <label for="inp-zc">Impedenza caratteristica $Z_C$ ($\\Omega$)</label>
            <input id="inp-zc" type="number" step="1" min="1" value="${state.Zc}" />
          </div>
          <div class="field">
            <label for="inp-rl">Resistenza $R_L = \\text{Re}(Z_L)$ ($\\Omega$)</label>
            <input id="inp-rl" type="number" step="1" min="0" value="${Number(state.ZL.re.toFixed(2))}" />
          </div>
          <div class="field">
            <label for="inp-xl">Reattanza $X_L = \\text{Im}(Z_L)$ ($\\Omega$)</label>
            <input id="inp-xl" type="number" step="1" value="${Number(state.ZL.im.toFixed(2))}" />
          </div>
          <div class="field" style="grid-column: 1 / -1;">
            <label for="inp-dir">Verso dello spostamento</label>
            <select id="inp-dir">
              <option value="generator" ${state.direction === 'generator' ? 'selected' : ''}>Allontanandosi dalla superficie di riflessione (verso il generatore)</option>
              <option value="load" ${state.direction === 'load' ? 'selected' : ''}>Avvicinandosi alla superficie di riflessione (verso il carico)</option>
            </select>
          </div>
        </div>
        <div class="slider-row" style="margin-top:0.85rem;">
          <div class="slider-row__head">
            <label for="inp-dist">Lunghezza elettrica $d / \\lambda$</label>
            <span class="num" id="lab-dist-val">${tex(`${state.dOverLambda.toFixed(3)}\\,\\lambda`)}</span>
          </div>
          <input id="inp-dist" type="range" min="0" max="${maxDist}" step="0.005" value="${state.dOverLambda}" />
        </div>

        <div class="lossy-box">
          <label class="lossy-toggle">
            <input type="checkbox" id="inp-lossy" ${state.lossy ? 'checked' : ''} />
            <span>Linea con perdite</span>
          </label>
          ${lossyControlsHtml}
        </div>
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Letture analitiche</h4>
        <table class="telemetry-table">
          <tbody>
            ${rows.map((r) => `<tr><td>${r.label}</td><td>${r.val}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Costruzioni visibili</h4>
        <div class="check-list">
          <label><input type="checkbox" data-ov="vswrCircle" ${state.overlays.vswrCircle ? 'checked' : ''} /> Cerchio a $|\\Gamma|$ costante</label>
          <label><input type="checkbox" data-ov="admittance" ${state.overlays.admittance ? 'checked' : ''} /> Punto simmetrico $y_L$</label>
          <label><input type="checkbox" data-ov="gammaVec" ${state.overlays.gammaVec ? 'checked' : ''} /> Vettore $\\Gamma_L$</label>
          <label><input type="checkbox" data-ov="transmissionVec" ${state.overlays.transmissionVec ? 'checked' : ''} /> Vettore $T_L$</label>
          <label><input type="checkbox" data-ov="admittanceGrid" ${state.overlays.admittanceGrid ? 'checked' : ''} /> Griglia ammettenze</label>
        </div>
      </div>
    `;

    const inpZc = sidebar.querySelector('#inp-zc');
    const inpRl = sidebar.querySelector('#inp-rl');
    const inpXl = sidebar.querySelector('#inp-xl');
    const inpDir = sidebar.querySelector('#inp-dir');
    const inpDist = sidebar.querySelector('#inp-dist');
    const inpLossy = sidebar.querySelector('#inp-lossy');

    inpZc.addEventListener('change', () => {
      state.Zc = Math.max(1, parseFloat(inpZc.value) || 50);
      renderAll();
    });
    inpRl.addEventListener('input', () => {
      state.ZL.re = Math.max(0, parseFloat(inpRl.value) || 0);
      renderChart();
      updateAutoReadoutOnly();
    });
    inpXl.addEventListener('input', () => {
      state.ZL.im = parseFloat(inpXl.value) || 0;
      renderChart();
      updateAutoReadoutOnly();
    });
    inpDir.addEventListener('change', () => {
      state.direction = inpDir.value;
      renderAll();
    });
    inpDist.addEventListener('input', () => {
      state.dOverLambda = parseFloat(inpDist.value);
      sidebar.querySelector('#lab-dist-val').innerHTML = tex(`${state.dOverLambda.toFixed(3)}\\,\\lambda`);
      renderChart();
      updateAutoReadoutOnly();
    });
    inpLossy.addEventListener('change', () => {
      state.lossy = inpLossy.checked;
      renderAll();
    });

    if (state.lossy) {
      const inpAlpha = sidebar.querySelector('#inp-alpha');
      const inpLambda = sidebar.querySelector('#inp-lambda');
      const inpLossyView = sidebar.querySelector('#inp-lossy-view');

      sidebar.querySelectorAll('[data-atten-unit]').forEach((unitBtn) => {
        unitBtn.addEventListener('click', () => {
          const nextUnit = unitBtn.getAttribute('data-atten-unit');
          if (nextUnit && nextUnit !== state.attenUnit) {
            state.attenUnit = nextUnit;
            renderAutoSidebar();
          }
        });
      });

      inpAlpha.addEventListener('input', () => {
        state.alphaDbPerKm = parseAlphaInputToDbPerKm(inpAlpha.value, state.attenUnit);
        renderChart();
        updateAutoReadoutOnly();
      });
      inpLambda.addEventListener('input', () => {
        state.lambdaMeters = Math.max(0.001, parseFloat(inpLambda.value) || 1000);
        renderChart();
        updateAutoReadoutOnly();
      });
      inpLossyView.addEventListener('change', () => {
        state.lossyView = inpLossyView.value;
        renderChart();
      });
    }

    sidebar.querySelectorAll('[data-ov]').forEach((cb) => {
      cb.addEventListener('change', () => {
        state.overlays[cb.getAttribute('data-ov')] = cb.checked;
        renderChart();
      });
    });

    renderMathIn(sidebar);
  }

  function updateAutoReadoutOnly() {
    const table = sidebar.querySelector('.telemetry-table tbody');
    if (!table) return;
    const rows = getAutoTelemetryRows();
    const cells = table.querySelectorAll('tr td:last-child');
    cells.forEach((td, i) => {
      if (rows[i] !== undefined) td.innerHTML = rows[i].val;
    });
  }

  function buildEditableItemRow(item, swatchKind, valueHtml) {
    const isEditing = state.editingItemId === item.id;
    const swatchClass =
      swatchKind === 'line'
        ? 'item-swatch item-swatch--line'
        : 'item-swatch item-swatch--circle';

    const nameCell = isEditing
      ? `<input class="item-name-input" type="text" data-rename-input="${item.id}" value="${escapeHtml(item.name)}" />`
      : `<button type="button" class="item-name-btn" data-rename-btn="${item.id}" title="Clicca per rinominare">
           <span>${escapeHtml(item.name)}</span>
           <span class="item-name-edit-hint" aria-hidden="true">✎</span>
         </button>`;

    return `
      <tr class="telemetry-row-item" data-hover-id="${item.id}">
        <td>
          <div class="item-cell-name">
            <span class="${swatchClass}" style="background:${item.color};"></span>
            ${nameCell}
          </div>
        </td>
        <td class="telemetry-cell-val">${valueHtml}</td>
        <td class="telemetry-cell-del">
          <button type="button" class="item-delete-btn" data-delete-id="${item.id}" title="Elimina ${escapeHtml(item.name)}" aria-label="Elimina ${escapeHtml(item.name)}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </button>
        </td>
      </tr>
    `;
  }

  function deleteItemById(id) {
    const lists = [
      state.points,
      state.circles,
      state.rays,
      state.arcs,
      state.scaleMarks,
      state.spirals,
      state.attenuations,
    ];
    for (const list of lists) {
      const idx = list.findIndex((it) => it.id === id);
      if (idx !== -1) list.splice(idx, 1);
    }
    state.history = state.history.filter((entry) => !(typeof entry === 'object' && entry !== null && entry.id === id));
    if (state.hoveredItemId === id) state.hoveredItemId = null;
    if (state.editingItemId === id) state.editingItemId = null;
    state.verificationResult = null;
    renderAll();
  }

  function bindEditableRows(rootEl) {
    rootEl.querySelectorAll('[data-hover-id]').forEach((row) => {
      const id = Number(row.getAttribute('data-hover-id'));
      row.addEventListener('mouseenter', () => {
        state.hoveredItemId = id;
        renderChart();
      });
      row.addEventListener('mouseleave', () => {
        if (state.hoveredItemId === id) {
          state.hoveredItemId = null;
          renderChart();
        }
      });
    });

    rootEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(btn.getAttribute('data-delete-id'));
        deleteItemById(id);
      });
    });

    rootEl.querySelectorAll('[data-rename-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingItemId = Number(btn.getAttribute('data-rename-btn'));
        renderSidebar();
        const inp = sidebar.querySelector(`[data-rename-input="${state.editingItemId}"]`);
        if (inp) {
          inp.focus();
          inp.select();
        }
      });
    });

    rootEl.querySelectorAll('[data-rename-input]').forEach((inp) => {
      const id = Number(inp.getAttribute('data-rename-input'));
      let committed = false;
      const commit = () => {
        if (committed) return;
        committed = true;
        const nextName = inp.value.trim();
        if (nextName) {
          const allLists = [
            state.points,
            state.circles,
            state.rays,
            state.arcs,
            state.scaleMarks,
            state.spirals,
            state.attenuations,
          ];
          for (const list of allLists) {
            const found = list.find((it) => it.id === id);
            if (found) found.name = nextName;
          }
        }
        state.editingItemId = null;
        renderAll();
      };
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') {
          committed = true;
          state.editingItemId = null;
          renderSidebar();
        }
      });
      inp.addEventListener('blur', commit);
    });
  }

  function renderManualSidebar() {
    const startPt = state.points[0] || null;
    const ptsHtml =
      state.points.length === 0
        ? '<p style="font-family:var(--font-sans); font-size:0.84rem; color:var(--ink-muted); margin:0;">Nessun punto piazzato.</p>'
        : `<table class="telemetry-table"><tbody>${state.points
            .map((p, idx) => {
              const z = gammaToZ(p.g);
              const wtg = gammaToWTG(p.g);
              let deltaHtml = '';
              if (idx > 0 && startPt) {
                const { cw } = computeSweepDeltaWTG(startPt.g, p.g);
                deltaHtml = ` <span style="color:var(--ink-muted); font-size:0.78rem;">(${tex(`\\Delta = ${fmtNum(cw, 3)}\\lambda`)})</span>`;
              } else {
                deltaHtml = ` <span style="color:var(--ink-muted); font-size:0.78rem;">(${tex(`${fmtNum(wtg, 3)}\\lambda`)})</span>`;
              }
              return buildEditableItemRow(p, 'point', `${tex(`z = ${fmtComplexTex(z, 2)}`)}${deltaHtml}`);
            })
            .join('')}</tbody></table>`;

    const allTraces = [
      ...state.circles.map((cItem) =>
        buildEditableItemRow(
          cItem,
          'circle',
          tex(`|\\Gamma| = ${fmtNum(cItem.radius, 3)},\\; \\text{ROS} = ${fmtNum(vswrFromMag(cItem.radius), 2)}`)
        )
      ),
      ...state.rays.map((rItem) => {
        const vec = { re: rItem.to.re - rItem.from.re, im: rItem.to.im - rItem.from.im };
        const len = cAbs(vec);
        const fromOrigin = cAbs(rItem.from) < 0.02;
        const toOrigin = cAbs(rItem.to) < 0.02;
        const radialVec = toOrigin ? { re: rItem.from.re, im: rItem.from.im } : vec;
        const deg = cArgDeg(radialVec);
        const wtg = gammaToWTG(radialVec);
        const val =
          fromOrigin || toOrigin
            ? tex(`\\theta = ${fmtNum(deg, 1)}^\\circ,\\; d/\\lambda = ${fmtNum(wtg, 3)}`)
            : tex(`|\\Delta\\Gamma| = ${fmtNum(len, 3)},\\; \\theta = ${fmtNum(deg, 1)}^\\circ`);
        return buildEditableItemRow(rItem, 'line', val);
      }),
      ...state.arcs.map((aItem) => {
        const { cw, ccw } = computeSweepDeltaWTG(aItem.startG, aItem.endG);
        const isCcw = aItem.direction === 'ccw';
        const primary = isCcw
          ? tex(`\\Delta_{\\text{ant}} = ${fmtNum(ccw, 3)}\\lambda`)
          : tex(`\\Delta_{\\text{or}} = ${fmtNum(cw, 3)}\\lambda`);
        const secondary = isCcw
          ? tex(`\\Delta_{\\text{or}} = ${fmtNum(cw, 3)}\\lambda`)
          : tex(`\\Delta_{\\text{ant}} = ${fmtNum(ccw, 3)}\\lambda`);
        return buildEditableItemRow(
          aItem,
          'line',
          `${primary} <span style="color:var(--ink-muted); font-size:0.78rem;">(${secondary})</span>`
        );
      }),
      ...state.scaleMarks.map((sm) => {
        const m2 = sm.mag * sm.mag;
        const tr = 1 - m2;
        const ros = vswrFromMag(sm.mag);
        return buildEditableItemRow(
          sm,
          'line',
          `${tex(`|\\Gamma| = ${fmtNum(sm.mag, 3)},\\; |\\Gamma|^2 = ${fmtNum(m2, 3)}`)}<br><span style="color:var(--ink-secondary); font-size:0.78rem;">${tex(`1 - |\\Gamma|^2 = ${fmtNum(tr, 3)},\\; \\text{ROS} = ${fmtNum(ros, 2)}`)}</span>`
        );
      }),
      ...state.spirals.map((sp) => {
        const res = rotateGammaLossy(sp.startG, sp.dOverLambda, sp.alphaDbPerKm, sp.lambdaMeters, sp.direction);
        const dirTag = sp.direction === 'load' ? '\\text{ant}' : '\\text{or}';
        const expSign = sp.direction === 'load' ? '+' : '-';
        return buildEditableItemRow(
          sp,
          'line',
          `${tex(`\\Delta_{${dirTag}} = ${fmtNum(sp.dOverLambda, 3)}\\lambda`)} → ${tex(`|\\Gamma| = ${fmtNum(cAbs(res.gamma), 3)}`)}<br><span style="color:var(--ink-secondary); font-size:0.78rem;">${tex(`e^{${expSign}2\\alpha d} = ${fmtNum(res.reflFactor, 3)},\\; z = ${fmtComplexTex(gammaToZ(res.gamma), 2)}`)}</span>`
        );
      }),
      ...state.attenuations.map((at) => {
        const oldMag = cAbs(at.fromG);
        const newMag = cAbs(at.toG);
        return buildEditableItemRow(
          at,
          'line',
          `${tex(`|\\Gamma|: ${fmtNum(oldMag, 3)} \\to ${fmtNum(newMag, 3)}`)}<br><span style="color:var(--ink-secondary); font-size:0.78rem;">${tex(`e^{-2\\alpha d} = ${fmtNum(at.factor, 3)},\\; z = ${fmtComplexTex(gammaToZ(at.toG), 2)}`)}</span>`
        );
      }),
    ];

    const tracesHtml =
      allTraces.length === 0
        ? '<p style="font-family:var(--font-sans); font-size:0.84rem; color:var(--ink-muted); margin:0;">Nessuna misura o costruzione tracciata.</p>'
        : `<table class="telemetry-table"><tbody>${allTraces.join('')}</tbody></table>`;

    const lossyPanelHtml = state.lossy
      ? `
      <div class="input-grid" style="margin-top:0.75rem;">
        ${buildLossyAlphaFieldHtml('man-alpha', state.alphaDbPerKm, state.attenUnit)}
        <div class="field" style="grid-column: 1 / -1;">
          <label for="man-lambda">Lunghezza d’onda $\\lambda$ (m)</label>
          <input id="man-lambda" type="number" step="any" min="0.001" value="${state.lambdaMeters}" />
        </div>
      </div>
      <div id="man-lossy-calc" style="margin-top:0.55rem; font-family:var(--font-sans); font-size:0.82rem; color:var(--ink-secondary); line-height:1.55;">
        <span id="man-alpha-val">${tex(formatAlphaConversionTex(state.alphaDbPerKm, state.attenUnit))}</span>
      </div>
      <label class="lossy-toggle" style="margin-top:0.6rem;">
        <input type="checkbox" id="man-compare-methods" ${state.compareLossyMethods ? 'checked' : ''} />
        <span>Confronta i due metodi (spirale ↔ cerchio + attenuazione)</span>
      </label>
      `
      : '';

    sidebar.innerHTML = `
      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Parametri delle perdite</h4>
        <label class="lossy-toggle">
          <input type="checkbox" id="man-lossy" ${state.lossy ? 'checked' : ''} />
          <span>Linea con perdite</span>
        </label>
        ${lossyPanelHtml}
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Punti segnati (clicca il nome per rinominare)</h4>
        ${ptsHtml}
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Misure, cerchi e rette</h4>
        ${tracesHtml}
      </div>
    `;

    const manLossy = sidebar.querySelector('#man-lossy');
    manLossy.addEventListener('change', () => {
      state.lossy = manLossy.checked;
      syncLossyToolVisibility();
      renderAll();
    });

    if (state.lossy) {
      const manAlpha = sidebar.querySelector('#man-alpha');
      const manLambda = sidebar.querySelector('#man-lambda');
      const calcOut = sidebar.querySelector('#man-lossy-calc');

      sidebar.querySelectorAll('[data-atten-unit]').forEach((unitBtn) => {
        unitBtn.addEventListener('click', () => {
          const nextUnit = unitBtn.getAttribute('data-atten-unit');
          if (nextUnit && nextUnit !== state.attenUnit) {
            state.attenUnit = nextUnit;
            renderManualSidebar();
          }
        });
      });

      const refreshCalc = () => {
        const target = calcOut.querySelector('#man-alpha-val');
        if (target) {
          target.innerHTML = tex(formatAlphaConversionTex(state.alphaDbPerKm, state.attenUnit));
        }
      };

      manAlpha.addEventListener('input', () => {
        state.alphaDbPerKm = parseAlphaInputToDbPerKm(manAlpha.value, state.attenUnit);
        refreshCalc();
        renderChart();
      });
      manLambda.addEventListener('input', () => {
        state.lambdaMeters = Math.max(0.001, parseFloat(manLambda.value) || 1000);
        renderChart();
      });
      const manCompare = sidebar.querySelector('#man-compare-methods');
      if (manCompare) {
        manCompare.addEventListener('change', () => {
          state.compareLossyMethods = manCompare.checked;
          renderChart();
        });
      }
    }

    bindEditableRows(sidebar);
    renderMathIn(sidebar);
  }

  function renderChallengeSidebar() {
    const ch = CHALLENGES[state.challengeIdx];
    const zL = { re: ch.ZL.re / ch.Zc, im: ch.ZL.im / ch.Zc };

    let verifyHtml = '';
    if (state.verificationResult) {
      const vr = state.verificationResult;
      const cls =
        vr.level === 'good'
          ? 'verify-result--good'
          : vr.level === 'warn'
            ? 'verify-result--warn'
            : 'verify-result--bad';
      verifyHtml = `
        <div class="verify-result ${cls}">
          <strong>${vr.headlineHtml}</strong>
          <p style="margin:0.35rem 0 0;">${vr.detailsHtml}</p>
        </div>
      `;
    }

    let lossyHintHtml = '';
    if (ch.lossy) {
      const dKm = (ch.dOverLambda * ch.lambdaMeters) / 1000;
      const aNp = dbPerKmToNpPerKm(ch.alphaDbPerKm);
      const wf = Math.exp(-aNp * dKm);
      const rf = wf * wf;
      lossyHintHtml = `
        <div style="margin-top:0.55rem; font-family:var(--font-sans); font-size:0.81rem; color:var(--ink-secondary); line-height:1.5;">
          Parametri perdite: $A = ${ch.alphaDbPerKm}\\text{ dB/km}$, $d = ${fmtNum(dKm, 3)}\\text{ km}$, $e^{-2\\alpha d} = ${fmtNum(rf, 4)}$.
        </div>
      `;
    }

    sidebar.innerHTML = `
      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Esercizio guidato</h4>
        <div class="field">
          <select id="ch-select">
            ${CHALLENGES.map((cItem, i) => `<option value="${i}" ${i === state.challengeIdx ? 'selected' : ''}>${cItem.title}</option>`).join('')}
          </select>
        </div>
        <p style="font-family:var(--font-sans); font-size:0.86rem; color:var(--ink); margin:0.8rem 0 0.45rem; line-height:1.55;">
          ${ch.promptHtml}
        </p>
        <div style="font-family:var(--font-sans); font-size:0.82rem; color:var(--ink-secondary);">
          Dato iniziale: $z_L = ${fmtComplexTex(zL, 2)}$, $Z_C = ${ch.Zc}\\,\\Omega$.
        </div>
        ${lossyHintHtml}
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Verifica della costruzione</h4>
        <p style="font-family:var(--font-sans); font-size:0.83rem; color:var(--ink-secondary); margin:0 0 0.75rem;">
          Esegui la costruzione con gli strumenti manuali, poi confrontala con il tracciato esatto in verde.
        </p>
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
          <button type="button" class="btn btn--sm btn--sage" id="ch-verify-btn">Verifica costruzione</button>
          <button type="button" class="btn btn--sm" id="ch-toggle-exact">${state.showExactOverlay ? 'Nascondi soluzione' : 'Mostra soluzione'}</button>
        </div>
        ${verifyHtml}
      </div>

      <div class="sidebar-section">
        <h4 class="sidebar-section__title">Punti segnati (${state.points.length})</h4>
        ${
          state.points.length === 0
            ? '<p style="font-family:var(--font-sans); font-size:0.84rem; color:var(--ink-muted); margin:0;">Ancora nessun punto segnato.</p>'
            : `<table class="telemetry-table"><tbody>${state.points
                .map((p) => buildEditableItemRow(p, 'point', tex(`z = ${fmtComplexTex(gammaToZ(p.g), 2)}`)))
                .join('')}</tbody></table>`
        }
      </div>
    `;

    sidebar.querySelector('#ch-select').addEventListener('change', (e) => {
      state.challengeIdx = parseInt(e.target.value, 10);
      state.arcDirection = CHALLENGES[state.challengeIdx].direction === 'load' ? 'ccw' : 'cw';
      state.points = [];
      state.circles = [];
      state.rays = [];
      state.arcs = [];
      state.scaleMarks = [];
      state.spirals = [];
      state.attenuations = [];
      state.history = [];
      state.colorIdx = 0;
      clearDrafts();
      state.verificationResult = null;
      state.showExactOverlay = false;
      syncLossyToolVisibility();
      renderAll();
    });

    sidebar.querySelector('#ch-verify-btn').addEventListener('click', () => {
      runVerification();
    });

    sidebar.querySelector('#ch-toggle-exact').addEventListener('click', () => {
      state.showExactOverlay = !state.showExactOverlay;
      renderAll();
    });

    bindEditableRows(sidebar);
    renderMathIn(sidebar);
  }

  function runVerification() {
    const ch = CHALLENGES[state.challengeIdx];
    const zL = { re: ch.ZL.re / ch.Zc, im: ch.ZL.im / ch.Zc };
    const gammaL = zToGamma(zL);

    let targetG = gammaL;
    let targetTex = `P_L = ${fmtComplexTex(zL, 2)}`;
    if (ch.targetType === 'moved-point') {
      targetG = rotateGamma(gammaL, ch.dOverLambda, ch.direction);
      targetTex = `P_d:\\; z_{\\text{in}} = ${fmtComplexTex(gammaToZ(targetG), 2)}`;
    } else if (ch.targetType === 'admittance-point') {
      targetG = { re: -gammaL.re, im: -gammaL.im };
      targetTex = `y_L = ${fmtComplexTex(gammaToZ(targetG), 2)}`;
    } else if (ch.targetType === 'transmission-point') {
      targetG = gammaL;
      const tL = gammaToT(gammaL);
      targetTex = `P_L:\\; |T_L| = ${fmtNum(cAbs(tL), 3)}`;
    } else if (ch.targetType === 'lossy-point') {
      const res = rotateGammaLossy(gammaL, ch.dOverLambda, ch.alphaDbPerKm, ch.lambdaMeters, ch.direction);
      targetG = res.gamma;
      targetTex = `P_d:\\; z_{\\text{in}} = ${fmtComplexTex(gammaToZ(targetG), 2)}\\; (|\\Gamma| = ${fmtNum(cAbs(targetG), 3)})`;
    }

    if (state.points.length === 0) {
      state.verificationResult = {
        level: 'bad',
        headlineHtml: 'Nessun punto trovato',
        detailsHtml: 'Piazza almeno un punto sulla carta prima di eseguire la verifica.',
      };
      state.showExactOverlay = true;
      renderAll();
      return;
    }

    let bestIdx = 0;
    let minErr = Infinity;
    state.points.forEach((pt, idx) => {
      const err = Math.hypot(pt.g.re - targetG.re, pt.g.im - targetG.im);
      if (err < minErr) {
        minErr = err;
        bestIdx = idx;
      }
    });
    const bestPt = state.points[bestIdx];
    const bestName = escapeHtml(bestPt.name);
    const rhoErr = Math.abs(cAbs(bestPt.g) - cAbs(targetG));
    const wtgErr = Math.abs(gammaToWTG(bestPt.g) - gammaToWTG(targetG));

    state.showExactOverlay = true;
    if (minErr < 0.045) {
      state.verificationResult = {
        level: 'good',
        headlineHtml: `Ottima precisione su ${bestName}`,
        detailsHtml: `Scarto geometrico ${tex(`\\Delta|\\Gamma| = ${fmtNum(rhoErr, 3)}`)}, ${tex(`\\Delta(d/\\lambda) = ${fmtNum(wtgErr, 3)}`)}. Soluzione esatta: ${tex(targetTex)}.`,
      };
    } else if (minErr < 0.12) {
      state.verificationResult = {
        level: 'warn',
        headlineHtml: `Vicino al bersaglio (${bestName})`,
        detailsHtml: `Scarto ${tex(`\\Delta\\Gamma = ${fmtNum(minErr, 3)}`)} (${tex(`\\Delta(d/\\lambda) = ${fmtNum(wtgErr, 3)}`)}). Usa la lente o lo zoom per affinare rispetto a ${tex(targetTex)}.`,
      };
    } else {
      state.verificationResult = {
        level: 'bad',
        headlineHtml: 'Costruzione distante dal bersaglio',
        detailsHtml: `Il punto più vicino (${bestName}) dista ${tex(fmtNum(minErr, 3))} nel piano ${tex('\\Gamma')}. Confronta con il riferimento verde: ${tex(targetTex)}.`,
      };
    }

    renderAll();
  }

  function renderAll() {
    syncLossyToolVisibility();
    updateToolHint();
    renderChart();
    renderSidebar();
  }

  svg.addEventListener('pointerdown', (e) => {
    state.altKeyPressed = e.altKey;
    const sPt = clientToSvg(e.clientX, e.clientY);
    const rawG = svgToG(sPt.x, sPt.y);

    if (state.mode === 'auto') {
      if (e.button === 1 || e.shiftKey) {
        state.panning = true;
        state.panStartClient = { x: e.clientX, y: e.clientY };
        state.panStartVb = { ...state.pan };
        svg.setPointerCapture(e.pointerId);
        return;
      }
      if (cAbs(rawG) <= 1.15) {
        state.draggingAutoPoint = true;
        svg.setPointerCapture(e.pointerId);
        updateAutoPointFromG(clampToUnitDisk(rawG));
      }
      return;
    }

    if (state.tool === 'pan' || e.button === 1 || e.shiftKey) {
      state.panning = true;
      state.panStartClient = { x: e.clientX, y: e.clientY };
      state.panStartVb = { ...state.pan };
      svg.setPointerCapture(e.pointerId);
      return;
    }

    const snap = getSnapCandidate(rawG);
    const activeG = snap ? { ...snap.g } : clampToUnitDisk(rawG);
    const lp = getActiveLossyParams();

    const buildDirectionToggle = (ariaLabel) => `
      <span class="arc-dir-toggle" role="group" aria-label="${ariaLabel}">
        <span class="arc-dir-toggle__label">Verso:</span>
        <button type="button" class="btn btn--sm ${state.arcDirection === 'cw' ? 'is-active' : ''}" data-arc-dir="cw" title="Allontanandosi dalla superficie di riflessione (verso il generatore)">Orario</button>
        <button type="button" class="btn btn--sm ${state.arcDirection === 'ccw' ? 'is-active' : ''}" data-arc-dir="ccw" title="Avvicinandosi alla superficie di riflessione (verso il carico)">Antiorario</button>
      </span>`;

    const bindDirectionToggle = () => {
      toolHintBar.querySelectorAll('[data-arc-dir]').forEach((dirBtn) => {
        dirBtn.addEventListener('click', () => {
          state.arcDirection = dirBtn.getAttribute('data-arc-dir');
          updateToolHint();
          renderChart();
          renderLoupe();
        });
      });
    };

    if (state.tool === 'point') {
      const idx = state.points.length + 1;
      const ptId = Date.now() + Math.random();
      state.points.push({
        id: ptId,
        name: `P${idx}`,
        color: nextColor(),
        g: activeG,
      });
      state.history.push({ kind: 'point', id: ptId });
      state.verificationResult = null;
      renderAll();
    } else if (state.tool === 'compass') {
      if (!state.draftCompassCenter) {
        state.draftCompassCenter = activeG;
        updateToolHint();
        renderChart();
      } else {
        const radius = Math.hypot(activeG.re - state.draftCompassCenter.re, activeG.im - state.draftCompassCenter.im);
        if (radius > 0.01) {
          const idx = state.circles.length + 1;
          const circId = Date.now() + Math.random();
          state.circles.push({
            id: circId,
            name: `Cerchio ${idx}`,
            color: nextColor(),
            center: state.draftCompassCenter,
            radius,
          });
          state.history.push({ kind: 'circle', id: circId });
        }
        state.draftCompassCenter = null;
        renderAll();
      }
    } else if (state.tool === 'ruler') {
      if (!state.draftRulerStart) {
        state.draftRulerStart = activeG;
        updateToolHint();
        renderChart();
      } else {
        const idx = state.rays.length + 1;
        const rayId = Date.now() + Math.random();
        state.rays.push({
          id: rayId,
          name: `Retta ${idx}`,
          color: nextColor(),
          from: state.draftRulerStart,
          to: activeG,
        });
        state.history.push({ kind: 'ray', id: rayId });
        state.draftRulerStart = null;
        renderAll();
      }
    } else if (state.tool === 'arc') {
      if (!state.draftArcStart) {
        state.draftArcStart = activeG;
        updateToolHint();
        renderChart();
      } else {
        const idx = state.arcs.length + 1;
        const r = cAbs(state.draftArcStart);
        const endRad = cArgRad(activeG);
        const endOnCircle = { re: r * Math.cos(endRad), im: r * Math.sin(endRad) };
        const { cw, ccw } = computeSweepDeltaWTG(state.draftArcStart, endOnCircle);
        const arcId = Date.now() + Math.random();
        state.arcs.push({
          id: arcId,
          name: `Arco ${idx}`,
          color: nextColor(),
          startG: state.draftArcStart,
          endG: endOnCircle,
          radius: r,
          direction: state.arcDirection,
          deltaWtgCW: cw,
          deltaWtgCCW: ccw,
        });
        state.history.push({ kind: 'arc', id: arcId });
        state.draftArcStart = null;
        renderAll();
      }
    } else if (state.tool === 'scale') {
      let mag;
      if (sPt.y >= CHART_R + 40) {
        mag = Math.min(1, Math.abs(sPt.x) / CHART_R);
      } else {
        mag = Math.min(1, cAbs(activeG));
      }
      const idx = state.scaleMarks.length + 1;
      const scId = Date.now() + Math.random();
      state.scaleMarks.push({
        id: scId,
        name: `Scala ${idx}`,
        color: nextColor(),
        mag,
      });
      state.history.push({ kind: 'scale', id: scId });
      renderAll();
    } else if (state.tool === 'spiral') {
      if (!state.draftSpiralStart) {
        state.draftSpiralStart = activeG;
        updateToolHint();
        renderChart();
      } else {
        const targetG = activeG;
        const d = computeSpiralSweepDistance(state.draftSpiralStart, targetG, lp.direction);
        const res = rotateGammaLossy(state.draftSpiralStart, d, lp.alphaDbPerKm, lp.lambdaMeters, lp.direction);
        const spIdx = state.spirals.length + 1;
        const spId = Date.now() + Math.random();
        state.spirals.push({
          id: spId,
          name: `Spirale ${spIdx}`,
          color: nextColor(),
          startG: state.draftSpiralStart,
          dOverLambda: d,
          alphaDbPerKm: lp.alphaDbPerKm,
          lambdaMeters: lp.lambdaMeters,
          direction: lp.direction,
        });
        state.history.push({ kind: 'spiral', id: spId });
        const pIdx = state.points.length + 1;
        const spPtId = Date.now() + Math.random() + 1;
        state.points.push({
          id: spPtId,
          name: `P${pIdx}`,
          color: nextColor(),
          g: res.gamma,
        });
        state.history.push({ kind: 'point', id: spPtId });
        state.draftSpiralStart = null;
        state.verificationResult = null;
        renderAll();
      }
    } else if (state.tool === 'attenuate') {
      if (!state.draftAttenStart) {
        state.draftAttenStart = activeG;
        state.snapTarget = getSnapCandidate(rawG);
        updateToolHint();
        renderChart();
        renderLoupe();
      } else {
        const target = computeRadialAttenTarget(state.draftAttenStart, snap ? snap.g : rawG);
        const provisionalAt = { fromG: state.draftAttenStart, toG: target.g, factor: target.factor };
        const comp = resolveCompanionForAttenuation(provisionalAt, lp);
        const atIdx = state.attenuations.length + 1;
        const atId = Date.now() + Math.random();
        state.attenuations.push({
          id: atId,
          name: `Riduzione ${atIdx}`,
          color: nextColor(),
          fromG: state.draftAttenStart,
          toG: target.g,
          factor: target.factor,
          companionStartG: comp ? comp.startG : null,
          companionDir: comp ? comp.direction : lp.direction,
          companionDeltaWtg: comp ? comp.deltaWtg : 0,
          companionImplied: comp ? comp.impliedFromAtten : false,
        });
        state.history.push({ kind: 'attenuation', id: atId });
        const pIdx = state.points.length + 1;
        const atPtId = Date.now() + Math.random() + 1;
        state.points.push({
          id: atPtId,
          name: `P${pIdx}`,
          color: nextColor(),
          g: target.g,
        });
        state.history.push({ kind: 'point', id: atPtId });
        state.draftAttenStart = null;
        state.verificationResult = null;
        renderAll();
      }
    }
  });

  svg.addEventListener('pointermove', (e) => {
    state.altKeyPressed = e.altKey;
    if (state.panning && state.panStartClient) {
      const rect = svg.getBoundingClientRect();
      const vb = getViewBox();
      const dx = ((e.clientX - state.panStartClient.x) / rect.width) * vb.w;
      const dy = ((e.clientY - state.panStartClient.y) / rect.height) * vb.h;
      state.pan = { x: state.panStartVb.x - dx, y: state.panStartVb.y - dy };
      applyViewBox();
      return;
    }

    const sPt = clientToSvg(e.clientX, e.clientY);
    const rawG = svgToG(sPt.x, sPt.y);

    if (state.mode === 'auto' && state.draggingAutoPoint) {
      updateAutoPointFromG(clampToUnitDisk(rawG));
      return;
    }

    if (state.mode !== 'auto') {
      state.pointerSvg = sPt;
      state.pointerG = rawG;
      state.snapTarget = sPt.y >= CHART_R + 40 ? null : getSnapCandidate(rawG);
      renderChart();
    }
  });

  svg.addEventListener('pointerup', () => {
    state.draggingAutoPoint = false;
    state.panning = false;
  });

  svg.addEventListener('pointerleave', () => {
    if (!state.draggingAutoPoint && !state.panning) {
      state.pointerG = null;
      state.pointerSvg = null;
      state.snapTarget = null;
      renderChart();
    }
  });

  svg.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
      state.zoom = Math.max(1, Math.min(10, state.zoom * factor));
      if (state.zoom === 1) state.pan = { x: 0, y: 0 };
      renderChart();
    },
    { passive: false }
  );

  function updateAutoPointFromG(g) {
    const z = gammaToZ(g);
    if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) return;
    state.ZL = {
      re: Math.max(0, Math.min(state.Zc * 25, z.re * state.Zc)),
      im: Math.max(-state.Zc * 25, Math.min(state.Zc * 25, z.im * state.Zc)),
    };
    const inpRl = sidebar.querySelector('#inp-rl');
    const inpXl = sidebar.querySelector('#inp-xl');
    if (inpRl) inpRl.value = state.ZL.re.toFixed(2);
    if (inpXl) inpXl.value = state.ZL.im.toFixed(2);
    renderChart();
    updateAutoReadoutOnly();
  }

  container.querySelectorAll('[data-lab-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-lab-mode');
      state.mode = m;
      clearDrafts();
      container.querySelectorAll('[data-lab-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));

      const isManualLike = m === 'manual' || m === 'challenge';
      manualToolsGroup.style.display = isManualLike ? 'flex' : 'none';
      autoHint.style.display = isManualLike ? 'none' : 'flex';
      updateModeDesc();
      renderAll();
    });
  });

  container.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tool = btn.getAttribute('data-tool');
      clearDrafts();
      container.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b === btn));
      stage.style.cursor = state.tool === 'pan' ? 'grab' : 'crosshair';
      updateToolHint();
      renderChart();
    });
  });

  container.querySelector('#lab-undo-btn').addEventListener('click', () => {
    if (
      state.draftCompassCenter ||
      state.draftRulerStart ||
      state.draftArcStart ||
      state.draftSpiralStart ||
      state.draftAttenStart
    ) {
      clearDrafts();
    } else if (state.history.length > 0) {
      const entry = state.history.pop();
      const last = typeof entry === 'string' ? entry : entry.kind;
      const targetId = typeof entry === 'object' && entry !== null ? entry.id : null;
      const popByKind = (arr) => {
        if (targetId !== null) {
          const i = arr.findIndex((it) => it.id === targetId);
          if (i !== -1) {
            arr.splice(i, 1);
            return;
          }
        }
        arr.pop();
      };
      if (last === 'point') popByKind(state.points);
      if (last === 'circle') popByKind(state.circles);
      if (last === 'ray') popByKind(state.rays);
      if (last === 'arc') popByKind(state.arcs);
      if (last === 'scale') popByKind(state.scaleMarks);
      if (last === 'spiral') popByKind(state.spirals);
      if (last === 'attenuation') popByKind(state.attenuations);
    }
    state.verificationResult = null;
    renderAll();
  });

  container.querySelector('#lab-clear-btn').addEventListener('click', () => {
    state.points = [];
    state.circles = [];
    state.rays = [];
    state.arcs = [];
    state.scaleMarks = [];
    state.spirals = [];
    state.attenuations = [];
    state.history = [];
    state.colorIdx = 0;
    clearDrafts();
    state.verificationResult = null;
    state.showExactOverlay = false;
    renderAll();
  });

  container.querySelector('#lab-zoom-in').addEventListener('click', () => {
    state.zoom = Math.min(10, state.zoom * 1.4);
    renderChart();
  });
  container.querySelector('#lab-zoom-out').addEventListener('click', () => {
    state.zoom = Math.max(1, state.zoom / 1.4);
    if (state.zoom <= 1.01) {
      state.zoom = 1;
      state.pan = { x: 0, y: 0 };
    }
    renderChart();
  });

  const fsBtn = container.querySelector('#lab-fullscreen-btn');
  const fsTarget = container.closest('.sim-frame') || container;
  let hadNativeFullscreen = false;

  function syncFullscreenUi() {
    const active = document.fullscreenElement === fsTarget || fsTarget.classList.contains('is-fullscreen');
    fsBtn.classList.toggle('is-active', active);
    fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    fsBtn.setAttribute('title', active ? 'Esci da schermo intero' : 'Schermo intero');
    fsBtn.setAttribute('aria-label', active ? 'Esci da schermo intero' : 'Schermo intero');
    fsBtn.innerHTML = active
      ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <path d="M4 14h6v6" />
           <path d="M20 10h-6V4" />
           <path d="M14 10l7-7" />
           <path d="M3 21l7-7" />
         </svg>`
      : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <path d="M15 3h6v6" />
           <path d="M9 21H3v-6" />
           <path d="M21 3l-7 7" />
           <path d="M3 21l7-7" />
         </svg>`;
  }

  function enterFullscreenMode() {
    fsTarget.classList.add('is-fullscreen');
    document.body.style.overflow = 'hidden';
    syncFullscreenUi();
    if (typeof fsTarget.requestFullscreen === 'function') {
      try {
        const p = fsTarget.requestFullscreen();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (document.fullscreenElement === fsTarget) hadNativeFullscreen = true;
          }).catch(() => {});
        }
      } catch {
        // CSS fullscreen remains active
      }
    }
  }

  function exitFullscreenMode() {
    fsTarget.classList.remove('is-fullscreen');
    document.body.style.overflow = '';
    hadNativeFullscreen = false;
    syncFullscreenUi();
    if (document.fullscreenElement === fsTarget && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => {});
    }
  }

  fsBtn.addEventListener('click', () => {
    const isActive = document.fullscreenElement === fsTarget || fsTarget.classList.contains('is-fullscreen');
    if (isActive) {
      exitFullscreenMode();
    } else {
      enterFullscreenMode();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === fsTarget) {
      hadNativeFullscreen = true;
      fsTarget.classList.add('is-fullscreen');
      document.body.style.overflow = 'hidden';
    } else if (hadNativeFullscreen) {
      hadNativeFullscreen = false;
      fsTarget.classList.remove('is-fullscreen');
      document.body.style.overflow = '';
    }
    syncFullscreenUi();
  });

  window.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      fsTarget.classList.contains('is-fullscreen') &&
      !document.fullscreenElement
    ) {
      fsTarget.classList.remove('is-fullscreen');
      document.body.style.overflow = '';
      syncFullscreenUi();
    }
    if (
      e.key === 'Escape' &&
      (state.draftCompassCenter ||
        state.draftRulerStart ||
        state.draftArcStart ||
        state.draftSpiralStart ||
        state.draftAttenStart)
    ) {
      clearDrafts();
      updateToolHint();
      renderChart();
    }
  });

  updateModeDesc();
  renderAll();
}

export function renderMathIn(el) {
  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
      ],
      throwOnError: false,
    });
  }
}
