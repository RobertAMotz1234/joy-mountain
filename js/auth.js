/**
 * auth.js — the only file that knows HOW authentication happens.
 *
 * Every page talks to this module and nothing else. Pages see the same
 * functions and the same { email, name } user shape in both modes, and
 * every error a user should read arrives as an AuthError with a plain
 * message. The pages only add one thing: login.js and confirm.js react to
 * AuthError.code ('NEEDS_CONFIRMATION', 'ALREADY_CONFIRMED').
 *
 * ============================================================
 *  CURRENT MODE: 'cognito'
 *
 *  Accounts live in an Amazon Cognito user pool in us-east-2 (Ohio),
 *  reached through AWS Amplify, which each page loads via the import map
 *  in its <head>. Passwords never touch this code's storage: Amplify uses
 *  SRP, so even Cognito never receives the password itself.
 *
 *  'local' is still here for working offline. It keeps accounts in this
 *  browser's localStorage with unsalted SHA-256 hashes — NOT real security.
 *  Never deploy with AUTH_MODE = 'local'.
 * ============================================================
 */

const AUTH_MODE = 'cognito';        // 'local' | 'cognito'

// Not secrets. These name the user pool and the app client, and every
// browser that loads the site can read them. The app client was created as
// a single-page application, so it has no client secret.
const COGNITO = {
  userPoolId: 'us-east-2_RoosFg8TI',
  userPoolClientId: '349i3o0imnl2tld0brm3encecj'
};

// Configure Amplify before any page can call in. Top-level await means every
// page importing this module waits until it's done. Local mode skips it, so
// the site still works with no network.
if (AUTH_MODE === 'cognito') {
  const { Amplify } = await import('aws-amplify');
  Amplify.configure({ Auth: { Cognito: COGNITO } });
}

const USERS_KEY = 'jm_users';
const SESSION_KEY = 'jm_session';

/** Stand-in for the emailed code while AUTH_MODE is 'local'. See confirmSignUp. */
const LOCAL_TEST_CODE = '123456';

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
 *  Anything else that throws is a real bug and gets a generic message.
 *  `code` is set when a page needs to do more than show the message. */
class AuthError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'AuthError';
    this.expected = true;
    if (code) this.code = code;
  }
}

const TOO_MANY = 'Too many attempts. Wait a few minutes and try again.';

// Cognito error names → what a person should read. Anything not listed is
// passed through unchanged, so the page logs it and shows a generic message
// instead of leaking internals.
const COGNITO_MESSAGES = {
  // Same wording for "no such user" and "wrong password", on purpose:
  // saying which one was wrong tells an attacker which emails exist.
  // (The app client also has "prevent user existence errors" turned on.)
  NotAuthorizedException: 'Incorrect email or password.',
  UserNotFoundException: 'Incorrect email or password.',
  UsernameExistsException: 'An account with that email already exists.',
  InvalidPasswordException: 'That password doesn’t meet the rules below.',
  CodeMismatchException: 'That code isn’t right. Check the email and try again.',
  ExpiredCodeException: 'That code has expired. Use “Resend code” to get a new one.',
  LimitExceededException: TOO_MANY,
  TooManyRequestsException: TOO_MANY,
  TooManyFailedAttemptsException: TOO_MANY,
  CodeDeliveryFailureException: 'We couldn’t send the code. Check the email address and try again.'
};

/** Turn an Amplify/Cognito error into an AuthError where we know what it means. */
function translate(err) {
  if (err instanceof AuthError) return err;
  const name = err?.name;
  const message = String(err?.message ?? '');

  if (name === 'UserNotConfirmedException') {
    return new AuthError('Please confirm your email first.', 'NEEDS_CONFIRMATION');
  }
  if (/already confirmed|current status is confirmed/i.test(message)) {
    return new AuthError('This account is already confirmed. You can sign in.', 'ALREADY_CONFIRMED');
  }
  if (name === 'NotAuthorizedException' && /attempts exceeded/i.test(message)) {
    return new AuthError(TOO_MANY);
  }

  const friendly = COGNITO_MESSAGES[name];
  return friendly ? new AuthError(friendly) : err;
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
    return { nextStep: 'done' };
  }

  const { signUp: amplifySignUp } = await import('aws-amplify/auth');
  try {
    // The pool signs in by email, so the email IS the username.
    const { nextStep } = await amplifySignUp({
      username: email,
      password,
      options: { userAttributes: { email, name } }
    });
    return { nextStep: nextStep.signUpStep === 'CONFIRM_SIGN_UP' ? 'confirm' : 'done' };
  } catch (err) {
    throw translate(err);
  }
}

/**
 * Finish sign-up with the code Cognito emails out.
 *
 * The local stub has no email, so it accepts LOCAL_TEST_CODE and rejects
 * everything else. That exists so confirm.html can be tested offline.
 */
export async function confirmSignUp({ email, code }) {
  if (AUTH_MODE === 'local') {
    const users = readUsers();
    const user = users[email.toLowerCase()];

    if (!user) {
      throw new AuthError('We couldn’t find an account for that email.');
    }
    if (code !== LOCAL_TEST_CODE) {
      throw new AuthError('That code isn’t right. Check the email and try again.');
    }

    user.confirmedAt = new Date().toISOString();
    writeUsers(users);
    return { confirmed: true };
  }

  const { confirmSignUp: amplifyConfirm } = await import('aws-amplify/auth');
  try {
    await amplifyConfirm({ username: email, confirmationCode: code });
    return { confirmed: true };
  } catch (err) {
    throw translate(err);
  }
}

/** Send the verification code again. */
export async function resendCode({ email }) {
  if (AUTH_MODE === 'local') {
    const users = readUsers();
    if (!users[email.toLowerCase()]) {
      throw new AuthError('We couldn’t find an account for that email.');
    }
    // Nothing to send — the local stub has no mail.
    return { sent: true };
  }

  const { resendSignUpCode } = await import('aws-amplify/auth');
  try {
    await resendSignUpCode({ username: email });
    return { sent: true };
  } catch (err) {
    throw translate(err);
  }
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

  const { signIn: amplifySignIn } = await import('aws-amplify/auth');
  try {
    const { isSignedIn, nextStep } = await amplifySignIn({ username: email, password });

    // Registered but never entered the emailed code. Depending on version,
    // Amplify reports this as a next step or as UserNotConfirmedException.
    if (nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
      throw new AuthError('Please confirm your email first.', 'NEEDS_CONFIRMATION');
    }
    if (!isSignedIn) {
      // e.g. an MFA step, which this pool doesn't use. A bug if it appears.
      throw new Error(`Unhandled sign-in step: ${nextStep?.signInStep}`);
    }
  } catch (err) {
    // A session from an earlier visit is still valid — that's a success.
    if (err?.name !== 'UserAlreadyAuthenticatedException') throw translate(err);
  }
  return getCurrentUser();
}

/** End the session. */
export async function signOut() {
  if (AUTH_MODE === 'local') {
    sessionStorage.removeItem(SESSION_KEY);
    return;
  }

  const { signOut: amplifySignOut } = await import('aws-amplify/auth');
  try {
    await amplifySignOut();
  } catch (err) {
    // Amplify clears the tokens in this browser even if revoking them
    // server-side fails, so the user is signed out here either way.
    console.error('Sign-out did not complete cleanly:', err);
  }
}

/** Cognito group whose members may manage products. */
const ADMIN_GROUP = 'admin';

/**
 * @returns {Promise<{email: string, name: string, isAdmin: boolean}|null>}
 *   the signed-in user.
 *
 * Both modes return the SAME shape. Cognito's own getCurrentUser() gives
 * back { username, userId } with no name on it, so the Cognito branch
 * fetches the attributes too — otherwise the greeting in inventory.js
 * renders "undefined".
 *
 * isAdmin comes from the "cognito:groups" claim in the ID token. A token
 * issued before the user was added to the group doesn't list it, so after
 * adding someone to "admin" they must sign out and back in.
 */
export async function getCurrentUser() {
  if (AUTH_MODE === 'local') {
    try {
      const user = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      // Offline development mode has no groups; treat the user as admin.
      return user && { ...user, isAdmin: true };
    } catch {
      return null;
    }
  }

  const { getCurrentUser: amplifyCurrentUser, fetchUserAttributes, fetchAuthSession } = await import('aws-amplify/auth');
  try {
    const { username } = await amplifyCurrentUser();
    const attributes = await fetchUserAttributes();
    const session = await fetchAuthSession();
    const groups = session.tokens?.idToken?.payload?.['cognito:groups'];
    return {
      email: attributes.email ?? username,
      name: attributes.name ?? '',
      isAdmin: Array.isArray(groups) && groups.includes(ADMIN_GROUP),
    };
  } catch {
    return null;   // not signed in, or the session expired
  }
}

/**
 * The signed-in user's Cognito ID token, for calling the product API, or
 * null if there is no valid session. Amplify refreshes an expired token
 * automatically while the refresh token is still valid.
 *
 * The ID token is used (not the access token) because the API's authorizer
 * checks its "aud" claim against the app client ID, and it carries the
 * "cognito:groups" claim the API uses to recognise admins.
 */
export async function getIdToken() {
  if (AUTH_MODE === 'local') return null;
  const { fetchAuthSession } = await import('aws-amplify/auth');
  try {
    const session = await fetchAuthSession();
    return session.tokens?.idToken?.toString() ?? null;
  } catch {
    return null;
  }
}

/**
 * Page guard. Call at the top of any page that requires sign-in.
 *
 * NOTE: this is a convenience redirect, not a security boundary. A
 * determined visitor can open inventory.html directly. Real protection
 * comes from an API refusing unauthenticated requests — which is why the
 * product data will have to be fetched from a backend, not stored in the
 * page (Stage 3).
 */
export async function requireAuth(redirectTo = 'index.html') {
  const user = await getCurrentUser();
  if (!user) {
    window.location.replace(redirectTo);
    return null;
  }
  return user;
}

/**
 * Page guard for admin-only pages (manage.html). Signed-out visitors go to
 * sign-in; signed-in users outside the "admin" group go to the inventory.
 *
 * NOTE: like requireAuth, this runs in the browser, so it is a convenience,
 * not a security boundary. That is acceptable while product edits only touch
 * the editor's own browser storage. Once products are shared (Stage 3), the
 * API must check the "admin" group itself before accepting any change.
 */
export async function requireAdmin(redirectTo = 'inventory.html') {
  const user = await requireAuth();
  if (user && !user.isAdmin) {
    window.location.replace(redirectTo);
    return null;
  }
  return user;
}

export { AuthError, AUTH_MODE };
