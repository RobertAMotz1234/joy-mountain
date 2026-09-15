/**
 * validate.js — shared form validation.
 *
 * The password rules deliberately match Amazon Cognito's DEFAULT policy.
 * Keeping them identical means a password accepted by our form is also
 * accepted by the backend — no surprise rejections after the Amplify swap.
 */

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: v => v.length >= 8 },
  { id: 'upper',  label: 'One uppercase letter',  test: v => /[A-Z]/.test(v) },
  { id: 'lower',  label: 'One lowercase letter',  test: v => /[a-z]/.test(v) },
  { id: 'number', label: 'One number',            test: v => /[0-9]/.test(v) },
  { id: 'symbol', label: 'One symbol',            test: v => /[^A-Za-z0-9]/.test(v) }
];

/** Which rules the given password satisfies. */
export function checkPassword(value) {
  const results = {};
  for (const rule of PASSWORD_RULES) {
    results[rule.id] = rule.test(value);
  }
  results.valid = PASSWORD_RULES.every(r => r.test(value));
  return results;
}

/**
 * Good-enough email check. Deliberately loose — the only real proof an
 * address works is sending mail to it. Over-strict regexes reject valid
 * addresses and annoy people.
 */
export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/* ---------- DOM helpers ---------- */

/** Show an error under a field and mark the input. */
export function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const target = document.getElementById(`${inputId}-error`);
  if (target) target.textContent = message || '';
  if (input) {
    input.classList.toggle('invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }
}

/** Clear every field error on the form plus the form-level message. */
export function clearErrors(form) {
  form.querySelectorAll('.field-error').forEach(el => (el.textContent = ''));
  form.querySelectorAll('.invalid').forEach(el => {
    el.classList.remove('invalid');
    el.setAttribute('aria-invalid', 'false');
  });
  const formError = document.getElementById('form-error');
  if (formError) formError.textContent = '';
}

export function setFormError(message) {
  const el = document.getElementById('form-error');
  if (el) el.textContent = message || '';
}

/** Wire up every "Show / Hide" password button on the page. */
export function initPasswordToggles() {
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const revealed = input.type === 'text';
      input.type = revealed ? 'password' : 'text';
      btn.textContent = revealed ? 'Show' : 'Hide';
      btn.setAttribute('aria-label', revealed ? 'Show password' : 'Hide password');
    });
  });
}
