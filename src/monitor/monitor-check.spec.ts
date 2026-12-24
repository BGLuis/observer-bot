import { createServer as createHttpServer } from 'node:http';
import type { RequestListener } from 'node:http';
import { createServer as createTcpServer } from 'node:net';
import type { AddressInfo, Server } from 'node:net';
import { MonitorType } from '../database/entities/monitor-target.entity';
import { isTargetUp, parseMonitorType } from './monitor-check';

describe('parseMonitorType', () => {
  it.each([
    ['https://site.com/health', MonitorType.HTTP],
    ['http://10.0.0.1:8080', MonitorType.HTTP],
    ['tcp://db.local:5432', MonitorType.TCP],
    ['tcp://db.local', null],
    ['ftp://site.com', null],
    ['site.com', null],
  ])('%s -> %s', (address, expected) => {
    expect(parseMonitorType(address)).toBe(expected);
  });
});

describe('isTargetUp', () => {
  let server: Server;

  const listen = async (newServer: Server) => {
    server = newServer;
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    return (server.address() as AddressInfo).port;
  };
  const http = async (handler: RequestListener) => ({
    type: MonitorType.HTTP,
    address: `http://127.0.0.1:${await listen(createHttpServer(handler))}`,
  });

  afterEach(() => new Promise((resolve) => server.close(resolve)));

  it('considera no ar o site que responde com sucesso', async () => {
    const target = await http((_, res) => res.end('ok'));
    expect(await isTargetUp(target)).toBe(true);
  });

  it('considera fora do ar o site que responde com erro', async () => {
    const target = await http((_, res) => res.writeHead(503).end());
    expect(await isTargetUp(target)).toBe(false);
  });

  it('desiste do site que aceita a conexão e nunca responde', async () => {
    const target = await http(() => {});
    expect(await isTargetUp(target, 50)).toBe(false);
  });

  it('considera a porta TCP fora do ar quando ninguém escuta nela', async () => {
    const port = await listen(createTcpServer());
    const target = {
      type: MonitorType.TCP,
      address: `tcp://127.0.0.1:${port}`,
    };

    expect(await isTargetUp(target)).toBe(true);
    await new Promise((resolve) => server.close(resolve));
    expect(await isTargetUp(target)).toBe(false);
  });
});
