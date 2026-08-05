import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsProcessor } from './notifications.processor';
import { DiscordProvider } from '../bot/providers/discord.provider';
import { Job } from 'bullmq';

describe('NotificationsProcessor', () => {
  let processor: NotificationsProcessor;
  let discordProviderMock: any;

  beforeEach(async () => {
    discordProviderMock = { sendMessage: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsProcessor,
        {
          provide: DiscordProvider,
          useValue: discordProviderMock,
        },
      ],
    }).compile();

    processor = module.get<NotificationsProcessor>(NotificationsProcessor);
  });

  it('deve chamar o sendMessage do Discord e retornar true se sucesso', async () => {
    discordProviderMock.sendMessage.mockResolvedValue(true);
    
    const job = {
      id: '1', name: 'send_alert',
      data: { platform: 'DISCORD', destinationId: 'ch-1', message: { content: 'test' } },
    } as unknown as Job;

    const result = await processor.process(job);

    expect(discordProviderMock.sendMessage).toHaveBeenCalledWith('ch-1', { content: 'test' });
    expect(result).toBe(true);
  });

  it('deve disparar excessao se o envio falhar (para que a fila de retry atue)', async () => {
    discordProviderMock.sendMessage.mockResolvedValue(false);
    
    const job = {
      data: { platform: 'DISCORD', destinationId: 'ch-1', message: 'test' },
    } as unknown as Job;

    await expect(processor.process(job)).rejects.toThrow('Falha ao enviar mensagem para o Discord');
  });
});
