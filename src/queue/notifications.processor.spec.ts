import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DiscordProvider } from '../bot/providers/discord.provider';
import type { NotificationMessage } from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import type { NotificationJob } from '../notification/notification.service';
import { NotificationsProcessor } from './notifications.processor';

describe('NotificationsProcessor', () => {
  const sendMessage = jest.fn<
    Promise<boolean>,
    [string, NotificationMessage]
  >();
  const processor = new NotificationsProcessor(
    {
      sendMessage,
    } as unknown as DiscordProvider,
    {} as NotificationService,
  );
  const message: NotificationMessage = {
    level: 'info',
    content: 'test',
    embeds: [],
  };
  const job = {
    data: { platform: 'DISCORD', destinationId: 'ch-1', message },
  } as unknown as Job<NotificationJob>;

  beforeAll(() => {
    Logger.overrideLogger(false);
  });

  it('envia a mensagem do job para o canal de destino', async () => {
    sendMessage.mockResolvedValue(true);

    await processor.process(job);

    expect(sendMessage).toHaveBeenCalledWith('ch-1', message);
  });

  it('deve disparar exceção se o envio falhar (para que a fila de retry atue)', async () => {
    sendMessage.mockResolvedValue(false);

    await expect(processor.process(job)).rejects.toThrow(
      'Falha ao enviar mensagem para o Discord',
    );
  });
});
