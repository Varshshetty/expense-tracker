// ---------- Setup ----------

const STORAGE_KEY = "ledger-entries";

const entryForm = document.getElementById("entryForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const typeButtons = document.querySelectorAll(".type-btn");

const balanceEl = document.getElementById("balance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");

const entriesList = document.getElementById("entriesList");
const emptyState = document.getElementById("emptyState");
const entryCountEl = document.getElementById("entryCount");
const statusEl = document.getElementById("status");
const clearBtn = document.getElementById("clearBtn");
const exportBtn = document.getElementById("exportBtn");

const breakdownSection = document.getElementById("breakdownSection");
const breakdownList = document.getElementById("breakdownList");

const CATEGORY_COLORS = {
  Food: "#c65d43",
  Transport: "#c9973e",
  Shopping: "#3f7d5c",
  Bills: "#8a8175",
  Entertainment: "#6a5acd",
  Other: "#8a8175",
};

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

// ---------- Delete confirmation modal ----------

function confirmDelete(description, onConfirm) {
  const overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML = `
    <div class="confirm-modal">
      <p class="confirm-modal__title">Delete this entry?</p>
      <p class="confirm-modal__desc">"${escapeHtml(description)}" will be removed for good.</p>
      <div class="confirm-modal__actions">
        <button type="button" class="confirm-btn confirm-btn--cancel">Cancel</button>
        <button type="button" class="confirm-btn confirm-btn--delete">Delete</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  requestAnimationFrame(() => overlay.classList.add("is-open"));

  const close = () => {
    overlay.classList.remove("is-open");
    overlay.classList.add("is-closing");
    setTimeout(() => overlay.remove(), 180);
  };

  overlay.querySelector(".confirm-btn--cancel").addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector(".confirm-btn--delete").addEventListener("click", () => {
    onConfirm();
    close();
  });

  const onKeydown = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKeydown, { once: true });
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
      <span class="entry__desc">${escapeHtml(entry.description)} <span class="entry__category">${escapeHtml(entry.category || "Other")}</span></span>
      <span class="entry__amount ${isIncome ? "entry__amount--income" : "entry__amount--expense"}">${formatMoney(signedAmount)}</span>
      <button class="entry__delete" data-id="${entry.id}" aria-label="Delete this entry">\u2715</button>
    `;

    entriesList.appendChild(li);
  });

  updateSummary();
  updateBreakdown();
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

// ---------- Totals by category ----------

function updateBreakdown() {
  const expenses = entries.filter((e) => e.type === "expense");

  if (expenses.length === 0) {
    breakdownSection.hidden = true;
    return;
  }

  // Group expenses by category and sum their amounts
  const totalsByCategory = {};
  expenses.forEach((e) => {
    const cat = e.category || "Other";
    totalsByCategory[cat] = (totalsByCategory[cat] || 0) + e.amount;
  });

  const grandTotal = Object.values(totalsByCategory).reduce((a, b) => a + b, 0);

  // Sort categories from biggest spend to smallest
  const sortedCategories = Object.entries(totalsByCategory).sort((a, b) => b[1] - a[1]);

  breakdownList.innerHTML = sortedCategories
    .map(([category, amount]) => {
      const percent = grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0;
      const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;
      return `
        <div class="breakdown__row">
          <div class="breakdown__row-top">
            <span class="breakdown__category">
              <span class="breakdown__dot" style="background:${color}"></span>
              ${escapeHtml(category)}
            </span>
            <span class="breakdown__amount">${formatMoney(amount)}</span>
          </div>
          <div class="breakdown__bar-track">
            <div class="breakdown__bar-fill" style="width:${percent}%; background:${color}"></div>
          </div>
        </div>
      `;
    })
    .join("");

  breakdownSection.hidden = false;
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
    category: categoryInput.value,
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

  const entry = entries.find((e) => e.id === btn.dataset.id);
  if (!entry) return;

  confirmDelete(entry.description, () => {
    entries = entries.filter((e) => e.id !== entry.id);
    saveEntries(entries);
    render();
  });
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

// ---------- Export CSV ----------

function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function entriesToCsv(list) {
  const header = ["Date", "Description", "Category", "Type", "Amount"];
  const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt);

  const rows = sorted.map((e) => {
    const date = new Date(e.createdAt).toISOString().slice(0, 10);
    return [
      date,
      e.description,
      e.category || "Other",
      e.type,
      e.amount.toFixed(2),
    ]
      .map(csvEscape)
      .join(",");
  });

  return [header.join(","), ...rows].join("\r\n");
}

function downloadCsv(csvString, filename) {
  const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

exportBtn.addEventListener("click", () => {
  if (entries.length === 0) {
    statusEl.textContent = "No entries to export yet.";
    return;
  }

  const csv = entriesToCsv(entries);
  const today = new Date().toISOString().slice(0, 10);
  downloadCsv(csv, `ledger-entries-${today}.csv`);
});

// ---------- Init ----------

render();