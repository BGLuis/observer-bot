import { Test, TestingModule } from '@nestjs/testing';
import { MonitorService } from './monitor.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MonitorTarget, MonitorType, MonitorStatus } from '../database/entities/monitor-target.entity';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('MonitorService', () => {
  let service: MonitorService;
  let repoMock: any;
  let eventEmitterMock: any;

  beforeEach(async () => {
    repoMock = { find: jest.fn(), save: jest.fn() };
    eventEmitterMock = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MonitorService,
        { provide: getRepositoryToken(MonitorTarget), useValue: repoMock },
        { provide: EventEmitter2, useValue: eventEmitterMock },
      ],
    }).compile();

    service = module.get<MonitorService>(MonitorService);
    global.fetch = jest.fn() as jest.Mock; // Mockamos a chamada HTTP
  });

  it('não deve salvar no banco ou emitir evento se o status do site continuar o mesmo', async () => {
    const target = {
      id: '1', name: 'Site', type: MonitorType.HTTP, currentStatus: MonitorStatus.UP, alertOnDown: true
    };
    repoMock.find.mockResolvedValue([target]);
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true }); // Responde HTTP 200

    await service.checkTargets();

    expect(repoMock.save).not.toHaveBeenCalled();
    expect(eventEmitterMock.emit).not.toHaveBeenCalled();
  });

  it('deve salvar e emitir evento caso o serviço pare de responder', async () => {
    const target = {
      id: '1', name: 'Site', type: MonitorType.HTTP, currentStatus: MonitorStatus.UP, alertOnDown: true
    };
    repoMock.find.mockResolvedValue([target]);
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error')); // Simula queda do site

    await service.checkTargets();

    expect(repoMock.save).toHaveBeenCalled();
    expect(target.currentStatus).toBe(MonitorStatus.DOWN);
    expect(eventEmitterMock.emit).toHaveBeenCalledWith('webhook.received', expect.any(Object));
  });
});
