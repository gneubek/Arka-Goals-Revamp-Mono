import { CelebrationsController } from './celebrations.controller';
import { CelebrationsService } from './celebrations.service';
import { Module } from '@nestjs/common';
import { CheckInsController } from './checkins.controller';
import { CheckInsService } from './checkins.service';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { WeeklyReportController } from './weekly-report.controller';
import { WeeklyReportService } from './weekly-report.service';

@Module({
  controllers: [
    CelebrationsController,
    CheckInsController,
    CommentsController,
    WeeklyReportController,
  ],
  providers: [
    CelebrationsService,
    CheckInsService,
    CommentsService,
    WeeklyReportService,
  ],
})
export class CheckInsModule {}
