/**
 * Shared form validation.
 *
 * <p>Every screen used to carry its own copy of the email regex and the
 * password rules, which drifted apart: the register form rejected `user@mail`
 * while the login form happily sent it to the server, and the password reset
 * accepted a one-character password. One module, imported everywhere, keeps
 * the client rules identical across forms.</p>
 *
 * <p>The backend is still the authority; these rules exist so the athlete sees
 * the problem while typing instead of after a round trip.</p>
 */

/** Local part, domain and a real TLD. Mirrors the backend contract. */
export const EMAIL_REGEX =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

/** Throwaway inboxes: an account created with one is lost within the hour. */
export const DISPOSABLE_DOMAINS = [
  'mailinator.com', 'yopmail.com', '10minutemail.com', 'guerrillamail.com',
  'tempmail.com', 'temp-mail.org', 'trashmail.com', 'maildrop.cc',
];

/** Longest values the backend accepts, mirrored so input cannot overflow it. */
export const MAX_LENGTHS = {
  name: 80,
  email: 254,
  password: 72,
  bio: 280,
  city: 80,
  handle: 40,
  comment: 500,
  goalName: 60,
  eventName: 120,
  eventDescription: 1000,
  clubName: 80,
  planName: 80,
  routeName: 80,
  workoutName: 80,
};

/** Trims and lowercases, which is how every email field must be compared. */
export const normalizeEmail = (value) => String(value ?? '').trim().toLowerCase();

/** True when the address is syntactically valid and not disposable. */
export function isValidEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > MAX_LENGTHS.email) return false;
  if (!EMAIL_REGEX.test(email)) return false;
  const domain = email.split('@').pop();
  return !DISPOSABLE_DOMAINS.includes(domain);
}

/**
 * Syntax only.
 *
 * <p>Used on login: an account created before the disposable-domain rule
 * existed must still be able to sign in, so only the shape is enforced.</p>
 */
export function isEmailSyntaxValid(value) {
  const email = normalizeEmail(value);
  return Boolean(email) && email.length <= MAX_LENGTHS.email && EMAIL_REGEX.test(email);
}

/**
 * Password rules, evaluated live so the register form can tick them off.
 *
 * @param {string} password
 * @param {string} [confirm] when provided, a "match" rule is appended
 * @returns {{key: string, label: string, ok: boolean}[]}
 */
export function passwordRules(password = '', confirm) {
  const rules = [
    { key: 'length', label: 'Al menos 8 caracteres', ok: password.length >= 8 },
    { key: 'max', label: `Como máximo ${MAX_LENGTHS.password} caracteres`, ok: password.length <= MAX_LENGTHS.password },
    { key: 'letter', label: 'Una letra', ok: /[A-Za-z]/.test(password) },
    { key: 'digit', label: 'Un número', ok: /\d/.test(password) },
    { key: 'special', label: 'Un carácter especial (!@#$%…)', ok: /[^A-Za-z0-9\s]/.test(password) },
  ];
  if (confirm !== undefined) {
    rules.push({
      key: 'match',
      label: 'Las contraseñas coinciden',
      ok: confirm.length > 0 && password === confirm,
    });
  }
  return rules;
}

/**
 * First password problem, in words the athlete can act on, or null when valid.
 *
 * @param {string} password
 * @param {{confirm?: string, label?: string}} [options]
 * @returns {{title: string, message: string} | null}
 */
export function passwordProblem(password, options = {}) {
  const { confirm, label = 'La contraseña' } = options;

  if (!password) return { title: 'Falta la contraseña', message: `Escribe ${label.toLowerCase()}.` };
  if (password.length < 8) {
    return { title: 'Contraseña demasiado corta', message: 'Debe tener al menos 8 caracteres.' };
  }
  if (password.length > MAX_LENGTHS.password) {
    return {
      title: 'Contraseña demasiado larga',
      message: `No puede superar los ${MAX_LENGTHS.password} caracteres.`,
    };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { title: 'Contraseña poco segura', message: 'Debe incluir al menos una letra y un número.' };
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return {
      title: 'Falta un carácter especial',
      message: 'Añade al menos un símbolo como ! @ # $ % & *',
    };
  }
  if (confirm !== undefined && password !== confirm) {
    return { title: 'Las contraseñas no coinciden', message: 'Revisa que ambas sean iguales.' };
  }
  return null;
}

/**
 * Parses a number typed in a Spanish locale ("72,5") and enforces a range.
 *
 * @returns {{value: number} | {error: string}} a value or the reason it failed
 */
export function parseNumberInRange(raw, { min, max, label, unit = '' } = {}) {
  const text = String(raw ?? '').trim().replace(',', '.');
  if (!text) return { error: `${label}: escribe un valor.` };

  const value = Number(text);
  if (!Number.isFinite(value)) return { error: `${label}: usa solo números.` };
  if (min != null && value < min) {
    return { error: `${label}: el mínimo es ${min}${unit}.` };
  }
  if (max != null && value > max) {
    return { error: `${label}: el máximo es ${max}${unit}.` };
  }
  return { value };
}

/**
 * Cleans a social handle typed as `@name`, a full profile URL or a bare name.
 *
 * <p>Stored as-is, `@name` produced links such as
 * `instagram.com/@name` (404) and a pasted URL produced
 * `instagram.com/https://instagram.com/name`.</p>
 */
export function normalizeHandle(value) {
  let handle = String(value ?? '').trim();
  if (!handle) return '';

  // A pasted profile URL: keep only the last meaningful path segment. Both
  // `https://instagram.com/name` and the scheme-less `instagram.com/name`
  // reach the field, because mobile keyboards drop the scheme on paste.
  const hasScheme = /^https?:\/\//i.test(handle);
  const looksLikeUrl = hasScheme || /^(www\.)?[a-z0-9-]+\.[a-z]{2,}\//i.test(handle);

  if (looksLikeUrl) {
    try {
      const url = new URL(hasScheme ? handle : `https://${handle}`);
      handle = url.pathname.split('/').filter(Boolean).pop() || '';
    } catch {
      handle = handle.replace(/^(https?:\/\/)?[^/]+\/?/i, '');
    }
  }

  handle = handle.replace(/^@+/, '').replace(/[/?#].*$/, '').trim();
  return handle.slice(0, MAX_LENGTHS.handle);
}

/** True when a handle is made of the characters the networks actually allow. */
export function isValidHandle(handle) {
  if (!handle) return true; // optional field
  return /^[A-Za-z0-9._-]{1,40}$/.test(handle);
}

/** True for a single YouTube video link (watch, youtu.be, shorts, embed). */
export function isYouTubeUrl(value) {
  const text = String(value ?? '').trim();
  if (!text) return false;
  try {
    const url = new URL(text);
    if (!/^https?:$/.test(url.protocol)) return false;
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return url.pathname.replace(/\//g, '').length >= 6;
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') return Boolean(url.searchParams.get('v'));
      return /^\/(shorts|embed|live)\/[\w-]{6,}/.test(url.pathname);
    }
    return false;
  } catch {
    return false;
  }
}

/** Cuts text to the backend limit so a long paste cannot be rejected later. */
export const clampText = (value, max) => String(value ?? '').slice(0, max);
