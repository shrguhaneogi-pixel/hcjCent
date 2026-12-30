"use strict";

const STORAGE_KEY = "todos";

// DOM Elements
const todoForm = document.getElementById("todo-form");
const taskInput = document.getElementById("task-input");
const taskError = document.getElementById("task-error");
const todosList = document.getElementById("todos-list");
const itemsLeft = document.getElementById("items-left");
const clearCompletedBtn = document.getElementById("clear-completed");
const emptyState = document.getElementById("empty-state");
const emptyStateText = document.getElementById("empty-state-text");
const dateElement = document.getElementById("date");
const filters = Array.from(document.querySelectorAll(".filter"));
const statusMessage = document.getElementById("status-message");

let todos = [];
let currentFilter = "all";
let editingId = null;
let idCounter = 0;

function init() {
  todos = loadTodos();
  setDate();

  todoForm.addEventListener("submit", handleAddSubmit);
  taskInput.addEventListener("input", () => setTaskError(""));
  clearCompletedBtn.addEventListener("click", clearCompleted);

  filters.forEach((filterBtn) => {
    filterBtn.addEventListener("click", () => {
      setActiveFilter(filterBtn.getAttribute("data-filter"));
    });
  });

  renderTodos();
}

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  idCounter++;
  return `${Date.now()}-${idCounter}`;
}

function normalizeTodo(item) {
  if (!item || typeof item !== "object") return null;

  const text = typeof item.text === "string" ? item.text.trim() : "";
  if (!text) return null;

  const id =
    item.id !== undefined && item.id !== null && String(item.id).trim() !== ""
      ? String(item.id)
      : generateId();

  return {
    id,
    text: text.slice(0, 120),
    completed: Boolean(item.completed),
  };
}

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeTodo).filter(Boolean);
  } catch {
    return [];
  }
}

function saveTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    return true;
  } catch {
    announce("Could not save tasks to browser storage.");
    return false;
  }
}

function setTaskError(message) {
  taskError.textContent = message;
  if (message) {
    taskInput.setAttribute("aria-invalid", "true");
  } else {
    taskInput.removeAttribute("aria-invalid");
  }
}

function announce(message) {
  statusMessage.textContent = message;
}

function handleAddSubmit(event) {
  event.preventDefault();
  addTodo(taskInput.value);
}

function addTodo(rawText) {
  const text = rawText.trim();
  if (!text) {
    setTaskError("Please enter a task description.");
    taskInput.focus();
    return;
  }

  setTaskError("");
  const todo = {
    id: generateId(),
    text: text.slice(0, 120),
    completed: false,
  };

  todos.push(todo);
  const saved = saveTodos();
  taskInput.value = "";
  renderTodos();
  taskInput.focus();

  if (saved) {
    announce(`Added task "${todo.text}".`);
  }
}

function toggleTodo(id) {
  const target = todos.find((todo) => todo.id === id);
  if (!target) return;

  todos = todos.map((todo) =>
    todo.id === id ? { ...todo, completed: !todo.completed } : todo
  );

  const saved = saveTodos();
  renderTodos();

  if (saved) {
    announce(
      `Marked "${target.text}" as ${!target.completed ? "completed" : "active"}.`
    );
  }
}

function startEdit(id) {
  editingId = id;
  renderTodos();

  const editInput = todosList.querySelector(".edit-input");
  if (editInput) {
    editInput.focus();
    editInput.select();
  }
}

function cancelEdit() {
  if (editingId === null) return;
  editingId = null;
  renderTodos();
  announce("Edit cancelled.");
}

function saveEdit(id, rawText) {
  const text = rawText.trim();
  if (!text) {
    setTaskError("Task description cannot be empty.");
    const editInput = todosList.querySelector(".edit-input");
    if (editInput) editInput.focus();
    return;
  }

  setTaskError("");
  todos = todos.map((todo) =>
    todo.id === id ? { ...todo, text: text.slice(0, 120) } : todo
  );
  editingId = null;

  const saved = saveTodos();
  renderTodos();

  if (saved) {
    announce(`Updated task to "${text}".`);
  }
}

function deleteTodo(id) {
  const target = todos.find((todo) => todo.id === id);
  if (!target) return;

  todos = todos.filter((todo) => todo.id !== id);
  if (editingId === id) {
    editingId = null;
  }

  const saved = saveTodos();
  renderTodos();

  if (saved) {
    announce(`Deleted task "${target.text}".`);
  }
}

function clearCompleted() {
  const completedCount = todos.filter((todo) => todo.completed).length;
  if (completedCount === 0) return;

  todos = todos.filter((todo) => !todo.completed);
  if (editingId !== null && !todos.some((todo) => todo.id === editingId)) {
    editingId = null;
  }

  const saved = saveTodos();
  renderTodos();

  if (saved) {
    const noun = completedCount === 1 ? "task" : "tasks";
    announce(`Cleared ${completedCount} completed ${noun}.`);
  }
}

function filterTodos(filter) {
  switch (filter) {
    case "active":
      return todos.filter((todo) => !todo.completed);
    case "completed":
      return todos.filter((todo) => todo.completed);
    default:
      return todos;
  }
}

function setActiveFilter(filter) {
  currentFilter = filter;
  editingId = null;

  filters.forEach((item) => {
    const isActive = item.getAttribute("data-filter") === filter;
    item.classList.toggle("active", isActive);
    item.setAttribute("aria-pressed", String(isActive));
  });

  renderTodos();
}

function updateItemsCount() {
  const activeCount = todos.filter((todo) => !todo.completed).length;
  itemsLeft.textContent = `${activeCount} item${activeCount === 1 ? "" : "s"} left`;

  const completedCount = todos.length - activeCount;
  clearCompletedBtn.disabled = completedCount === 0;
}

function checkEmptyState(filteredCount) {
  const isEmpty = filteredCount === 0;
  emptyState.classList.toggle("hidden", !isEmpty);

  if (!isEmpty) return;

  if (currentFilter === "active") {
    emptyStateText.textContent = "No active tasks.";
  } else if (currentFilter === "completed") {
    emptyStateText.textContent = "No completed tasks yet.";
  } else {
    emptyStateText.textContent = "No tasks yet. Add one above.";
  }
}

function createTodoElement(todo) {
  const todoItem = document.createElement("li");
  todoItem.className = "todo-item";
  if (todo.completed) {
    todoItem.classList.add("completed");
  }

  if (editingId === todo.id) {
    const editForm = document.createElement("form");
    editForm.className = "edit-form";

    const editLabel = document.createElement("label");
    editLabel.className = "sr-only";
    editLabel.textContent = "Edit task text";
    const inputId = `edit-${todo.id}`;
    editLabel.htmlFor = inputId;

    const editInput = document.createElement("input");
    editInput.type = "text";
    editInput.id = inputId;
    editInput.className = "edit-input";
    editInput.value = todo.text;
    editInput.maxLength = 120;
    editInput.autocomplete = "off";

    editInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit();
      }
    });

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "item-btn save-btn";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "item-btn cancel-btn";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", cancelEdit);

    editForm.addEventListener("submit", (event) => {
      event.preventDefault();
      saveEdit(todo.id, editInput.value);
    });

    editForm.append(editLabel, editInput, saveBtn, cancelBtn);
    todoItem.appendChild(editForm);
    return todoItem;
  }

  const checkboxContainer = document.createElement("label");
  checkboxContainer.className = "checkbox-container";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "todo-checkbox";
  checkbox.checked = todo.completed;
  checkbox.setAttribute("aria-label", `Mark "${todo.text}" as completed`);
  checkbox.addEventListener("change", () => toggleTodo(todo.id));

  const checkmark = document.createElement("span");
  checkmark.className = "checkmark";
  checkmark.setAttribute("aria-hidden", "true");

  checkboxContainer.append(checkbox, checkmark);

  const todoText = document.createElement("span");
  todoText.className = "todo-item-text";
  todoText.textContent = todo.text;

  const actions = document.createElement("div");
  actions.className = "item-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "item-btn edit-btn";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit "${todo.text}"`);
  editBtn.addEventListener("click", () => startEdit(todo.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "item-btn delete-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete "${todo.text}"`);
  deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

  actions.append(editBtn, deleteBtn);
  todoItem.append(checkboxContainer, todoText, actions);

  return todoItem;
}

function renderTodos() {
  const filteredTodos = filterTodos(currentFilter);
  const elements = filteredTodos.map(createTodoElement);
  todosList.replaceChildren(...elements);

  updateItemsCount();
  checkEmptyState(filteredTodos.length);
}

function setDate() {
  const options = { weekday: "long", month: "short", day: "numeric" };
  dateElement.textContent = new Date().toLocaleDateString("en-US", options);
}

init();
