const STORAGE_KEY = 'passbook_expenses_v1';
const SETTINGS_KEY = 'passbook_settings_v1';

const DEFAULT_SETTINGS = {
  tripName: '오키나와 여행',
  budgetKrw: 500000,
  ratePer100: 820,
};

let expenses = loadJson(STORAGE_KEY, []);
let settings = { ...DEFAULT_SETTINGS, ...loadJson(SETTINGS_KEY, {}) };
let selectedCategory = '식비';
let selectedPayment = '토스카드';
let selectedFilterDay = 'all';

const tripLabelEl = document.getElementById('tripLabel');
const remainingKrwEl = document.getElementById('remainingKrw');
const spentKrwEl = document.getElementById('spentKrw');
const spentJpyEl = document.getElementById('spentJpy');
const totalBudgetTextEl = document.getElementById('totalBudgetText');
const progressFillEl = document.getElementById('progressFill');

const settingsToggleBtn = document.getElementById('settingsToggleBtn');
const settingsPanel = document.getElementById('settingsPanel');
const tripNameInput = document.getElementById('tripNameInput');
const budgetInput = document.getElementById('budgetInput');
const rateInput = document.getElementById('rateInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

const formTitle = document.getElementById('formTitle');
const expenseForm = document.getElementById('expenseForm');
const editIdInput = document.getElementById('editId');
const dateInput = document.getElementById('dateInput');
const amountInput = document.getElementById('amountInput');
const titleInput = document.getElementById('titleInput');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const filterTabsEl = document.getElementById('filterTabs');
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
  selectedPayment = '토스카드';
  setActiveChip('categoryChips', selectedCategory);
  setActiveChip('paymentChips', selectedPayment);
}

function renderSummary() {
  tripLabelEl.textContent = settings.tripName || '여행 경비 기록';
  const totalJpy = expenses.reduce((sum, item) => sum + Number(item.amountJpy), 0);
  const totalKrw = expenses.reduce((sum, item) => sum + toKrw(item.amountJpy), 0);
  const remaining = settings.budgetKrw - totalKrw;
  const pct = settings.budgetKrw > 0 ? Math.min(100, (totalKrw / settings.budgetKrw) * 100) : 0;

  remainingKrwEl.textContent = `${formatNum(remaining)}원`;
  remainingKrwEl.classList.toggle('over', remaining < 0);
  spentKrwEl.textContent = `${formatNum(totalKrw)}원`;
  spentJpyEl.textContent = `¥${formatNum(totalJpy)}`;
  totalBudgetTextEl.textContent = `${formatNum(settings.budgetKrw)}원`;

  progressFillEl.style.width = `${pct}%`;
  progressFillEl.classList.toggle('over', remaining < 0);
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

function renderList() {
  const filtered = expenses
    .filter((item) => selectedFilterDay === 'all' || item.date === selectedFilterDay)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });

  if (filtered.length === 0) {
    expenseListEl.innerHTML = '<div class="empty-state">아직 기록된 지출이 없습니다.</div>';
    return;
  }

  expenseListEl.innerHTML = filtered
    .map((item) => {
      const displayDate = formatShortDate(item.date);
      const krw = toKrw(item.amountJpy);
      return `
        <article class="expense-item">
          <div class="item-main">
            <div class="item-title">${escapeHtml(item.title)}</div>
            <div class="item-meta">${displayDate} · ${item.category} · ${item.payment}</div>
          </div>
          <div class="item-right">
            <div class="item-jpy">¥${formatNum(item.amountJpy)}</div>
            <div class="item-krw">약 ${formatNum(krw)}원</div>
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
        if (parsed.settings) settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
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
  budgetInput.value = settings.budgetKrw;
  rateInput.value = settings.ratePer100;
  settingsPanel.classList.toggle('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  const nextBudget = Number(budgetInput.value);
  const nextRate = Number(rateInput.value);
  if (nextBudget > 0 && nextRate > 0) {
    settings = {
      tripName: tripNameInput.value.trim() || '여행 경비 기록',
      budgetKrw: nextBudget,
      ratePer100: nextRate,
    };
    saveData();
    render();
    settingsPanel.classList.add('hidden');
    showToast('설정을 저장했습니다.');
  }
});

bindChipGroup('categoryChips', (val) => (selectedCategory = val));
bindChipGroup('paymentChips', (val) => (selectedPayment = val));

expenseForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const amountJpy = Number(amountInput.value);
  const title = titleInput.value.trim();
  if (!amountJpy || !title) return;

  const editId = editIdInput.value;
  if (editId) {
    const idx = expenses.findIndex((item) => item.id === editId);
    if (idx !== -1) {
      expenses[idx] = {
        ...expenses[idx],
        date: dateInput.value,
        title,
        amountJpy,
        category: selectedCategory,
        payment: selectedPayment,
      };
    }
    showToast('지출을 수정했습니다.');
  } else {
    expenses.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: dateInput.value,
      title,
      amountJpy,
      category: selectedCategory,
      payment: selectedPayment,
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
    amountInput.value = target.amountJpy;
    titleInput.value = target.title;
    selectedCategory = target.category;
    selectedPayment = target.payment;
    setActiveChip('categoryChips', selectedCategory);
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

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

dateInput.value = getTodayDateString();
render();