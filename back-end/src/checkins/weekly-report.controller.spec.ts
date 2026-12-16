import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { WeeklyReportController } from './weekly-report.controller';
import { WeeklyReportService } from './weekly-report.service';

const token = randomBytes(32).toString('hex');
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const week = '2026-12-12';
function fixture(overrides = {}) {
  const report = jest.fn();
  const config = new ConfigService({
    app: {
      weeklyReportEnabled: 'true',
      weeklyReportTokenHash: hash(token),
      weeklyReportReaderId: 'one',
      weeklyReportRoster: 'one, two',
      ...overrides,
    },
  });
  return {
    report,
    controller: new WeeklyReportController(
      { report } as unknown as WeeklyReportService,
      config,
    ),
  };
}

describe('WeeklyReportController', () => {
  it('uses only the configured reader and roster', async () => {
    const { controller, report } = fixture();
    await controller.report(`Bearer ${token}`, week);
    expect(report).toHaveBeenCalledWith('one', ['one', 'two'], week);
  });
  it.each([
    undefined,
    '',
    `Basic ${token}`,
    `Bearer ${randomBytes(32).toString('hex')}`,
  ])('rejects missing or incorrect credentials', (auth) => {
    const { controller, report } = fixture();
    expect(() => controller.report(auth, week)).toThrow(UnauthorizedException);
    expect(report).not.toHaveBeenCalled();
  });
  it.each([
    { weeklyReportEnabled: 'false' },
    { weeklyReportTokenHash: '' },
    { weeklyReportReaderId: '' },
    { weeklyReportRoster: ' , ' },
  ])('fails closed on incomplete configuration', (options) => {
    expect(() =>
      fixture(options).controller.report(`Bearer ${token}`, week),
    ).toThrow(UnauthorizedException);
  });
  it('rejects short tokens even with a matching configured hash', () => {
    expect(() =>
      fixture({ weeklyReportTokenHash: hash('short') }).controller.report(
        'Bearer short',
        week,
      ),
    ).toThrow(UnauthorizedException);
  });
});
