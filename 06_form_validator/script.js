"use strict";

const form = document.getElementById("registration-form");
const username = document.getElementById("username");
const email = document.getElementById("email");
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirmPassword");
const formStatus = document.getElementById("form-status");

const fields = [username, email, password, confirmPassword];
const touchedFields = new Set();

const FIELD_LABELS = {
  username: "Username",
  email: "Email",
  password: "Password",
  confirmPassword: "Confirm password",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function init() {
  form.addEventListener("submit", handleSubmit);

  fields.forEach((input) => {
    input.addEventListener("blur", () => {
      touchedFields.add(input);
      validateField(input);
    });

    input.addEventListener("input", () => {
      if (formStatus.classList.contains("is-success")) {
        setFormStatus("");
      }

      if (touchedFields.has(input)) {
        validateField(input);
      }

      if (input === password && touchedFields.has(confirmPassword)) {
        validateField(confirmPassword);
      }
    });
  });
}

function handleSubmit(event) {
  event.preventDefault();

  fields.forEach((input) => touchedFields.add(input));

  let firstInvalid = null;
  let errorCount = 0;

  fields.forEach((input) => {
    const isValid = validateField(input);
    if (!isValid) {
      errorCount++;
      if (!firstInvalid) {
        firstInvalid = input;
      }
    }
  });

  if (errorCount > 0) {
    const noun = errorCount === 1 ? "error" : "errors";
    setFormStatus(`Please fix ${errorCount} ${noun} before submitting.`, "is-error");
    firstInvalid.focus();
    return;
  }

  form.reset();
  clearFormState();
  setFormStatus("Registration successful!", "is-success");
}

function validateField(input) {
  if (input === username) return validateUsername();
  if (input === email) return validateEmail();
  if (input === password) return validatePassword();
  if (input === confirmPassword) return validateConfirmPassword();
  return true;
}

function validateUsername() {
  const value = username.value.trim();
  const label = FIELD_LABELS.username;

  if (!value) {
    showError(username, `${label} is required.`);
    return false;
  }
  if (value.length < 3) {
    showError(username, `${label} must be at least 3 characters.`);
    return false;
  }
  if (value.length > 15) {
    showError(username, `${label} must be 15 characters or fewer.`);
    return false;
  }

  showSuccess(username);
  return true;
}

function validateEmail() {
  const value = email.value.trim();

  if (!value) {
    showError(email, `${FIELD_LABELS.email} is required.`);
    return false;
  }
  if (!EMAIL_REGEX.test(value)) {
    showError(email, "Please enter a valid email address.");
    return false;
  }

  showSuccess(email);
  return true;
}

function validatePassword() {
  const value = password.value;
  const label = FIELD_LABELS.password;

  if (value.trim() === "") {
    showError(password, `${label} is required.`);
    return false;
  }
  if (value.length < 6) {
    showError(password, `${label} must be at least 6 characters.`);
    return false;
  }
  if (value.length > 25) {
    showError(password, `${label} must be 25 characters or fewer.`);
    return false;
  }

  showSuccess(password);
  return true;
}

function validateConfirmPassword() {
  const value = confirmPassword.value;

  if (value.length === 0) {
    showError(confirmPassword, `${FIELD_LABELS.confirmPassword} is required.`);
    return false;
  }
  if (value !== password.value) {
    showError(confirmPassword, "Passwords do not match.");
    return false;
  }

  showSuccess(confirmPassword);
  return true;
}

function showError(input, message) {
  const formGroup = input.closest(".form-group");
  const errorEl = document.getElementById(`${input.id}-error`);

  if (formGroup) {
    formGroup.classList.remove("success");
    formGroup.classList.add("error");
  }
  if (errorEl) {
    errorEl.textContent = message;
  }
  input.setAttribute("aria-invalid", "true");
}

function showSuccess(input) {
  const formGroup = input.closest(".form-group");
  const errorEl = document.getElementById(`${input.id}-error`);

  if (formGroup) {
    formGroup.classList.remove("error");
    formGroup.classList.add("success");
  }
  if (errorEl) {
    errorEl.textContent = "";
  }
  input.setAttribute("aria-invalid", "false");
}

function clearFormState() {
  touchedFields.clear();
  fields.forEach((input) => {
    const formGroup = input.closest(".form-group");
    const errorEl = document.getElementById(`${input.id}-error`);
    if (formGroup) {
      formGroup.classList.remove("error", "success");
    }
    if (errorEl) {
      errorEl.textContent = "";
    }
    input.removeAttribute("aria-invalid");
  });
}

function setFormStatus(message, stateClass = "") {
  formStatus.textContent = message;
  formStatus.classList.remove("is-success", "is-error");
  if (stateClass) {
    formStatus.classList.add(stateClass);
  }
}

init();
