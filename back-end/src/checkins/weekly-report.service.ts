import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WeeklyReportService {
  constructor(private readonly prisma: PrismaService) {}

  async report(readerId: string, roster: string[], week: string) {
    const ids = [...new Set(roster)];
    if (!readerId || !ids.includes(readerId) || ids.some((id) => !id))
      throw new ForbiddenException();
    if (typeof week !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(week))
      throw new BadRequestException('Expected a Saturday (YYYY-MM-DD)');
    const date = new Date(`${week}T00:00:00.000Z`);
    if (
      date.getUTCDay() !== 6 ||
      date.toISOString().slice(0, 10) !== week ||
      date.getUTCFullYear() === 0
    )
      throw new BadRequestException('Week must be a valid Saturday date');

    // Start with accounts, not submissions: an unknown ID is a configuration
    // error, whereas an existing account with no check-in is a missing report.
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        lastLoginAt: true,
        checkIns: {
          where: { reportingWeekStart: date },
          select: {
            createdAt: true,
            completedGoal: true,
            results: true,
            commitments: true,
            goalUpdates: true,
          },
        },
      },
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    if (!byId.get(readerId)?.lastLoginAt) throw new ForbiddenException();
    const members = ids.map((memberId) => {
      const user = byId.get(memberId);
      if (!user) throw new ForbiddenException();
      const name =
        [user.firstName, user.lastName].filter(Boolean).join(' ') || null;
      const [row] = user.checkIns;
      if (!row) return { memberId, name, status: 'missing' };
      return {
        memberId,
        name,
        status: 'submitted',
        submittedAt: row.createdAt,
        completedGoal: row.completedGoal,
        results: row.results,
        commitments: row.commitments,
        goalUpdates: row.goalUpdates,
      };
    });
    return { weekStart: week, members };
  }
}
