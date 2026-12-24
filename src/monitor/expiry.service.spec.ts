import { Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { MonitorTarget } from '../database/entities/monitor-target.entity';
import type { NotificationMessage } from '../notification/notification-message';
import { NotificationService } from '../notification/notification.service';
import {
  loadRdapServers,
  lookupCertificateExpiry,
  lookupDomainExpiry,
} from './expiry-lookup';
import { ExpiryService } from './expiry.service';

jest.mock('./expiry-lookup', () => ({
  ...jest.requireActual<object>('./expiry-lookup'),
  lookupCertificateExpiry: jest.fn(),
  lookupDomainExpiry: jest.fn(),
  loadRdapServers: jest.fn(),
}));

describe('ExpiryService', () => {
  const notify = jest.fn<Promise<void>, [object, NotificationMessage]>();
  const inDays = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000 + 60_000);
  const site = (address = 'https://loja.com.br', destinationId = 'canal') =>
    ({
      name: 'loja',
      address,
      destination: { id: destinationId },
    }) as MonitorTarget;

  const check = async (...targets: MonitorTarget[]) => {
    await new ExpiryService(
      {
        find: () => Promise.resolve(targets),
      } as unknown as Repository<MonitorTarget>,
      { notify } as unknown as NotificationService,
    ).checkExpirations();
    return notify.mock.calls.map(([, { level, embeds }]) => [
      level,
      embeds[0].title,
    ]);
  };

  beforeEach(() => {
    jest.resetAllMocks();
    Logger.overrideLogger(false);
    jest.mocked(lookupCertificateExpiry).mockResolvedValue(null);
    jest.mocked(lookupDomainExpiry).mockResolvedValue(null);
  });

  it.each([
    [30, []],
    [8, []],
    [7, [['warning', 'O certificado SSL de loja está perto de vencer']]],
    [5, []],
    [2, [['error', 'O certificado SSL de loja está perto de vencer']]],
    [-1, [['error', 'O certificado SSL de loja venceu']]],
  ])('certificado a %p dias do vencimento -> %j', async (days, expected) => {
    jest.mocked(lookupCertificateExpiry).mockResolvedValue(inDays(days));

    expect(await check(site())).toEqual(expected);
  });

  it('avisa sobre o domínio com 30 dias, porque a renovação é manual', async () => {
    jest.mocked(lookupDomainExpiry).mockResolvedValue(inDays(30));

    expect(await check(site())).toEqual([
      ['warning', 'O domínio loja.com.br está perto de vencer'],
    ]);
  });

  it('avisa uma vez por canal quando vários sites usam o mesmo domínio', async () => {
    jest.mocked(lookupDomainExpiry).mockResolvedValue(inDays(7));

    await check(
      site('https://loja.com.br'),
      site('https://api.loja.com.br'),
      site('https://loja.com.br', 'outro-canal'),
    );

    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('não consulta domínio de endereço IP', async () => {
    await check(site('http://10.0.0.1:8080'));

    expect(lookupDomainExpiry).not.toHaveBeenCalled();
  });

  it('avisa sobre certificados mesmo sem conseguir consultar domínios', async () => {
    jest.mocked(lookupCertificateExpiry).mockResolvedValue(inDays(7));
    jest.mocked(loadRdapServers).mockRejectedValue(new Error('IANA fora'));

    expect(await check(site())).toHaveLength(1);
  });

  it('continua checando os outros sites quando um alerta falha', async () => {
    jest.mocked(lookupCertificateExpiry).mockResolvedValue(inDays(1));
    notify.mockRejectedValueOnce(new Error('fila fora'));

    await check(site(), site('https://blog.com'));

    expect(notify).toHaveBeenCalledTimes(2);
  });
});
