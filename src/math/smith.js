/**
 * Mathematical engine for Transmission Lines & Smith Chart
 * Follows the course textbook ("Appunti di campi elettromagnetici", Cap. 6, §6.8-6.9)
 * and notes conventions:
 *   - Normalized impedance: z = Z / Zc = r + j x
 *   - Reflection coefficient (voltage): Gamma = p + j q = (z - 1) / (z + 1)
 *   - Propagation toward generator by distance d: Gamma(d) = Gamma_L * exp(-j * 4*pi * d/lambda)
 *     (clockwise rotation on the Gamma-plane)
 *   - Normalized admittance: y = 1 / z = g + j b, corresponding to Gamma_I = -Gamma
 *   - Transmission coefficient: T = 1 + Gamma (vector from (-1, 0) to Gamma)
 */

export const EPS = 1e-9;

export function c(re, im = 0) {
  return { re, im };
}

export function cAdd(a, b) {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a, b) {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a, b) {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cDiv(a, b) {
  const denom = b.re * b.re + b.im * b.im;
  if (denom < 1e-18) {
    return { re: Infinity, im: 0 };
  }
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cAbs(a) {
  return Math.hypot(a.re, a.im);
}

export function cArgRad(a) {
  return Math.atan2(a.im, a.re);
}

export function cArgDeg(a) {
  return (Math.atan2(a.im, a.re) * 180) / Math.PI;
}

export function cInv(a) {
  const denom = a.re * a.re + a.im * a.im;
  if (denom < 1e-18) {
    return { re: Infinity, im: 0 };
  }
  return { re: a.re / denom, im: -a.im / denom };
}

export function cScale(a, s) {
  return { re: a.re * s, im: a.im * s };
}

/**
 * Conformal Mobius map z -> Gamma = (z - 1) / (z + 1)
 */
export function zToGamma(z) {
  if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) {
    return { re: 1, im: 0 };
  }
  const num = { re: z.re - 1, im: z.im };
  const den = { re: z.re + 1, im: z.im };
  const denSq = den.re * den.re + den.im * den.im;
  if (denSq < 1e-18) {
    return { re: Infinity, im: 0 };
  }
  return cDiv(num, den);
}

/**
 * Inverse map Gamma -> z = (1 + Gamma) / (1 - Gamma)
 */
export function gammaToZ(g) {
  const num = { re: 1 + g.re, im: g.im };
  const den = { re: 1 - g.re, im: -g.im };
  const denSq = den.re * den.re + den.im * den.im;
  if (denSq < 1e-12) {
    return { re: Infinity, im: 0 };
  }
  return cDiv(num, den);
}

/**
 * Admittance from voltage reflection coefficient: y = 1/z = (1 - Gamma) / (1 + Gamma)
 * Note: on the admittance chart, Gamma_I = -Gamma.
 */
export function gammaToY(g) {
  return gammaToZ({ re: -g.re, im: -g.im });
}

/**
 * Transmission coefficient T = 1 + Gamma (vector from (-1, 0) to Gamma)
 */
export function gammaToT(g) {
  return { re: 1 + g.re, im: g.im };
}

/**
 * Constant-resistance circle on Gamma = (p, q) plane:
 * (p - r/(r+1))^2 + q^2 = (1/(r+1))^2
 */
export function rCircleParams(r) {
  if (!Number.isFinite(r)) {
    return { pc: 1, qc: 0, R: 0 };
  }
  const R = 1 / (r + 1);
  return {
    pc: 1 - R,
    qc: 0,
    R: Math.abs(R),
  };
}

/**
 * Constant-reactance circle on Gamma = (p, q) plane:
 * (p - 1)^2 + (q - 1/x)^2 = (1/x)^2
 */
export function xCircleParams(x) {
  if (Math.abs(x) < 1e-12) {
    return null; // Degenerate line: q = 0 from p = -1 to p = 1
  }
  return {
    pc: 1,
    qc: 1 / x,
    R: Math.abs(1 / x),
  };
}

/**
 * Rotate Gamma along a lossless transmission line.
 * direction: 'generator' (clockwise, -4*pi*d/lambda) or 'load' (counter-clockwise, +4*pi*d/lambda)
 */
export function rotateGamma(g, dOverLambda, direction = 'generator') {
  const sign = direction === 'generator' ? -1 : 1;
  const delta = sign * 4 * Math.PI * dOverLambda;
  const cos = Math.cos(delta);
  const sin = Math.sin(delta);
  return {
    re: g.re * cos - g.im * sin,
    im: g.re * sin + g.im * cos,
  };
}

export const DB_PER_NP = 20 * Math.LOG10E; // ~8.68589 dB/Np

/**
 * Convert attenuation constant from dB/km to Np/km:
 * alpha [Np/km] = alpha_dB [dB/km] / (20 * log10(e))
 */
export function dbPerKmToNpPerKm(alphaDbPerKm) {
  return Math.max(0, alphaDbPerKm) / DB_PER_NP;
}

/**
 * Convert attenuation constant from dB/km to Np/m
 */
export function dbPerKmToNpPerM(alphaDbPerKm) {
  return dbPerKmToNpPerKm(alphaDbPerKm) / 1000;
}

/**
 * Convert attenuation constant from Np/m to dB/km
 */
export function npPerMToDbPerKm(alphaNpPerM) {
  return Math.max(0, alphaNpPerM) * 1000 * DB_PER_NP;
}

/**
 * Physical distance in km given electrical length d/lambda and wavelength lambda [m]
 */
export function physicalDistanceKm(dOverLambda, lambdaMeters) {
  return Math.max(0, dOverLambda) * (Math.max(1e-6, lambdaMeters) / 1000);
}

/**
 * Lossy line propagation along distance d:
 * Gamma(d) = Gamma_L * exp(-2 * alpha * d) * exp(-j * 4*pi * d/lambda) toward generator
 * (or exp(+2 * alpha * d) * exp(+j * 4*pi * d/lambda) toward load)
 */
export function rotateGammaLossy(
  g,
  dOverLambda,
  alphaDbPerKm,
  lambdaMeters,
  direction = 'generator'
) {
  const losslessGamma = rotateGamma(g, dOverLambda, direction);
  const dKm = physicalDistanceKm(dOverLambda, lambdaMeters);
  const alphaNpPerKm = dbPerKmToNpPerKm(alphaDbPerKm);
  const sign = direction === 'generator' ? -1 : 1;
  const waveFactor = Math.exp(sign * alphaNpPerKm * dKm); // e^{-alpha d}
  const reflFactor = waveFactor * waveFactor; // e^{-2 alpha d}

  let re = losslessGamma.re * reflFactor;
  let im = losslessGamma.im * reflFactor;
  const mag = Math.hypot(re, im);
  let clampedToUnit = false;
  if (mag > 1) {
    re /= mag;
    im /= mag;
    clampedToUnit = true;
  }

  return {
    gamma: { re, im },
    losslessGamma,
    dKm,
    alphaNpPerKm,
    waveFactor,
    reflFactor,
    clampedToUnit,
  };
}

/**
 * Sample points along the logarithmic spiral Gamma(s) for s in [0, d/lambda]
 */
export function sampleLossySpiral(
  g,
  dOverLambda,
  alphaDbPerKm,
  lambdaMeters,
  direction = 'generator',
  steps = 96
) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const s = (dOverLambda * i) / steps;
    const res = rotateGammaLossy(g, s, alphaDbPerKm, lambdaMeters, direction);
    pts.push(res.gamma);
  }
  return pts;
}

/**
 * Standard Smith Chart Wavelengths Toward Generator (WTG) in [0, 0.5)
 * WTG = 0 at (-1, 0), increases clockwise: 0.125 at (0, 1), 0.25 at (1, 0), 0.375 at (0, -1)
 */
export function gammaToWTG(g) {
  const theta = Math.atan2(g.im, g.re); // (-pi, pi]
  let wtg = (Math.PI - theta) / (4 * Math.PI);
  wtg = ((wtg % 0.5) + 0.5) % 0.5;
  if (Math.abs(wtg - 0.5) < 1e-9) wtg = 0;
  return wtg;
}

/**
 * Wavelengths Toward Load (WTL) in [0, 0.5), increases counter-clockwise from (-1, 0)
 */
export function gammaToWTL(g) {
  const wtg = gammaToWTG(g);
  const wtl = (0.5 - wtg) % 0.5;
  return Math.abs(wtl - 0.5) < 1e-9 ? 0 : wtl;
}

export function vswrFromMag(mag) {
  if (mag >= 1 - 1e-9) return Infinity;
  return (1 + mag) / (1 - mag);
}

export function returnLossDb(mag) {
  if (mag <= 1e-12) return Infinity;
  return -20 * Math.log10(mag);
}

export function powerTransferRatio(mag) {
  return Math.max(0, 1 - mag * mag);
}

/**
 * Solve single-stub shunt matching problem.
 * Moves from load toward generator along main line of characteristic impedance Zc
 * until normalized admittance y(d) = 1 + j b, then adds a shunt stub of susceptance j b_s = -j b.
 */
export function solveSingleStubShunt(zL, stubType = 'short') {
  const gammaL = zToGamma(zL);
  const rho = cAbs(gammaL);

  if (rho < 1e-6) {
    return {
      alreadyMatched: true,
      gammaL,
      gammaY_L: { re: -gammaL.re, im: -gammaL.im },
      solutions: [],
    };
  }
  if (rho >= 1 - 1e-6) {
    return {
      purelyReactive: true,
      gammaL,
      gammaY_L: { re: -gammaL.re, im: -gammaL.im },
      solutions: [],
    };
  }

  const gammaY_L = { re: -gammaL.re, im: -gammaL.im };
  const wtgL = gammaToWTG(gammaY_L);

  // Intersection of |Gamma_y| = rho with g = 1 circle:
  // p_y = rho^2, q_y = +/- rho * sqrt(1 - rho^2)
  const py = rho * rho;
  const qyAbs = rho * Math.sqrt(Math.max(0, 1 - py));

  const candidates = [
    { re: py, im: qyAbs },
    { re: py, im: -qyAbs },
  ];

  const solutions = candidates.map((gammaY_match) => {
    const wtgMatch = gammaToWTG(gammaY_match);
    const dOverLambda = ((wtgMatch - wtgL) % 0.5 + 0.5) % 0.5;
    const yMatch = gammaToZ(gammaY_match); // g = 1, b = yMatch.im
    const bLine = yMatch.im;
    const bStub = -bLine;

    // On admittance plane:
    // Short-circuited stub starts at y = infinity -> Gamma_y = (+1, 0), WTG = 0.25
    // Open-circuited stub starts at y = 0 -> Gamma_y = (-1, 0), WTG = 0.0
    const gammaY_stub = zToGamma({ re: 0, im: bStub });
    const wtgStubTarget = gammaToWTG(gammaY_stub);
    const startWTG = stubType === 'short' ? 0.25 : 0.0;
    const stubOverLambda = ((wtgStubTarget - startWTG) % 0.5 + 0.5) % 0.5;

    // Also compute corresponding impedance point on the Z-chart (Gamma_z = -Gamma_y)
    const gammaZ_match = { re: -gammaY_match.re, im: -gammaY_match.im };

    return {
      dOverLambda,
      stubOverLambda,
      yMatch,
      bStub,
      gammaY_match,
      gammaZ_match,
      gammaY_stub,
    };
  });

  // Sort by shortest line length d/lambda first
  solutions.sort((a, b) => a.dOverLambda - b.dOverLambda);

  return {
    alreadyMatched: false,
    purelyReactive: false,
    gammaL,
    gammaY_L,
    rho,
    solutions,
  };
}

/**
 * Solve quarter-wave transformer matching:
 * 1) Move from load toward generator until z is purely real (r_min = 1/ROS or r_max = ROS).
 * 2) Insert lambda/4 section of Z_q = sqrt(Zc * Z_real).
 */
export function solveQuarterWave(zL, Zc = 50) {
  const gammaL = zToGamma(zL);
  const rho = cAbs(gammaL);
  if (rho < 1e-6) {
    return { alreadyMatched: true, gammaL, solutions: [] };
  }
  if (rho >= 1 - 1e-6) {
    return { purelyReactive: true, gammaL, solutions: [] };
  }
  const ros = vswrFromMag(rho);
  const wtgL = gammaToWTG(gammaL);

  const targets = [
    { label: 'Minimo di tensione (r < 1)', rTarget: 1 / ros, gammaTarget: { re: -rho, im: 0 } },
    { label: 'Massimo di tensione (r > 1)', rTarget: ros, gammaTarget: { re: rho, im: 0 } },
  ];

  const solutions = targets.map((t) => {
    const wtgT = gammaToWTG(t.gammaTarget);
    const dOverLambda = ((wtgT - wtgL) % 0.5 + 0.5) % 0.5;
    const zReal = t.rTarget * Zc;
    const zQuarter = Math.sqrt(Zc * zReal);
    return {
      label: t.label,
      dOverLambda,
      rTarget: t.rTarget,
      zReal,
      zQuarter,
      gammaTarget: t.gammaTarget,
    };
  });

  solutions.sort((a, b) => a.dOverLambda - b.dOverLambda);

  return {
    alreadyMatched: false,
    purelyReactive: false,
    gammaL,
    ros,
    solutions,
  };
}

/**
 * Formatting utilities
 */
export function fmtNum(val, decimals = 3) {
  if (!Number.isFinite(val)) return '∞';
  const cleaned = Math.abs(val) < 1e-9 ? 0 : val;
  return cleaned.toFixed(decimals);
}

export function fmtComplex(cVal, decimals = 2) {
  if (!Number.isFinite(cVal.re) || !Number.isFinite(cVal.im)) return '∞';
  const re = Math.abs(cVal.re) < 1e-9 ? 0 : cVal.re;
  const im = Math.abs(cVal.im) < 1e-9 ? 0 : cVal.im;
  const sign = im >= 0 ? '+' : '−';
  return `${re.toFixed(decimals)} ${sign} j${Math.abs(im).toFixed(decimals)}`;
}
