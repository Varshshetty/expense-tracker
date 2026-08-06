// ---------- Setup ----------

const STORAGE_KEY = "ledger-entries";

const entryForm = document.getElementById("entryForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeButtons = document.querySelectorAll(".type-btn");

const balanceEl = document.getElementById("balance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");

const entriesList = document.getElementById("entriesList");
const emptyState = document.getElementById("emptyState");
const entryCountEl = document.getElementById("entryCount");
const statusEl = document.getElementById("status");
const clearBtn = document.getElementById("clearBtn");

let currentType = "income"; // matches the button marked "active" in the HTML

// ---------- Load / save ----------

function loadEntries() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error("Could not read saved entries:", err);
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

let entries = loadEntries();

// ---------- Helpers ----------

function formatMoney(value) {
  const sign = value < 0 ? "-" : "";
  return `${sign}\u20b9${Math.abs(value).toFixed(2)}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Rendering ----------

function render() {
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt);

  entriesList.innerHTML = "";
  emptyState.hidden = entries.length > 0;

  sorted.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "entry";

    const isIncome = entry.type === "income";
    const signedAmount = isIncome ? entry.amount : -entry.amount;

    li.innerHTML = `
      <span class="entry__desc">${escapeHtml(entry.description)}</span>
      <span class="entry__amount ${isIncome ? "entry__amount--income" : "entry__amount--expense"}">${formatMoney(signedAmount)}</span>
      <button class="entry__delete" data-id="${entry.id}" aria-label="Delete this entry">\u2715</button>
    `;

    entriesList.appendChild(li);
  });

  updateSummary();
  entryCountEl.textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
}

function updateSummary() {
  const totalIncome = entries
    .filter((e) => e.type === "income")
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpense = entries
    .filter((e) => e.type === "expense")
    .reduce((sum, e) => sum + e.amount, 0);

  const balance = totalIncome - totalExpense;

  balanceEl.textContent = formatMoney(balance);
  totalIncomeEl.textContent = formatMoney(totalIncome);
  totalExpenseEl.textContent = formatMoney(totalExpense);
}

// ---------- Type toggle (Income / Expense) ----------

typeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentType = btn.dataset.type;
    typeButtons.forEach((b) => b.classList.toggle("active", b === btn));
  });
});

// ---------- Adding entries ----------

entryForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = parseFloat(amountInput.value);

  if (!description) {
    statusEl.textContent = "Please enter a description.";
    return;
  }
  if (isNaN(amount) || amount <= 0) {
    statusEl.textContent = "Please enter an amount greater than zero.";
    return;
  }

  statusEl.textContent = "";

  const entry = {
    id: crypto.randomUUID(),
    description,
    amount,
    type: currentType,
    createdAt: Date.now(),
  };

  entries.push(entry);
  saveEntries(entries);
  render();

  entryForm.reset();
  descriptionInput.focus();
});

// ---------- Deleting entries ----------

entriesList.addEventListener("click", (event) => {
  const btn = event.target.closest(".entry__delete");
  if (!btn) return;

  entries = entries.filter((e) => e.id !== btn.dataset.id);
  saveEntries(entries);
  render();
});

// ---------- Clear all ----------

clearBtn.addEventListener("click", () => {
  if (entries.length === 0) return;
  const confirmed = confirm("Delete all entries? This can't be undone.");
  if (!confirmed) return;

  entries = [];
  saveEntries(entries);
  render();
});

// ---------- Init ----------

render();
