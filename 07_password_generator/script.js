"use strict";

// DOM Elements
const passwordInput = document.getElementById("password");
const lengthSlider = document.getElementById("length");
const lengthDisplay = document.getElementById("length-value");
const uppercaseCheckbox = document.getElementById("uppercase");
const lowercaseCheckbox = document.getElementById("lowercase");
const numbersCheckbox = document.getElementById("numbers");
const symbolsCheckbox = document.getElementById("symbols");
const generateButton = document.getElementById("generate-btn");
const copyButton = document.getElementById("copy-btn");
const toggleVisibilityButton = document.getElementById("toggle-visibility");
const strengthMeter = document.getElementById("strength-meter");
const strengthBar = document.querySelector(".strength-bar");
const strengthLabel = document.getElementById("strength-label");
const statusMessage = document.getElementById("status-message");

// Character sets
const CHARACTER_SETS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{}|;:,.<>?/",
};

const SYMBOL_SET = new Set(CHARACTER_SETS.symbols);
const FEEDBACK_DURATION_MS = 1600;
let copyFeedbackTimer = null;

function init() {
  lengthSlider.addEventListener("input", () => {
    lengthDisplay.textContent = lengthSlider.value;
  });

  lengthSlider.addEventListener("change", () => makePassword(false));
  [uppercaseCheckbox, lowercaseCheckbox, numbersCheckbox, symbolsCheckbox].forEach(
    (checkbox) => {
      checkbox.addEventListener("change", () => makePassword(false));
    }
  );

  generateButton.addEventListener("click", () => makePassword(true));
  copyButton.addEventListener("click", copyPassword);
  toggleVisibilityButton.addEventListener("click", togglePasswordVisibility);

  makePassword(false);
}

function getSecureRandomInt(max) {
  if (!Number.isInteger(max) || max <= 0) {
    throw new RangeError("max must be a positive integer");
  }
  if (
    typeof crypto === "undefined" ||
    typeof crypto.getRandomValues !== "function"
  ) {
    throw new Error("Cryptographic randomness is unavailable in this browser.");
  }

  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let value;

  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);

  return value % max;
}

function pickRandomChar(charset) {
  return charset[getSecureRandomInt(charset.length)];
}

function shuffleArray(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = getSecureRandomInt(i + 1);
    const temp = items[i];
    items[i] = items[j];
    items[j] = temp;
  }
  return items;
}

function getSelectedCharacterSets() {
  const selected = [];
  if (uppercaseCheckbox.checked) selected.push(CHARACTER_SETS.uppercase);
  if (lowercaseCheckbox.checked) selected.push(CHARACTER_SETS.lowercase);
  if (numbersCheckbox.checked) selected.push(CHARACTER_SETS.numbers);
  if (symbolsCheckbox.checked) selected.push(CHARACTER_SETS.symbols);
  return selected;
}

function makePassword(shouldAnnounce) {
  const length = Number(lengthSlider.value);
  const selectedSets = getSelectedCharacterSets();

  if (selectedSets.length === 0) {
    announce("Select at least one character type to generate a password.", true);
    return;
  }

  let newPassword;
  try {
    newPassword = createSecurePassword(length, selectedSets);
  } catch (error) {
    announce(error.message, true);
    return;
  }

  passwordInput.value = newPassword;
  updateStrengthMeter(newPassword);

  if (shouldAnnounce) {
    announce(`Generated a new ${newPassword.length}-character password.`);
  } else if (statusMessage.classList.contains("is-error")) {
    announce("");
  }
}

function createSecurePassword(length, selectedSets) {
  const allCharacters = selectedSets.join("");
  const chars = [];

  // Guarantee at least one character from each selected set.
  const guaranteedSets = shuffleArray([...selectedSets]).slice(0, length);
  guaranteedSets.forEach((set) => {
    chars.push(pickRandomChar(set));
  });

  while (chars.length < length) {
    chars.push(pickRandomChar(allCharacters));
  }

  return shuffleArray(chars).join("");
}

function updateStrengthMeter(password) {
  const length = password.length;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSymbols = Array.from(password).some((ch) => SYMBOL_SET.has(ch));

  let score = Math.min(length * 2, 40);
  if (hasUppercase) score += 15;
  if (hasLowercase) score += 15;
  if (hasNumbers) score += 15;
  if (hasSymbols) score += 15;

  if (length < 8) {
    score = Math.min(score, 40);
  }

  const safeScore = Math.max(5, Math.min(100, score));
  let label = "Weak";
  let stateClass = "is-weak";

  if (score >= 70) {
    label = "Strong";
    stateClass = "is-strong";
  } else if (score >= 40) {
    label = "Medium";
    stateClass = "is-medium";
  }

  strengthBar.style.transform = `scaleX(${safeScore / 100})`;
  strengthBar.classList.remove("is-weak", "is-medium", "is-strong");
  strengthBar.classList.add(stateClass);

  strengthLabel.textContent = label;
  strengthLabel.classList.remove("is-weak", "is-medium", "is-strong");
  strengthLabel.classList.add(stateClass);

  strengthMeter.setAttribute("aria-valuenow", String(safeScore));
}

function togglePasswordVisibility() {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  toggleVisibilityButton.setAttribute("aria-pressed", String(!isHidden));

  const label = isHidden ? "Hide password" : "Show password";
  toggleVisibilityButton.setAttribute("aria-label", label);
  toggleVisibilityButton.title = label;
}

async function copyPassword() {
  const value = passwordInput.value;
  if (!value) {
    announce("Generate a password first.", true);
    return;
  }

  if (
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(value);
      showCopyFeedback("is-copied");
      announce("Password copied to clipboard.");
      return;
    } catch {
      // Fall through to manual-copy selection fallback.
    }
  }

  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    toggleVisibilityButton.setAttribute("aria-pressed", "false");
    toggleVisibilityButton.setAttribute("aria-label", "Hide password");
    toggleVisibilityButton.title = "Hide password";
  }

  passwordInput.focus();
  passwordInput.select();
  showCopyFeedback("is-error");
  announce(
    "Clipboard unavailable. Password selected — press Ctrl+C (or Cmd+C) to copy.",
    true
  );
}

function showCopyFeedback(stateClass) {
  if (copyFeedbackTimer !== null) {
    clearTimeout(copyFeedbackTimer);
  }

  copyButton.classList.remove("is-copied", "is-error");
  copyButton.classList.add(stateClass);

  copyFeedbackTimer = setTimeout(() => {
    copyButton.classList.remove("is-copied", "is-error");
    copyFeedbackTimer = null;
  }, FEEDBACK_DURATION_MS);
}

function announce(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", isError);
}

init();
