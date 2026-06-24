'use strict';

const PLATFORMS = {
  shopee:     { commission: 20, payment: 0,    fixedFee: 4.00, info: 'Shopee: 20% comissão + R$4,00 taxa fixa.' },
  ml_classic: { commission: 12, payment: 0,    fixedFee: 5.00, info: 'ML Clássico: ~12% + R$5,00 taxa fixa.' },
  ml_premium: { commission: 19, payment: 0,    fixedFee: 0,    info: 'ML Premium: ~19% comissão.' },
  direct:     { commission: 0,  payment: 3.49, fixedFee: 0,    info: 'Direto: ~3.49% gateway/PIX.' }
};

let currentPlatform = 'shopee';
let costChart = null;
let fixedOpen = false;

const $ = id => document.getElementById(id);
const num = id => parseFloat($(id)?.value) || 0;
const fmt = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = v => v.toFixed(1) + '%';

document.addEventListener('DOMContentLoaded', () => {
  initChart();
  attachFixedListeners();
  selectPlatform('shopee');
});

function attachFixedListeners() {
  ['energyCost', 'packagingCost', 'errorMargin'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('input', syncFixedLabels);
  });
}

function syncFixedLabels() {
  $('dEnergy').textContent = fmt(num('energyCost'));
  $('dPkg').textContent    = fmt(num('packagingCost'));
  $('dErr').textContent    = num('errorMargin').toFixed(0) + '%';
}

window.toggleFixedEdit = function () {
  fixedOpen = !fixedOpen;
  $('fixedEditPanel').style.display = fixedOpen ? 'block' : 'none';
  $('fixedEditBtn').classList.toggle('open', fixedOpen);
};

window.selectPlatform = function (platform) {
  currentPlatform = platform;
  document.querySelectorAll('.platform-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.platform === platform)
  );
};

// ── CALCULAR ─────────────────────────────────────────
window.runCalculation = function () {
  const salePrice      = num('salePrice');
  const filamentPrice  = num('filamentPrice');
  const filamentWeight = num('filamentWeight');

  // Validação básica
  if (!salePrice || !filamentPrice || !filamentWeight) {
    shakeForm();
    return;
  }

  const energy     = num('energyCost');
  const packaging  = num('packagingCost');
  const errRate    = num('errorMargin') / 100;

  const { commission, payment, fixedFee } = PLATFORMS[currentPlatform];
  const pctFee = (commission + payment) / 100;

  // Custos
  const materialCost   = (filamentWeight / 1000) * filamentPrice;
  const fixedCosts     = energy + packaging;
  const baseCost       = materialCost + fixedCosts;
  const errorAmount    = baseCost * errRate;
  const totalProduction = baseCost + errorAmount;

  const platformFees   = salePrice * pctFee + fixedFee;
  const totalCost      = totalProduction + platformFees;

  const profit = salePrice - totalCost;
  const margin = salePrice > 0 ? (profit / salePrice) * 100 : 0;
  const roi    = totalProduction > 0 ? (profit / totalProduction) * 100 : 0;
  const markup = totalCost > 0 ? (profit / totalCost) * 100 : 0;
  const minPrice = pctFee < 1 ? (totalProduction + fixedFee) / (1 - pctFee) : 0;
  const costPerG = filamentWeight > 0 ? materialCost / filamentWeight : 0;

  animateBtn();
  showResults({ profit, margin, roi, markup, salePrice, totalCost,
    materialCost, fixedCosts, errorAmount, platformFees, minPrice, costPerG });
  updateChart(materialCost, fixedCosts, errorAmount, platformFees);
};

function showResults(d) {
  const { profit, margin, roi, markup, salePrice, totalCost,
    materialCost, fixedCosts, errorAmount, platformFees, minPrice, costPerG } = d;

  // Mostrar card
  $('resultsEmpty').style.display = 'none';
  const card = $('resultsCard');
  card.classList.remove('show');
  void card.offsetWidth; // reflow para re-trigger animation
  card.classList.add('show');

  // Veredicto
  const vb = $('verdictBlock');
  vb.className = 'verdict-block';
  const vi = $('verdictIcon'), vt = $('verdictText'), vs = $('verdictSub');

  if (margin >= 40) {
    vb.classList.add('excellent');
    vi.textContent = '🚀';
    vt.textContent = 'Produto com Ótima Margem!';
    vs.textContent = `${pct(margin)} de margem — vale muito a pena vender.`;
  } else if (margin >= 25) {
    vb.classList.add('good');
    vi.textContent = '✅';
    vt.textContent = 'Produto Viável';
    vs.textContent = `${pct(margin)} de margem — boa oportunidade.`;
  } else if (margin >= 10) {
    vb.classList.add('warn');
    vi.textContent = '⚠️';
    vt.textContent = 'Margem Baixa';
    vs.textContent = `${pct(margin)} de margem — avalie se vale o esforço.`;
  } else if (margin >= 0) {
    vb.classList.add('warn');
    vi.textContent = '😐';
    vt.textContent = 'Quase no Limite';
    vs.textContent = `Apenas ${pct(margin)} de margem — preço mínimo: ${fmt(minPrice)}.`;
  } else {
    vb.classList.add('bad');
    vi.textContent = '❌';
    vt.textContent = 'Prejuízo';
    vs.textContent = `Custo total (${fmt(totalCost)}) maior que o preço de venda.`;
  }

  // Lucro e margem
  const pvEl = $('profitValue');
  pvEl.textContent = fmt(profit);
  pvEl.className = 'profit-value ' + (profit > 0 ? 'positive' : profit < 0 ? 'negative' : '');

  const mvEl = $('marginValue');
  mvEl.textContent = pct(margin);
  mvEl.className = 'profit-value ' + (margin >= 25 ? 'positive' : margin >= 10 ? 'warn' : 'negative');

  // Breakdown
  $('matCost').textContent          = fmt(materialCost);
  $('fixedCostDisplay').textContent = fmt(fixedCosts);
  $('errorDisplay').textContent     = fmt(errorAmount);
  $('platCost').textContent         = fmt(platformFees);
  $('totalCostDisplay').textContent = fmt(totalCost);
  $('salePriceDisplay').textContent = fmt(salePrice);

  // Métricas
  $('metRoi').textContent      = pct(roi);
  $('metMarkup').textContent   = pct(markup);
  $('metBreakeven').textContent = fmt(minPrice);
  $('metCostPerG').textContent  = 'R$ ' + costPerG.toFixed(4);
}

// ── CHART ─────────────────────────────────────────────
function initChart() {
  costChart = new Chart($('costChart').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Material', 'Energia + Embalagem', 'Margem de erro', 'Plataforma'],
      datasets: [{
        data: [1, 1, 1, 1],
        backgroundColor: ['#7c6fff', '#f59e0b', '#ff7c7c', '#63b3ed'],
        borderColor: '#161624', borderWidth: 3, hoverBorderWidth: 3
      }]
    },
    options: {
      responsive: true, cutout: '70%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#8888aa', font: { family: 'Inter', size: 10 }, boxWidth: 9, padding: 10, usePointStyle: true, pointStyle: 'circle' }
        },
        tooltip: { callbacks: { label: c => ` ${c.label}: ${fmt(c.parsed)}` } }
      },
      animation: { duration: 450 }
    }
  });
}

function updateChart(mat, fixed, error, plat) {
  const all = [mat, fixed, error, plat];
  const total = all.reduce((a, b) => a + b, 0);
  costChart.data.datasets[0].data = total > 0 ? all : [1, 1, 1, 1];
  costChart.update();
}

// ── UX HELPERS ────────────────────────────────────────
function animateBtn() {
  const btn = $('calcBtn');
  const txt = $('calcBtnText');
  btn.classList.add('loading');
  txt.textContent = 'Calculando...';
  setTimeout(() => {
    btn.classList.remove('loading');
    txt.textContent = 'Calcular Novamente';
  }, 400);
}

function shakeForm() {
  // Destaca campos vazios
  ['salePrice', 'filamentPrice', 'filamentWeight'].forEach(id => {
    const wrap = $(id)?.closest('.main-input-wrap');
    if (wrap && !num(id)) {
      wrap.style.borderColor = '#ef4444';
      wrap.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.2)';
      setTimeout(() => { wrap.style.borderColor = ''; wrap.style.boxShadow = ''; }, 1800);
    }
  });
}
