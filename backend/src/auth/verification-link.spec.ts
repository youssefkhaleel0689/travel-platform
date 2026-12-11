import { verificationLink } from './verification-link';

const TOKEN = 'a'.repeat(64);

describe('verificationLink (ACC-02)', () => {
  const saved = { ...process.env };

  afterEach(() => {
    process.env = { ...saved };
  });

  it('keeps the existing API link when EMAIL_VERIFICATION_LINK_BASE is not set', () => {
    delete process.env.EMAIL_VERIFICATION_LINK_BASE;
    delete process.env.APP_PUBLIC_URL;
    process.env.PORT = '3000';

    expect(verificationLink(TOKEN)).toBe(
      `http://localhost:3000/api/auth/verify-email?token=${TOKEN}`,
    );
  });

  it('uses APP_PUBLIC_URL for the default link, as before', () => {
    delete process.env.EMAIL_VERIFICATION_LINK_BASE;
    process.env.APP_PUBLIC_URL = 'https://api.example.com/';

    expect(verificationLink(TOKEN)).toBe(
      `https://api.example.com/api/auth/verify-email?token=${TOKEN}`,
    );
  });

  it('opens the frontend page when EMAIL_VERIFICATION_LINK_BASE is set', () => {
    process.env.EMAIL_VERIFICATION_LINK_BASE =
      'http://localhost:3001/verify-email';

    expect(verificationLink(TOKEN)).toBe(
      `http://localhost:3001/verify-email?token=${TOKEN}`,
    );
  });

  it('appends the token to a base that already has a query', () => {
    process.env.EMAIL_VERIFICATION_LINK_BASE =
      'http://localhost:3001/verify-email?from=mail';

    expect(verificationLink(TOKEN)).toBe(
      `http://localhost:3001/verify-email?from=mail&token=${TOKEN}`,
    );
  });

  it('ignores a value that is not an http(s) URL', () => {
    process.env.EMAIL_VERIFICATION_LINK_BASE = 'javascript:alert(1)';
    delete process.env.APP_PUBLIC_URL;
    process.env.PORT = '3000';

    expect(verificationLink(TOKEN)).toBe(
      `http://localhost:3000/api/auth/verify-email?token=${TOKEN}`,
    );
  });
});
