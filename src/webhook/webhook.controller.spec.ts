import { Test, TestingModule } from '@nestjs/testing';
import { WebhookController } from './webhook.controller';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('WebhookController', () => {
  let controller: WebhookController;
  let eventEmitter: EventEmitter2;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WebhookController],
      providers: [
        {
          provide: EventEmitter2,
          useValue: {
            emit: jest.fn(), // Mockamos o emissor de eventos
          },
        },
      ],
    }).compile();

    controller = module.get<WebhookController>(WebhookController);
    eventEmitter = module.get<EventEmitter2>(EventEmitter2);
  });

  it('deve estar definido', () => {
    expect(controller).toBeDefined();
  });

  it('deve emitir o evento webhook.received e retornar HTTP 202', async () => {
    const routeId = 'test-route';
    const payload = { data: 'teste_unitario' };

    const result = await controller.receiveWebhook(routeId, payload);

    expect(eventEmitter.emit).toHaveBeenCalledWith('webhook.received', { routeId, payload });
    expect(result).toEqual({ status: 'Accepted', message: 'Webhook está sendo processado.' });
  });
});
