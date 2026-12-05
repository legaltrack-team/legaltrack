import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from './notifications.service';

const DAY_MS = 24 * 60 * 60_000;
const minskDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Minsk',
  dateStyle: 'short',
});

@Injectable()
export class WeeklyCaseDigestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 0 9 * * 1', { timeZone: 'Europe/Minsk', waitForCompletion: true })
  run() {
    return this.enqueueWeeklyDigest();
  }

  async enqueueWeeklyDigest(now = new Date()) {
    const date = new Date(`${minskDay.format(now)}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const week = date.toISOString().slice(0, 10);
    const stale = await this.prisma.case.findMany({
      where: {
        deletedAt: null,
        status: {
          in: ['AWAITING_ASSIGNMENT', 'IN_PROGRESS', 'WAITING', 'SUSPENDED'],
        },
        lastUpdatedAt: { lt: new Date(now.getTime() - 14 * DAY_MS) },
      },
      select: {
        number: true,
        lastUpdatedAt: true,
        lawyer: { select: { id: true, role: true, status: true } },
        firm: {
          select: { owner: { select: { id: true, role: true, status: true } } },
        },
      },
      orderBy: [{ lastUpdatedAt: 'asc' }, { number: 'asc' }],
    });
    const recipients = new Map<
      string,
      Array<{ number: string; lastUpdatedAt: string }>
    >();
    for (const record of stale) {
      const lawyer = record.lawyer;
      const firmOwner = record.firm?.owner;
      const users = [
        lawyer?.status === 'ACTIVE' &&
        (lawyer.role === 'PRIVATE_LAWYER' || lawyer.role === 'FIRM_LAWYER')
          ? lawyer
          : null,
        firmOwner?.status === 'ACTIVE' && firmOwner.role === 'FIRM'
          ? firmOwner
          : null,
      ];
      for (const user of users) {
        if (!user) continue;
        const cases = recipients.get(user.id) ?? [];
        cases.push({
          number: record.number,
          lastUpdatedAt: record.lastUpdatedAt.toISOString(),
        });
        recipients.set(user.id, cases);
      }
    }
    for (const [userId, cases] of recipients) {
      await this.notifications.enqueue({
        template: 'WEEKLY_STALE_CASES',
        userId,
        data: { cases },
        deduplicationKey: `weekly-cases-${week}-${userId}`,
        expiresAt: new Date(now.getTime() + 7 * DAY_MS),
      });
    }
  }
}
