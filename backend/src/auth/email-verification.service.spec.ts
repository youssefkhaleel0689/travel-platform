import { HttpException, UnauthorizedException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import type { EmailService } from '../notifications/email.service';
import type { EmailTokenService } from './email-token.service';
import {
  EmailVerificationService,
  RESEND_COOLDOWN_MS,
  RESEND_MESSAGE,
} from './email-verification.service';
import type { EmailVerificationToken } from './schemas/email-token.schema';
import type { User } from './schemas/user.schema';

const USER_ID = new Types.ObjectId().toHexString();
const TOKEN = 'b'.repeat(64);
const NOW = new Date('2026-12-11T18:00:00.000Z');

type StoredUser = { email: string; emailVerifiedAt?: Date | null } | null;

function setup(
  user: StoredUser,
  recentToken: { createdAt: Date } | null = null,
) {
  type Query = {
    sort: jest.Mock;
    select: jest.Mock;
    lean: jest.Mock;
    exec: jest.Mock;
  };
  const chain = (value: unknown): Query => {
    const query: Query = {
      sort: jest.fn((): Query => query),
      select: jest.fn((): Query => query),
      lean: jest.fn((): Query => query),
      exec: jest.fn().mockResolvedValue(value),
    };
    return query;
  };
  const userModel = { findById: jest.fn(() => chain(user)) };
  const tokenModel = { findOne: jest.fn(() => chain(recentToken)) };
  const emailTokens = { issueVerification: jest.fn().mockResolvedValue(TOKEN) };
  const email = { enabled: true, send: jest.fn().mockResolvedValue(undefined) };
  const service = new EmailVerificationService(
    userModel as unknown as Model<User>,
    tokenModel as unknown as Model<EmailVerificationToken>,
    emailTokens as unknown as EmailTokenService,
    email as unknown as EmailService,
  );
  return { service, userModel, tokenModel, emailTokens, email };
}

describe('EmailVerificationService (ACC-02)', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    delete process.env.EMAIL_VERIFICATION_LINK_BASE;
    delete process.env.APP_PUBLIC_URL;
    process.env.PORT = '3000';
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  describe('status', () => {
    it('reports an unverified account (explicit null)', async () => {
      process.env.EMAIL_VERIFICATION_REQUIRED = 'true';
      const { service, userModel } = setup({
        email: 'sara@example.com',
        emailVerifiedAt: null,
      });

      await expect(service.status(USER_ID)).resolves.toEqual({
        emailVerified: false,
        email: 'sara@example.com',
        verificationRequired: true,
      });
      // Only the signed-in account: the id comes from the session, never the request.
      expect(userModel.findById).toHaveBeenCalledWith(USER_ID);
    });

    it('counts a verified date, and an account from before ACC-02, as verified', async () => {
      process.env.EMAIL_VERIFICATION_REQUIRED = 'false';
      const verified = setup({ email: 'a@example.com', emailVerifiedAt: NOW });
      const legacy = setup({ email: 'b@example.com' });

      await expect(verified.service.status(USER_ID)).resolves.toMatchObject({
        emailVerified: true,
        verificationRequired: false,
      });
      await expect(legacy.service.status(USER_ID)).resolves.toMatchObject({
        emailVerified: true,
      });
    });

    it('answers 401 when the account no longer exists', async () => {
      const { service } = setup(null);

      await expect(service.status(USER_ID)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('resend', () => {
    it('sends a new link and never returns the token', async () => {
      const { service, emailTokens, email, tokenModel } = setup({
        email: 'sara@example.com',
        emailVerifiedAt: null,
      });

      const result = await service.resend(USER_ID, NOW);

      expect(result).toEqual({ message: RESEND_MESSAGE });
      expect(JSON.stringify(result)).not.toContain(TOKEN);
      expect(emailTokens.issueVerification).toHaveBeenCalledWith(USER_ID);
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'sara@example.com',
          text: expect.stringContaining(
            `http://localhost:3000/api/auth/verify-email?token=${TOKEN}`,
          ) as unknown as string,
        }),
      );
      // The cooldown looks at the links of the last minute only.
      expect(tokenModel.findOne).toHaveBeenCalledWith({
        userId: new Types.ObjectId(USER_ID),
        createdAt: { $gt: new Date(NOW.getTime() - RESEND_COOLDOWN_MS) },
      });
    });

    it('links to the frontend page when EMAIL_VERIFICATION_LINK_BASE is set', async () => {
      process.env.EMAIL_VERIFICATION_LINK_BASE =
        'http://localhost:3001/verify-email';
      const { service, email } = setup({
        email: 'sara@example.com',
        emailVerifiedAt: null,
      });

      await service.resend(USER_ID, NOW);

      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining(
            `http://localhost:3001/verify-email?token=${TOKEN}`,
          ) as unknown as string,
        }),
      );
    });

    it('gives the same neutral answer, and sends nothing, when already verified', async () => {
      const { service, emailTokens, email } = setup({
        email: 'sara@example.com',
        emailVerifiedAt: NOW,
      });

      await expect(service.resend(USER_ID, NOW)).resolves.toEqual({
        message: RESEND_MESSAGE,
      });
      expect(emailTokens.issueVerification).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });

    it('refuses a second email within a minute with 429 VERIFICATION_EMAIL_COOLDOWN', async () => {
      const { service, emailTokens, email } = setup(
        { email: 'sara@example.com', emailVerifiedAt: null },
        { createdAt: new Date(NOW.getTime() - 20_000) },
      );

      const error = await service.resend(USER_ID, NOW).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as HttpException).getResponse()).toMatchObject({
        code: 'VERIFICATION_EMAIL_COOLDOWN',
        retryAfterSeconds: 40,
      });
      expect(emailTokens.issueVerification).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });
  });
});
