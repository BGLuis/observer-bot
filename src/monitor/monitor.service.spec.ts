import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { Repository } from 'typeorm';
import {
  MonitorStatus,
  MonitorTarget,
} from '../database/entities/monitor-target.entity';
import { DestinationService } from '../notification/destination.service';
import { NotificationService } from '../notification/notification.service';
import { isTargetUp } from './monitor-check';
import { MonitorService } from './monitor.service';

jest.mock('./monitor-check');

describe('MonitorService', () => {
  const update = jest.fn();
  const notify = jest.fn();

  const target = (overrides: Partial<MonitorTarget> = {}) =>
    ({
      id: '1',
      name: 'site',
      currentStatus: MonitorStatus.UP,
      alertOnDown: true,
      alertOnUp: true,
      destination: { platformChannelId: 'canal' },
      ...overrides,
    }) as MonitorTarget;

  const check = (...targets: MonitorTarget[]) =>
    new MonitorService(
      {
        find: () => Promise.resolve(targets),
        update,
        increment: jest.fn(),
      } as unknown as Repository<MonitorTarget>,
      {} as DestinationService,
      { notify } as unknown as NotificationService,
    ).checkTargets();

  beforeEach(() => {
    jest.resetAllMocks();
    Logger.overrideLogger(false);
    jest.mocked(isTargetUp).mockResolvedValue(false);
  });

  it('não alerta de novo enquanto o status não muda', async () => {
    await check(target({ currentStatus: MonitorStatus.DOWN }));

    expect(notify).not.toHaveBeenCalled();
  });

  it('registra a queda sem alertar quando o alerta está desligado', async () => {
    await check(target({ alertOnDown: false }));

    expect(notify).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith('1', {
      currentStatus: MonitorStatus.DOWN,
    });
  });

  it('mantém o status antigo se o alerta não entrou na fila, para alertar na próxima checagem', async () => {
    notify.mockRejectedValue(new ServiceUnavailableException());

    await check(target());

    expect(update).not.toHaveBeenCalled();
  });

  it('continua alertando os outros serviços quando um deles falha', async () => {
    notify.mockRejectedValueOnce(new ServiceUnavailableException());

    await check(target(), target({ id: '2' }));

    expect(update).toHaveBeenCalledWith('2', {
      currentStatus: MonitorStatus.DOWN,
    });
  });
});
