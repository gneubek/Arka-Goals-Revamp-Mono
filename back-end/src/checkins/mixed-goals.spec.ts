import { CheckInsService } from './checkins.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';
const habit = {
  goalId: '00000000-0000-4000-8000-000000000001',
  measureType: 'HABIT_PROCESS' as const,
  actualCount: 4,
  nextCount: 0,
  results: '',
};
const outcome = {
  goalId: '00000000-0000-4000-8000-000000000002',
  measureType: 'OUTCOME' as const,
  execution: 'YES' as const,
  quarterStatus: 'BEHIND' as const,
  results: 'Drafted',
  commitment: 'Launch',
};
const base = {
  wins: 'Win',
  frictions: 'Delay',
  rating: 4,
  completedGoal: true,
  results: 'Summary',
  commitments: 'Plan',
};
function fixture(plan: number, hasPrior = true) {
  const goals = [habit, outcome].map((x) => ({
    id: x.goalId,
    userId: 'me',
    title: 'Same title',
    type: 'QUARTERLY',
    status: 'ACTIVE',
    dueDate: null,
    measureType: x.measureType,
    frequencyCount: x === habit ? 3 : null,
    frequencyPeriod: x === habit ? 'WEEK' : null,
    targetValue: null,
  }));
  const create = jest.fn();
  const previous = jest.fn().mockResolvedValue(
    hasPrior
      ? {
          goalUpdates: [
            { ...outcome, commitment: 'Draft' },
            { ...habit, nextCount: plan },
          ],
        }
      : null,
  );
  const service = new CheckInsService({
    goal: { findMany: jest.fn().mockResolvedValue(goals) },
    checkIn: { findFirst: previous, findUnique: previous, create },
  } as unknown as PrismaService);
  return { service, create };
}
describe('Mixed weekly commitments', () => {
  it.each([
    [5, false, 80],
    [4, true, 100],
    [0, true, null],
  ] as const)(
    'uses the prior plan of %i, not the usual frequency',
    async (plan, met, percent) => {
      const { service, create } = fixture(plan);
      await service.create('me', { ...base, goalUpdates: [habit, outcome] });
      expect(create.mock.calls).toMatchObject([
        [
          {
            data: {
              completedGoal: met,
              goalUpdates: [
                {
                  previousCount: plan,
                  completionPercent: percent,
                  nextCount: 0,
                },
                {
                  previousCommitment: 'Draft',
                  execution: 'YES',
                  quarterStatus: 'BEHIND',
                },
              ],
            },
          },
        ],
      ]);
    },
  );
  it('does not invent completion after a skipped week', async () => {
    const { service, create } = fixture(0, false);
    await service.create('me', {
      ...base,
      goalUpdates: [habit, { ...outcome, execution: 'NA' }],
    });
    expect(create.mock.calls).toMatchObject([
      [
        {
          data: {
            completedGoal: false,
            goalUpdates: [
              { previousCount: null, completionPercent: null },
              { previousCommitment: null },
            ],
          },
        },
      ],
    ]);
  });
  it('rejects a duplicate or an unscored response for an existing commitment', async () => {
    const { service, create } = fixture(2);
    await expect(
      service.create('me', { ...base, goalUpdates: [habit, habit] }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create('me', {
        ...base,
        goalUpdates: [habit, { ...outcome, execution: 'NA' }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });
});
