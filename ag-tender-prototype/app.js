// Data mocks
const MOCK_TENDERS = [
  { id: 1, title: 'Поставка семян подсолнечника', company: 'AgroSeed LLC', rating: 'A', verified: true, guarantee: true, amount: 1200000 },
  { id: 2, title: 'Закупка минеральных удобрений', company: 'FertiPro', rating: 'B', verified: true, guarantee: false, amount: 800000 },
  { id: 3, title: 'Поставка зерноуборочных комбайнов', company: 'HarvestTech', rating: 'A', verified: false, guarantee: true, amount: 5400000 },
  { id: 4, title: 'Поставка ГСМ', company: 'FuelCo', rating: 'C', verified: true, guarantee: false, amount: 2500000 },
  { id: 5, title: 'Поставка кормов', company: 'FeedMart', rating: 'B', verified: true, guarantee: true, amount: 400000 },
  { id: 6, title: 'Закупка тракторов', company: 'AgroMach', rating: 'A', verified: true, guarantee: true, amount: 7200000 },
];

const MOCK_REVIEWS = [
  { company: 'AgroSeed LLC', text: 'Сделка под гарантией прошла быстро. Рассрочка позволила увеличить объём закупки.', result: '+18% экономии' },
  { company: 'FertiPro', text: 'Интеграция с госреестрами помогла быстрее пройти комплаенс.', result: 'Проверено' },
  { company: 'HarvestTech', text: 'Поддержка на каждом шаге, удобный документооборот.', result: '5/5' },
];

// Utilities
function $(selector, root = document) { return root.querySelector(selector); }
function $all(selector, root = document) { return Array.from(root.querySelectorAll(selector)); }
function openModal(el) { el.setAttribute('aria-hidden', 'false'); }
function closeModal(el) { el.setAttribute('aria-hidden', 'true'); }

// Tender rendering
function renderTenders(filter = 'all', onlyVerified = false, onlyGuarantee = false) {
  const list = $('#tenderList');
  if (!list) return;
  list.innerHTML = '';
  let data = [...MOCK_TENDERS];
  if (filter !== 'all') {
    const allowed = ['A', 'B', 'C'].slice(0, ['A','B','C'].indexOf(filter) + 1);
    data = data.filter(t => allowed.includes(t.rating));
  }
  if (onlyVerified) data = data.filter(t => t.verified);
  if (onlyGuarantee) data = data.filter(t => t.guarantee);

  data.forEach(t => {
    const card = document.createElement('div');
    card.className = 'tender';
    card.innerHTML = `
      <div class="tender__top">
        <div class="tender__title">${t.title}</div>
        <div class="tender__rating">${t.rating} <span class="badge ${t.verified ? 'badge--verified' : ''}" title="${t.verified ? 'Проверено по госреестрам' : 'Не проверено'}">${t.verified ? 'Проверено' : 'Непроверено'}</span></div>
      </div>
      <div class="tender__meta">
        <span>${t.company}</span>
        <span>•</span>
        <span>Сумма: ${t.amount.toLocaleString('ru-RU')} ₽</span>
        ${t.guarantee ? '<span class="tender__guarantee" title="Гарантия сделки">Гарантия сделки</span>' : ''}
      </div>
      <div class="tender__actions">
        <button class="btn btn--ghost" data-view>Детали</button>
        <button class="btn" data-participate>Участвовать</button>
      </div>
    `;
    card.querySelector('[data-participate]').addEventListener('click', () => {
      // quick feedback animation
      card.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.98)' }, { transform: 'scale(1)' }], { duration: 200 });
      // open calculator to illustrate financing during participation
      const calc = $('#calcModal');
      if (calc) openModal(calc);
    });
    card.querySelector('[data-view]').addEventListener('click', () => {
      const modal = $('#ratingModal');
      if (modal) openModal(modal);
    });
    list.appendChild(card);
  });
}

// Reviews
function renderReviews() {
  const root = $('#reviews');
  if (!root) return;
  root.innerHTML = '';
  MOCK_REVIEWS.forEach(r => {
    const el = document.createElement('div');
    el.className = 'review';
    el.innerHTML = `
      <div class="review__head"><strong>${r.company}</strong><span class="badge badge--verified">${r.result}</span></div>
      <div>${r.text}</div>
    `;
    root.appendChild(el);
  });
}

// Chat widget
function initChat() {
  const toggle = $('#chatToggle');
  const windowEl = $('#chatWindow');
  const input = $('#chatInput');
  const send = $('#chatSend');
  const messages = $('#chatMessages');
  if (!toggle || !windowEl) return;
  toggle.addEventListener('click', () => {
    const hidden = windowEl.getAttribute('aria-hidden') !== 'false';
    windowEl.setAttribute('aria-hidden', hidden ? 'false' : 'true');
    if (hidden) {
      messages.innerHTML = '<div class="chat__bubble">Здравствуйте! Чем можем помочь?</div>';
    }
  });
  function pushMessage(text, mine = false) {
    const bubble = document.createElement('div');
    bubble.className = 'chat__bubble';
    bubble.style.justifySelf = mine ? 'end' : 'start';
    bubble.textContent = text;
    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
  }
  send?.addEventListener('click', () => {
    const val = input.value.trim();
    if (!val) return;
    pushMessage(val, true);
    input.value = '';
    setTimeout(() => pushMessage('Передал ваш вопрос специалисту. Ожидайте ответа.'), 600);
  });
}

// Modals
function initModals() {
  $all('[data-close]').forEach(btn =>
    btn.addEventListener('click', () => closeModal(btn.closest('.modal')))
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $all('.modal[aria-hidden="false"]').forEach(m => closeModal(m));
    }
  });
  $all('.modal').forEach(m => m.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal(m);
  }));
}

// Calculator
function initCalc() {
  const calcModal = $('#calcModal');
  const form = $('#calcForm');
  const result = $('#calcResult');
  const consultForm = $('#consultForm');
  const openConsult = $('#openConsultForm');
  function annuityPayment(sum, months, annualRate) {
    const r = annualRate / 12 / 100;
    if (r === 0) return sum / months;
    const k = r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    return sum * k;
  }
  function calcAndShow() {
    const amount = Number($('#amount').value);
    const months = Number($('#months').value);
    const rate = Number($('#rate').value);
    const grace = Number($('#grace').value);
    const payment = annuityPayment(amount, months, rate);
    const overpay = payment * months - amount;
    const graceBenefit = Math.min(grace / 30 * (rate / 12 / 100) * amount, overpay * 0.2);
    const effectiveOverpay = Math.max(0, overpay - graceBenefit);
    result.innerHTML = `
      <div class="card">
        <div><strong>Ежемесячный платёж:</strong> ${payment.toFixed(0).toLocaleString('ru-RU')} ₽</div>
        <div><strong>Переплата:</strong> ${overpay.toFixed(0).toLocaleString('ru-RU')} ₽</div>
        <div><strong>Выгода от отсрочки:</strong> ${graceBenefit.toFixed(0).toLocaleString('ru-RU')} ₽</div>
        <div><strong>Эффективная переплата:</strong> ${effectiveOverpay.toFixed(0).toLocaleString('ru-RU')} ₽</div>
      </div>
    `;
    result.hidden = false;
  }
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    calcAndShow();
  });
  openConsult?.addEventListener('click', () => {
    consultForm.hidden = false;
    consultForm.scrollIntoView({ behavior: 'smooth' });
  });
  $('#openCalc')?.addEventListener('click', () => openModal(calcModal));
  $('#ctaFinance')?.addEventListener('click', () => openModal(calcModal));
  $('#bannerCalc')?.addEventListener('click', () => openModal(calcModal));
}

// Onboarding
function initOnboarding() {
  const modal = $('#onboardingModal');
  $('#openOnboarding')?.addEventListener('click', () => openModal(modal));
  const slides = $all('.onboarding__slide', modal);
  slides.forEach((slide, idx) => {
    const nextBtn = slide.querySelector('[data-next]');
    nextBtn?.addEventListener('click', () => {
      slide.classList.remove('is-active');
      const next = slides[idx + 1];
      if (next) next.classList.add('is-active');
    });
  });
}

// Rating dashboard
function initRatingPanel() {
  const modal = $('#ratingModal');
  $('#openRatingPanel')?.addEventListener('click', () => openModal(modal));
  let chart;
  function drawChart() {
    const ctx = $('#ratingChart');
    if (!ctx) return;
    chart?.destroy?.();
    const counts = { A: 0, B: 0, C: 0 };
    MOCK_TENDERS.forEach(t => counts[t.rating]++);
    chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['A', 'B', 'C'],
        datasets: [{ label: 'Компаний', data: [counts.A, counts.B, counts.C], backgroundColor: ['#22d163','#9be89f','#c7f3d2'] }]
      },
      options: { plugins: { legend: { display: false } }, scales: { y: { ticks: { color: '#b7c4bb' }, grid: { color: 'rgba(255,255,255,0.08)' } }, x: { ticks: { color: '#b7c4bb' }, grid: { display: false } } } }
    });
  }
  function populateList(onlyVerified = false, onlyGuarantee = false) {
    const list = $('#ratingList');
    list.innerHTML = '';
    let data = [...MOCK_TENDERS];
    if (onlyVerified) data = data.filter(t => t.verified);
    if (onlyGuarantee) data = data.filter(t => t.guarantee);
    data.sort((a,b) => a.rating.localeCompare(b.rating));
    data.forEach(t => {
      const li = document.createElement('li');
      li.className = 'rating-item';
      li.innerHTML = `<span>${t.company}</span><span>${t.rating} ${t.verified ? '• Проверено' : ''} ${t.guarantee ? '• Гарантия' : ''}</span>`;
      list.appendChild(li);
    });
  }
  $('#onlyVerified')?.addEventListener('change', (e) => {
    const v = e.target.checked;
    populateList(v, $('#onlyGuarantee').checked);
    renderTenders($('#ratingFilter')?.value || 'all', v, $('#onlyGuarantee').checked);
  });
  $('#onlyGuarantee')?.addEventListener('change', (e) => {
    const g = e.target.checked;
    populateList($('#onlyVerified').checked, g);
    renderTenders($('#ratingFilter')?.value || 'all', $('#onlyVerified').checked, g);
  });
  drawChart();
  populateList();
}

// Rating filter on main list
function initFilters() {
  $('#ratingFilter')?.addEventListener('change', (e) => {
    renderTenders(e.target.value, $('#onlyVerified')?.checked, $('#onlyGuarantee')?.checked);
  });
}

// Bulk purchases module
function initBulkModule() {
  const ctx = $('#bulkChart');
  if (!ctx) return;
  const participants = [1,2,3,5,8,13];
  const saving = participants.map(p => Math.min(30, Math.round(Math.log(p + 1) * 12))); // % saving
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: participants.map(n => `${n}`),
      datasets: [{ label: 'Экономия %', data: saving, borderColor: '#22d163', backgroundColor: 'rgba(34,209,99,0.2)', fill: true, tension: 0.35 }]
    },
    options: { plugins: { legend: { display: false } }, scales: { y: { ticks: { color: '#b7c4bb' }, grid: { color: 'rgba(255,255,255,0.08)' } }, x: { ticks: { color: '#b7c4bb' }, grid: { display: false } } } }
  });
  $('#createBulk')?.addEventListener('click', () => alert('Модуль создания совместной закупки (прототип).'));
  $('#joinBulk')?.addEventListener('click', () => alert('Форма присоединения к закупке (прототип).'));
  $('#openBulk')?.addEventListener('click', () => document.getElementById('bulkModule')?.scrollIntoView({ behavior: 'smooth' }));
}

// Uploader + checklist on documents page
function initDocuments() {
  const drop = $('#dropZone');
  if (!drop) return;
  const input = $('#fileInput');
  const browse = $('#browseBtn');
  const list = $('#uploadList');

  function handleFiles(files) {
    [...files].forEach(file => {
      const li = document.createElement('li');
      li.className = 'upload';
      const id = Math.random().toString(36).slice(2);
      li.innerHTML = `<span class="upload__name">${file.name}</span><div class="progress__bar" style="width:160px"><div class="progress__fill" id="p_${id}" style="width:0%"></div></div>`;
      list.appendChild(li);
      let progress = 0;
      const timer = setInterval(() => {
        progress += Math.random() * 25;
        if (progress >= 100) { progress = 100; clearInterval(timer); }
        $('#p_'+id).style.width = progress + '%';
      }, 300);
    });
  }

  browse.addEventListener('click', () => input.click());
  input.addEventListener('change', (e) => handleFiles(e.target.files));
  ;['dragenter','dragover'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('uploader--drag'); }));
  ;['dragleave','drop'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('uploader--drag'); }));
  drop.addEventListener('drop', (e) => {
    handleFiles(e.dataTransfer.files);
  });

  // Checklist progress
  const checkboxes = $all('#checklist input[type="checkbox"]');
  const progressLabel = $('#checkProgress');
  const fill = $('#checkFill');
  function updateProgress() {
    const done = checkboxes.filter(c => c.checked).length;
    const pct = Math.round(done / checkboxes.length * 100);
    progressLabel.textContent = pct + '%';
    fill.style.width = pct + '%';
  }
  checkboxes.forEach(c => c.addEventListener('change', updateProgress));
  updateProgress();
}

// Global init
window.addEventListener('DOMContentLoaded', () => {
  initModals();
  initCalc();
  initOnboarding();
  initFilters();
  initBulkModule();
  initRatingPanel();
  renderTenders('all');
  renderReviews();
  initChat();
  initDocuments();

  // Rewards modal
  $('#openRewards')?.addEventListener('click', () => openModal($('#rewardsModal')));
  $all('#couponList [data-claim]').forEach(btn => btn.addEventListener('click', () => alert('Купон активирован (прототип).')));

  // Make rating list items expandable (demo)
  $all('#ratingList .rating-item').forEach(li => li.addEventListener('click', () => li.classList.toggle('is-open')));

  // Open calc from various CTAs on both pages
  $('#bannerConsult')?.addEventListener('click', () => alert('Заявка на консультацию отправлена (прототип).'));
  $('#ctaConsult')?.addEventListener('click', () => alert('Заявка на консультацию отправлена (прототип).'));
});