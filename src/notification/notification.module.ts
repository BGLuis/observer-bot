import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from '../database/database.module';
import { DestinationService } from './destination.service';
import { NOTIFICATIONS_QUEUE } from './notification.constants';
import { NotificationService } from './notification.service';

@Module({
  imports: [
    DatabaseModule,
    BullModule.registerQueue({
      name: NOTIFICATIONS_QUEUE,
      defaultJobOptions: {
        // 5s, 10s, 20s... cobre cerca de 10 minutos de indisponibilidade do Discord
        attempts: 8,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      },
    }),
  ],
  providers: [NotificationService, DestinationService],
  exports: [NotificationService, DestinationService],
})
export class NotificationModule {}
