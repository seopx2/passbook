const STORAGE_KEY = 'passbook_expenses_v1';
const SETTINGS_KEY = 'passbook_settings_v1';
const PRESET_CATEGORIES = ['식비', '간식', '교통', '쇼핑', '기타'];

const DEFAULT_SETTINGS = {
  tripName: '오키나와 여행',
  cardBudgetKrw: 350000,
  cashBudgetKrw: 150000,
  prepaidBudgetKrw: 0,
  ratePer100: 820,
};

let expenses = loadJson(STORAGE_KEY, []);
let settings = normalizeSettings(loadJson(SETTINGS_KEY, {}));
let selectedCategory = '식비';
let selectedPayment = '카드';
let selectedCurrency = 'JPY'; // 'JPY' | 'KRW'
let selectedFilterDay = 'all';
let selectedFilterCategory = 'all';
let sortBy = 'default';
let sortOrder = 'asc';

const currencyChipsEl = document.getElementById('currencyChips');
const tripLabelEl = document.getElementById('tripLabel');
const remainingKrwEl = document.getElementById('remainingKrw');
const spentKrwEl = document.getElementById('spentKrw');
const spentJpyEl = document.getElementById('spentJpy');
const totalBudgetTextEl = document.getElementById('totalBudgetText');
const progressFillEl = document.getElementById('progressFill');

const cardRemainingEl = document.getElementById('cardRemainingEl');
const cardSpentEl = document.getElementById('cardSpentEl');
const cardBudgetEl = document.getElementById('cardBudgetEl');
const cashRemainingEl = document.getElementById('cashRemainingEl');
const cashSpentEl = document.getElementById('cashSpentEl');
const cashBudgetEl = document.getElementById('cashBudgetEl');

const settingsToggleBtn = document.getElementById('settingsToggleBtn');
const settingsPanel = document.getElementById('settingsPanel');
const tripNameInput = document.getElementById('tripNameInput');
const cardBudgetInput = document.getElementById('cardBudgetInput');
const cashBudgetInput = document.getElementById('cashBudgetInput');
const prepaidBudgetInput = document.getElementById('prepaidBudgetInput');
const prepaidSummaryBox = document.getElementById('prepaidSummaryBox');
const prepaidRemainingEl = document.getElementById('prepaidRemainingEl');
const prepaidSpentEl = document.getElementById('prepaidSpentEl');
const prepaidBudgetEl = document.getElementById('prepaidBudgetEl');
const rateInput = document.getElementById('rateInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

const formTitle = document.getElementById('formTitle');
const expenseForm = document.getElementById('expenseForm');
const editIdInput = document.getElementById('editId');
const dateInput = document.getElementById('dateInput');
const amountInput = document.getElementById('amountInput');
const titleInput = document.getElementById('titleInput');
const customCategoryInput = document.getElementById('customCategoryInput');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const sortAmountBtn = document.getElementById('sortAmountBtn');
const filterTabsEl = document.getElementById('filterTabs');
const categoryFilterTabsEl = document.getElementById('categoryFilterTabs');
const quickAmountsEl = document.getElementById('quickAmounts');
const statsBtn = document.getElementById('statsBtn');
const statsModal = document.getElementById('statsModal');
const closeStatsBtn = document.getElementById('closeStatsBtn');
const statsBodyEl = document.getElementById('statsBody');
const expenseListEl = document.getElementById('expenseList');
const backupBtn = document.getElementById('backupBtn');
const restoreInput = document.getElementById('restoreInput');
const toastEl = document.getElementById('toast');

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeSettings(raw) {
  const merged = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  // 이전 버전(budgetKrw 단일 설정) 백업 호환
  if (raw && raw.cardBudgetKrw == null && raw.cashBudgetKrw == null && raw.budgetKrw != null) {
    merged.cardBudgetKrw = Number(raw.budgetKrw) || 0;
    merged.cashBudgetKrw = 0;
  }
  return merged;
}

function normalizePayment(payment) {
  if (payment === '현금') return '현금';
  if (payment === '사전결제') return '사전결제';
  return '카드';
}

function getItemCurrency(item) {
  return item.currency === 'KRW' ? 'KRW' : 'JPY';
}

function getItemKrw(item) {
  if (getItemCurrency(item) === 'KRW') {
    return Number(item.amountKrw ?? item.amount ?? 0);
  }
  return toKrw(Number(item.amountJpy ?? item.amount ?? 0));
}

function getItemJpy(item) {
  if (getItemCurrency(item) === 'KRW') return 0;
  return Number(item.amountJpy ?? item.amount ?? 0);
}

function setActiveCurrency(currency) {
  selectedCurrency = currency === 'KRW' ? 'KRW' : 'JPY';
  if (!currencyChipsEl) return;
  currencyChipsEl.querySelectorAll('.currency-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.value === selectedCurrency);
  });
  amountInput.placeholder = selectedCurrency === 'KRW' ? '예: 54900' : '예: 1200';
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getTodayDateString() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toKrw(jpy) {
  return Math.round((Number(jpy) * settings.ratePer100) / 100);
}

function toJpy(krw) {
  return Math.round((Number(krw) * 100) / settings.ratePer100);
}

function formatNum(num) {
  return Number(num).toLocaleString('ko-KR');
}

function formatShortDate(dateStr) {
  const parts = String(dateStr).split('-');
  if (parts.length === 3) return `${Number(parts[1])}/${Number(parts[2])}`;
  return dateStr.replace('-', '/');
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toastEl.classList.add('hidden'), 2000);
}

function setActiveChip(containerId, value) {
  document.querySelectorAll(`#${containerId} .chip`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.value === value);
  });
}

function toggleCustomCategoryInput(show, value = '') {
  customCategoryInput.classList.toggle('hidden', !show);
  customCategoryInput.value = value;
  if (show && !value) customCategoryInput.focus();
}

function bindChipGroup(containerId, onSelect) {
  document.getElementById(containerId).addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    onSelect(btn.dataset.value);
    setActiveChip(containerId, btn.dataset.value);
  });
}

function resetForm() {
  editIdInput.value = '';
  formTitle.textContent = '지출 추가';
  submitBtn.textContent = '저장하기';
  cancelEditBtn.classList.add('hidden');
  dateInput.value = getTodayDateString();
  amountInput.value = '';
  titleInput.value = '';
  selectedCategory = '식비';
  selectedPayment = '카드';
  setActiveCurrency('JPY');
  setActiveChip('categoryChips', selectedCategory);
  setActiveChip('paymentChips', selectedPayment);
  toggleCustomCategoryInput(false, '');
}

function renderSummary() {
  tripLabelEl.textContent = settings.tripName || '여행 경비 기록';

  const cardBudget = Number(settings.cardBudgetKrw) || 0;
  const cashBudget = Number(settings.cashBudgetKrw) || 0;
  const totalBudget = cardBudget + cashBudget;

  let cardSpentKrw = 0;
  let cashSpentKrw = 0;
  let prepaidSpentKrw = 0;
  let totalJpy = 0;

  expenses.forEach((item) => {
    const payment = normalizePayment(item.payment);
    const krw = getItemKrw(item);
    const jpy = getItemJpy(item);

    if (payment === '사전결제') {
      prepaidSpentKrw += krw;
    } else if (payment === '현금') {
      cashSpentKrw += krw;
      totalJpy += jpy;
    } else {
      cardSpentKrw += krw;
      totalJpy += jpy;
    }
  });

  const totalSpentKrw = cardSpentKrw + cashSpentKrw;
  const totalRemaining = totalBudget - totalSpentKrw;
  const cardRemaining = cardBudget - cardSpentKrw;
  const cashRemaining = cashBudget - cashSpentKrw;
  const pct = totalBudget > 0 ? Math.min(100, (totalSpentKrw / totalBudget) * 100) : 0;

  const totalRemainingJpy = toJpy(totalRemaining);

  remainingKrwEl.innerHTML = `¥${formatNum(totalRemainingJpy)}<span class="remaining-sub-krw">약 ${formatNum(totalRemaining)}원</span>`;
  remainingKrwEl.classList.toggle('over', totalRemaining < 0);
  spentKrwEl.textContent = `${formatNum(totalSpentKrw)}원`;
  spentJpyEl.textContent = `¥${formatNum(totalJpy)}`;
  totalBudgetTextEl.textContent = `${formatNum(totalBudget)}원`;

  progressFillEl.style.width = `${pct}%`;
  progressFillEl.classList.toggle('over', totalRemaining < 0);

  const cardRemainingJpy = toJpy(cardRemaining);
  const cashRemainingJpy = toJpy(cashRemaining);

  cardRemainingEl.innerHTML = `¥${formatNum(cardRemainingJpy)}<span class="budget-sub-krw">약 ${formatNum(cardRemaining)}원</span>`;
  cardRemainingEl.classList.toggle('over', cardRemaining < 0);
  if (cardSpentEl) cardSpentEl.textContent = `사용 ${formatNum(cardSpentKrw)}원`;
  if (cardBudgetEl) cardBudgetEl.textContent = `예산 ${formatNum(cardBudget)}원`;

  cashRemainingEl.innerHTML = `¥${formatNum(cashRemainingJpy)}<span class="budget-sub-krw">약 ${formatNum(cashRemaining)}원</span>`;
  cashRemainingEl.classList.toggle('over', cashRemaining < 0);
  if (cashSpentEl) cashSpentEl.textContent = `사용 ${formatNum(cashSpentKrw)}원`;
  if (cashBudgetEl) cashBudgetEl.textContent = `예산 ${formatNum(cashBudget)}원`;

  const prepaidBudget = Number(settings.prepaidBudgetKrw) || 0;
  const prepaidRemaining = prepaidBudget - prepaidSpentKrw;

  if (prepaidSummaryBox && prepaidRemainingEl && prepaidSpentEl && prepaidBudgetEl) {
    const showPrepaid = prepaidBudget > 0 || prepaidSpentKrw > 0;
    prepaidSummaryBox.classList.toggle('hidden', !showPrepaid);
    prepaidRemainingEl.textContent = `${formatNum(prepaidRemaining)}원`;
    prepaidRemainingEl.classList.toggle('over', prepaidRemaining < 0);
    prepaidSpentEl.textContent = `사용 ${formatNum(prepaidSpentKrw)}원`;
    prepaidBudgetEl.textContent = `예산 ${formatNum(prepaidBudget)}원`;
  }
}

function renderFilterTabs() {
  const uniqueDates = [...new Set(expenses.map((item) => item.date))].sort();
  if (selectedFilterDay !== 'all' && !uniqueDates.includes(selectedFilterDay)) {
    selectedFilterDay = 'all';
  }

  const tabs = ['all', ...uniqueDates];
  filterTabsEl.innerHTML = tabs
    .map((day) => {
      const label = day === 'all' ? '전체' : formatShortDate(day);
      const active = selectedFilterDay === day ? 'active' : '';
      return `<button type="button" class="tab ${active}" data-day="${day}">${label}</button>`;
    })
    .join('');
}

function renderCategoryFilterTabs() {
  const fixedOrder = ['식비', '간식', '교통', '쇼핑'];

  // 저장된 순서대로 중복 없는 카테고리 목록 뽑기
  const orderedExpenses = [...expenses].sort(
    (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
  );
  const uniqueCategories = [
    ...new Set(orderedExpenses.map((item) => item.category)),
  ];

  // 1) 고정 순서(식비, 간식, 교통, 쇼핑) 중 실제 기록이 있는 것만 먼저 배치
  const presetTabs = fixedOrder.filter((cat) => uniqueCategories.includes(cat));
  // 2) 나머지(기타로 직접 입력한 카테고리 등)는 저장한 순서대로 뒤에 붙이기
  const customTabs = uniqueCategories.filter((cat) => !fixedOrder.includes(cat));

  const sortedCategories = [...presetTabs, ...customTabs];

  if (
    selectedFilterCategory !== 'all' &&
    !sortedCategories.includes(selectedFilterCategory)
  ) {
    selectedFilterCategory = 'all';
  }

  const tabs = ['all', ...sortedCategories];
  categoryFilterTabsEl.innerHTML = tabs
    .map((cat) => {
      const label = cat === 'all' ? '전체' : escapeHtml(cat);
      const active = selectedFilterCategory === cat ? 'active' : '';
      return `<button type="button" class="tab ${active}" data-category="${escapeHtml(cat)}">${label}</button>`;
    })
    .join('');
}

function renderStatsModal() {
  if (expenses.length === 0) {
    statsBodyEl.innerHTML = '<div class="stats-empty">아직 기록된 지출이 없습니다.</div>';
    return;
  }

  const totalsKrw = {};
  let localTotalKrw = 0;
  let prepaidTotalKrw = 0;

  expenses.forEach((item) => {
    const krw = getItemKrw(item);
    totalsKrw[item.category] = (totalsKrw[item.category] || 0) + krw;
    if (normalizePayment(item.payment) === '사전결제') {
      prepaidTotalKrw += krw;
    } else {
      localTotalKrw += krw;
    }
  });

  const grandTotalKrw = localTotalKrw + prepaidTotalKrw;
  const sorted = Object.entries(totalsKrw).sort((a, b) => b[1] - a[1]);

  const rowsHtml = sorted
    .map(([category, krw]) => {
      const pct = grandTotalKrw > 0 ? (krw / grandTotalKrw) * 100 : 0;
      const pctText = pct < 10 ? pct.toFixed(1) : Math.round(pct);
      return `
        <div class="stats-row">
          <div class="stats-row-top">
            <div>
              <span class="stats-cat">${escapeHtml(category)}</span>
              <span class="stats-pct">${pctText}%</span>
            </div>
            <div class="stats-amount">${formatNum(krw)}원</div>
          </div>
          <div class="stats-bar">
            <div class="stats-bar-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  statsBodyEl.innerHTML = `
    <div class="stats-total">
      총 여행경비 <strong>${formatNum(grandTotalKrw)}원</strong><br/>
      <span style="font-size:12px;">현지 ${formatNum(localTotalKrw)}원 · 사전결제 ${formatNum(prepaidTotalKrw)}원</span>
    </div>
    ${rowsHtml}
  `;
}

function updateSortButtons() {
  if (!sortAmountBtn) return;

  if (sortBy === 'amount') {
    const arrow = sortOrder === 'desc' ? ' ↓' : ' ↑';
    sortAmountBtn.textContent = `금액${arrow}`;
    sortAmountBtn.classList.add('active');
  } else {
    sortAmountBtn.textContent = '금액';
    sortAmountBtn.classList.remove('active');
  }
}

function renderList() {
  const filtered = expenses
    .filter((item) => {
      const dayMatch = selectedFilterDay === 'all' || item.date === selectedFilterDay;
      const catMatch =
        selectedFilterCategory === 'all' || item.category === selectedFilterCategory;
      return dayMatch && catMatch;
    })
    .sort((a, b) => {
      if (sortBy === 'amount') {
        const diff = getItemKrw(a) - getItemKrw(b);
        if (diff !== 0) return sortOrder === 'asc' ? diff : -diff;
        return (a.createdAt || 0) - (b.createdAt || 0);
      }

      const dateDiff = a.date.localeCompare(b.date);
      if (dateDiff !== 0) return dateDiff;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

  if (filtered.length === 0) {
    expenseListEl.innerHTML = '<div class="empty-state">아직 기록된 지출이 없습니다.</div>';
    return;
  }

  expenseListEl.innerHTML = filtered
    .map((item) => {
      const displayDate = formatShortDate(item.date);
      const isKrw = getItemCurrency(item) === 'KRW';
      const krw = getItemKrw(item);
      const jpy = getItemJpy(item);
      const paymentLabel = normalizePayment(item.payment);
      const mainAmountText = isKrw ? `${formatNum(krw)}원` : `¥${formatNum(jpy)}`;
      const subAmountText = isKrw ? '원화 결제' : `약 ${formatNum(krw)}원`;

      return `
        <article class="expense-item">
          <div class="item-main">
            <div class="item-title">${escapeHtml(item.title)}</div>
            <div class="item-meta">${displayDate} · ${escapeHtml(item.category)} · ${paymentLabel}</div>
          </div>
          <div class="item-right">
            <div class="item-jpy">${mainAmountText}</div>
            <div class="item-krw">${subAmountText}</div>
            <div class="item-actions">
              <button class="mini-btn" type="button" data-action="edit" data-id="${item.id}">수정</button>
              <button class="mini-btn delete" type="button" data-action="delete" data-id="${item.id}">삭제</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function render() {
  renderSummary();
  renderFilterTabs();
  renderCategoryFilterTabs();
  updateSortButtons();
  renderList();
}

function getTodayFilename() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `passbook_${yyyy}${mm}${dd}.json`;
}

async function handleBackup() {
  const payload = {
    exportedAt: new Date().toISOString(),
    settings,
    expenses,
  };
  const filename = getTodayFilename();
  const jsonString = JSON.stringify(payload, null, 2);
  const file = new File([jsonString], filename, { type: 'application/json' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      showToast('백업 창을 열었습니다.');
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`${filename} 저장 완료`);
}

function handleRestore(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (Array.isArray(parsed)) {
        expenses = parsed;
      } else if (parsed && Array.isArray(parsed.expenses)) {
        expenses = parsed.expenses;
        if (parsed.settings) settings = normalizeSettings(parsed.settings);
      } else {
        throw new Error('Invalid format');
      }
      saveData();
      render();
      showToast('백업 데이터를 복원했습니다.');
    } catch {
      showToast('JSON 형식이 올바르지 않습니다.');
    } finally {
      restoreInput.value = '';
    }
  };
  reader.readAsText(file);
}

settingsToggleBtn.addEventListener('click', () => {
  tripNameInput.value = settings.tripName || '';
  cardBudgetInput.value = settings.cardBudgetKrw;
  cashBudgetInput.value = settings.cashBudgetKrw;
  if (prepaidBudgetInput) prepaidBudgetInput.value = settings.prepaidBudgetKrw || 0;
  rateInput.value = settings.ratePer100;
  settingsPanel.classList.toggle('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  const nextCard = Number(cardBudgetInput.value);
  const nextCash = Number(cashBudgetInput.value);
  const nextPrepaid = prepaidBudgetInput ? Number(prepaidBudgetInput.value) || 0 : 0;
  const nextRate = Number(rateInput.value);

  if (nextCard >= 0 && nextCash >= 0 && nextPrepaid >= 0 && nextRate > 0) {
    settings = {
      tripName: tripNameInput.value.trim() || '여행 경비 기록',
      cardBudgetKrw: nextCard,
      cashBudgetKrw: nextCash,
      prepaidBudgetKrw: nextPrepaid,
      ratePer100: nextRate,
    };
    saveData();
    render();
    settingsPanel.classList.add('hidden');
    showToast('설정을 저장했습니다.');
  }
});

bindChipGroup('categoryChips', (val) => {
  selectedCategory = val;
  toggleCustomCategoryInput(val === '기타', val === '기타' ? customCategoryInput.value : '');
});
bindChipGroup('paymentChips', (val) => (selectedPayment = val));

expenseForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const amountValue = Number(amountInput.value);
  const title = titleInput.value.trim();
  if (!amountValue || !title) return;

  const finalCategory =
    selectedCategory === '기타'
      ? customCategoryInput.value.trim() || '기타'
      : selectedCategory;

  const entryFields = {
    date: dateInput.value,
    title,
    currency: selectedCurrency,
    amountJpy: selectedCurrency === 'JPY' ? amountValue : 0,
    amountKrw: selectedCurrency === 'KRW' ? amountValue : 0,
    category: finalCategory,
    payment: selectedPayment,
  };

  const editId = editIdInput.value;
  if (editId) {
    const idx = expenses.findIndex((item) => item.id === editId);
    if (idx !== -1) {
      expenses[idx] = {
        ...expenses[idx],
        ...entryFields,
      };
    }
    showToast('지출을 수정했습니다.');
  } else {
    expenses.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...entryFields,
      createdAt: Date.now(),
    });
    showToast('지출을 저장했습니다.');
  }

  saveData();
  resetForm();
  render();
});

cancelEditBtn.addEventListener('click', resetForm);

expenseListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;

  if (action === 'delete') {
    expenses = expenses.filter((item) => item.id !== id);
    saveData();
    render();
    showToast('삭제했습니다.');
  } else if (action === 'edit') {
    const target = expenses.find((item) => item.id === id);
    if (!target) return;
    editIdInput.value = target.id;
    dateInput.value = target.date;

    const itemCurrency = getItemCurrency(target);
    setActiveCurrency(itemCurrency);
    amountInput.value = itemCurrency === 'KRW' ? getItemKrw(target) : getItemJpy(target);

    titleInput.value = target.title;

    if (PRESET_CATEGORIES.includes(target.category)) {
      selectedCategory = target.category;
      setActiveChip('categoryChips', selectedCategory);
      toggleCustomCategoryInput(selectedCategory === '기타', '');
    } else {
      selectedCategory = '기타';
      setActiveChip('categoryChips', '기타');
      toggleCustomCategoryInput(true, target.category);
    }

    selectedPayment = normalizePayment(target.payment);
    setActiveChip('paymentChips', selectedPayment);

    formTitle.textContent = '지출 수정';
    submitBtn.textContent = '수정 완료';
    cancelEditBtn.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

filterTabsEl.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  selectedFilterDay = tab.dataset.day;
  renderFilterTabs();
  renderList();
});

backupBtn.addEventListener('click', handleBackup);
restoreInput.addEventListener('change', handleRestore);

if (categoryFilterTabsEl) {
  categoryFilterTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    selectedFilterCategory = tab.dataset.category;
    renderCategoryFilterTabs();
    renderList();
  });
}

if (quickAmountsEl) {
  quickAmountsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-btn');
    if (!btn) return;
    const add = Number(btn.dataset.add);
    if (add === 0) {
      amountInput.value = '';
      return;
    }
    const current = Number(amountInput.value) || 0;
    amountInput.value = current + add;
  });
}

if (sortAmountBtn) {
  sortAmountBtn.addEventListener('click', () => {
    if (sortBy !== 'amount') {
      sortBy = 'amount';
      sortOrder = 'desc';
    } else if (sortOrder === 'desc') {
      sortOrder = 'asc';
    } else {
      sortBy = 'default';
      sortOrder = 'asc';
    }
    updateSortButtons();
    renderList();
  });
}

if (statsBtn && statsModal && closeStatsBtn) {
  statsBtn.addEventListener('click', () => {
    renderStatsModal();
    statsModal.classList.remove('hidden');
  });

  closeStatsBtn.addEventListener('click', () => {
    statsModal.classList.add('hidden');
  });

  statsModal.addEventListener('click', (e) => {
    if (e.target === statsModal) {
      statsModal.classList.add('hidden');
    }
  });
}

if (currencyChipsEl) {
  currencyChipsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.currency-chip');
    if (!btn) return;
    setActiveCurrency(btn.dataset.value);
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

dateInput.value = getTodayDateString();
render();