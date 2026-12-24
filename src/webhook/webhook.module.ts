import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { DatabaseModule } from '../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { WebhookRouteService } from './webhook-route.service';
import { WebhookController } from './webhook.controller';

@Module({
  imports: [
    DatabaseModule,
    NotificationModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
        // Por rota, e não por IP: atrás de um proxy todos os sites teriam o mesmo IP.
        getTracker: (request) =>
          (request as Request<{ routeId: string }>).params.routeId,
      },
    ]),
  ],
  controllers: [WebhookController],
  providers: [WebhookRouteService],
  exports: [WebhookRouteService],
})
export class WebhookModule {}
