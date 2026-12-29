"use strict";

const board = document.querySelector(".board");
const lists = Array.from(document.querySelectorAll(".list"));
const cards = Array.from(document.querySelectorAll(".card"));
const statusMessage = document.getElementById("status-message");

let draggedCard = null;
let grabbedCard = null;
let originalParent = null;
let originalNextSibling = null;

function init() {
  cards.forEach((card) => {
    card.addEventListener("dragstart", handleDragStart);
    card.addEventListener("dragend", handleDragEnd);
    card.addEventListener("keydown", handleCardKeydown);
  });

  lists.forEach((list) => {
    list.addEventListener("dragover", handleDragOver);
    list.addEventListener("dragenter", handleDragEnter);
    list.addEventListener("dragleave", handleDragLeave);
    list.addEventListener("drop", handleDrop);
  });

  if (board) {
    board.addEventListener("click", handleBoardClick);
  }

  updateBoardState();
}

function getListName(list) {
  const titleSpan = list.querySelector(".list-title span:last-child");
  return titleSpan ? titleSpan.textContent.trim() : "column";
}

function getCardTitle(card) {
  const titleElement = card.querySelector(".card-title");
  return titleElement ? titleElement.textContent.trim() : "task";
}

function announce(message) {
  if (statusMessage) {
    statusMessage.textContent = message;
  }
}

function clearDropHighlights() {
  lists.forEach((list) => list.classList.remove("over"));
}

function getDragAfterElement(container, clientY) {
  const siblingCards = Array.from(
    container.querySelectorAll(".card:not(.dragging)")
  );

  let closest = { offset: Number.NEGATIVE_INFINITY, element: null };

  for (const child of siblingCards) {
    const box = child.getBoundingClientRect();
    const offset = clientY - box.top - box.height / 2;

    if (offset < 0 && offset > closest.offset) {
      closest = { offset, element: child };
    }
  }

  return closest.element;
}

function insertCardAtPosition(container, card, afterElement) {
  if (!afterElement) {
    if (container.lastElementChild !== card) {
      container.appendChild(card);
    }
    return;
  }

  if (afterElement !== card && afterElement.previousElementSibling !== card) {
    container.insertBefore(card, afterElement);
  }
}

function resolveCardFromTransfer(event) {
  if (!event.dataTransfer) return null;

  const id = event.dataTransfer.getData("text/plain");
  if (!id) return null;

  const candidate = document.getElementById(id);
  if (!candidate || !candidate.classList.contains("card")) return null;
  if (board && !board.contains(candidate)) return null;

  return candidate;
}

function updateBoardState() {
  lists.forEach((list, listIndex) => {
    const cardsContainer = list.querySelector(".cards");
    const countBadge = list.querySelector(".list-count");
    const listCards = cardsContainer
      ? Array.from(cardsContainer.querySelectorAll(".card"))
      : [];

    if (cardsContainer) {
      cardsContainer.classList.toggle("is-empty", listCards.length === 0);
    }

    if (countBadge) {
      const count = listCards.length;
      countBadge.textContent = String(count);
      countBadge.setAttribute(
        "aria-label",
        `${count} ${count === 1 ? "task" : "tasks"}`
      );
    }

    const prevList = lists[listIndex - 1] || null;
    const nextList = lists[listIndex + 1] || null;

    listCards.forEach((card) => {
      const title = getCardTitle(card);
      const prevBtn = card.querySelector(".move-prev");
      const nextBtn = card.querySelector(".move-next");

      if (prevBtn) {
        prevBtn.disabled = !prevList;
        prevBtn.setAttribute(
          "aria-label",
          prevList
            ? `Move ${title} to ${getListName(prevList)}`
            : `${title} is in the first column`
        );
      }

      if (nextBtn) {
        nextBtn.disabled = !nextList;
        nextBtn.setAttribute(
          "aria-label",
          nextList
            ? `Move ${title} to ${getListName(nextList)}`
            : `${title} is in the last column`
        );
      }
    });
  });
}

/* HTML5 Drag and Drop */
function handleDragStart(event) {
  if (event.target instanceof Element && event.target.closest("button")) {
    event.preventDefault();
    return;
  }

  if (grabbedCard) {
    releaseGrab(false);
  }

  const card = event.currentTarget;
  draggedCard = card;
  card.classList.add("dragging");

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.id);
  }

  announce(`Dragging ${getCardTitle(card)}.`);
}

function handleDragEnd() {
  if (draggedCard) {
    draggedCard.classList.remove("dragging");
  }
  clearDropHighlights();
  draggedCard = null;
  updateBoardState();
}

function handleDragOver(event) {
  if (!draggedCard) return;

  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "move";
  }

  const list = event.currentTarget;
  const cardsContainer = list.querySelector(".cards");
  list.classList.add("over");

  if (cardsContainer) {
    const afterElement = getDragAfterElement(cardsContainer, event.clientY);
    insertCardAtPosition(cardsContainer, draggedCard, afterElement);
  }
}

function handleDragEnter(event) {
  if (!draggedCard) return;

  event.preventDefault();
  event.currentTarget.classList.add("over");
}

function handleDragLeave(event) {
  const list = event.currentTarget;
  if (!list.contains(event.relatedTarget)) {
    list.classList.remove("over");
  }
}

function handleDrop(event) {
  event.preventDefault();

  const list = event.currentTarget;
  const cardsContainer = list.querySelector(".cards");
  const card = draggedCard || resolveCardFromTransfer(event);

  clearDropHighlights();

  if (!card || !cardsContainer) return;

  const afterElement = getDragAfterElement(cardsContainer, event.clientY);
  insertCardAtPosition(cardsContainer, card, afterElement);
  card.classList.remove("dragging");
  draggedCard = null;

  updateBoardState();
  announce(`Moved ${getCardTitle(card)} to ${getListName(list)}.`);
}

/* Quick Move Buttons (Mouse, Touch & Keyboard) */
function handleBoardClick(event) {
  const actionBtn = event.target.closest(".card-action-btn");
  if (!actionBtn || actionBtn.disabled) return;

  const card = actionBtn.closest(".card");
  const currentList = actionBtn.closest(".list");
  if (!card || !currentList) return;

  const currentIndex = lists.indexOf(currentList);
  const direction = actionBtn.classList.contains("move-prev") ? -1 : 1;
  const targetList = lists[currentIndex + direction];
  if (!targetList) return;

  const targetContainer = targetList.querySelector(".cards");
  if (!targetContainer) return;

  if (grabbedCard === card) {
    releaseGrab(false);
  }

  targetContainer.appendChild(card);
  updateBoardState();
  card.focus();
  announce(`Moved ${getCardTitle(card)} to ${getListName(targetList)}.`);
}

/* Keyboard Grab-and-Move */
function handleCardKeydown(event) {
  const card = event.currentTarget;
  if (event.target !== card) return;

  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    if (grabbedCard === card) {
      releaseGrab(true);
    } else {
      startGrab(card);
    }
    return;
  }

  if (grabbedCard !== card) return;

  if (event.key === "Escape") {
    event.preventDefault();
    cancelGrab();
    return;
  }

  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    moveGrabbedCardHorizontal(card, event.key === "ArrowLeft" ? -1 : 1);
    return;
  }

  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    moveGrabbedCardVertical(card, event.key === "ArrowUp" ? -1 : 1);
  }
}

function startGrab(card) {
  if (grabbedCard && grabbedCard !== card) {
    releaseGrab(false);
  }

  grabbedCard = card;
  originalParent = card.parentElement;
  originalNextSibling = card.nextElementSibling;
  card.classList.add("is-grabbed");

  announce(
    `Picked up ${getCardTitle(card)}. Use arrow keys to move, Space or Enter to drop, Escape to cancel.`
  );
}

function releaseGrab(shouldAnnounce) {
  if (!grabbedCard) return;

  const card = grabbedCard;
  const list = card.closest(".list");

  card.classList.remove("is-grabbed");
  grabbedCard = null;
  originalParent = null;
  originalNextSibling = null;

  updateBoardState();

  if (shouldAnnounce && list) {
    announce(`Dropped ${getCardTitle(card)} in ${getListName(list)}.`);
  }
}

function cancelGrab() {
  if (!grabbedCard || !originalParent) return;

  const card = grabbedCard;
  insertCardAtPosition(originalParent, card, originalNextSibling);
  card.classList.remove("is-grabbed");

  const restoredList = card.closest(".list");
  grabbedCard = null;
  originalParent = null;
  originalNextSibling = null;

  updateBoardState();
  card.focus();

  if (restoredList) {
    announce(
      `Move cancelled. ${getCardTitle(card)} returned to ${getListName(restoredList)}.`
    );
  }
}

function moveGrabbedCardHorizontal(card, direction) {
  const currentList = card.closest(".list");
  if (!currentList) return;

  const targetList = lists[lists.indexOf(currentList) + direction];
  if (!targetList) return;

  const targetContainer = targetList.querySelector(".cards");
  if (!targetContainer) return;

  targetContainer.appendChild(card);
  updateBoardState();
  card.focus();
  announce(`${getCardTitle(card)} moved to ${getListName(targetList)}.`);
}

function moveGrabbedCardVertical(card, direction) {
  const container = card.parentElement;
  const list = card.closest(".list");
  if (!container || !list) return;

  if (direction === -1) {
    const previous = card.previousElementSibling;
    if (!previous) return;
    container.insertBefore(card, previous);
  } else {
    const next = card.nextElementSibling;
    if (!next) return;
    container.insertBefore(next, card);
  }

  card.focus();
  announce(
    `Moved ${getCardTitle(card)} ${direction === -1 ? "up" : "down"} in ${getListName(list)}.`
  );
}

init();
