import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationListener } from './notification.listener';

@Module({
  imports: [
    // Precisamos registrar a fila aqui também para poder injetá-la no Listener
    BullModule.registerQueue({
      name: 'notifications_queue',
    }),
  ],
  providers: [NotificationListener],
})
export class NotificationModule {}
