import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  OutboundDestination,
  Platform,
} from '../database/entities/outbound-destination.entity';
import { NOTIFICATIONS_QUEUE } from './notification.constants';
import type { NotificationMessage } from './notification-message';

export interface NotificationJob {
  platform: Platform;
  destinationId: string;
  message: NotificationMessage;
}

@Injectable()
export class NotificationService {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly queue: Queue<NotificationJob>,
  ) {}

  async notify(
    destination: OutboundDestination,
    message: NotificationMessage,
  ): Promise<void> {
    // Sem conexão, o ioredis retém o comando em memória e a chamada fica
    // pendurada; falhar aqui permite que quem enviou tente de novo.
    const client = await this.queue.client;
    if (client.status !== 'ready') {
      throw new ServiceUnavailableException(
        'Fila de notificações indisponível, tente novamente.',
      );
    }

    await this.queue.add('send_alert', {
      platform: destination.platform,
      destinationId: destination.platformChannelId,
      message,
    });
  }
}
