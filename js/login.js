/**
 * login.js — behaviour for index.html
 */

import { signIn, getCurrentUser, AuthError } from './auth.js';
import {
  isValidEmail,
  setFieldError,
  clearErrors,
  setFormError,
  initPasswordToggles
} from './validate.js';

const form = document.getElementById('login-form');
const submitBtn = document.getElementById('submit-btn');

initPasswordToggles();

// Already signed in? Don't make them do it again.
getCurrentUser().then(user => {
  if (user) window.location.replace('inventory.html');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  clearErrors(form);

  // form.elements.X rather than form.X — see the note in register.js.
  // These two happen not to collide with built-in form properties, but
  // staying consistent means the next field added can't quietly break.
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;

  // --- validate before touching the network ---
  let hasError = false;

  if (!email) {
    setFieldError('email', 'Enter your email.');
    hasError = true;
  } else if (!isValidEmail(email)) {
    setFieldError('email', 'That doesn’t look like a valid email.');
    hasError = true;
  }

  if (!password) {
    setFieldError('password', 'Enter your password.');
    hasError = true;
  }

  if (hasError) {
    form.querySelector('.invalid')?.focus();
    return;
  }

  // --- submit ---
  // Disable while in flight so an impatient double-click doesn't fire twice.
  submitBtn.disabled = true;
  submitBtn.textContent = 'Signing in…';

  try {
    await signIn({ email, password });
    window.location.href = 'inventory.html';
  } catch (err) {
    // Registered but never entered the emailed code: send them to finish.
    // confirm.html reads the email from here, the same handoff register.js uses.
    if (err.code === 'NEEDS_CONFIRMATION') {
      sessionStorage.setItem('jm_pending_email', email);
      window.location.href = 'confirm.html';
      return;
    }

    // Errors we raised on purpose are safe to show. Anything else is a
    // bug or an outage — log it for us, show something generic to them.
    if (err instanceof AuthError || err.expected) {
      setFormError(err.message);
    } else {
      console.error('Unexpected sign-in failure:', err);
      setFormError('Something went wrong. Please try again.');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign in';
  }
});
