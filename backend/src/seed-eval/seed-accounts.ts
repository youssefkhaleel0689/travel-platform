import { ConfigService } from '@nestjs/config';
import { AdminAccountsService } from '../administration/admin-accounts.service';
import { AdminModeratorsService } from '../administration/admin-moderators.service';
import { AdminSeeder } from '../auth/seed/admin-seeder.service';
import { UsersService } from '../auth/users/users.service';
import { Role } from '../common/auth/auth.enums';
import { emailOf, type EvalContext } from './eval-context';

// V1 to V7 are extra travellers: 11 reviews, 11 authors and the post scores need
// more people than U1 to U7.
const TRAVELLERS: readonly { seedId: string; name: string; what: string }[] = [
  { seedId: 'U1', name: 'Nour Hassan', what: 'Traveller, main (EGP)' },
  { seedId: 'U2', name: 'Omar Adel', what: 'Traveller, second' },
  { seedId: 'U3', name: 'Salma Fouad', what: 'Traveller, suspended' },
  {
    seedId: 'U4',
    name: 'Karim Nabil',
    what: 'Traveller, locked by seed:eval:reapply',
  },
  { seedId: 'U5', name: 'Laila Samir', what: 'Traveller, disposable' },
  { seedId: 'U6', name: 'Hany Mostafa', what: 'Traveller, to suspend live' },
  { seedId: 'U7', name: 'Dina Tarek', what: 'Traveller, for admin reset' },
  { seedId: 'V1', name: 'Amir Saleh', what: 'Extra traveller' },
  { seedId: 'V2', name: 'Farah Magdy', what: 'Extra traveller' },
  { seedId: 'V3', name: 'Yara Helmy', what: 'Extra traveller' },
  { seedId: 'V4', name: 'Ziad Ashraf', what: 'Extra traveller' },
  { seedId: 'V5', name: 'Mona Ragab', what: 'Extra traveller' },
  { seedId: 'V6', name: 'Tamer Wael', what: 'Extra traveller' },
  { seedId: 'V7', name: 'Rana Sherif', what: 'Extra traveller' },
];

/** A1 and the travellers. An account that exists keeps its password. */
export async function seedAccounts(
  ctx: EvalContext,
  password: string,
): Promise<void> {
  const users = ctx.get(UsersService);

  await ctx.get(AdminSeeder).seed();
  const adminEmail = ctx
    .get(ConfigService)
    .getOrThrow<string>('ADMIN_EMAIL')
    .trim();
  const admin = await users.findByEmail(adminEmail);
  if (!admin) throw new Error('The admin account was not created');
  ctx.setActor('A1', { userId: admin.id, role: admin.role });
  ctx.out.add('A1', 'Admin', admin.email);

  for (const { seedId, name, what } of TRAVELLERS) {
    const email = emailOf(seedId);
    const now = new Date();
    const user =
      (await users.findByEmail(email)) ??
      (await users.create({
        name,
        email,
        password,
        role: Role.USER,
        termsAcceptedAt: now,
        emailVerifiedAt: now,
      }));
    ctx.setActor(seedId, { userId: user.id, role: user.role });
    ctx.out.add(seedId, what, email);
  }

  await users.updateProfile(ctx.actor('U1').userId, {
    preferredCurrency: 'EGP',
  });
  // Safe to repeat: suspending a suspended account changes nothing.
  await ctx.get(AdminAccountsService).suspend(admin.id, ctx.actor('U3').userId);
}

export interface ModeratorSpec {
  seedId: string;
  name: string;
  provider: { airlineId: string } | { hotelId: string };
  what: string;
}

/**
 * Creates a moderator as the admin does, which also writes the audit rows of
 * LOG1. The first password must be changed before anything else (ACC-13), so it
 * is a generated one and the demo password is the changed one.
 */
export async function seedModerator(
  ctx: EvalContext,
  spec: ModeratorSpec,
  password: string,
): Promise<void> {
  const users = ctx.get(UsersService);
  const email = emailOf(spec.seedId);
  let temporaryPassword: string | null = null;

  if (!(await users.findByEmail(email))) {
    const created = await ctx
      .get(AdminModeratorsService)
      .create(ctx.actor('A1').userId, {
        name: spec.name,
        email,
        role:
          'airlineId' in spec.provider
            ? Role.AIRLINE_MODERATOR
            : Role.HOTEL_MODERATOR,
        ...spec.provider,
      });
    temporaryPassword = created.temporaryPassword;
  }
  const user = await users.findByEmail(email);
  if (!user) throw new Error(`Moderator ${spec.seedId} was not created`);
  if (user.mustChangePassword) {
    // No known temporary password: an earlier run stopped right here.
    temporaryPassword ??= (await users.resetPasswordToTemporary(user.id))
      .temporaryPassword;
    await users.changeOwnPassword(user.id, temporaryPassword, password);
  }
  ctx.setActor(spec.seedId, { userId: user.id, role: user.role });
  ctx.out.add(spec.seedId, spec.what, email);
}
