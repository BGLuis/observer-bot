import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DiscordProvider } from '../bot/providers/discord.provider';
import { Platform } from '../database/entities/outbound-destination.entity';
import { NOTIFICATIONS_QUEUE } from '../notification/notification.constants';
import {
  FLUSH_REPEATS,
  NotificationService,
} from '../notification/notification.service';
import type { NotificationJob } from '../notification/notification.service';

@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private readonly discordProvider: DiscordProvider,
    private readonly notificationService: NotificationService,
  ) {
    super();
  }

  async process(job: Job<NotificationJob>): Promise<boolean> {
    this.logger.log(`Processando Job ID ${job.id} (Tipo: ${job.name})...`);

    if (job.name === FLUSH_REPEATS) {
      await this.notificationService.flushRepeats(job.data);
      return true;
    }

    const { platform } = job.data;

    if (platform === Platform.DISCORD) {
      if (!(await this.publish(job))) {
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

  private async publish({
    data,
    timestamp,
  }: Job<NotificationJob>): Promise<string | null> {
    const { destinationId, message } = data;
    if (!message.updateKey) {
      return this.discordProvider.sendMessage(destinationId, message);
    }

    const previous = await this.notificationService.findPublished(data);
    // Uma tentativa atrasada não pode desfazer uma atualização mais nova.
    if (previous && previous.timestamp > timestamp) {
      return previous.messageId;
    }

    // O Discord não notifica ninguém quando uma mensagem é editada.
    const mustNotify = message.level === 'error' && previous?.level !== 'error';
    const messageId =
      previous && !mustNotify
        ? await this.discordProvider.editMessage(
            destinationId,
            previous.messageId,
            message,
          )
        : await this.discordProvider.sendMessage(destinationId, message);

    if (messageId) {
      await this.notificationService.savePublished(data, {
        messageId,
        level: message.level,
        timestamp,
      });
      if (previous && mustNotify) {
        await this.discordProvider.deleteMessage(
          destinationId,
          previous.messageId,
        );
      }
    }
    return messageId;
  }
}
