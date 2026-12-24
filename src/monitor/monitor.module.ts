import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { MonitorService } from './monitor.service';

@Module({
  imports: [DatabaseModule, NotificationModule],
  providers: [MonitorService],
  exports: [MonitorService],
})
export class MonitorModule {}
