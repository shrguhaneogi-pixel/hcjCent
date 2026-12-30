"use strict";

const STORAGE_KEY = "bookmarks";

const bookmarkForm = document.getElementById("bookmark-form");
const bookmarkList = document.getElementById("bookmark-list");
const bookmarkNameInput = document.getElementById("bookmark-name");
const bookmarkUrlInput = document.getElementById("bookmark-url");
const nameErrorEl = document.getElementById("name-error");
const urlErrorEl = document.getElementById("url-error");
const statusMessageEl = document.getElementById("status-message");
const bookmarkCountEl = document.getElementById("bookmark-count");
const emptyStateEl = document.getElementById("empty-state");

let bookmarks = loadBookmarks();
let idCounter = 0;

function init() {
  bookmarkForm.addEventListener("submit", handleFormSubmit);
  bookmarkNameInput.addEventListener("input", () =>
    setFieldError(bookmarkNameInput, nameErrorEl, "")
  );
  bookmarkUrlInput.addEventListener("input", () =>
    setFieldError(bookmarkUrlInput, urlErrorEl, "")
  );

  renderBookmarks();
}

function generateId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  idCounter++;
  return `${Date.now()}-${idCounter}`;
}

function parseValidUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;

  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return {
      href: parsed.href,
      hostname: parsed.hostname,
    };
  } catch {
    return null;
  }
}

function normalizeBookmark(item) {
  if (!item || typeof item !== "object") return null;

  const name = typeof item.name === "string" ? item.name.trim() : "";
  const parsedUrl = parseValidUrl(item.url);
  if (!name || !parsedUrl) return null;

  const id =
    item.id !== undefined && item.id !== null && String(item.id).trim() !== ""
      ? String(item.id)
      : generateId();

  return {
    id,
    name: name.slice(0, 80),
    url: parsedUrl.href,
  };
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeBookmark).filter(Boolean);
  } catch {
    return [];
  }
}

function saveBookmarks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks));
    return true;
  } catch {
    announce("Could not save bookmarks to browser storage.", true);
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

function announce(message, isError = false) {
  statusMessageEl.textContent = message;
  statusMessageEl.classList.toggle("is-error", isError);
}

function handleFormSubmit(event) {
  event.preventDefault();

  setFieldError(bookmarkNameInput, nameErrorEl, "");
  setFieldError(bookmarkUrlInput, urlErrorEl, "");

  const name = bookmarkNameInput.value.trim();
  const rawUrl = bookmarkUrlInput.value.trim();
  const parsedUrl = parseValidUrl(rawUrl);

  let firstInvalid = null;

  if (!name) {
    setFieldError(bookmarkNameInput, nameErrorEl, "Please enter a bookmark name.");
    firstInvalid = bookmarkNameInput;
  }

  if (!rawUrl) {
    setFieldError(bookmarkUrlInput, urlErrorEl, "Please enter a bookmark URL.");
    if (!firstInvalid) firstInvalid = bookmarkUrlInput;
  } else if (!parsedUrl) {
    setFieldError(
      bookmarkUrlInput,
      urlErrorEl,
      "Enter a valid URL starting with http:// or https://."
    );
    if (!firstInvalid) firstInvalid = bookmarkUrlInput;
  } else {
    const isDuplicate = bookmarks.some(
      (bookmark) => bookmark.url.toLowerCase() === parsedUrl.href.toLowerCase()
    );
    if (isDuplicate) {
      setFieldError(
        bookmarkUrlInput,
        urlErrorEl,
        "This URL is already in your saved bookmarks."
      );
      if (!firstInvalid) firstInvalid = bookmarkUrlInput;
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const newBookmark = {
    id: generateId(),
    name,
    url: parsedUrl.href,
  };

  bookmarks.push(newBookmark);
  const saved = saveBookmarks();

  bookmarkForm.reset();
  renderBookmarks();
  bookmarkNameInput.focus();

  if (saved) {
    announce(`Saved bookmark "${newBookmark.name}".`);
  }
}

function createBookmarkElement(bookmark) {
  const parsedUrl = parseValidUrl(bookmark.url);
  if (!parsedUrl) return null;

  const li = document.createElement("li");
  li.className = "bookmark-item";

  const details = document.createElement("div");
  details.className = "bookmark-details";

  const link = document.createElement("a");
  link.className = "bookmark-link";
  link.href = parsedUrl.href;
  link.textContent = bookmark.name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `Open ${bookmark.name} in a new tab`);

  const domain = document.createElement("span");
  domain.className = "bookmark-domain";
  domain.textContent = parsedUrl.hostname;

  details.append(link, domain);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "remove-btn";
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", `Remove ${bookmark.name}`);
  removeButton.addEventListener("click", () => removeBookmark(bookmark.id));

  li.append(details, removeButton);
  return li;
}

function removeBookmark(id) {
  const target = bookmarks.find((bookmark) => bookmark.id === id);
  if (!target) return;

  bookmarks = bookmarks.filter((bookmark) => bookmark.id !== id);
  const saved = saveBookmarks();
  renderBookmarks();

  if (saved) {
    announce(`Removed bookmark "${target.name}".`);
  }
}

function renderBookmarks() {
  const elements = bookmarks.map(createBookmarkElement).filter(Boolean);
  bookmarkList.replaceChildren(...elements);

  const count = elements.length;
  bookmarkCountEl.textContent = String(count);
  bookmarkCountEl.setAttribute(
    "aria-label",
    `${count} ${count === 1 ? "bookmark" : "bookmarks"}`
  );
  emptyStateEl.hidden = count > 0;
}

init();
