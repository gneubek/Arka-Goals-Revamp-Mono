import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WeeklyReportService } from './weekly-report.service';

const week = '2026-12-12';
const roster = ['one', 'two'];
function fixture() {
  const findMany = jest.fn().mockResolvedValue([
    {
      id: 'one',
      firstName: 'First',
      lastName: 'Member',
      lastLoginAt: new Date(),
      checkIns: [
        {
          completedGoal: false,
          results: 'progress',
          commitments: 'next',
          createdAt: new Date(),
          wins: 'excluded',
        },
      ],
    },
    {
      id: 'two',
      firstName: 'Second',
      lastName: null,
      lastLoginAt: new Date(),
      checkIns: [],
    },
  ]);
  const service = new WeeklyReportService({
    user: { findMany },
  } as unknown as PrismaService);
  return { service, findMany };
}

describe('WeeklyReportService', () => {
  it('distinguishes missing submissions from incomplete goals for the requested week', async () => {
    const { service, findMany } = fixture();
    const result = await service.report('one', roster, week);
    expect(result.members).toEqual([
      {
        memberId: 'one',
        name: 'First Member',
        status: 'submitted',
        submittedAt: expect.any(Date) as unknown,
        completedGoal: false,
        results: 'progress',
        commitments: 'next',
      },
      { memberId: 'two', name: 'Second', status: 'missing' },
    ]);
    expect(findMany.mock.calls).toHaveLength(1);
    expect(findMany.mock.calls).toMatchObject([
      [
        {
          where: { id: { in: roster } },
          select: {
            checkIns: { where: { reportingWeekStart: new Date(week) } },
          },
        },
      ],
    ]);
  });
  it.each(['2026-12-14', '2026-02-31', 'bad', '2026-12-12T00:00:00Z'])(
    'rejects invalid Saturday %s',
    async (date) => {
      await expect(
        fixture().service.report('one', roster, date),
      ).rejects.toThrow(BadRequestException);
    },
  );
  it('rejects a reader outside the roster', async () => {
    await expect(
      fixture().service.report('other', roster, week),
    ).rejects.toThrow(ForbiddenException);
  });
  it('does not count a stale roster ID as a missing check-in', async () => {
    await expect(
      fixture().service.report('one', [...roster, 'unknown'], week),
    ).rejects.toThrow(ForbiddenException);
  });
  it('requires a reader who has signed in', async () => {
    const { service, findMany } = fixture();
    findMany.mockResolvedValue([
      { id: 'one', lastLoginAt: null, checkIns: [] },
    ]);
    await expect(service.report('one', ['one'], week)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
