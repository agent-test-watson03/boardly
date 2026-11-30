import type { Prisma } from '@/generated/prisma/client';

export async function consumePasswordResetToken(
  transaction: Prisma.TransactionClient,
  tokenHash: string,
  passwordHash: string,
  now: Date
): Promise<boolean> {
  const resetToken = await transaction.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true },
  });

  if (!resetToken || resetToken.expiresAt.getTime() <= now.getTime()) {
    return false;
  }

  const consumedToken = await transaction.passwordResetToken.deleteMany({
    where: {
      id: resetToken.id,
      expiresAt: { gt: now },
    },
  });

  if (consumedToken.count !== 1) {
    return false;
  }

  await transaction.user.update({
    where: { id: resetToken.userId },
    data: { passwordHash },
  });
  await transaction.passwordResetToken.deleteMany({ where: { userId: resetToken.userId } });

  return true;
}
