/**
 * register.js — behaviour for register.html
 */

import { signUp, signIn, AuthError } from './auth.js';
import {
  checkPassword,
  isValidEmail,
  setFieldError,
  clearErrors,
  setFormError,
  initPasswordToggles
} from './validate.js';

const form = document.getElementById('register-form');
const submitBtn = document.getElementById('submit-btn');
const passwordInput = document.getElementById('password');
const rulesList = document.getElementById('password-rules');

initPasswordToggles();

// Tick the checklist as they type, so the rules are feedback rather
// than a wall of errors after they press the button.
passwordInput.addEventListener('input', () => {
  const results = checkPassword(passwordInput.value);
  rulesList.querySelectorAll('li').forEach(li => {
    li.classList.toggle('met', results[li.dataset.rule]);
  });
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  clearErrors(form);

  // Use form.elements.X, not form.X. A <form> has its own built-in
  // properties — name, action, method, target, length — and those win
  // over your fields. `form.name` returns the form's name attribute,
  // not the input called "name". form.elements only ever holds fields,
  // so it can't collide.
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  const confirm = form.elements.confirm.value;

  // --- validate ---
  let hasError = false;

  if (!name) {
    setFieldError('name', 'Enter your name.');
    hasError = true;
  }

  if (!email) {
    setFieldError('email', 'Enter your email.');
    hasError = true;
  } else if (!isValidEmail(email)) {
    setFieldError('email', 'That doesn’t look like a valid email.');
    hasError = true;
  }

  if (!checkPassword(password).valid) {
    setFieldError('password', 'Your password doesn’t meet all the rules below.');
    hasError = true;
  }

  if (password !== confirm) {
    setFieldError('confirm', 'Passwords don’t match.');
    hasError = true;
  }

  if (hasError) {
    form.querySelector('.invalid')?.focus();
    return;
  }

  // --- submit ---
  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account…';

  try {
    const { nextStep } = await signUp({ name, email, password });

    if (nextStep === 'confirm') {
      // Cognito path: a verification code has been emailed. We'll build
      // confirm.html when we turn Cognito on.
      sessionStorage.setItem('jm_pending_email', email);
      window.location.href = 'confirm.html';
      return;
    }

    // Local path: account is usable immediately, so sign them straight in
    // rather than making them retype what they just typed.
    await signIn({ email, password });
    window.location.href = 'inventory.html';

  } catch (err) {
    if (err instanceof AuthError || err.expected) {
      setFormError(err.message);
    } else {
      console.error('Unexpected sign-up failure:', err);
      setFormError('Something went wrong. Please try again.');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});
