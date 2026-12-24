import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { WebhookModule } from './webhook/webhook.module';
import { HeartbeatModule } from './heartbeat/heartbeat.module';
import { SummaryModule } from './summary/summary.module';
import { MonitorModule } from './monitor/monitor.module';
import { NotificationModule } from './notification/notification.module';
import { QueueModule } from './queue/queue.module';
import { BotModule } from './bot/bot.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Variáveis do .env acessíveis em toda a aplicação
    }),
    ScheduleModule.forRoot(), // Habilita o uso de Cron jobs
    WebhookModule,
    MonitorModule,
    HeartbeatModule,
    SummaryModule,
    NotificationModule,
    QueueModule,
    BotModule,
    DatabaseModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
