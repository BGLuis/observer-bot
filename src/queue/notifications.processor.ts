import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DiscordProvider } from '../bot/providers/discord.provider';
import { Platform } from '../database/entities/outbound-destination.entity';
import { NOTIFICATIONS_QUEUE } from '../notification/notification.constants';
import type { NotificationJob } from '../notification/notification.service';

@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly discordProvider: DiscordProvider) {
    super();
  }

  async process(job: Job<NotificationJob>): Promise<boolean> {
    this.logger.log(`Processando Job ID ${job.id} (Tipo: ${job.name})...`);

    const { platform, destinationId, message } = job.data;

    if (platform === Platform.DISCORD) {
      const success = await this.discordProvider.sendMessage(
        destinationId,
        message,
      );

      if (!success) {
        // O BullMQ só tenta de novo quando o processor lança uma exceção
        throw new Error('Falha ao enviar mensagem para o Discord');
      }
    } else {
      this.logger.warn(
        `Plataforma ${platform} ainda não implementada ou não suportada.`,
      );
    }

    return true;
  }
}
