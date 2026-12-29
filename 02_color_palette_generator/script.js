"use strict";

const generateBtn = document.getElementById("generate-btn");
const paletteContainer = document.querySelector(".palette-container");
const statusMessage = document.getElementById("status-message");
const colorBoxes = Array.from(document.querySelectorAll(".color-box"));

const FEEDBACK_DURATION_MS = 1600;
const HEX_CHARS = "0123456789ABCDEF";
const feedbackTimers = new WeakMap();

function init() {
  colorBoxes.forEach((box) => {
    const hexElement = box.querySelector(".hex-value");
    if (hexElement) {
      updateSwatch(box, hexElement.textContent.trim().toUpperCase());
    }
  });

  generateBtn.addEventListener("click", generatePalette);
  paletteContainer.addEventListener("click", handlePaletteClick);
  document.addEventListener("keydown", handleKeydown);
}

function handlePaletteClick(event) {
  const lockBtn = event.target.closest(".lock-btn");
  if (lockBtn) {
    const box = lockBtn.closest(".color-box");
    if (box) toggleLock(box, lockBtn);
    return;
  }

  const copyBtn = event.target.closest(".copy-btn");
  if (copyBtn) {
    const box = copyBtn.closest(".color-box");
    if (box) copySwatchColor(box, copyBtn);
    return;
  }

  const colorSwatch = event.target.closest(".color");
  if (colorSwatch) {
    const box = colorSwatch.closest(".color-box");
    const targetCopyBtn = box ? box.querySelector(".copy-btn") : null;
    if (box && targetCopyBtn) copySwatchColor(box, targetCopyBtn);
  }
}

function handleKeydown(event) {
  if (event.code !== "Space" && event.key !== " ") return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target;
  if (target instanceof Element) {
    const interactive = target.closest(
      "button, a, input, textarea, select, [contenteditable='true']"
    );
    if (interactive) return;
  }

  event.preventDefault();
  generatePalette();
}

function toggleLock(box, lockBtn) {
  const isLocked = lockBtn.getAttribute("aria-pressed") === "true";
  const nextLocked = !isLocked;
  const hexValue = box.querySelector(".hex-value").textContent.trim();

  lockBtn.setAttribute("aria-pressed", String(nextLocked));
  box.classList.toggle("is-locked", nextLocked);
  syncLockLabel(lockBtn, hexValue, nextLocked);

  announceStatus(
    nextLocked ? `Locked ${hexValue}.` : `Unlocked ${hexValue}.`
  );
}

function syncLockLabel(lockBtn, hexValue, isLocked) {
  lockBtn.setAttribute(
    "aria-label",
    isLocked ? `Unlock color ${hexValue}` : `Lock color ${hexValue}`
  );
  lockBtn.title = isLocked ? "Unlock color" : "Lock color";
}

function generatePalette() {
  let updatedCount = 0;
  let lockedCount = 0;

  colorBoxes.forEach((box) => {
    const lockBtn = box.querySelector(".lock-btn");
    const isLocked = lockBtn && lockBtn.getAttribute("aria-pressed") === "true";

    if (isLocked) {
      lockedCount++;
      return;
    }

    updateSwatch(box, generateRandomColor());
    updatedCount++;
  });

  if (updatedCount === 0) {
    announceStatus(
      `All ${lockedCount} colors are locked. Unlock a color to generate new ones.`
    );
  } else if (lockedCount > 0) {
    const noun = updatedCount === 1 ? "color" : "colors";
    announceStatus(
      `Generated ${updatedCount} new ${noun}; ${lockedCount} kept locked.`
    );
  } else {
    announceStatus(`Generated a new ${updatedCount}-color palette.`);
  }
}

function generateRandomColor() {
  let color = "#";
  for (let i = 0; i < 6; i++) {
    color += HEX_CHARS[Math.floor(Math.random() * HEX_CHARS.length)];
  }
  return color;
}

function srgbToLinear(channel) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function getRelativeLuminance(hex) {
  const normalized = hex.replace("#", "");
  const r = srgbToLinear(parseInt(normalized.slice(0, 2), 16));
  const g = srgbToLinear(parseInt(normalized.slice(2, 4), 16));
  const b = srgbToLinear(parseInt(normalized.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(lumA, lumB) {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function getBestTextContrast(hex) {
  const luminance = getRelativeLuminance(hex);
  const whiteRatio = getContrastRatio(luminance, 1);
  const blackRatio = getContrastRatio(luminance, 0);
  const isDarkText = blackRatio >= whiteRatio;
  const ratio = isDarkText ? blackRatio : whiteRatio;
  const label = isDarkText ? "Black" : "White";

  let level = "Fail";
  if (ratio >= 7) {
    level = "AAA";
  } else if (ratio >= 4.5) {
    level = "AA";
  }

  return {
    label,
    isDarkText,
    ratio,
    level,
    text: `${label} ${ratio.toFixed(1)}:1 ${level}`,
  };
}

function updateSwatch(box, hexColor) {
  const colorBtn = box.querySelector(".color");
  const contrastBadge = box.querySelector(".contrast-badge");
  const hexElement = box.querySelector(".hex-value");
  const copyBtn = box.querySelector(".copy-btn");
  const lockBtn = box.querySelector(".lock-btn");
  const isLocked = lockBtn && lockBtn.getAttribute("aria-pressed") === "true";

  const contrast = getBestTextContrast(hexColor);

  colorBtn.style.backgroundColor = hexColor;
  colorBtn.setAttribute(
    "aria-label",
    `Copy color ${hexColor} (best text: ${contrast.text})`
  );

  if (contrastBadge) {
    contrastBadge.textContent = contrast.text;
    contrastBadge.classList.toggle("is-dark-text", contrast.isDarkText);
    contrastBadge.classList.toggle("is-light-text", !contrast.isDarkText);
  }

  hexElement.textContent = hexColor;

  if (copyBtn) {
    copyBtn.setAttribute("aria-label", `Copy ${hexColor}`);
  }

  if (lockBtn) {
    syncLockLabel(lockBtn, hexColor, isLocked);
  }
}

async function copySwatchColor(box, copyBtn) {
  const hexElement = box.querySelector(".hex-value");
  if (!hexElement) return;

  const hexValue = hexElement.textContent.trim();

  if (
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(hexValue);
      showCopyFeedback(copyBtn, "is-copied");
      announceStatus(`Copied ${hexValue} to clipboard.`, "is-success");
      return;
    } catch {
      // Fall through to manual-copy selection fallback.
    }
  }

  selectHexText(hexElement);
  showCopyFeedback(copyBtn, "is-error");
  announceStatus(
    `Clipboard unavailable. ${hexValue} is selected — press Ctrl+C (or Cmd+C) to copy.`,
    "is-error"
  );
}

function selectHexText(hexElement) {
  const selection = window.getSelection();
  if (!selection) return;

  const range = document.createRange();
  range.selectNodeContents(hexElement);
  selection.removeAllRanges();
  selection.addRange(range);
}

function showCopyFeedback(button, stateClass) {
  const existingTimer = feedbackTimers.get(button);
  if (existingTimer !== undefined) {
    clearTimeout(existingTimer);
  }

  button.classList.remove("is-copied", "is-error");
  button.classList.add(stateClass);

  const timerId = setTimeout(() => {
    button.classList.remove("is-copied", "is-error");
    feedbackTimers.delete(button);
  }, FEEDBACK_DURATION_MS);

  feedbackTimers.set(button, timerId);
}

function announceStatus(message, stateClass = "") {
  if (!statusMessage) return;

  statusMessage.textContent = message;
  statusMessage.classList.remove("is-success", "is-error");
  if (stateClass) {
    statusMessage.classList.add(stateClass);
  }
}

init();
