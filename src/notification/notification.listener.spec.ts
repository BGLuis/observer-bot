import { Test, TestingModule } from '@nestjs/testing';
import { NotificationListener } from './notification.listener';
import { getQueueToken } from '@nestjs/bullmq';

describe('NotificationListener', () => {
  let listener: NotificationListener;
  let queueMock: any;

  beforeEach(async () => {
    queueMock = { add: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationListener,
        {
          provide: getQueueToken('notifications_queue'),
          useValue: queueMock,
        },
      ],
    }).compile();

    listener = module.get<NotificationListener>(NotificationListener);
  });

  it('deve estar definido', () => {
    expect(listener).toBeDefined();
  });

  it('deve adicionar um job na fila ao receber o evento webhook.received', async () => {
    const event = { routeId: 'abc-123', payload: { titulo: 'alerta' } };
    
    await listener.handleWebhookReceived(event);

    expect(queueMock.add).toHaveBeenCalledWith('send_alert', expect.objectContaining({
      platform: 'DISCORD',
      destinationId: expect.any(String),
    }));
  });
});
