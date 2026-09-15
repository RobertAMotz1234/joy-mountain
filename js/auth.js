/**
 * auth.js — the only file that knows HOW authentication happens.
 *
 * Every page talks to this module and nothing else. When we move to
 * Amazon Cognito via AWS Amplify, ONLY this file changes — login.js,
 * register.js and inventory.js stay exactly as they are.
 *
 * ============================================================
 *  ⚠  CURRENT MODE: 'local' — DEVELOPMENT ONLY.
 *
 *  Accounts live in this browser's localStorage. Passwords are
 *  SHA-256 hashed so we're not storing them in the clear, but this
 *  is NOT real security: no salt, no key stretching, and anyone
 *  with devtools can read the store. It exists so the pages work
 *  before the backend does. Never deploy with AUTH_MODE = 'local'.
 * ============================================================
 */

const AUTH_MODE = 'local';        // 'local' | 'cognito'
const USERS_KEY = 'jm_users';
const SESSION_KEY = 'jm_session';

/* ---------- helpers ---------- */

async function hash(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function readUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
  } catch {
    return {};
  }
}

function writeUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/** Errors we raise on purpose, so the UI can show them to the user.
 *  Anything else that throws is a real bug and gets a generic message. */
class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
    this.expected = true;
  }
}

/* ---------- public API ---------- */

/**
 * Create a new account.
 * @returns {Promise<{nextStep: string}>} 'confirm' means an email code is
 *   required before sign-in (what Cognito does). 'done' means ready now.
 */
export async function signUp({ name, email, password }) {
  if (AUTH_MODE === 'local') {
    const users = readUsers();
    const key = email.toLowerCase();

    if (users[key]) {
      throw new AuthError('An account with that email already exists.');
    }

    users[key] = {
      name,
      email: key,
      passwordHash: await hash(password),
      createdAt: new Date().toISOString()
    };
    writeUsers(users);

    // The local stub has no email to verify, so we skip straight through.
    // Cognito will return 'confirm' here instead.
    return { nextStep: 'done' };
  }

  // --- Cognito version (wire up in the Amplify step) ---
  // const { signUp } = await import('aws-amplify/auth');
  // const { nextStep } = await signUp({
  //   username: email,
  //   password,
  //   options: { userAttributes: { email, name } }
  // });
  // return { nextStep: nextStep.signUpStep === 'CONFIRM_SIGN_UP' ? 'confirm' : 'done' };

  throw new Error(`AUTH_MODE '${AUTH_MODE}' is not implemented yet.`);
}

/** Sign in and start a session. */
export async function signIn({ email, password }) {
  if (AUTH_MODE === 'local') {
    const users = readUsers();
    const user = users[email.toLowerCase()];
    const attempted = await hash(password);

    // Same message whether the email is unknown or the password is wrong.
    // Telling them which one is wrong tells an attacker which emails exist.
    if (!user || user.passwordHash !== attempted) {
      throw new AuthError('Incorrect email or password.');
    }

    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      email: user.email,
      name: user.name,
      signedInAt: Date.now()
    }));

    return { email: user.email, name: user.name };
  }

  // --- Cognito version ---
  // const { signIn } = await import('aws-amplify/auth');
  // await signIn({ username: email, password });
  // return getCurrentUser();

  throw new Error(`AUTH_MODE '${AUTH_MODE}' is not implemented yet.`);
}

/** End the session. */
export async function signOut() {
  if (AUTH_MODE === 'local') {
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }

  // const { signOut } = await import('aws-amplify/auth');
  // await signOut();
}

/** @returns the signed-in user, or null. */
export async function getCurrentUser() {
  if (AUTH_MODE === 'local') {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  }

  // const { getCurrentUser } = await import('aws-amplify/auth');
  // try { return await getCurrentUser(); } catch { return null; }
}

/**
 * Page guard. Call at the top of any page that requires sign-in.
 *
 * NOTE: this is a convenience redirect, not a security boundary. A
 * determined visitor can open inventory.html directly. Real protection
 * comes from the API refusing unauthenticated requests — which is why
 * the inventory data has to be fetched, not hardcoded in the page.
 */
export async function requireAuth(redirectTo = 'index.html') {
  const user = await getCurrentUser();
  if (!user) {
    window.location.replace(redirectTo);
    return null;
  }
  return user;
}

export { AuthError, AUTH_MODE };
