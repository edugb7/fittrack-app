// Unit tests for the shared form validation.
//
// These run in Node through Playwright's transform: the module has no React
// Native imports on purpose, so the rules that guard every form can be tested
// without a browser.
const { test, expect } = require('@playwright/test');

const {
  isValidEmail,
  isEmailSyntaxValid,
  normalizeEmail,
  normalizeHandle,
  isValidHandle,
  isYouTubeUrl,
  passwordProblem,
  passwordRules,
  parseNumberInRange,
} = require('../src/utils/validation');

test.describe('email validation', () => {
  test('accepts a real address', () => {
    expect(isValidEmail('atleta@fittrack.app')).toBe(true);
    expect(isValidEmail('  Atleta.Name+tag@Sub.Dominio.COM  ')).toBe(true);
  });

  test('rejects malformed addresses', () => {
    for (const value of ['', 'atleta', 'atleta@', '@dominio.com', 'atleta@dominio', 'a b@dominio.com']) {
      expect(isValidEmail(value), value).toBe(false);
    }
  });

  test('rejects disposable inboxes but still lets them sign in', () => {
    expect(isValidEmail('test@mailinator.com')).toBe(false);
    // Login only checks the shape, so an old account is not locked out.
    expect(isEmailSyntaxValid('test@mailinator.com')).toBe(true);
  });

  test('normalises before comparing', () => {
    expect(normalizeEmail('  ATHLETE@FitTrack.APP ')).toBe('athlete@fittrack.app');
  });
});

test.describe('password rules', () => {
  test('reports the first problem in order', () => {
    expect(passwordProblem('')?.title).toBe('Falta la contraseña');
    expect(passwordProblem('short')?.title).toBe('Contraseña demasiado corta');
    expect(passwordProblem('sololetras')?.title).toBe('Contraseña poco segura');
    expect(passwordProblem('letras1234')?.title).toBe('Falta un carácter especial');
    expect(passwordProblem('letras1234!', { confirm: 'otra' })?.title)
      .toBe('Las contraseñas no coinciden');
    expect(passwordProblem('letras1234!', { confirm: 'letras1234!' })).toBeNull();
  });

  test('the live checklist matches the submit rules', () => {
    const rules = passwordRules('letras1234!', 'letras1234!');
    expect(rules.every((rule) => rule.ok)).toBe(true);

    const weak = passwordRules('abc', 'abd');
    expect(weak.find((r) => r.key === 'length').ok).toBe(false);
    expect(weak.find((r) => r.key === 'match').ok).toBe(false);
  });
});

test.describe('social handles', () => {
  test('cleans what people actually paste', () => {
    expect(normalizeHandle('@atleta')).toBe('atleta');
    expect(normalizeHandle('https://www.instagram.com/atleta/')).toBe('atleta');
    expect(normalizeHandle('instagram.com/atleta')).toBe('atleta');
    expect(normalizeHandle('  ')).toBe('');
  });

  test('accepts the characters the networks allow', () => {
    expect(isValidHandle('atleta.run_1')).toBe(true);
    expect(isValidHandle('')).toBe(true);
    expect(isValidHandle('atleta run')).toBe(false);
    expect(isValidHandle('atleta/run')).toBe(false);
  });
});

test.describe('YouTube links', () => {
  test('accepts the four real shapes', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    ]) {
      expect(isYouTubeUrl(url), url).toBe(true);
    }
  });

  test('rejects anything else', () => {
    for (const url of [
      '',
      'no es una url',
      'https://vimeo.com/12345',
      'https://www.youtube.com/',
      'https://www.youtube.com/watch',
      'ftp://youtube.com/watch?v=dQw4w9WgXcQ',
    ]) {
      expect(isYouTubeUrl(url), url).toBe(false);
    }
  });
});

test.describe('numeric ranges', () => {
  test('understands a comma as the decimal separator', () => {
    expect(parseNumberInRange('72,5', { min: 20, max: 400 })).toEqual({ value: 72.5 });
  });

  test('explains why a value is refused', () => {
    expect(parseNumberInRange('', { label: 'Peso' }).error).toContain('Peso');
    expect(parseNumberInRange('abc', { label: 'Peso' }).error).toContain('solo números');
    expect(parseNumberInRange('5', { min: 20, label: 'Peso', unit: ' kg' }).error).toContain('mínimo');
    expect(parseNumberInRange('900', { max: 400, label: 'Peso', unit: ' kg' }).error).toContain('máximo');
  });
});
