"use strict";

// DOM Elements
const startScreen = document.getElementById("start-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");
const startButton = document.getElementById("start-btn");
const restartButton = document.getElementById("restart-btn");
const questionText = document.getElementById("question-text");
const answersContainer = document.getElementById("answers-container");
const currentQuestionSpan = document.getElementById("current-question");
const totalQuestionsSpan = document.getElementById("total-questions");
const scoreSpan = document.getElementById("score");
const finalScoreSpan = document.getElementById("final-score");
const maxScoreSpan = document.getElementById("max-score");
const scorePercentageSpan = document.getElementById("score-percentage");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const progressTrack = document.getElementById("progress-track");
const progressBar = document.getElementById("progress");
const feedbackText = document.getElementById("feedback-text");

const screens = [startScreen, quizScreen, resultScreen];
const ADVANCE_DELAY_MS = 1100;

const quizQuestions = [
  {
    question: "What is the capital of France?",
    answers: [
      { text: "London", correct: false },
      { text: "Berlin", correct: false },
      { text: "Paris", correct: true },
      { text: "Madrid", correct: false },
    ],
  },
  {
    question: "Which planet is known as the Red Planet?",
    answers: [
      { text: "Venus", correct: false },
      { text: "Mars", correct: true },
      { text: "Jupiter", correct: false },
      { text: "Saturn", correct: false },
    ],
  },
  {
    question: "What is the largest ocean on Earth?",
    answers: [
      { text: "Atlantic Ocean", correct: false },
      { text: "Indian Ocean", correct: false },
      { text: "Arctic Ocean", correct: false },
      { text: "Pacific Ocean", correct: true },
    ],
  },
  {
    question: "Which of these is NOT a programming language?",
    answers: [
      { text: "Java", correct: false },
      { text: "Python", correct: false },
      { text: "Banana", correct: true },
      { text: "JavaScript", correct: false },
    ],
  },
  {
    question: "What is the chemical symbol for gold?",
    answers: [
      { text: "Go", correct: false },
      { text: "Gd", correct: false },
      { text: "Au", correct: true },
      { text: "Ag", correct: false },
    ],
  },
];

// Quiz State
let currentQuestionIndex = 0;
let score = 0;
let answersDisabled = false;
let advanceTimeoutId = null;

function init() {
  totalQuestionsSpan.textContent = String(quizQuestions.length);
  maxScoreSpan.textContent = String(quizQuestions.length);

  if (quizQuestions.length === 0) {
    startButton.disabled = true;
    return;
  }

  startButton.addEventListener("click", startQuiz);
  restartButton.addEventListener("click", restartQuiz);
  document.addEventListener("keydown", handleKeydown);
}

function clearPendingAdvance() {
  if (advanceTimeoutId !== null) {
    clearTimeout(advanceTimeoutId);
    advanceTimeoutId = null;
  }
}

function setActiveScreen(targetScreen) {
  screens.forEach((screen) => {
    const isTarget = screen === targetScreen;
    screen.hidden = !isTarget;
    screen.classList.toggle("active", isTarget);
  });
}

function updateProgress(completedCount) {
  const total = quizQuestions.length;
  const ratio = total > 0 ? Math.min(Math.max(completedCount / total, 0), 1) : 0;
  const percent = Math.round(ratio * 100);

  progressBar.style.transform = `scaleX(${ratio})`;
  progressTrack.setAttribute("aria-valuenow", String(percent));
}

function setFeedback(message, state = "") {
  feedbackText.textContent = message;
  feedbackText.classList.remove("is-correct", "is-incorrect");

  if (state) {
    feedbackText.classList.add(state);
  }
}

function startQuiz() {
  if (quizQuestions.length === 0) return;

  clearPendingAdvance();
  currentQuestionIndex = 0;
  score = 0;
  scoreSpan.textContent = "0";

  updateProgress(0);
  setActiveScreen(quizScreen);
  showQuestion();
}

function createAnswerButton(answer, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "answer-btn";
  button.dataset.correct = String(answer.correct);

  const keyBadge = document.createElement("span");
  keyBadge.className = "answer-key";
  keyBadge.setAttribute("aria-hidden", "true");
  keyBadge.textContent = String(index + 1);

  const label = document.createElement("span");
  label.className = "answer-label";
  label.textContent = answer.text;

  const status = document.createElement("span");
  status.className = "answer-status";
  status.setAttribute("aria-hidden", "true");

  button.append(keyBadge, label, status);
  button.addEventListener("click", selectAnswer);

  return button;
}

function showQuestion() {
  answersDisabled = false;
  setFeedback("");

  const currentQuestion = quizQuestions[currentQuestionIndex];
  currentQuestionSpan.textContent = String(currentQuestionIndex + 1);
  questionText.textContent = currentQuestion.question;
  updateProgress(currentQuestionIndex);

  const answerButtons = currentQuestion.answers.map(createAnswerButton);
  answersContainer.replaceChildren(...answerButtons);
  questionText.focus();
}

function selectAnswer(event) {
  submitAnswer(event.currentTarget);
}

function submitAnswer(selectedButton) {
  if (answersDisabled || !selectedButton) return;

  answersDisabled = true;

  const isCorrect = selectedButton.dataset.correct === "true";
  const currentQuestion = quizQuestions[currentQuestionIndex];
  const correctAnswer = currentQuestion.answers.find((answer) => answer.correct);

  Array.from(answersContainer.children).forEach((button) => {
    const status = button.querySelector(".answer-status");
    const buttonIsCorrect = button.dataset.correct === "true";

    button.disabled = true;

    if (buttonIsCorrect) {
      button.classList.add("correct");
      if (status) status.textContent = "✓";
    } else if (button === selectedButton) {
      button.classList.add("incorrect");
      if (status) status.textContent = "✗";
    }
  });

  if (isCorrect) {
    score++;
    scoreSpan.textContent = String(score);
    setFeedback("Correct!", "is-correct");
  } else {
    const correctText = correctAnswer ? correctAnswer.text : "";
    const message = correctText
      ? `Incorrect. The correct answer is ${correctText}.`
      : "Incorrect.";
    setFeedback(message, "is-incorrect");
  }

  updateProgress(currentQuestionIndex + 1);

  advanceTimeoutId = setTimeout(() => {
    advanceTimeoutId = null;
    currentQuestionIndex++;

    if (currentQuestionIndex < quizQuestions.length) {
      showQuestion();
    } else {
      showResults();
    }
  }, ADVANCE_DELAY_MS);
}

function handleKeydown(event) {
  if (quizScreen.hidden || answersDisabled) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const keyNumber = Number(event.key);
  if (!Number.isInteger(keyNumber) || keyNumber < 1) return;

  const targetButton = answersContainer.children[keyNumber - 1];
  if (targetButton && !targetButton.disabled) {
    event.preventDefault();
    submitAnswer(targetButton);
  }
}

function getResultMessage(percentage) {
  if (percentage === 100) return "Perfect! You're a genius!";
  if (percentage >= 80) return "Great job! You know your stuff!";
  if (percentage >= 60) return "Good effort! Keep learning!";
  if (percentage >= 40) return "Not bad! Try again to improve!";
  return "Keep studying! You'll get better!";
}

function showResults() {
  clearPendingAdvance();
  updateProgress(quizQuestions.length);
  setActiveScreen(resultScreen);

  const percentage = Math.round((score / quizQuestions.length) * 100);
  finalScoreSpan.textContent = String(score);
  scorePercentageSpan.textContent = `(${percentage}%)`;
  resultMessage.textContent = getResultMessage(percentage);
  resultTitle.focus();
}

function restartQuiz() {
  startQuiz();
}

init();
