import { ApiProperty } from '@nestjs/swagger';

/** GET /api/auth/email-verification (ACC-02): the signed-in account's own status. */
export class EmailVerificationStatusDto {
  @ApiProperty({ example: false })
  emailVerified: boolean;

  @ApiProperty({
    example: 'sara@example.com',
    description: 'The address the link goes to',
  })
  email: string;

  @ApiProperty({
    example: true,
    description:
      'EMAIL_VERIFICATION_REQUIRED: when true, booking is blocked until the email is verified',
  })
  verificationRequired: boolean;
}
