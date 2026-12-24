import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { SummaryService } from './summary.service';

@Module({
  imports: [DatabaseModule, NotificationModule],
  providers: [SummaryService],
})
export class SummaryModule {}
