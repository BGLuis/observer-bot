import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { WebhookModule } from '../src/webhook/webhook.module';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';

const request = require('supertest');

describe('WebhookController (e2e)', () => {
  let app: INestApplication;
  let eventEmitter: EventEmitter2;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [WebhookModule, EventEmitterModule.forRoot()],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    
    eventEmitter = app.get(EventEmitter2);
  });

  it('/webhooks/:routeId (POST)', () => {
    // Ao invés de substituir o módulo inteiro, usamos um SpyOn para observar a classe original
    // Isso evita problemas com os hooks de inicialização do NestJS (como o removeAllListeners no shutdown)
    const emitSpy = jest.spyOn(eventEmitter, 'emit').mockImplementation(() => true);

    return request(app.getHttpServer())
      .post('/webhooks/rota-e2e')
      .send({ evento: 'teste_e2e' })
      .expect(202) 
      .expect((res: any) => {
        expect(res.body.status).toEqual('Accepted');
        expect(emitSpy).toHaveBeenCalled();
      });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });
});
