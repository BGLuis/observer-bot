import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DiscordProvider } from '../bot/providers/discord.provider';
import type {
  NotificationLevel,
  NotificationMessage,
} from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import type { NotificationJob } from '../notification/notification.service';
import { NotificationsProcessor } from './notifications.processor';

describe('NotificationsProcessor', () => {
  const sendMessage = jest.fn<
    Promise<string | null>,
    [string, NotificationMessage]
  >();
  const editMessage = jest.fn();
  const deleteMessage = jest.fn();
  const findPublished = jest.fn();
  const savePublished = jest.fn();
  const processor = new NotificationsProcessor(
    { sendMessage, editMessage, deleteMessage } as unknown as DiscordProvider,
    { findPublished, savePublished } as unknown as NotificationService,
  );
  const message: NotificationMessage = {
    level: 'info',
    content: 'test',
    embeds: [],
  };
  const job = {
    data: { platform: 'DISCORD', destinationId: 'ch-1', message },
  } as unknown as Job<NotificationJob>;

  beforeEach(() => {
    jest.resetAllMocks();
  });

  beforeAll(() => {
    Logger.overrideLogger(false);
  });

  it('envia a mensagem do job para o canal de destino', async () => {
    sendMessage.mockResolvedValue('msg-1');

    await processor.process(job);

    expect(sendMessage).toHaveBeenCalledWith('ch-1', message);
  });

  it('deve disparar exceção se o envio falhar (para que a fila de retry atue)', async () => {
    sendMessage.mockResolvedValue(null);

    await expect(processor.process(job)).rejects.toThrow(
      'Falha ao enviar mensagem para o Discord',
    );
  });

  describe('com updateKey', () => {
    const updateJob = (level: NotificationLevel, timestamp = 200) =>
      ({
        data: {
          platform: 'DISCORD',
          destinationId: 'ch-1',
          message: { ...message, level, updateKey: 'deploy' },
        },
        timestamp,
      }) as unknown as Job<NotificationJob>;

    it('não deixa uma tentativa atrasada desfazer a versão mais nova', async () => {
      findPublished.mockResolvedValue({
        messageId: 'msg-1',
        level: 'success',
        timestamp: 300,
      });

      await processor.process(updateJob('info', 200));

      expect(editMessage).not.toHaveBeenCalled();
      expect(sendMessage).not.toHaveBeenCalled();
    });

    it('publica de novo ao virar erro, porque uma edição não notifica ninguém', async () => {
      findPublished.mockResolvedValue({
        messageId: 'msg-1',
        level: 'info',
        timestamp: 100,
      });
      sendMessage.mockResolvedValue('msg-2');

      await processor.process(updateJob('error'));

      expect(editMessage).not.toHaveBeenCalled();
      expect(deleteMessage).toHaveBeenCalledWith('ch-1', 'msg-1');
      expect(savePublished).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ messageId: 'msg-2', level: 'error' }),
      );
    });

    it('só edita enquanto continua em erro, sem avisar a cada atualização', async () => {
      findPublished.mockResolvedValue({
        messageId: 'msg-1',
        level: 'error',
        timestamp: 100,
      });
      editMessage.mockResolvedValue('msg-1');

      await processor.process(updateJob('error'));

      expect(sendMessage).not.toHaveBeenCalled();
      expect(deleteMessage).not.toHaveBeenCalled();
    });

    it('mantém a mensagem antiga se a nova não puder ser publicada', async () => {
      findPublished.mockResolvedValue({
        messageId: 'msg-1',
        level: 'info',
        timestamp: 100,
      });
      sendMessage.mockResolvedValue(null);

      await expect(processor.process(updateJob('error'))).rejects.toThrow();
      expect(deleteMessage).not.toHaveBeenCalled();
    });
  });
});
