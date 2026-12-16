import {
  Controller,
  Get,
  Header,
  Headers,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { WeeklyReportService } from './weekly-report.service';

@Controller('reporting/weekly')
export class WeeklyReportController {
  constructor(
    private readonly reports: WeeklyReportService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  report(
    @Headers('authorization') authorization: string | undefined,
    @Query('week') week: string,
  ) {
    const app = this.config.get<Record<string, string>>('app') ?? {};
    const expectedHash = app.weeklyReportTokenHash ?? '';
    const enabled = app.weeklyReportEnabled === 'true';
    if (
      !enabled ||
      !app.weeklyReportReaderId ||
      !app.weeklyReportRoster ||
      !/^[a-f\d]{64}$/i.test(expectedHash)
    ) {
      throw new UnauthorizedException();
    }
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';
    if (!/^[a-f0-9]{64}$/.test(token)) throw new UnauthorizedException();
    const actual = createHash('sha256').update(token).digest();
    const expected = Buffer.from(expectedHash, 'hex');
    if (!timingSafeEqual(actual, expected)) throw new UnauthorizedException();
    const roster = app.weeklyReportRoster.split(',').map((id) => id.trim());
    if (roster.some((id) => !id)) throw new UnauthorizedException();
    return this.reports.report(app.weeklyReportReaderId, roster, week);
  }
}
