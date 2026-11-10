/**
 * confirm.js — behaviour for confirm.html
 *
 * register.js sends people here when signUp() reports nextStep 'confirm',
 * which is what Cognito does: the account exists but can't sign in until
 * the emailed code is entered. The email is handed over in sessionStorage
 * rather than the URL, so it isn't sitting in history or referrer headers.
 */

import { confirmSignUp, resendCode, AuthError } from './auth.js';
import { setFieldError, clearErrors, setFormError } from './validate.js';

const PENDING_KEY = 'jm_pending_email';
const RESEND_COOLDOWN_MS = 30_000;

const form = document.getElementById('confirm-form');
const submitBtn = document.getElementById('submit-btn');
const codeInput = document.getElementById('code');
const resendBtn = document.getElementById('resend-btn');
const resendStatus = document.getElementById('resend-status');

// No pending email means they arrived here directly, or cleared the tab's
// storage. There's nothing to confirm, so send them back rather than
// showing a form that can only fail.
const email = sessionStorage.getItem(PENDING_KEY);
if (!email) {
  window.location.replace('register.html');
}

document.getElementById('pending-email').textContent = email ?? '';
codeInput.focus();

/* ---------- confirm ---------- */

form.addEventListener('submit', async event => {
  event.preventDefault();
  clearErrors(form);

  const code = codeInput.value.trim();

  if (!code) {
    setFieldError('code', 'Enter the code from your email.');
    codeInput.focus();
    return;
  }

  if (!/^\d{6}$/.test(code)) {
    setFieldError('code', 'The code is 6 digits.');
    codeInput.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Confirming…';

  // Deliberately NOT signing them in here. That would mean having kept
  // their password around since register.html, and a password parked in
  // sessionStorage is a real liability. One extra sign-in is cheaper.
  const showSuccess = () => {
    sessionStorage.removeItem(PENDING_KEY);
    document.getElementById('confirm-step').hidden = true;
    document.getElementById('success-step').hidden = false;
  };

  try {
    await confirmSignUp({ email, code });
    showSuccess();

  } catch (err) {
    // Confirmed in another tab, or a double-submit: the goal is met.
    if (err.code === 'ALREADY_CONFIRMED') {
      showSuccess();
      return;
    }
    if (err instanceof AuthError || err.expected) {
      setFormError(err.message);
    } else {
      console.error('Unexpected confirmation failure:', err);
      setFormError('Something went wrong. Please try again.');
    }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Confirm account';
    codeInput.focus();
  }
});

/* ---------- resend ---------- */

resendBtn.addEventListener('click', async () => {
  clearErrors(form);
  resendBtn.disabled = true;
  resendStatus.textContent = 'Sending…';

  try {
    await resendCode({ email });
    resendStatus.textContent = `A new code is on its way to ${email}.`;

    // Cognito rate-limits resends, and impatient clicking is the fastest
    // way to hit that. Hold the button down for a cooldown.
    let remaining = RESEND_COOLDOWN_MS / 1000;

    // Label it before the first tick, or the button sits disabled for a
    // second still reading "Resend code" with no reason given.
    resendBtn.textContent = `Resend code (${remaining}s)`;

    const tick = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(tick);
        resendBtn.disabled = false;
        resendBtn.textContent = 'Resend code';
      } else {
        resendBtn.textContent = `Resend code (${remaining}s)`;
      }
    }, 1000);

  } catch (err) {
    if (err instanceof AuthError || err.expected) {
      setFormError(err.message);
    } else {
      console.error('Unexpected resend failure:', err);
      setFormError('We couldn’t resend the code. Please try again.');
    }
    resendStatus.textContent = '';
    resendBtn.disabled = false;
  }
});
