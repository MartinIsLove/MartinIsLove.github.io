"use strict";

const $ = id => document.getElementById(id);
const format = (value, digits = 4) => Number(value).toLocaleString("it-IT", {
  maximumFractionDigits: digits,
  minimumFractionDigits: digits
});

function normalRandom() {
  const u1 = Math.max(Number.EPSILON, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function drawProcessChart(canvas, series, theoretical, horizon) {
  const ctx = canvas.getContext("2d");
  const {width, height} = canvas;
  const left = 62, right = width - 18, top = 18, bottom = height - 38;
  const values = theoretical.concat(...series);
  let minY = Math.min(...values), maxY = Math.max(...values);
  const range = maxY - minY || Math.max(1, Math.abs(maxY) * 0.1);
  minY -= range * 0.1;
  maxY += range * 0.1;
  const xp = index => left + index / (theoretical.length - 1) * (right - left);
  const yp = value => bottom - (value - minY) / (maxY - minY) * (bottom - top);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#e1e5e9";
  ctx.fillStyle = "#697480";
  ctx.font = "12px Arial";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const value = minY + (maxY - minY) * i / 4;
    ctx.beginPath();
    ctx.moveTo(left, yp(value));
    ctx.lineTo(right, yp(value));
    ctx.stroke();
    ctx.fillText(format(value, 2), left - 7, yp(value) + 4);
  }
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const t = horizon * i / 5;
    ctx.fillText(format(t, 1), left + i / 5 * (right - left), bottom + 22);
  }
  for (const path of series) {
    ctx.beginPath();
    ctx.strokeStyle = "rgba(34, 93, 156, 0.34)";
    ctx.lineWidth = 1.4;
    path.forEach((value, index) => {
      if (index === 0) ctx.moveTo(xp(index), yp(value));
      else ctx.lineTo(xp(index), yp(value));
    });
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.strokeStyle = "#ce8951";
  ctx.lineWidth = 2.5;
  theoretical.forEach((value, index) => {
    if (index === 0) ctx.moveTo(xp(index), yp(value));
    else ctx.lineTo(xp(index), yp(value));
  });
  ctx.stroke();
}

function simulateProcesses() {
  const initial = Number($("processInitial").value);
  const drift = Number($("processDrift").value);
  const volatility = Number($("processVolatility").value);
  const kappa = Number($("processKappa").value);
  const theta = Number($("processTheta").value);
  const horizon = Number($("processHorizon").value);
  const steps = Number($("processSteps").value);
  const pathCount = Number($("processPaths").value);
  const error = $("processError");
  try {
    if (!Number.isFinite(initial) || initial <= 0 || initial > 1000) throw new Error("Il valore iniziale deve essere compreso fra 0 e 1000.");
    if (!Number.isFinite(drift) || drift < -2 || drift > 2) throw new Error("Il drift μ deve essere compreso fra -2 e 2.");
    if (!Number.isFinite(volatility) || volatility < 0 || volatility > 3) throw new Error("La volatilità σ deve essere compresa fra 0 e 3.");
    if (!Number.isFinite(kappa) || kappa <= 0 || kappa > 10) throw new Error("Il parametro κ deve essere compreso fra 0 e 10.");
    if (!Number.isFinite(theta) || Math.abs(theta) > 1000) throw new Error("Il livello θ deve essere compreso fra -1000 e 1000.");
    if (!Number.isFinite(horizon) || horizon <= 0 || horizon > 100) throw new Error("L'orizzonte T deve essere compreso fra 0 e 100.");
    if (!Number.isInteger(steps) || steps < 20 || steps > 1000) throw new Error("Il numero di passi deve essere un intero fra 20 e 1000.");
    if (!Number.isInteger(pathCount) || pathCount < 1 || pathCount > 30) throw new Error("Il numero di traiettorie deve essere un intero fra 1 e 30.");
    const dt = horizon / steps;
    const gbmPaths = [];
    const ouPaths = [];
    for (let path = 0; path < pathCount; path++) {
      const gbm = [initial], ou = [initial];
      let s = initial, x = initial;
      const ouDecay = Math.exp(-kappa * dt);
      const ouNoiseScale = volatility * Math.sqrt((1 - ouDecay * ouDecay) / (2 * kappa));
      for (let step = 0; step < steps; step++) {
        const z = normalRandom();
        const dW = Math.sqrt(dt) * z;
        s *= Math.exp((drift - volatility * volatility / 2) * dt + volatility * dW);
        x = theta + (x - theta) * ouDecay + ouNoiseScale * z;
        gbm.push(s);
        ou.push(x);
      }
      gbmPaths.push(gbm);
      ouPaths.push(ou);
    }

    const gbmMean = gbmPaths.reduce((sum, path) => sum + path[steps], 0) / pathCount;
    const ouMean = ouPaths.reduce((sum, path) => sum + path[steps], 0) / pathCount;
    const gbmExpected = initial * Math.exp(drift * horizon);
    const ouExpected = theta + (initial - theta) * Math.exp(-kappa * horizon);
    const gbmTheory = [], ouTheory = [];
    for (let step = 0; step <= steps; step++) {
      const t = horizon * step / steps;
      gbmTheory.push(initial * Math.exp(drift * t));
      ouTheory.push(theta + (initial - theta) * Math.exp(-kappa * t));
    }

    $("gbmObserved").textContent = format(gbmMean);
    $("gbmExpected").textContent = format(gbmExpected);
    $("ouObserved").textContent = format(ouMean);
    $("ouExpected").textContent = format(ouExpected);
    drawProcessChart($("gbmChart"), gbmPaths, gbmTheory, horizon);
    drawProcessChart($("ouChart"), ouPaths, ouTheory, horizon);
    $("processInterpretation").textContent =
      `Sono mostrate ${pathCount} traiettorie su ${steps} passi. Il GBM non ha un livello di equilibrio e la sua media teorica finale è ${format(gbmExpected)}; l'OU è richiamato verso θ=${format(theta)} e la sua media teorica finale è ${format(ouExpected)}. Le medie simulate (${format(gbmMean)} e ${format(ouMean)}) variano per effetto del campionamento.`;
    $("processResults").hidden = false;
    error.hidden = true;
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
    $("processResults").hidden = true;
  }
}

function drawLimitChart(canvas, binomial, poisson, maxK) {
  const ctx = canvas.getContext("2d");
  const {width, height} = canvas;
  const left = 58, right = width - 18, top = 18, bottom = height - 42;
  const shown = maxK + 1;
  const maxY = Math.max(...binomial.slice(0, shown), ...poisson.slice(0, shown)) * 1.15 || 1;
  const xp = k => left + k / Math.max(1, maxK) * (right - left);
  const yp = value => bottom - value / maxY * (bottom - top);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#e1e5e9";
  ctx.fillStyle = "#697480";
  ctx.font = "12px Arial";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const value = maxY * i / 4;
    ctx.beginPath();
    ctx.moveTo(left, yp(value));
    ctx.lineTo(right, yp(value));
    ctx.stroke();
    ctx.fillText(format(value, 3), left - 7, yp(value) + 4);
  }
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const k = Math.round(maxK * i / 5);
    ctx.fillText(String(k), xp(k), bottom + 22);
  }
  const barWidth = Math.max(1, (right - left) / shown * 0.72);
  for (let k = 0; k <= maxK; k++) {
    const y = yp(binomial[k]);
    ctx.fillStyle = "rgba(34, 93, 156, 0.72)";
    ctx.fillRect(xp(k) - barWidth / 2, y, barWidth, bottom - y);
  }
  ctx.beginPath();
  ctx.strokeStyle = "#ce8951";
  ctx.fillStyle = "#ce8951";
  ctx.lineWidth = 2;
  for (let k = 0; k <= maxK; k++) {
    const x = xp(k), y = yp(poisson[k]);
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.stroke();
}

function comparePoisson() {
  const lambda = Number($("poissonLambda").value);
  const n = Number($("multinomialN").value);
  const error = $("limitError");
  try {
    if (!Number.isFinite(lambda) || lambda <= 0 || lambda > 20) throw new Error("λ deve essere compreso fra 0 e 20.");
    if (!Number.isInteger(n) || n < 1 || n > 10000) throw new Error("n deve essere un intero fra 1 e 10000.");
    if (lambda > n) throw new Error("Per p = λ/n essere una probabilità, occorre λ ≤ n.");
    const maxK = Math.max(n, Math.ceil(lambda + 12 * Math.sqrt(lambda + 1) + 30));
    const binomial = new Array(maxK + 1).fill(0);
    const poisson = new Array(maxK + 1).fill(0);
    const p = lambda / n;
    if (p === 1) binomial[n] = 1;
    else binomial[0] = Math.exp(n * Math.log1p(-p));
    poisson[0] = Math.exp(-lambda);
    for (let k = 1; k <= maxK; k++) {
      poisson[k] = poisson[k - 1] * lambda / k;
      if (p < 1 && k <= n) binomial[k] = binomial[k - 1] * ((n - k + 1) / k) * (p / (1 - p));
    }
    let totalVariation = 0, maxDifference = 0;
    for (let k = 0; k <= maxK; k++) {
      const difference = Math.abs(binomial[k] - poisson[k]);
      totalVariation += difference;
      maxDifference = Math.max(maxDifference, difference);
    }
    let poissonTail = 0;
    let tailTerm = poisson[maxK] * lambda / (maxK + 1);
    maxDifference = Math.max(maxDifference, tailTerm);
    for (let k = maxK + 1; tailTerm > 0; k++) {
      poissonTail += tailTerm;
      if (tailTerm <= Number.EPSILON * poissonTail) break;
      tailTerm *= lambda / (k + 1);
    }
    totalVariation = (totalVariation + poissonTail) / 2;
    const visibleMax = Math.min(maxK, Math.ceil(lambda + 5 * Math.sqrt(lambda + 1) + 5));
    $("limitLambda").textContent = format(lambda, 2);
    $("limitN").textContent = n.toLocaleString("it-IT");
    $("totalVariation").textContent = format(totalVariation, 6);
    $("maxDifference").textContent = format(maxDifference, 6);
    drawLimitChart($("poissonChart"), binomial, poisson, visibleMax);
    $("limitInterpretation").textContent =
      `A λ=${format(lambda, 2)} fissato, la distribuzione Binomiale(${n}, ${format(p, 5)}) approssima la Poisson(${format(lambda, 2)}). La distanza di variazione totale è ${format(totalVariation, 6)}; aumentando n con λ invariato, questa distanza tende a zero. Il grafico mostra i valori di k fino a ${visibleMax}; il calcolo della distanza include anche la coda Poisson oltre il supporto binomiale.`;
    $("limitResults").hidden = false;
    error.hidden = true;
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
    $("limitResults").hidden = true;
  }
}

$("simulateProcesses").addEventListener("click", simulateProcesses);
$("comparePoisson").addEventListener("click", comparePoisson);
simulateProcesses();
comparePoisson();
