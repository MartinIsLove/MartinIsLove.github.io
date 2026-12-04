"use strict";

const $ = id => document.getElementById(id);
const format = (value, digits = 4) => Number(value).toLocaleString("it-IT", {
  maximumFractionDigits: digits,
  minimumFractionDigits: digits
});

function logFactorial(n) {
  let total = 0;
  for (let i = 2; i <= n; i++) total += Math.log(i);
  return total;
}

function densityAt(x, rate, shape) {
  if (x < 0) return 0;
  if (x === 0) return shape === 1 ? rate : 0;
  return Math.exp(shape * Math.log(rate) + (shape - 1) * Math.log(x) -
    rate * x - logFactorial(shape - 1));
}

function drawDensityChart(canvas, samples, rate, shape) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width, height = canvas.height;
  const left = 58, right = width - 18, top = 18, bottom = height - 42;
  const sorted = samples.slice().sort((a, b) => a - b);
  const quantile = sorted[Math.floor((sorted.length - 1) * 0.995)];
  const theoreticalRange = (shape + 4 * Math.sqrt(shape) + 4) / rate;
  const maxX = Math.max(quantile * 1.08, theoreticalRange, 0.1);
  const bins = Math.max(10, Math.min(34, Math.ceil(Math.sqrt(samples.length))));
  const binWidth = maxX / bins;
  const counts = new Array(bins).fill(0);
  for (const value of samples) {
    const index = Math.floor(value / binWidth);
    if (index >= 0 && index < bins) counts[index]++;
  }
  const empirical = counts.map(count => count / (samples.length * binWidth));
  let maxY = Math.max(...empirical);
  for (let i = 0; i <= 160; i++) {
    maxY = Math.max(maxY, densityAt(maxX * i / 160, rate, shape));
  }
  maxY *= 1.12;
  ctx.clearRect(0, 0, width, height);
  const xp = x => left + x / maxX * (right - left);
  const yp = y => bottom - y / maxY * (bottom - top);

  ctx.strokeStyle = "#e1e5e9";
  ctx.fillStyle = "#697480";
  ctx.font = "12px Arial";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const y = maxY * i / 4;
    ctx.beginPath();
    ctx.moveTo(left, yp(y));
    ctx.lineTo(right, yp(y));
    ctx.stroke();
    ctx.fillText(format(y, 2), left - 7, yp(y) + 4);
  }
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const x = maxX * i / 5;
    ctx.fillText(format(x, 2), xp(x), bottom + 21);
  }

  ctx.fillStyle = "#225d9c";
  for (let i = 0; i < bins; i++) {
    const barHeight = bottom - yp(empirical[i]);
    ctx.fillRect(xp(i * binWidth) + 1, yp(empirical[i]),
      Math.max(1, (right - left) / bins - 2), barHeight);
  }

  ctx.beginPath();
  ctx.strokeStyle = "#ce8951";
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= 200; i++) {
    const x = maxX * i / 200;
    const y = densityAt(x, rate, shape);
    if (i === 0) ctx.moveTo(xp(x), yp(y));
    else ctx.lineTo(xp(x), yp(y));
  }
  ctx.stroke();
}

function simulate() {
  const rate = Number($("poissonRate").value);
  const order = Number($("arrivalOrder").value);
  const replications = Number($("replications").value);
  const error = $("poissonError");
  try {
    if (!Number.isFinite(rate) || rate <= 0 || rate > 100) throw new Error("Il tasso λ deve essere compreso fra 0 e 100.");
    if (!Number.isInteger(order) || order < 1 || order > 20) throw new Error("L'ordine dell'arrivo k deve essere un intero fra 1 e 20.");
    if (!Number.isInteger(replications) || replications < 100 || replications > 20000) throw new Error("Il numero di repliche deve essere un intero fra 100 e 20000.");

    const waits = [];
    const arrivals = [];
    for (let run = 0; run < replications; run++) {
      let arrivalTime = 0;
      for (let i = 0; i < order; i++) {
        const wait = -Math.log(1 - Math.random()) / rate;
        waits.push(wait);
        arrivalTime += wait;
      }
      arrivals.push(arrivalTime);
    }

    const meanWait = waits.reduce((sum, value) => sum + value, 0) / waits.length;
    const meanArrival = arrivals.reduce((sum, value) => sum + value, 0) / arrivals.length;
    $("waitMean").textContent = format(1 / rate);
    $("waitObserved").textContent = format(meanWait);
    $("arrivalMean").textContent = format(order / rate);
    $("arrivalObserved").textContent = format(meanArrival);
    drawDensityChart($("waitChart"), waits, rate, 1);
    drawDensityChart($("arrivalChart"), arrivals, rate, order);
    $("poissonInterpretation").textContent =
      `Sono stati simulati ${replications} processi indipendenti: ${waits.length.toLocaleString("it-IT")} interarrivi e ${replications} tempi T${order}. ` +
      `Le medie empiriche (${format(meanWait)} e ${format(meanArrival)}) si confrontano con le attese teoriche 1/λ=${format(1 / rate)} e k/λ=${format(order / rate)}.`;
    $("poissonResults").hidden = false;
    error.hidden = true;
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
    $("poissonResults").hidden = true;
  }
}

$("simulatePoisson").addEventListener("click", simulate);
simulate();

function parsePoints(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < 3) throw new Error("Inserisci almeno tre coppie di dati.");
  if (lines.length > 5000) throw new Error("Il dataset può contenere al massimo 5000 coppie.");
  return lines.map((line, index) => {
    const fields = line.replace(/[,;\t]/g, " ").trim().split(/\s+/);
    if (fields.length !== 2) throw new Error(`Riga ${index + 1}: serve una coppia x,y.`);
    const x = Number(fields[0]), y = Number(fields[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Riga ${index + 1}: i valori devono essere numerici e finiti.`);
    return {x, y};
  });
}

function solve3(matrix, vector) {
  const a = matrix.map((row, i) => row.slice().concat(vector[i]));
  for (let column = 0; column < 3; column++) {
    let pivot = column;
    for (let row = column + 1; row < 3; row++) {
      if (Math.abs(a[row][column]) > Math.abs(a[pivot][column])) pivot = row;
    }
    if (Math.abs(a[pivot][column]) < 1e-12) {
      throw new Error("La regressione quadratica non è identificabile: servono almeno tre valori distinti di x.");
    }
    [a[column], a[pivot]] = [a[pivot], a[column]];
    const divisor = a[column][column];
    for (let j = column; j < 4; j++) a[column][j] /= divisor;
    for (let row = 0; row < 3; row++) {
      if (row === column) continue;
      const factor = a[row][column];
      for (let j = column; j < 4; j++) a[row][j] -= factor * a[column][j];
    }
  }
  return a.map(row => row[3]);
}

function fit(points) {
  const n = points.length;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;
  const uniqueX = new Set(points.map(point => point.x));
  if (uniqueX.size < 3) throw new Error("La regressione quadratica richiede almeno tre valori distinti di x.");

  const scale = Math.sqrt(points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0) / n);
  const syy = points.reduce((sum, point) => sum + (point.y - meanY) ** 2, 0);
  if (scale === 0) throw new Error("I valori di x devono variare.");
  if (syy === 0) throw new Error("I valori di y devono variare per calcolare R² e la correlazione.");

  let sxx = 0, sxy = 0;
  const sums = [0, 0, 0, 0, 0];
  const rhs = [0, 0, 0];
  for (const point of points) {
    const dx = point.x - meanX;
    sxx += dx * dx;
    sxy += dx * (point.y - meanY);
    const z = dx / scale;
    const powers = [1, z, z * z, z * z * z, z * z * z * z];
    for (let j = 0; j < 5; j++) sums[j] += powers[j];
    for (let j = 0; j < 3; j++) rhs[j] += powers[j] * point.y;
  }

  const normalized = solve3([
    [sums[0], sums[1], sums[2]],
    [sums[1], sums[2], sums[3]],
    [sums[2], sums[3], sums[4]]
  ], rhs);
  const [A, B, C] = normalized;
  const c = C / (scale * scale);
  const b = B / scale - 2 * C * meanX / (scale * scale);
  const a = A - B * meanX / scale + C * meanX * meanX / (scale * scale);
  const linearB = sxy / sxx;
  const linearA = meanY - linearB * meanX;
  let sseQuadratic = 0, sseLinear = 0;
  for (const point of points) {
    sseQuadratic += (point.y - (A + B * ((point.x - meanX) / scale) + C * ((point.x - meanX) / scale) ** 2)) ** 2;
    sseLinear += (point.y - (linearA + linearB * point.x)) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  const r2 = r * r;
  const quadraticR2 = Math.min(1, Math.max(0, 1 - sseQuadratic / syy));
  const linearR2 = Math.min(1, Math.max(0, 1 - sseLinear / syy));
  return {a, b, c, linearA, linearB, r, r2, linearR2, quadraticR2, sseQuadratic, sseLinear};
}

function drawQuadraticChart(points, result) {
  const canvas = $("quadraticChart");
  const ctx = canvas.getContext("2d");
  const width = canvas.width, height = canvas.height;
  const left = 58, right = width - 20, top = 20, bottom = height - 43;
  let minX = Math.min(...points.map(point => point.x));
  let maxX = Math.max(...points.map(point => point.x));
  const xRange = maxX - minX || 1;
  minX -= xRange * 0.08;
  maxX += xRange * 0.08;
  const curveValues = [];
  for (let i = 0; i <= 100; i++) {
    const x = minX + (maxX - minX) * i / 100;
    curveValues.push(result.linearA + result.linearB * x, result.a + result.b * x + result.c * x * x);
  }
  const allY = points.map(point => point.y).concat(curveValues);
  let minY = Math.min(...allY), maxY = Math.max(...allY);
  const yRange = maxY - minY || 1;
  minY -= yRange * 0.08;
  maxY += yRange * 0.08;
  const xp = x => left + (x - minX) / (maxX - minX) * (right - left);
  const yp = y => bottom - (y - minY) / (maxY - minY) * (bottom - top);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#e1e5e9";
  ctx.fillStyle = "#697480";
  ctx.font = "12px Arial";
  ctx.textAlign = "right";
  for (let i = 0; i <= 5; i++) {
    const y = minY + (maxY - minY) * i / 5;
    ctx.beginPath();
    ctx.moveTo(left, yp(y));
    ctx.lineTo(right, yp(y));
    ctx.stroke();
    ctx.fillText(format(y, 1), left - 7, yp(y) + 4);
  }
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const x = minX + (maxX - minX) * i / 5;
    ctx.fillText(format(x, 1), xp(x), bottom + 23);
  }

  ctx.fillStyle = "#225d9c";
  for (const point of points) {
    ctx.beginPath();
    ctx.arc(xp(point.x), yp(point.y), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawCurve = (fn, color, dashed) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash(dashed ? [7, 5] : []);
    for (let i = 0; i <= 120; i++) {
      const x = minX + (maxX - minX) * i / 120;
      if (i === 0) ctx.moveTo(xp(x), yp(fn(x)));
      else ctx.lineTo(xp(x), yp(fn(x)));
    }
    ctx.stroke();
  };
  drawCurve(x => result.linearA + result.linearB * x, "#3c8462", true);
  drawCurve(x => result.a + result.b * x + result.c * x * x, "#ce8951", false);
}

function quadraticEquation(a, b, c) {
  return `y = ${format(a)} ${b < 0 ? "−" : "+"} ${format(Math.abs(b))}x ${c < 0 ? "−" : "+"} ${format(Math.abs(c))}x²`;
}

function calculateQuadratic() {
  const error = $("quadraticError");
  try {
    const points = parsePoints($("quadraticData").value);
    const result = fit(points);
    $("linearEquation").textContent = `y = ${format(result.linearA)} ${result.linearB < 0 ? "−" : "+"} ${format(Math.abs(result.linearB))}x`;
    $("quadraticEquation").textContent = quadraticEquation(result.a, result.b, result.c);
    $("pearsonResult").textContent = `r = ${format(result.r, 5)} · r² = ${format(result.r2, 5)}`;
    $("quadraticR2").textContent = format(result.quadraticR2, 5);
    const difference = result.quadraticR2 - result.r2;
    let interpretation;
    if (difference < 1e-8) {
      interpretation = `R² quadratico (${format(result.quadraticR2, 5)}) coincide, entro la precisione numerica, con r² (${format(result.r2, 5)}): il termine quadratico non aggiunge una quota apprezzabile di variabilità spiegata.`;
    } else {
      interpretation = `R² quadratico (${format(result.quadraticR2, 5)}) supera r² (${format(result.r2, 5)}) di ${format(difference, 5)}. La parabola cattura una componente non lineare che la correlazione di Pearson fra x e y non misura.`;
    }
    interpretation += ` Sul campione, SSE lineare=${format(result.sseLinear)} e SSE quadratica=${format(result.sseQuadratic)}.`;
    $("quadraticInterpretation").textContent = interpretation;
    drawQuadraticChart(points, result);
    $("quadraticResults").hidden = false;
    error.hidden = true;
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
    $("quadraticResults").hidden = true;
  }
}

$("fitQuadratic").addEventListener("click", calculateQuadratic);
$("curvedExample").addEventListener("click", () => {
  $("quadraticData").value = "-4,16.5\n-3,9.5\n-2,5.3\n-1,1.8\n0,1.2\n1,2.1\n2,4.7\n3,10.4\n4,16.2";
  calculateQuadratic();
});
$("linearExample").addEventListener("click", () => {
  $("quadraticData").value = "0,1\n1,3\n2,5\n3,7\n4,9\n5,11\n6,13\n7,15";
  calculateQuadratic();
});
calculateQuadratic();
