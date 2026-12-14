import { zToGamma, cAbs } from '../math/smith.js';
import { CHART_R, svgEl, svgSubLabel, gToSvg, buildSmithBackdrop } from './smithSvg.js';
import { renderMathIn } from './lab.js';

const APPLICATIONS = [
  {
    id: 'microonde',
    cardTitle: 'Forno a microonde ($2{,}45\\text{ GHz}$)',
    title: 'Forno a microonde domestico ($2{,}45\\text{ GHz}$)',
    Zc: 50,
    ZL: { re: 78, im: 36 },
    zL: { re: 1.56, im: 0.72 },
    zMatchStep: { re: 1.0, im: 0.35 },
    specs: [
      { label: 'Frequenza', val: '$2{,}45\\text{ GHz}$' },
      { label: 'Impedenza di riferimento', val: '$Z_C = 50\\,\\Omega$' },
      { label: 'Carico tipico', val: '$Z_L = 78 + j36\\,\\Omega$' },
      { label: 'ROS stimato', val: '$\\text{ROS} \\approx 1{,}92$' },
    ],
    summary:
      'Il magnetron genera onde a $2{,}45\\text{ GHz}$ e le invia tramite guida d’onda o linea equivalente verso la cavità contenente il cibo.',
    physics:
      'L’impedenza equivalente del carico (acqua e alimenti) varia con la temperatura e la composizione. Un disadattamento severo riflette potenza verso il tubo RF, riducendo l’efficienza di riscaldamento e aumentando le sollecitazioni sul generatore.',
    steps: [
      'Normalizza il carico rispetto a $Z_C = 50\\,\\Omega$: $z_L = \\dfrac{78 + j36}{50} = 1{,}56 + j0{,}72$.',
      'Individua $P_L$ nel semipiano superiore (componente induttiva $+j0{,}72$) e traccia il cerchio a $|\\Gamma|$ costante.',
      'Agisci sugli elementi di accordo o sulla lunghezza elettrica della sezione di accoppiamento per portare il punto verso il centro $z = 1 + j0$.',
    ],
    artworkSvg: `
      <svg viewBox="0 0 420 215" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Forno a microonde">
        <rect x="38" y="24" width="344" height="168" rx="6" fill="#e5e7eb" stroke="#374151" stroke-width="2"></rect>
        <rect x="46" y="32" width="216" height="152" rx="4" fill="#1f2937" stroke="#4b5563" stroke-width="1.6"></rect>
        <rect x="58" y="44" width="192" height="128" rx="3" fill="#111827" stroke="#6b7280" stroke-width="1.4"></rect>
        <ellipse cx="154" cy="154" rx="74" ry="10" fill="#d1d5db" stroke="#6b7280" stroke-width="1.3"></ellipse>
        <ellipse cx="154" cy="152" rx="62" ry="7" fill="#f9fafb" stroke="#9ca3af" stroke-width="1.1"></ellipse>
        <path d="M116 128 C116 121, 192 121, 192 128 L186 150 C186 153, 122 153, 122 150 Z" fill="#d97706" stroke="#78350f" stroke-width="1.5"></path>
        <ellipse cx="154" cy="128" rx="38" ry="6.5" fill="#fbbf24" stroke="#78350f" stroke-width="1.3"></ellipse>
        <path d="M242 66 Q226 78 242 90 Q258 102 242 114" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" fill="none"></path>
        <path d="M232 72 Q218 84 232 96 Q246 108 232 120" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="3 3" stroke-linecap="round" fill="none"></path>
        <rect x="274" y="36" width="96" height="144" rx="4" fill="#f3f4f6" stroke="#6b7280" stroke-width="1.4"></rect>
        <rect x="285" y="48" width="74" height="24" rx="2" fill="#0f172a"></rect>
        <text x="322" y="64" text-anchor="middle" fill="#93c5fd" font-family="IBM Plex Sans, sans-serif" font-size="11.5" font-weight="600">2.45 GHz</text>
        <circle cx="298" cy="92" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="322" cy="92" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="346" cy="92" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="298" cy="112" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="322" cy="112" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="346" cy="112" r="4.8" fill="#9ca3af" stroke="#4b5563" stroke-width="1.1"></circle>
        <circle cx="322" cy="144" r="15" fill="#d1d5db" stroke="#374151" stroke-width="1.6"></circle>
        <circle cx="322" cy="144" r="4.8" fill="#4b5563"></circle>
        <rect x="64" y="192" width="28" height="6" fill="#374151"></rect>
        <rect x="328" y="192" width="28" height="6" fill="#374151"></rect>
      </svg>
    `,
  },
  {
    id: 'ablazione',
    cardTitle: 'Ablazione RF elettromedicale ($915\\text{ MHz}$)',
    title: 'Ablazione RF elettromedicale ($915\\text{ MHz}$)',
    Zc: 50,
    ZL: { re: 28, im: -22 },
    zL: { re: 0.56, im: -0.44 },
    zMatchStep: { re: 1.0, im: -0.52 },
    specs: [
      { label: 'Frequenza', val: '$915\\text{ MHz}$' },
      { label: 'Impedenza di riferimento', val: '$Z_C = 50\\,\\Omega$' },
      { label: 'Tessuto iniziale', val: '$Z_L = 28 - j22\\,\\Omega$' },
      { label: 'Effetto termico', val: '$z_L$ varia durante il ciclo' },
    ],
    summary:
      'Un catetere coassiale trasporta energia a radiofrequenza fino a un tessuto biologico per provocare necrosi termica localizzata.',
    physics:
      'Durante il riscaldamento, la disidratazione e la coagulazione modificano permettività e conducibilità del tessuto: il punto $z_L$ si sposta sulla Carta di Smith in tempo reale, rendendo fondamentale monitorare la riflessione per non sprecare potenza lungo il cavo.',
    steps: [
      'Normalizza l’impedenza del tessuto a $915\\text{ MHz}$: $z_L = \\dfrac{28 - j22}{50} = 0{,}56 - j0{,}44$.',
      'Segna $P_L$ nel semipiano inferiore (componente capacitiva $-j0{,}44$).',
      'Ruota verso il generatore lungo il cerchio a $|\\Gamma|$ costante fino a intercettare la circonferenza $g = 1$ per l’adattamento.',
    ],
    artworkSvg: `
      <svg viewBox="0 0 420 215" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Dispositivo elettromedicale per ablazione a microonde">
        <rect x="28" y="34" width="154" height="142" rx="5" fill="#ffffff" stroke="#1d4e6f" stroke-width="2"></rect>
        <rect x="28" y="34" width="154" height="24" rx="4" fill="#1d4e6f"></rect>
        <text x="105" y="50" text-anchor="middle" fill="#ffffff" font-family="IBM Plex Sans, sans-serif" font-size="9.5" font-weight="600">RF ABLATION UNIT</text>
        <rect x="42" y="70" width="126" height="44" rx="3" fill="#1c1b19" stroke="#58544d" stroke-width="1.3"></rect>
        <path d="M50 96 L66 84 L82 100 L98 80 L114 95 L130 86 L158 92" stroke="#67e8f9" stroke-width="1.8" fill="none"></path>
        <text x="156" y="82" text-anchor="end" fill="#cbd5e1" font-family="IBM Plex Sans, sans-serif" font-size="8.5">915 MHz</text>
        <circle cx="52" cy="134" r="4.5" fill="#2d6a4f"></circle>
        <text x="64" y="137" fill="#48505b" font-size="8.5" font-family="IBM Plex Sans, sans-serif">READY</text>
        <circle cx="154" cy="148" r="8.5" fill="#e2ddd2" stroke="#58544d" stroke-width="1.6"></circle>
        <circle cx="154" cy="148" r="3.2" fill="#b04626"></circle>
        <path d="M163 148 C205 148, 200 112, 244 112" stroke="#1c1b19" stroke-width="4.5" stroke-linecap="round" fill="none"></path>
        <path d="M163 148 C205 148, 200 112, 244 112" stroke="#847e75" stroke-width="1.4" stroke-dasharray="4 4" stroke-linecap="round" fill="none"></path>
        <rect x="242" y="103" width="46" height="18" rx="3" fill="#e2ddd2" stroke="#58544d" stroke-width="1.6"></rect>
        <line x1="288" y1="112" x2="344" y2="112" stroke="#58544d" stroke-width="3.6" stroke-linecap="round"></line>
        <rect x="316" y="54" width="76" height="116" rx="8" fill="#f8d7da" stroke="#b04626" stroke-width="1.6"></rect>
        <ellipse cx="352" cy="112" rx="22" ry="30" fill="#b04626" fill-opacity="0.22" stroke="#b04626" stroke-width="1.4" stroke-dasharray="3 2"></ellipse>
        <circle cx="346" cy="112" r="3.8" fill="#881337"></circle>
        <text x="354" y="186" text-anchor="middle" fill="#881337" font-size="9.5" font-family="IBM Plex Sans, sans-serif" font-weight="600">Tessuto biologico</text>
      </svg>
    `,
  },
  {
    id: 'wifi',
    cardTitle: 'Antenna Wi-Fi / Router ($2{,}4\\text{ GHz}$)',
    title: 'Antenna Wi-Fi / Router ($2{,}4\\text{ GHz}$)',
    Zc: 50,
    ZL: { re: 34, im: 19 },
    zL: { re: 0.68, im: 0.38 },
    zMatchStep: { re: 1.0, im: 0.45 },
    specs: [
      { label: 'Frequenza', val: '$2{,}412\\text{ GHz}$ (Ch. 1)' },
      { label: 'Impedenza di riferimento', val: '$Z_C = 50\\,\\Omega$' },
      { label: 'Impedenza antenna', val: '$Z_L = 34 + j19\\,\\Omega$' },
      { label: 'Return Loss', val: '$\\text{RL} \\approx 10{,}4\\text{ dB}$' },
    ],
    summary:
      'Collega il ricetrasmettitore RF del router all’antenna esterna tramite una linea di alimentazione a $50\\,\\Omega$.',
    physics:
      'Se l’antenna presenta una parte resistiva inferiore a $50\\,\\Omega$ e una reattanza induttiva non compensata, parte del segnale viene riflessa verso il front-end, riducendo la potenza irradiata e la portata del collegamento.',
    steps: [
      'Calcola $z_L = \\dfrac{34 + j19}{50} = 0{,}68 + j0{,}38$.',
      'Leggi il modulo $|\\Gamma|$ e il $\\text{ROS}$ sul cerchio centrato in $(1 + j0)$.',
      'Compensa la reattanza induttiva tramite rete reattiva o tratto di linea per portare il punto al centro.',
    ],
    artworkSvg: `
      <svg viewBox="0 0 420 215" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Router Wi-Fi con antenne a dipolo">
        <path d="M118 128 L104 42" stroke="#374151" stroke-width="5.5" stroke-linecap="round"></path>
        <path d="M104 42 L102 32" stroke="#1d4e6f" stroke-width="2.8" stroke-linecap="round"></path>
        <path d="M302 128 L316 42" stroke="#374151" stroke-width="5.5" stroke-linecap="round"></path>
        <path d="M316 42 L318 32" stroke="#1d4e6f" stroke-width="2.8" stroke-linecap="round"></path>
        <path d="M84 52 A28 28 0 0 1 116 24" stroke="#1d4e6f" stroke-width="1.7" stroke-linecap="round" fill="none"></path>
        <path d="M74 58 A40 40 0 0 1 122 14" stroke="#1d4e6f" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="3 3" stroke-linecap="round" fill="none"></path>
        <path d="M336 52 A28 28 0 0 0 304 24" stroke="#1d4e6f" stroke-width="1.7" stroke-linecap="round" fill="none"></path>
        <path d="M346 58 A40 40 0 0 0 298 14" stroke="#1d4e6f" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="3 3" stroke-linecap="round" fill="none"></path>
        <rect x="68" y="126" width="284" height="54" rx="5" fill="#ffffff" stroke="#1c1b19" stroke-width="1.8"></rect>
        <rect x="78" y="136" width="264" height="8" rx="2" fill="#e2ddd2"></rect>
        <circle cx="96" cy="160" r="3.8" fill="#2d6a4f"></circle>
        <circle cx="114" cy="160" r="3.8" fill="#1d4e6f"></circle>
        <circle cx="132" cy="160" r="3.8" fill="#1d4e6f"></circle>
        <circle cx="150" cy="160" r="3.8" fill="#847e75"></circle>
        <rect x="242" y="152" width="18" height="16" rx="1.5" fill="#374151"></rect>
        <rect x="266" y="152" width="18" height="16" rx="1.5" fill="#374151"></rect>
        <rect x="290" y="152" width="18" height="16" rx="1.5" fill="#374151"></rect>
        <rect x="314" y="152" width="18" height="16" rx="1.5" fill="#374151"></rect>
        <text x="210" y="198" text-anchor="middle" fill="#58544d" font-size="9.5" font-family="IBM Plex Sans, sans-serif" font-weight="500">2,4 GHz, linea 50 Ω</text>
      </svg>
    `,
  },
  {
    id: 'fm',
    cardTitle: 'Trasmettitore radio FM ($100\\text{ MHz}$)',
    title: 'Trasmettitore radio FM ($100\\text{ MHz}$)',
    Zc: 50,
    ZL: { re: 125, im: 0 },
    zL: { re: 2.5, im: 0.0 },
    zMatchStep: { re: 0.4, im: 0.0 },
    specs: [
      { label: 'Frequenza', val: '$100{,}0\\text{ MHz}$' },
      { label: 'Linea coassiale', val: '$Z_C = 50\\,\\Omega$' },
      { label: 'Carico antenna', val: '$Z_L = 125 + j0\\,\\Omega$' },
      { label: 'Trasformatore', val: 'Sezione $\\lambda/4$ ($Z_T = 79{,}1\\,\\Omega$)' },
    ],
    summary:
      'Invia il segnale modulato in frequenza dal trasmettitore al sistema radiante tramite un lungo cavo coassiale.',
    physics:
      'Quando l’antenna presenta un’impedenza puramente resistiva diversa da $Z_C$, un tratto di linea lungo un quarto d’onda ($\\lambda/4$) con impedenza caratteristica $Z_T = \\sqrt{Z_C Z_L}$ trasforma il carico riportando l’impedenza in ingresso al valore adattato.',
    steps: [
      'Normalizza il carico puramente reale: $z_L = \\dfrac{125}{50} = 2{,}50 + j0{,}00$.',
      'Una rotazione di $\\lambda/4$ ($180^\\circ$ sulla carta) porta il punto sul lato opposto dell’asse reale ($z = 0{,}40 + j0{,}00$).',
      'Con una sezione di adattamento di impedenza $Z_T = \\sqrt{50 \\times 125} \\approx 79{,}1\\,\\Omega$ si realizza l’adattamento nominale.',
    ],
    artworkSvg: `
      <svg viewBox="0 0 420 215" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Trasmettitore radio FM con linea coassiale e traliccio">
        <rect x="34" y="42" width="128" height="136" rx="4" fill="#e2ddd2" stroke="#1c1b19" stroke-width="1.8"></rect>
        <rect x="44" y="54" width="108" height="28" rx="2" fill="#1c1b19"></rect>
        <text x="98" y="72" text-anchor="middle" fill="#86efac" font-family="IBM Plex Sans, sans-serif" font-size="10.5" font-weight="600">100.0 MHz FM</text>
        <rect x="44" y="92" width="108" height="14" rx="1.5" fill="#c8c1b4"></rect>
        <rect x="44" y="114" width="108" height="14" rx="1.5" fill="#c8c1b4"></rect>
        <circle cx="56" cy="152" r="4.5" fill="#2d6a4f"></circle>
        <rect x="116" y="146" width="26" height="12" rx="1.5" fill="#58544d"></rect>
        <path d="M162 152 L278 152" stroke="#1c1b19" stroke-width="4.2"></path>
        <path d="M162 152 L278 152" stroke="#c8c1b4" stroke-width="1.4" stroke-dasharray="5 4"></path>
        <line x1="278" y1="184" x2="296" y2="54" stroke="#374151" stroke-width="2.2"></line>
        <line x1="314" y1="184" x2="296" y2="54" stroke="#374151" stroke-width="2.2"></line>
        <line x1="282" y1="150" x2="310" y2="150" stroke="#58544d" stroke-width="1.5"></line>
        <line x1="286" y1="118" x2="306" y2="118" stroke="#58544d" stroke-width="1.5"></line>
        <line x1="290" y1="86" x2="302" y2="86" stroke="#58544d" stroke-width="1.5"></line>
        <line x1="296" y1="54" x2="296" y2="22" stroke="#1c1b19" stroke-width="2.2"></line>
        <line x1="264" y1="34" x2="293" y2="34" stroke="#b04626" stroke-width="3" stroke-linecap="round"></line>
        <line x1="299" y1="34" x2="328" y2="34" stroke="#b04626" stroke-width="3" stroke-linecap="round"></line>
        <path d="M342 18 A26 26 0 0 1 342 50" stroke="#1d4e6f" stroke-width="1.7" fill="none"></path>
        <path d="M354 10 A38 38 0 0 1 354 58" stroke="#1d4e6f" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="3 3" fill="none"></path>
        <line x1="24" y1="184" x2="396" y2="184" stroke="#847e75" stroke-width="1.8"></line>
      </svg>
    `,
  },
];

function drawExampleChart(svg, app) {
  svg.innerHTML = '';
  svg.appendChild(buildSmithBackdrop('ex', { showAdmittanceGrid: true }));

  const layer = svgEl('g');
  const gL = zToGamma(app.zL);
  const rho = cAbs(gL);
  const pL = gToSvg(gL.re, gL.im);

  // Constant |Gamma| circle
  layer.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: rho * CHART_R,
      fill: 'none',
      stroke: '#b04626',
      'stroke-width': 1.5,
      'stroke-dasharray': '5 3',
    })
  );

  // Admittance point y_L
  const pY = gToSvg(-gL.re, -gL.im);
  layer.appendChild(
    svgEl('line', {
      x1: pL.x,
      y1: pL.y,
      x2: pY.x,
      y2: pY.y,
      stroke: 'rgba(45, 106, 79, 0.45)',
      'stroke-width': 1,
      'stroke-dasharray': '3 3',
    })
  );
  layer.appendChild(
    svgEl('circle', { cx: pY.x, cy: pY.y, r: 4.8, fill: '#2d6a4f', stroke: '#ffffff', 'stroke-width': 1.5 })
  );
  layer.appendChild(svgSubLabel(pY.x + 8, pY.y + 5, 'y', 'L', { fill: '#2d6a4f' }));

  // Matching trajectory to center
  const gStep = zToGamma(app.zMatchStep);
  const pStep = gToSvg(gStep.re, gStep.im);
  layer.appendChild(
    svgEl('polyline', {
      points: `${pL.x.toFixed(2)},${pL.y.toFixed(2)} ${pStep.x.toFixed(2)},${pStep.y.toFixed(2)} 0,0`,
      fill: 'none',
      stroke: '#1d4e6f',
      'stroke-width': 2.1,
      'marker-end': 'url(#ex-arrow-ink)',
    })
  );

  // Load point P_L
  layer.appendChild(
    svgEl('circle', { cx: pL.x, cy: pL.y, r: 6, fill: '#b04626', stroke: '#ffffff', 'stroke-width': 1.8 })
  );
  layer.appendChild(svgSubLabel(pL.x + 9, pL.y - 9, 'P', 'L', { fill: '#b04626' }));

  svg.appendChild(layer);
}

export function initExamplesPage(root) {
  if (!root) return;

  let activeId = APPLICATIONS[0].id;

  root.innerHTML = `
    <div class="examples-grid">
      ${APPLICATIONS.map(
        (app) => `
        <article class="example-card ${app.id === activeId ? 'is-selected' : ''}" data-app-card="${app.id}">
          <div class="example-card__art">${app.artworkSvg}</div>
          <div class="example-card__foot">
            <h2 class="example-card__title">${app.cardTitle}</h2>
            <button type="button" class="btn btn--sm" data-select-app="${app.id}">Analizza</button>
          </div>
        </article>
      `
      ).join('')}
    </div>

    <div class="example-detail" id="example-detail-panel"></div>
  `;

  const detailPanel = root.querySelector('#example-detail-panel');

  function renderDetail() {
    const app = APPLICATIONS.find((a) => a.id === activeId) || APPLICATIONS[0];

    root.querySelectorAll('[data-app-card]').forEach((card) => {
      card.classList.toggle('is-selected', card.getAttribute('data-app-card') === app.id);
    });
    root.querySelectorAll('[data-select-app]').forEach((btn) => {
      const isActive = btn.getAttribute('data-select-app') === app.id;
      btn.classList.toggle('is-active', isActive);
      btn.textContent = isActive ? 'Selezionato' : 'Analizza';
    });

    detailPanel.innerHTML = `
      <div class="example-detail__head">
        <h2>${app.title}</h2>
        <a href="simulatore.html?zc=${app.Zc}&rl=${app.ZL.re}&xl=${app.ZL.im}" class="btn btn--sm btn--primary">
          Apri nel simulatore
        </a>
      </div>

      <div class="example-detail__grid">
        <div>
          <div class="example-specs">
            ${app.specs
              .map(
                (s) => `
              <div>
                <div class="example-spec__label">${s.label}</div>
                <div class="example-spec__val">${s.val}</div>
              </div>
            `
              )
              .join('')}
          </div>

          <p>${app.summary}</p>
          <p style="color:var(--ink-secondary);">${app.physics}</p>

          <h3>Lettura sulla Carta di Smith</h3>
          <ol class="example-steps">
            ${app.steps.map((st) => `<li>${st}</li>`).join('')}
          </ol>
        </div>

        <div class="example-chart-wrap">
          <svg id="example-smith-svg" viewBox="-292 -286 584 628" aria-label="Carta di Smith dell'esempio"></svg>
          <div class="example-legend">
            <span><i class="legend-line" style="background:#b04626;"></i>Carico $P_L$ e cerchio $|\\Gamma|$</span>
            <span><i class="legend-line" style="background:#2d6a4f;"></i>Ammettenza $y_L$</span>
            <span><i class="legend-line" style="background:#1d4e6f;"></i>Percorso di adattamento</span>
          </div>
        </div>
      </div>
    `;

    const svg = detailPanel.querySelector('#example-smith-svg');
    drawExampleChart(svg, app);
    renderMathIn(detailPanel);
  }

  root.querySelectorAll('[data-select-app]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeId = btn.getAttribute('data-select-app');
      renderDetail();
      detailPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  renderDetail();
}
