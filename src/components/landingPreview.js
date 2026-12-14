import { rCircleParams, xCircleParams } from '../math/smith.js';
import { CHART_R, svgEl, gToSvg } from './smithSvg.js';

/**
 * Pure geometric frontispiece illustration of the Smith Chart for the landing page.
 */
export function initLandingPreview(svg) {
  if (!svg) return;
  svg.innerHTML = '';

  const defs = svgEl('defs');
  const clip = svgEl('clipPath', { id: 'frontispiece-clip' });
  clip.appendChild(svgEl('circle', { cx: 0, cy: 0, r: CHART_R }));
  defs.appendChild(clip);
  svg.appendChild(defs);

  // Outer paper disk
  svg.appendChild(
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: CHART_R,
      fill: '#ffffff',
      stroke: '#1c1b19',
      'stroke-width': 1.35,
    })
  );

  const grid = svgEl('g', { 'clip-path': 'url(#frontispiece-clip)' });

  // Resistance circles (r = const)
  for (const r of [0.1, 0.2, 0.3, 0.5, 0.8, 1, 1.5, 2, 3, 5]) {
    const { pc, R } = rCircleParams(r);
    const isMajor = r === 0.5 || r === 1 || r === 2;
    grid.appendChild(
      svgEl('circle', {
        cx: pc * CHART_R,
        cy: 0,
        r: R * CHART_R,
        fill: 'none',
        stroke: r === 1 ? 'rgba(29, 78, 111, 0.72)' : isMajor ? 'rgba(29, 78, 111, 0.4)' : 'rgba(29, 78, 111, 0.16)',
        'stroke-width': r === 1 ? 1.3 : 0.85,
      })
    );
  }

  // Reactance arcs (x = const)
  for (const x of [0.1, 0.2, 0.3, 0.5, 0.8, 1, 1.5, 2, 3, 5]) {
    const isMajor = x === 0.5 || x === 1 || x === 2;
    for (const sgn of [1, -1]) {
      const { pc, qc, R } = xCircleParams(sgn * x);
      grid.appendChild(
        svgEl('circle', {
          cx: pc * CHART_R,
          cy: -qc * CHART_R,
          r: R * CHART_R,
          fill: 'none',
          stroke: isMajor ? 'rgba(176, 70, 38, 0.42)' : 'rgba(176, 70, 38, 0.16)',
          'stroke-width': isMajor ? 0.95 : 0.75,
        })
      );
    }
  }

  // Real axis (x = 0)
  grid.appendChild(
    svgEl('line', {
      x1: -CHART_R,
      y1: 0,
      x2: CHART_R,
      y2: 0,
      stroke: '#58544d',
      'stroke-width': 1,
    })
  );

  // Subtle vertical axis (p = 0)
  grid.appendChild(
    svgEl('line', {
      x1: 0,
      y1: -CHART_R,
      x2: 0,
      y2: CHART_R,
      stroke: 'rgba(28, 27, 25, 0.16)',
      'stroke-width': 0.75,
      'stroke-dasharray': '3 3',
    })
  );

  svg.appendChild(grid);

  // Subtle degree ticks around perimeter
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const r1 = CHART_R + 4;
    const r2 = CHART_R + (isMajor ? 10 : 6);
    svg.appendChild(
      svgEl('line', {
        x1: Math.cos(rad) * r1,
        y1: -Math.sin(rad) * r1,
        x2: Math.cos(rad) * r2,
        y2: -Math.sin(rad) * r2,
        stroke: isMajor ? '#58544d' : '#b8b1a4',
        'stroke-width': isMajor ? 0.95 : 0.65,
      })
    );
  }

  // Notable points: (-1, 0), (0, 0), (1, 0)
  const pCC = gToSvg(-1, 0);
  const pO = gToSvg(0, 0);
  const pCA = gToSvg(1, 0);

  svg.appendChild(svgEl('circle', { cx: pCC.x, cy: pCC.y, r: 3, fill: '#1c1b19' }));
  svg.appendChild(svgEl('circle', { cx: pO.x, cy: pO.y, r: 3, fill: '#1d4e6f' }));
  svg.appendChild(svgEl('circle', { cx: pCA.x, cy: pCA.y, r: 3, fill: '#b04626' }));
}
