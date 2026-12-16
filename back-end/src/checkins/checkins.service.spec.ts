import { Test, TestingModule } from '@nestjs/testing';
import { CheckInsService } from './checkins.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCheckInDto } from './dto/create-checkin.dto';

const dto: CreateCheckInDto = {
  completedGoal: true,
  results: 'Shipped the migration',
  commitments: 'Wire up the table',
  wins: 'Auth landed',
  frictions: 'Local db was down',
  rating: 4,
};

describe('CheckInsService', () => {
  let service: CheckInsService;
  const checkIn = { create: jest.fn(), findMany: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckInsService,
        { provide: PrismaService, useValue: { checkIn } },
      ],
    }).compile();

    service = module.get(CheckInsService);
  });

  describe('structured goal updates', () => {
    it('validates active owned quarterly goals and stores server snapshots', async () => {
      const goal = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'g1',
            title: 'Read',
            measureType: 'HABIT_PROCESS',
            frequencyCount: 3,
            frequencyPeriod: 'WEEK',
            targetValue: null,
          },
        ]),
      };
      const create = jest.fn();
      const subject = new CheckInsService({
        goal,
        checkIn: { create, findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService);
      const structured = {
        goalId: 'g1',
        measureType: 'HABIT_PROCESS' as const,
        results: 'steady',
        actualCount: 4,
        nextCount: 3,
      };
      await subject.create('user-1', { ...dto, goalUpdates: [structured] });
      expect(goal.findMany.mock.calls).toMatchObject([
        [{ where: { userId: 'user-1', type: 'QUARTERLY', status: 'ACTIVE' } }],
      ]);
      expect(create.mock.calls).toMatchObject([
        [
          {
            data: {
              completedGoal: false,
              goalUpdates: [
                {
                  ...structured,
                  title: 'Read',
                  previousCount: null,
                  previousCommitment: null,
                  completionPercent: null,
                },
              ],
            },
          },
        ],
      ]);
    });
  });

  describe('create', () => {
    it('ties the check-in to the caller rather than trusting the body', async () => {
      checkIn.create.mockResolvedValue({ id: 'c1' });

      await service.create('user-1', dto);

      expect(checkIn.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ...dto,
          userId: 'user-1',
          reportingWeekStart: expect.any(Date),
          dueAt: expect.any(Date),
          createdAt: expect.any(Date),
        }),
      });
    });

    it('ignores a userId smuggled in through the payload', async () => {
      checkIn.create.mockResolvedValue({ id: 'c1' });

      await service.create('user-1', {
        ...dto,
        userId: 'someone-else',
      } as CreateCheckInDto);

      expect(checkIn.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ userId: 'user-1' }),
      });
    });
  });

  describe('list', () => {
    it('scopes to the caller when mine is set', async () => {
      checkIn.findMany.mockResolvedValue([]);

      await service.list('user-1', true);

      expect(checkIn.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'user-1' } }),
      );
    });

    it('returns the whole squad when mine is not set', async () => {
      checkIn.findMany.mockResolvedValue([]);

      await service.list('user-1', false);

      expect(checkIn.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: undefined }),
      );
    });

    it('returns newest first and includes the submitter email', async () => {
      checkIn.findMany.mockResolvedValue([]);

      await service.list('user-1', true);

      expect(checkIn.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { createdAt: 'desc' },
          include: expect.objectContaining({
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                colorSlot: true,
              },
            },
          }),
        }),
      );
    });

    it('includes colorSlot in the user select for avatar rendering', async () => {
      checkIn.findMany.mockResolvedValue([]);

      await service.list('user-1', false);

      expect(checkIn.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            user: {
              select: expect.objectContaining({ colorSlot: true }),
            },
          }),
        }),
      );
    });
  });
  it('rejects duplicate reporting-week submissions without replacing the first', async () => {
    checkIn.create.mockRejectedValue({ code: 'P2002' });
    await expect(service.create('user-1', dto)).rejects.toThrow(
      'already submitted',
    );
  });
  it('adds kudos metadata and preserves unknown historical timing', async () => {
    checkIn.findMany.mockResolvedValue([
      {
        id: 'old',
        userId: 'other',
        createdAt: new Date(),
        dueAt: null,
        _count: { kudos: 3 },
        kudos: [],
      },
    ]);
    expect(await service.list('user-1', false)).toEqual([
      expect.objectContaining({
        timingStatus: 'UNKNOWN',
        kudosCount: 3,
        canGiveKudos: true,
        viewerHasGivenKudos: false,
      }),
    ]);
  });
});
