import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { EmailService } from '../notifications/email.service';
import { EmailVerificationStatusDto } from './dto/email-verification-status.dto';
import { EmailTokenService } from './email-token.service';
import { EmailVerificationToken } from './schemas/email-token.schema';
import { User } from './schemas/user.schema';
import { verificationLink } from './verification-link';

/** One verification email per account per minute (ACC-02). */
export const RESEND_COOLDOWN_MS = 60 * 1000;

/** The same answer whether a link was sent or the email was already verified. */
export const RESEND_MESSAGE =
  'If your email address still needs verifying, a new link is on its way';

const OBJECT_ID = /^[0-9a-f]{24}$/i;

function unauthenticated(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'UNAUTHENTICATED',
    message: 'Authentication required',
  });
}

/**
 * ACC-02 (add-only): the signed-in account's own verification status, and a new link on
 * request. Registration (AuthService.register) and GET /api/auth/verify-email stay as they
 * are; the new link is issued by the same EmailTokenService, so it is single-use, expires
 * after 30 minutes and invalidates every earlier link. The token itself is never returned.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(EmailVerificationToken.name)
    private readonly tokenModel: Model<EmailVerificationToken>,
    private readonly emailTokens: EmailTokenService,
    private readonly email: EmailService,
  ) {}

  async status(userId: string): Promise<EmailVerificationStatusDto> {
    const user = await this.account(userId);
    return {
      emailVerified: isVerified(user.emailVerifiedAt),
      email: user.email,
      verificationRequired: process.env.EMAIL_VERIFICATION_REQUIRED === 'true',
    };
  }

  async resend(userId: string, now = new Date()): Promise<{ message: string }> {
    const user = await this.account(userId);
    if (isVerified(user.emailVerifiedAt)) {
      return { message: RESEND_MESSAGE };
    }

    // Every link (from registration or from here) is a token row with createdAt.
    const recent = await this.tokenModel
      .findOne({
        userId: new Types.ObjectId(userId),
        createdAt: { $gt: new Date(now.getTime() - RESEND_COOLDOWN_MS) },
      })
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean<{ createdAt: Date }>()
      .exec();
    if (recent) {
      const waitMs =
        recent.createdAt.getTime() + RESEND_COOLDOWN_MS - now.getTime();
      throw new HttpException(
        {
          code: 'VERIFICATION_EMAIL_COOLDOWN',
          message: 'Wait a minute before asking for another verification email',
          retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const token = await this.emailTokens.issueVerification(userId);
    const link = verificationLink(token);
    await this.email.send({
      to: user.email,
      subject: 'Verify your Travel Platform email',
      text:
        `Open this link to verify your email:\n${link}\n` +
        `The link expires in 30 minutes.`,
    });
    if (!this.email.enabled && process.env.NODE_ENV !== 'production') {
      // Local development without SMTP: the link is only in the server log, never in a
      // response, so it can be opened by hand to test the verify page.
      this.logger.log(
        `SMTP is off; verification link for ${user.email}: ${link}`,
      );
    }
    return { message: RESEND_MESSAGE };
  }

  private async account(
    userId: string,
  ): Promise<{ email: string; emailVerifiedAt?: Date | null }> {
    if (!OBJECT_ID.test(userId)) throw unauthenticated();
    const user = await this.userModel
      .findById(userId)
      .select('email emailVerifiedAt')
      .lean<{ email: string; emailVerifiedAt?: Date | null }>()
      .exec();
    if (!user) throw unauthenticated();
    return user;
  }
}

/**
 * The same rule as UsersService.assertCanBook: only an explicit null is unverified.
 * Accounts from before ACC-02 have no field and count as verified.
 */
function isVerified(emailVerifiedAt: Date | null | undefined): boolean {
  return emailVerifiedAt !== null;
}
