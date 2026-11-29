"use strict";

const $ = id => document.getElementById(id);
const format = (value, digits = 4) => Number(value).toLocaleString("it-IT", {
  maximumFractionDigits: digits,
  minimumFractionDigits: digits
});

function switchTab(name) {
  const theory = name === "theory";
  $("tabTheory").setAttribute("aria-selected", String(theory));
  $("tabData").setAttribute("aria-selected", String(!theory));
  $("theory").hidden = !theory;
  $("data").hidden = theory;
}

$("tabTheory").addEventListener("click", () => switchTab("theory"));
$("tabData").addEventListener("click", () => switchTab("data"));

function parseDataset(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Inserisci almeno due coppie di dati.");
  if (lines.length > 5000) throw new Error("Massimo 5000 coppie.");

  const points = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/,/g, " ").replace(/;/g, " ").replace(/\t/g, " ");
    const values = line.trim().split(/\s+/);
    if (values.length !== 2) throw new Error(`Riga ${i + 1}: serve una coppia x,y.`);
    const x = Number(values[0].replace(",", "."));
    const y = Number(values[1].replace(",", "."));
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Riga ${i + 1}: i valori devono essere numerici.`);
    points.push({x, y});
  }
  return points;
}

function analyze(points) {
  const n = points.length;
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / n;
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  if (sxx === 0 || syy === 0) throw new Error("Almeno una delle due variabili deve avere varianza diversa da zero.");

  const bYOnX = sxy / sxx;
  const aYOnX = meanY - bYOnX * meanX;
  const bXOnY = sxy / syy;
  const aXOnY = meanX - bXOnY * meanY;
  const r = sxy / Math.sqrt(sxx * syy);
  const signedGeometric = Math.sign(r) * Math.sqrt(Math.abs(bYOnX * bXOnY));

  let sseY = 0, sseX = 0;
  for (const p of points) {
    sseY += (p.y - (aYOnX + bYOnX * p.x)) ** 2;
    sseX += (p.x - (aXOnY + bXOnY * p.y)) ** 2;
  }

  return {n, meanX, meanY, sxx, syy, sxy, bYOnX, aYOnX, bXOnY, aXOnY, r, signedGeometric, sseY, sseX};
}

function drawScatter(points, result) {
  const canvas = $("scatter");
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const left = 58, right = w - 24, top = 20, bottom = h - 42;

  let minX = Math.min(...points.map(p => p.x));
  let maxX = Math.max(...points.map(p => p.x));
  let minY = Math.min(...points.map(p => p.y));
  let maxY = Math.max(...points.map(p => p.y));
  const dx = maxX - minX || 1, dy = maxY - minY || 1;
  minX -= dx * 0.08; maxX += dx * 0.08;
  minY -= dy * 0.08; maxY += dy * 0.08;

  const xp = x => left + (x - minX) / (maxX - minX) * (right - left);
  const yp = y => bottom - (y - minY) / (maxY - minY) * (bottom - top);

  ctx.strokeStyle = "#dde3e8";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const x = left + (right - left) * i / 5;
    const y = top + (bottom - top) * i / 5;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }

  ctx.fillStyle = "#225d9c";
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(xp(p.x), yp(p.y), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.strokeStyle = "#ce8951";
  ctx.lineWidth = 2;
  ctx.moveTo(xp(minX), yp(result.aYOnX + result.bYOnX * minX));
  ctx.lineTo(xp(maxX), yp(result.aYOnX + result.bYOnX * maxX));
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = "#3c8462";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.moveTo(xp(result.aXOnY + result.bXOnY * minY), yp(minY));
  ctx.lineTo(xp(result.aXOnY + result.bXOnY * maxY), yp(maxY));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#697480";
  ctx.font = "12px Arial";
  ctx.textAlign = "center";
  for (let i = 0; i <= 5; i++) {
    const x = minX + (maxX - minX) * i / 5;
    ctx.fillText(format(x, 1), left + (right - left) * i / 5, bottom + 24);
  }
  ctx.textAlign = "right";
  for (let i = 0; i <= 5; i++) {
    const y = minY + (maxY - minY) * i / 5;
    ctx.fillText(format(y, 1), left - 8, bottom - (bottom - top) * i / 5 + 4);
  }
}

function calculate() {
  try {
    const points = parseDataset($("dataset").value);
    const result = analyze(points);
    $("error").hidden = true;
    $("results").hidden = false;
    $("rValue").textContent = format(result.r, 5);
    $("lineY").textContent = `y = ${format(result.aYOnX, 4)} ${result.bYOnX >= 0 ? "+" : "-"} ${format(Math.abs(result.bYOnX), 4)}x`;
    $("lineX").textContent = `x = ${format(result.aXOnY, 4)} ${result.bXOnY >= 0 ? "+" : "-"} ${format(Math.abs(result.bXOnY), 4)}y`;
    $("geometric").textContent = format(result.signedGeometric, 5);
    $("verification").textContent =
      `b_(Y|X) = ${format(result.bYOnX, 6)}\n` +
      `b_(X|Y) = ${format(result.bXOnY, 6)}\n` +
      `b_(Y|X) × b_(X|Y) = ${format(result.bYOnX * result.bXOnY, 6)} = r² = ${format(result.r * result.r, 6)}\n` +
      `r verificato = ${format(result.signedGeometric, 6)}\n` +
      `Scarto assoluto dal r = ${format(Math.abs(result.r - result.signedGeometric), 10)}`;

    let strength = "correlazione lineare assente o molto debole";
    if (Math.abs(result.r) >= 0.8) strength = "correlazione lineare forte";
    else if (Math.abs(result.r) >= 0.5) strength = "correlazione lineare moderata";
    else if (Math.abs(result.r) >= 0.2) strength = "correlazione lineare debole";
    const direction = result.r >= 0 ? "positiva" : "negativa";
    $("interpretation").textContent =
      `Sul campione di n=${result.n} coppie abbiamo r=${format(result.r, 5)}, quindi ${strength} ${direction}. ` +
      `La retta minima per Y rispetto a X ha errore quadratico totale SSE=${format(result.sseY, 4)}; ` +
      `quella minima per X rispetto a Y ha SSE=${format(result.sseX, 4)}.`;
    drawScatter(points, result);
  } catch (error) {
    $("error").textContent = error.message;
    $("error").hidden = false;
    $("results").hidden = true;
  }
}

$("calculate").addEventListener("click", calculate);
$("examplePositive").addEventListener("click", () => {
  $("dataset").value = "1,2\n2,3.5\n3,5\n4,6.5\n5,8\n6,9\n7,11";
  calculate();
});
$("exampleNegative").addEventListener("click", () => {
  $("dataset").value = "1,10\n2,9\n3,7.5\n4,6\n5,5.5\n6,3\n7,2";
  calculate();
});
$("exampleWeak").addEventListener("click", () => {
  $("dataset").value = "1,4\n2,8\n3,3\n4,7\n5,5\n6,10\n7,4\n8,9\n9,6";
  calculate();
});
$("exampleIndependent").addEventListener("click", () => {
  let seedX = 177, seedY = 919;
  const lines = [];
  for (let i = 0; i < 30; i++) {
    seedX = (seedX * 48271) % 2147483647;
    seedY = (seedY * 48271) % 2147483647;
    const x = (seedX / 2147483647 * 100).toFixed(3);
    const y = (seedY / 2147483647 * 100).toFixed(3);
    lines.push(`${x},${y}`);
  }
  $("dataset").value = lines.join("\n");
  calculate();
});

calculate();
