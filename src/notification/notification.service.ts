import { createHash } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  OutboundDestination,
  Platform,
} from '../database/entities/outbound-destination.entity';
import { NOTIFICATIONS_QUEUE } from './notification.constants';
import type { NotificationMessage } from './notification-message';

const SEND_ALERT = 'send_alert';
export const FLUSH_REPEATS = 'flush_repeats';

const REPEAT_WINDOW_MINUTES = 5;
const REPEAT_WINDOW_MS = REPEAT_WINDOW_MINUTES * 60_000;
// Folga para o worker fechar a janela com atraso sem perder a contagem.
const REPEAT_KEY_TTL_SECONDS = 60 * 60;

// Em Lua para que contar e definir a expiração sejam uma operação só.
const COUNT_REPEAT = {
  numberOfKeys: 1,
  lua: `local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count`,
};
const TAKE_REPEATS = {
  numberOfKeys: 1,
  lua: `return redis.call('GETDEL', KEYS[1])`,
};

export interface NotificationJob {
  platform: Platform;
  destinationId: string;
  message: NotificationMessage;
  /** Contador das repetições; presente só nos jobs `flush_repeats`. */
  repeatKey?: string;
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
    await this.getReadyClient();
    await this.queue.add(SEND_ALERT, toJob(destination, message));
  }

  /**
   * Envia o primeiro aviso ou erro na hora e só conta os idênticos que chegarem
   * nos minutos seguintes; `flushRepeats` publica o total ao fim da janela.
   */
  async notifyGrouped(
    destination: OutboundDestination,
    message: NotificationMessage,
  ): Promise<void> {
    if (message.level !== 'warning' && message.level !== 'error') {
      return this.notify(destination, message);
    }

    const client = await this.getReadyClient();
    const job = toJob(destination, message);
    const repeatKey = `observer:repeats:${hash(job)}`;

    client.defineCommand('observerCountRepeat', COUNT_REPEAT);
    const count = Number(
      await client.runCommand('observerCountRepeat', [
        repeatKey,
        REPEAT_KEY_TTL_SECONDS,
      ]),
    );
    if (count > 1) {
      return;
    }

    try {
      await this.queue.addBulk([
        { name: SEND_ALERT, data: job },
        {
          name: FLUSH_REPEATS,
          data: { ...job, repeatKey },
          opts: { delay: REPEAT_WINDOW_MS },
        },
      ]);
    } catch (error) {
      // Sem isso, o reenvio do site seria contado como repetição e nunca publicado.
      await client.del(repeatKey);
      throw error;
    }
  }

  async flushRepeats({ repeatKey, ...job }: NotificationJob): Promise<void> {
    const client = await this.getReadyClient();
    client.defineCommand('observerTakeRepeats', TAKE_REPEATS);
    const count = Number(
      await client.runCommand('observerTakeRepeats', [repeatKey]),
    );
    const repeats = count - 1;
    if (repeats < 1) {
      return;
    }

    const [embed] = job.message.embeds;
    await this.queue.add(SEND_ALERT, {
      ...job,
      message: {
        ...job.message,
        // Quem precisava ser avisado já foi, na primeira ocorrência.
        mentionRoleId: undefined,
        embeds: [
          {
            ...embed,
            description: `Ocorreu mais ${repeats} ${repeats === 1 ? 'vez' : 'vezes'} em ${REPEAT_WINDOW_MINUTES} minutos.`,
          },
        ],
      },
    });
  }

  private async getReadyClient() {
    // Sem conexão, o ioredis retém o comando em memória e a chamada fica
    // pendurada; falhar aqui permite que quem enviou tente de novo.
    const client = await this.queue.client;
    if (client.status !== 'ready') {
      throw new ServiceUnavailableException(
        'Fila de notificações indisponível, tente novamente.',
      );
    }
    return client;
  }
}

function toJob(
  destination: OutboundDestination,
  message: NotificationMessage,
): NotificationJob {
  const mentionRoleId =
    message.level === 'error' ? destination.mentionRoleId : null;
  return {
    platform: destination.platform,
    destinationId: destination.platformChannelId,
    message: mentionRoleId ? { ...message, mentionRoleId } : message,
  };
}

function hash(job: NotificationJob): string {
  return createHash('sha256').update(JSON.stringify(job)).digest('hex');
}
