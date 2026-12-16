import { reportingWeek, timingStatus } from './reporting-week';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCheckInDto } from './dto/create-checkin.dto';

@Injectable()
export class CheckInsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateCheckInDto) {
    const now = new Date();
    const week = reportingWeek(now);
    let goalUpdates: Prisma.InputJsonValue | undefined;
    let completedGoal = dto.completedGoal;
    if (dto.goalUpdates !== undefined) {
      if (!Array.isArray(dto.goalUpdates))
        throw new BadRequestException('goalUpdates must be an array');
      const ids = dto.goalUpdates.map((x) => x.goalId);
      if (new Set(ids).size !== ids.length)
        throw new BadRequestException('Duplicate goal update');
      if (!ids.length) throw new BadRequestException('Empty goal updates');
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        year: 'numeric',
        month: 'numeric',
      }).formatToParts(now);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const start = Math.floor((month - 1) / 3) * 3;
      const goals = await this.prisma.goal.findMany({
        where: {
          userId,
          type: 'QUARTERLY',
          status: 'ACTIVE',
          OR: [
            { dueDate: null },
            {
              dueDate: {
                gte: new Date(Date.UTC(year, start, 1)),
                lt: new Date(Date.UTC(year, start + 3, 1)),
              },
            },
          ],
        },
      });
      if (goals.length !== ids.length)
        throw new BadRequestException(
          'Goal must be an active quarterly goal owned by the submitter',
        );
      const priorDate = new Date(week.start);
      priorDate.setUTCDate(priorDate.getUTCDate() - 7);
      const prior = await this.prisma.checkIn.findFirst({
        where: { userId, reportingWeekStart: priorDate },
        select: { goalUpdates: true },
      });
      const priorRows = Array.isArray(prior?.goalUpdates)
        ? prior.goalUpdates
        : [];
      const assessable: boolean[] = [];
      const snapshots: Prisma.InputJsonObject[] = dto.goalUpdates.map(
        (input) => {
          const goal = goals.find((g) => g.id === input.goalId);
          if (!goal || goal.measureType !== input.measureType)
            throw new BadRequestException(
              'Goals changed. Reload before submitting.',
            );
          const old = priorRows.find(
            (row): row is Prisma.JsonObject =>
              !!row &&
              typeof row === 'object' &&
              !Array.isArray(row) &&
              row.goalId === input.goalId,
          );

          let snapshot: Prisma.InputJsonObject;
          if (goal.measureType === 'HABIT_PROCESS') {
            if (
              !Number.isInteger(input.actualCount) ||
              input.actualCount! < 0 ||
              !Number.isInteger(input.nextCount) ||
              input.nextCount! < 0
            )
              throw new BadRequestException(
                'Habit counts must be nonnegative integers',
              );
            const previousCount =
              typeof old?.nextCount === 'number' &&
              Number.isInteger(old.nextCount)
                ? old.nextCount
                : null;
            if (previousCount !== null && previousCount > 0)
              assessable.push(input.actualCount! >= previousCount);
            snapshot = {
              goalId: goal.id,
              measureType: 'HABIT_PROCESS',
              title: goal.title,
              results: input.results?.trim() ?? '',
              actualCount: input.actualCount!,
              nextCount: input.nextCount!,
              execution: null,
              quarterStatus: null,
              progress: null,
              commitment: null,
              previousCount,
              previousCommitment: null,
              completionPercent:
                previousCount === null || previousCount === 0
                  ? null
                  : Math.min(100, (input.actualCount! / previousCount) * 100),
              frequencyCount: goal.frequencyCount,
              frequencyPeriod: goal.frequencyPeriod,
              targetValue: goal.targetValue,
            };
          } else {
            const results = input.results?.trim();
            const commitment = input.commitment?.trim();
            if (
              !results ||
              !commitment ||
              !input.execution ||
              !input.quarterStatus ||
              (goal.targetValue != null &&
                (!Number.isInteger(input.progress) || input.progress! < 0))
            )
              throw new BadRequestException(
                'Outcome results, commitment, execution, quarter status, and targeted progress are required',
              );
            const previousCommitment =
              typeof old?.commitment === 'string' && old.commitment.trim()
                ? old.commitment
                : null;
            const execution = input.execution;
            if (
              (execution === 'NA') !== (previousCommitment === null) ||
              (goal.targetValue == null && input.progress != null)
            )
              throw new BadRequestException(
                'Outcome does not match the prior commitment or target',
              );
            if (execution !== 'NA') assessable.push(execution === 'YES');

            snapshot = {
              goalId: goal.id,
              measureType: 'OUTCOME',
              title: goal.title,
              results,
              actualCount: null,
              nextCount: null,
              execution,
              quarterStatus: input.quarterStatus,
              progress: input.progress ?? null,
              commitment,
              previousCount: null,
              previousCommitment,
              completionPercent:
                goal.targetValue != null &&
                goal.targetValue > 0 &&
                input.progress != null
                  ? Math.min(100, (input.progress / goal.targetValue) * 100)
                  : null,
              frequencyCount: goal.frequencyCount,
              frequencyPeriod: goal.frequencyPeriod,
              targetValue: goal.targetValue,
            };
          }
          return snapshot;
        },
      );
      goalUpdates = snapshots;
      completedGoal = assessable.length > 0 && assessable.every(Boolean);
    }
    try {
      return await this.prisma.checkIn.create({
        data: {
          completedGoal,
          goalUpdates,
          results: dto.results,
          commitments: dto.commitments,
          wins: dto.wins,
          frictions: dto.frictions,
          rating: dto.rating,
          userId,
          createdAt: now,
          reportingWeekStart: week.start,
          dueAt: week.dueAt,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException(
          'You have already submitted a check-in for this reporting week.',
        );
      throw error;
    }
  }

  /**
   * List check-ins, newest first. When `mine` is set, only the caller's;
   * otherwise the whole squad. Includes the submitter's email.
   */
  async list(userId: string, mine: boolean) {
    const rows = await this.prisma.checkIn.findMany({
      where: mine ? { userId } : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { kudos: true } },
        kudos: { where: { giverId: userId }, select: { id: true } },
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            colorSlot: true,
          },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                colorSlot: true,
              },
            },
          },
        },
      },
    });
    return rows.map(({ kudos, _count, ...row }) => ({
      ...row,
      timingStatus: timingStatus(row.createdAt, row.dueAt),
      kudosCount: _count.kudos,
      viewerHasGivenKudos: kudos.length > 0,
      canGiveKudos: row.userId !== userId && kudos.length === 0,
    }));
  }
}
