import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../common/auth/authenticated-user';
import { CurrentUser } from '../common/auth/current-user.decorator';
import { AllowWhenPasswordChangeRequired } from '../common/auth/password-change.decorator';
import { ApiErrorResponse } from '../common/swagger/api-error-response.decorator';
import { forbidden, unauthenticated } from '../common/swagger/standard-errors';
import { EmailVerificationStatusDto } from './dto/email-verification-status.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import { EmailVerificationService } from './email-verification.service';

const STATUS_PATH = '/api/auth/email-verification';
const RESEND_PATH = '/api/auth/resend-verification';

// ACC-02 (add-only): the signed-in account's own verification status, for the frontend
// banner, and a new verification link on request. A new controller on the same 'auth'
// prefix; AuthController (register, verify-email, me ...) is unchanged.
@ApiTags('Auth')
@ApiCookieAuth('access_token')
@Controller('auth')
export class EmailVerificationController {
  constructor(private readonly verification: EmailVerificationService) {}

  @Get('email-verification')
  // Like GET /api/auth/me: an account on a temporary password may still ask who it is.
  @AllowWhenPasswordChangeRequired()
  @ApiOperation({
    summary: 'Is your email verified? (ACC-02)',
    description:
      'Only the status of the signed-in account. verificationRequired mirrors ' +
      'EMAIL_VERIFICATION_REQUIRED: when it is true, booking is blocked until the email ' +
      'is verified (EMAIL_NOT_VERIFIED).',
  })
  @ApiOkResponse({ type: EmailVerificationStatusDto })
  @ApiErrorResponse(unauthenticated(STATUS_PATH))
  status(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EmailVerificationStatusDto> {
    return this.verification.status(user.userId);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a new verification link to your email (ACC-02)',
    description:
      'Signed-in account only. The same neutral answer whether a link was sent or the ' +
      'email is already verified. A new link invalidates the earlier ones and expires ' +
      'after 30 minutes; the token is never returned. One email per minute: 429 ' +
      'VERIFICATION_EMAIL_COOLDOWN, with Retry-After.',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiErrorResponse(unauthenticated(RESEND_PATH))
  @ApiErrorResponse(
    forbidden(RESEND_PATH, { role: false, passwordChange: true }),
  )
  @ApiErrorResponse({
    status: 429,
    description: 'A verification email was sent less than a minute ago',
    examples: [
      {
        code: 'VERIFICATION_EMAIL_COOLDOWN',
        message: 'Wait a minute before asking for another verification email',
        path: RESEND_PATH,
      },
    ],
  })
  async resend(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageResponseDto> {
    const { message } = await this.verification.resend(user.userId);
    return new MessageResponseDto(message);
  }
}
