const STORAGE_KEY = 'expenseTrackerTransactions';

const categories = {
  income: ['Salary', 'Freelance', 'Bonus', 'Gift', 'Other'],
  expense: ['Food', 'Rent', 'Utilities', 'Transport', 'Entertainment', 'Health', 'Shopping', 'Other']
};

const typeDisplayMap = {
  income: 'Income',
  expense: 'Expense'
};

const form = document.getElementById('transactionForm');
const descriptionInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const dateInput = document.getElementById('date');
const typeInput = document.getElementById('type');
const categoryInput = document.getElementById('category');
const filterInput = document.getElementById('filterType');
const transactionList = document.getElementById('transactionList');
const categoryBreakdown = document.getElementById('categoryBreakdown');

const totalIncomeEl = document.getElementById('totalIncome');
const totalExpensesEl = document.getElementById('totalExpenses');
const netBalanceEl = document.getElementById('netBalance');

const formatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
});

let transactions = loadTransactions();

function loadTransactions() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Unable to parse saved transactions:', error);
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function setDefaultDate() {
  const today = new Date().toISOString().split('T')[0];
  dateInput.value = today;
}

function updateCategoryOptions() {
  const chosenType = typeInput.value;
  const options = categories[chosenType] || categories.expense;

  categoryInput.innerHTML = options
    .map((option) => `<option value="${option}">${option}</option>`)
    .join('');
}

function getFilteredTransactions() {
  const filter = filterInput.value;
  if (filter === 'all') {
    return [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  return [...transactions]
    .filter((transaction) => transaction.type === filter)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function formatMoney(value) {
  return formatter.format(value);
}

function calculateSummary() {
  const totalIncome = transactions
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalExpenses = transactions
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const netBalance = totalIncome - totalExpenses;

  return { totalIncome, totalExpenses, netBalance };
}

function renderSummary() {
  const { totalIncome, totalExpenses, netBalance } = calculateSummary();

  totalIncomeEl.textContent = formatMoney(totalIncome);
  totalExpensesEl.textContent = formatMoney(totalExpenses);
  netBalanceEl.textContent = formatMoney(netBalance);

  const balanceCard = netBalanceEl.closest('.summary-card');
  balanceCard.classList.toggle('positive', netBalance >= 0);
  balanceCard.classList.toggle('negative', netBalance < 0);
}

function renderTransactionList() {
  const filtered = getFilteredTransactions();

  if (!filtered.length) {
    transactionList.innerHTML = '<div class="empty-state">No transactions found for the selected filter.</div>';
    return;
  }

  transactionList.innerHTML = filtered
    .map((transaction) => {
      const signedAmount = transaction.type === 'income' ? '+' : '-';
      const amountValue = Number(transaction.amount);
      const dateLabel = new Date(transaction.date + 'T00:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });

      return `
        <article class="transaction-item ${transaction.type}">
          <div class="transaction-main">
            <div class="transaction-badge">${transaction.type === 'income' ? '↗' : '↘'}</div>
            <div class="transaction-meta">
              <p class="transaction-title">${escapeHtml(transaction.description)}</p>
              <div class="transaction-details">
                <span class="date-pill">${dateLabel}</span>
                <span class="category-pill">${escapeHtml(transaction.category)}</span>
              </div>
            </div>
          </div>

          <div class="transaction-side">
            <span class="amount">${signedAmount}${formatMoney(amountValue)}</span>
            <button class="delete-btn" data-id="${transaction.id}" aria-label="Delete transaction">×</button>
          </div>
        </article>
      `;
    })
    .join('');

  document.querySelectorAll('.delete-btn').forEach((button) => {
    button.addEventListener('click', (event) => {
      const { id } = event.currentTarget.dataset;
      transactions = transactions.filter((transaction) => transaction.id !== id);
      saveTransactions();
      renderAll();
    });
  });
}

function renderCategoryBreakdown() {
  const expenseTransactions = transactions.filter((item) => item.type === 'expense');

  if (!expenseTransactions.length) {
    categoryBreakdown.innerHTML = '<div class="empty-state">No expenses yet. Your spending breakdown will appear here.</div>';
    return;
  }

  const totalsByCategory = expenseTransactions.reduce((accumulator, transaction) => {
    const category = transaction.category;
    accumulator[category] = (accumulator[category] || 0) + Number(transaction.amount);
    return accumulator;
  }, {});

  const totalExpenses = Object.values(totalsByCategory).reduce((sum, value) => sum + value, 0);

  const rows = Object.entries(totalsByCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([category, total]) => {
      const percentage = totalExpenses === 0 ? 0 : (total / totalExpenses) * 100;
      return `
        <div class="breakdown-item expense">
          <div class="breakdown-header">
            <span class="breakdown-name">${escapeHtml(category)}</span>
            <span>${formatMoney(total)} · ${percentage.toFixed(0)}%</span>
          </div>
          <div class="breakdown-bar">
            <div class="breakdown-fill" style="width: ${percentage}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  categoryBreakdown.innerHTML = rows;
}

function renderAll() {
  renderSummary();
  renderTransactionList();
  renderCategoryBreakdown();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !amount || amount <= 0 || !date) {
    return;
  }

  transactions.push({
    id: crypto.randomUUID(),
    description,
    amount: Number(amount.toFixed(2)),
    type,
    category,
    date
  });

  saveTransactions();
  form.reset();
  setDefaultDate();
  updateCategoryOptions();
  renderAll();
});

typeInput.addEventListener('change', updateCategoryOptions);
filterInput.addEventListener('change', renderTransactionList);

setDefaultDate();
updateCategoryOptions();
renderAll();
