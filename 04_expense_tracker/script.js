"use strict";

const STORAGE_KEY = "transactions";
const MAX_AMOUNT = 999999999.99;
const DEFAULT_CATEGORY = "General";
const ALLOWED_CATEGORIES = new Set([
  "General",
  "Food & Dining",
  "Transport",
  "Bills & Utilities",
  "Shopping",
  "Entertainment",
  "Income / Salary",
  "Other",
]);

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// DOM Elements
const balanceEl = document.getElementById("balance");
const incomeAmountEl = document.getElementById("income-amount");
const expenseAmountEl = document.getElementById("expense-amount");
const transactionListEl = document.getElementById("transaction-list");
const emptyStateEl = document.getElementById("empty-state");
const typeFilterEl = document.getElementById("type-filter");
const transactionFormEl = document.getElementById("transaction-form");
const formHeadingEl = document.getElementById("form-heading");
const descriptionEl = document.getElementById("description");
const amountEl = document.getElementById("amount");
const categoryEl = document.getElementById("category");
const descriptionErrorEl = document.getElementById("description-error");
const amountErrorEl = document.getElementById("amount-error");
const submitBtnEl = document.getElementById("submit-btn");
const cancelEditBtnEl = document.getElementById("cancel-edit-btn");
const statusMessageEl = document.getElementById("status-message");

let transactions = loadTransactions();
let editingId = null;
let idCounter = 0;

function init() {
  transactionFormEl.addEventListener("submit", handleFormSubmit);
  cancelEditBtnEl.addEventListener("click", cancelEdit);
  typeFilterEl.addEventListener("change", updateTransactionList);
  descriptionEl.addEventListener("input", () => setFieldError(descriptionEl, descriptionErrorEl, ""));
  amountEl.addEventListener("input", () => setFieldError(amountEl, amountErrorEl, ""));

  renderAll();
}

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  idCounter++;
  return `${Date.now()}-${idCounter}`;
}

function toCents(amount) {
  return Math.round(amount * 100);
}

function formatCurrencyFromCents(cents) {
  const safeValue = cents === 0 ? 0 : cents / 100;
  return currencyFormatter.format(safeValue);
}

function normalizeTransaction(item) {
  if (!item || typeof item !== "object") return null;

  const description = typeof item.description === "string" ? item.description.trim() : "";
  const rawAmount = Number(item.amount);
  if (!description || !Number.isFinite(rawAmount) || rawAmount === 0) return null;
  if (Math.abs(rawAmount) > MAX_AMOUNT) return null;

  const amountCents = toCents(rawAmount);
  if (amountCents === 0) return null;

  const category =
    typeof item.category === "string" && ALLOWED_CATEGORIES.has(item.category)
      ? item.category
      : DEFAULT_CATEGORY;

  const id =
    item.id !== undefined && item.id !== null && String(item.id).trim() !== ""
      ? String(item.id)
      : generateId();

  return {
    id,
    description: description.slice(0, 80),
    amount: amountCents / 100,
    category,
  };
}

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeTransaction).filter(Boolean);
  } catch {
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return true;
  } catch {
    announce("Could not save changes to browser storage.", true);
    return false;
  }
}

function setFieldError(inputEl, errorEl, message) {
  errorEl.textContent = message;
  if (message) {
    inputEl.setAttribute("aria-invalid", "true");
  } else {
    inputEl.removeAttribute("aria-invalid");
  }
}

function clearErrors() {
  setFieldError(descriptionEl, descriptionErrorEl, "");
  setFieldError(amountEl, amountErrorEl, "");
}

function announce(message, isError = false) {
  statusMessageEl.textContent = message;
  statusMessageEl.classList.toggle("is-error", isError);
}

function validateForm() {
  clearErrors();

  const description = descriptionEl.value.trim();
  const rawAmount = amountEl.value.trim();
  const category = ALLOWED_CATEGORIES.has(categoryEl.value)
    ? categoryEl.value
    : DEFAULT_CATEGORY;

  let firstInvalid = null;

  if (!description) {
    setFieldError(descriptionEl, descriptionErrorEl, "Please enter a description.");
    firstInvalid = descriptionEl;
  }

  let parsedAmount = NaN;
  if (!rawAmount) {
    setFieldError(amountEl, amountErrorEl, "Please enter a numeric amount.");
    if (!firstInvalid) firstInvalid = amountEl;
  } else if (!/^-?\d+(\.\d{1,2})?$/.test(rawAmount)) {
    setFieldError(
      amountEl,
      amountErrorEl,
      "Enter a valid amount with at most 2 decimal places."
    );
    if (!firstInvalid) firstInvalid = amountEl;
  } else {
    parsedAmount = Number(rawAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount === 0) {
      setFieldError(amountEl, amountErrorEl, "Amount must be non-zero.");
      if (!firstInvalid) firstInvalid = amountEl;
    } else if (Math.abs(parsedAmount) > MAX_AMOUNT) {
      setFieldError(
        amountEl,
        amountErrorEl,
        "Amount must be between -999,999,999.99 and 999,999,999.99."
      );
      if (!firstInvalid) firstInvalid = amountEl;
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return null;
  }

  return {
    description,
    amount: toCents(parsedAmount) / 100,
    category,
  };
}

function handleFormSubmit(event) {
  event.preventDefault();

  const values = validateForm();
  if (!values) return;

  if (editingId !== null) {
    const index = transactions.findIndex((item) => item.id === editingId);
    if (index !== -1) {
      transactions[index] = {
        ...transactions[index],
        ...values,
      };
      const saved = saveTransactions();
      exitEditMode();
      renderAll();
      if (saved) {
        announce(`Updated "${values.description}".`);
      }
      return;
    }
    exitEditMode();
  }

  transactions.push({
    id: generateId(),
    ...values,
  });

  const saved = saveTransactions();
  transactionFormEl.reset();
  categoryEl.value = DEFAULT_CATEGORY;
  renderAll();
  descriptionEl.focus();

  if (saved) {
    announce(`Added "${values.description}".`);
  }
}

function startEdit(id) {
  const transaction = transactions.find((item) => item.id === id);
  if (!transaction) return;

  clearErrors();
  editingId = transaction.id;
  descriptionEl.value = transaction.description;
  amountEl.value = transaction.amount.toFixed(2);
  categoryEl.value = ALLOWED_CATEGORIES.has(transaction.category)
    ? transaction.category
    : DEFAULT_CATEGORY;

  formHeadingEl.textContent = "Edit Transaction";
  submitBtnEl.textContent = "Save Changes";
  cancelEditBtnEl.hidden = false;

  updateTransactionList();
  descriptionEl.focus();
  announce(`Editing "${transaction.description}".`);
}

function cancelEdit() {
  if (editingId === null) return;
  exitEditMode();
  updateTransactionList();
  announce("Edit cancelled.");
}

function exitEditMode() {
  editingId = null;
  transactionFormEl.reset();
  categoryEl.value = DEFAULT_CATEGORY;
  clearErrors();
  formHeadingEl.textContent = "Add Transaction";
  submitBtnEl.textContent = "Add Transaction";
  cancelEditBtnEl.hidden = true;
}

function removeTransaction(id) {
  const target = transactions.find((item) => item.id === id);
  if (!target) return;

  transactions = transactions.filter((item) => item.id !== id);
  if (editingId === id) {
    exitEditMode();
  }

  const saved = saveTransactions();
  renderAll();

  if (saved) {
    announce(`Deleted "${target.description}".`);
  }
}

function getFilteredTransactions() {
  const filter = typeFilterEl.value;
  const reversed = [...transactions].reverse();

  if (filter === "income") {
    return reversed.filter((item) => toCents(item.amount) > 0);
  }
  if (filter === "expense") {
    return reversed.filter((item) => toCents(item.amount) < 0);
  }
  return reversed;
}

function createTransactionElement(transaction) {
  const amountCents = toCents(transaction.amount);
  const isIncome = amountCents > 0;

  const li = document.createElement("li");
  li.className = `transaction ${isIncome ? "income" : "expense"}`;
  if (transaction.id === editingId) {
    li.classList.add("is-editing");
  }

  const mainDiv = document.createElement("div");
  mainDiv.className = "transaction-main";

  const descSpan = document.createElement("span");
  descSpan.className = "transaction-desc";
  descSpan.textContent = transaction.description;

  const categorySpan = document.createElement("span");
  categorySpan.className = "category-badge";
  categorySpan.textContent = transaction.category || DEFAULT_CATEGORY;

  mainDiv.append(descSpan, categorySpan);

  const metaDiv = document.createElement("div");
  metaDiv.className = "transaction-meta";

  const amountSpan = document.createElement("span");
  amountSpan.className = "transaction-amount";
  const formatted = formatCurrencyFromCents(amountCents);
  amountSpan.textContent = isIncome ? `+${formatted}` : formatted;

  const actionsDiv = document.createElement("div");
  actionsDiv.className = "transaction-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "action-btn edit-btn";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit ${transaction.description}`);
  editBtn.addEventListener("click", () => startEdit(transaction.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "action-btn delete-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete ${transaction.description}`);
  deleteBtn.addEventListener("click", () => removeTransaction(transaction.id));

  actionsDiv.append(editBtn, deleteBtn);
  metaDiv.append(amountSpan, actionsDiv);
  li.append(mainDiv, metaDiv);

  return li;
}

function updateTransactionList() {
  const visibleTransactions = getFilteredTransactions();
  const elements = visibleTransactions.map(createTransactionElement);
  transactionListEl.replaceChildren(...elements);

  const isEmpty = visibleTransactions.length === 0;
  emptyStateEl.hidden = !isEmpty;

  if (isEmpty) {
    if (transactions.length === 0) {
      emptyStateEl.textContent = "No transactions yet. Add one using the form.";
    } else if (typeFilterEl.value === "income") {
      emptyStateEl.textContent = "No income transactions yet.";
    } else {
      emptyStateEl.textContent = "No expense transactions yet.";
    }
  }
}

function updateSummary() {
  let incomeCents = 0;
  let expenseCents = 0;

  transactions.forEach((transaction) => {
    const cents = toCents(transaction.amount);
    if (cents > 0) {
      incomeCents += cents;
    } else if (cents < 0) {
      expenseCents += cents;
    }
  });

  const balanceCents = incomeCents + expenseCents;

  balanceEl.textContent = formatCurrencyFromCents(balanceCents);
  balanceEl.classList.toggle("is-negative", balanceCents < 0);
  incomeAmountEl.textContent = formatCurrencyFromCents(incomeCents);
  expenseAmountEl.textContent = formatCurrencyFromCents(expenseCents);
}

function renderAll() {
  updateTransactionList();
  updateSummary();
}

init();
