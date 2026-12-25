import { createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { getQueueToken } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import {
  Client,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
} from 'discord.js';
import request from 'supertest';
import { Repository } from 'typeorm';
import type { App } from 'supertest/types';
import { API_OPTIONS, configureApi } from '../src/api';
import { AppModule } from '../src/app.module';
import { createDocsApp } from '../src/docs';
import { Heartbeat } from '../src/database/entities/heartbeat.entity';
import { HeartbeatService } from '../src/heartbeat/heartbeat.service';
import { MonitorService } from '../src/monitor/monitor.service';
import { NOTIFICATIONS_QUEUE } from '../src/notification/notification.constants';
import { SummaryService } from '../src/summary/summary.service';
import { FakeDiscord } from './fake-discord';

describe('Hub de notificações (e2e)', () => {
  let app: NestExpressApplication<App>;
  let discord: FakeDiscord;
  let queue: Queue;
  let channelId: string;

  beforeAll(async () => {
    Logger.overrideLogger(false);
    discord = new FakeDiscord();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Client)
      .useValue(discord)
      .compile();
    app =
      module.createNestApplication<NestExpressApplication<App>>(API_OPTIONS);
    configureApi(app);
    await app.init();
    queue = app.get(getQueueToken(NOTIFICATIONS_QUEUE), { strict: false });

    // As checagens são chamadas pelo teste, não pelo relógio
    for (const job of app.get(SchedulerRegistry).getCronJobs().values()) {
      await job.stop();
    }
  });

  beforeEach(() => {
    channelId = randomUUID();
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await app.close();
  });

  async function createWebhook(name = 'loja') {
    const reply = await discord.run(channelId, 'webhook', 'criar', {
      nome: name,
    });
    const url = /https:\/\/hub\.exemplo\.com(\/webhooks\/[\w-]+)/.exec(reply);
    const token = /Token: `(\S+)`/.exec(reply);
    return { path: url![1], token: token![1] };
  }

  const post = (path: string, token: string, body: object = { title: 'Oi' }) =>
    request(app.getHttpServer())
      .post(path)
      .auth(token, { type: 'bearer' })
      .send(body);

  it('mantém a documentação fora do servidor exposto à internet', async () => {
    const docs = await createDocsApp(app);
    await docs.init();

    try {
      for (const path of ['/api-docs', '/api-docs-json', '/api-docs-yaml']) {
        await request(app.getHttpServer()).get(path).expect(404);
        await request(docs.getHttpServer()).get(path).expect(200);
      }

      const { path, token } = await createWebhook();
      await request(docs.getHttpServer())
        .post(path)
        .auth(token, { type: 'bearer' })
        .send({ title: 'Try it out' })
        .expect(202);
    } finally {
      await docs.close();
    }
  });

  it('entrega a notificação do site no canal em que o webhook foi criado', async () => {
    const { path, token } = await createWebhook('loja');

    await post(path, token, {
      title: 'Novo pedido',
      message: 'Pedido #123',
    }).expect(202);

    await waitFor(() => discord.messagesIn(channelId).length === 1);
    expect(discord.messagesIn(channelId)[0]).toMatchObject({
      content: '🔔 loja',
      embeds: [{ title: 'Novo pedido', description: 'Pedido #123' }],
    });
  });

  it('ensina o formato do corpo pelo OPTIONS, só para quem tem o token', async () => {
    const { path, token } = await createWebhook('loja');

    await request(app.getHttpServer()).options(path).expect(401);
    const { body } = (await request(app.getHttpServer())
      .options(path)
      .auth(token, { type: 'bearer' })
      .expect('Allow', 'OPTIONS, POST')
      .expect(200)) as { body: { example: { title: string } } };

    await post(path, token, body.example).expect(202);
    await waitFor(() => discord.messagesIn(channelId).length > 0);
    // Uma só mensagem: a do POST. Consultar o formato não publica nada.
    expect(
      discord.messagesIn(channelId).map(({ embeds }) => embeds[0].title),
    ).toEqual([body.example.title]);
  });

  it('recusa requisição sem token ou com o token de outro webhook', async () => {
    const loja = await createWebhook('loja');
    const blog = await createWebhook('blog');

    await request(app.getHttpServer()).post(loja.path).send({}).expect(401);
    await post(loja.path, blog.token).expect(401);
    await post(`/webhooks/${randomUUID()}`, loja.token).expect(401);
  });

  it('avisa quem enviou quando o corpo não é JSON, em vez de aceitar e perder', async () => {
    const { path, token } = await createWebhook();

    await request(app.getHttpServer())
      .post(path)
      .auth(token, { type: 'bearer' })
      .expect(400);
    await request(app.getHttpServer())
      .post(path)
      .auth(token, { type: 'bearer' })
      .type('text/plain')
      .send('oi')
      .expect(400);
  });

  it('para de aceitar notificações depois que o webhook é removido', async () => {
    const { path, token } = await createWebhook('loja');

    await discord.run(channelId, 'webhook', 'remover', { nome: 'loja' });

    await post(path, token).expect(401);
  });

  it('só permite gerenciar um webhook pelo canal em que ele foi criado', async () => {
    const { path, token } = await createWebhook('loja');

    await discord.run(randomUUID(), 'webhook', 'remover', { nome: 'loja' });

    await post(path, token).expect(202);
  });

  it('não duplica nome no mesmo canal', async () => {
    await createWebhook('loja');

    const reply = await discord.run(channelId, 'webhook', 'criar', {
      nome: 'loja',
    });

    expect(reply).toContain('Já existe');
  });

  describe('mover para outro canal', () => {
    const channel = (
      id: string,
      granted = Object.values(PermissionFlagsBits),
    ) => ({
      id,
      permissionsFor: () => new PermissionsBitField(granted),
    });

    it('passa a entregar no novo canal sem trocar a URL nem o token', async () => {
      const { path, token } = await createWebhook('loja');
      const target = randomUUID();

      await discord.run(channelId, 'webhook', 'mover', {
        nome: 'loja',
        canal: channel(target),
      });
      await post(path, token).expect(202);

      await waitFor(() => discord.messagesIn(target).length === 1);
      expect(discord.messagesIn(channelId)).toHaveLength(0);
    });

    it('fica onde está se o bot não puder publicar no novo canal', async () => {
      const { path, token } = await createWebhook('loja');
      const target = randomUUID();

      const reply = await discord.run(channelId, 'webhook', 'mover', {
        nome: 'loja',
        canal: channel(target, [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
        ]),
      });
      await post(path, token).expect(202);

      expect(reply).toContain('Não consigo publicar');
      await waitFor(() => discord.messagesIn(channelId).length === 1);
      expect(discord.messagesIn(target)).toHaveLength(0);
    });

    it('não troca de canal se já houver outro com o mesmo nome no destino', async () => {
      const target = randomUUID();
      await discord.run(target, 'webhook', 'criar', { nome: 'loja' });
      const { path, token } = await createWebhook('loja');

      const reply = await discord.run(channelId, 'webhook', 'mover', {
        nome: 'loja',
        canal: channel(target),
      });
      await post(path, token).expect(202);

      expect(reply).toContain('Já existe');
      await waitFor(() => discord.messagesIn(channelId).length === 1);
    });

    it('só move pelo canal em que o webhook está', async () => {
      const { path, token } = await createWebhook('loja');
      const other = randomUUID();

      const reply = await discord.run(other, 'webhook', 'mover', {
        nome: 'loja',
        canal: channel(other),
      });
      await post(path, token).expect(202);

      expect(reply).toContain('Nenhum webhook');
      await waitFor(() => discord.messagesIn(channelId).length === 1);
    });

    it('avisa a volta do serviço no novo canal quando ele muda durante a queda', async () => {
      let status = 500;
      const site = createServer((_, res) => res.writeHead(status).end());
      await new Promise<void>((resolve) =>
        site.listen(0, '127.0.0.1', resolve),
      );
      const { port } = site.address() as AddressInfo;
      const monitorService = app.get(MonitorService, { strict: false });
      const target = randomUUID();

      try {
        await discord.run(channelId, 'monitor', 'adicionar', {
          nome: 'site',
          endereco: `http://127.0.0.1:${port}`,
        });
        await monitorService.checkTargets();
        await waitFor(() => discord.messagesIn(channelId).length === 1);

        await discord.run(channelId, 'monitor', 'mover', {
          nome: 'site',
          canal: channel(target),
        });
        status = 200;
        await monitorService.checkTargets();

        await waitFor(() => discord.messagesIn(target).length === 1);
        expect(discord.messagesIn(target)[0].embeds[0].title).toBe(
          'site voltou ao ar',
        );
        expect(discord.messagesIn(channelId)).toHaveLength(1);
      } finally {
        site.close();
        await discord.run(channelId, 'monitor', 'remover', { nome: 'site' });
        await discord.run(target, 'monitor', 'remover', { nome: 'site' });
      }
    });

    it('mantém a URL do heartbeat e avisa o atraso no novo canal', async () => {
      const heartbeatService = app.get(HeartbeatService, { strict: false });
      const heartbeats = app.get<Repository<Heartbeat>>(
        getRepositoryToken(Heartbeat),
        { strict: false },
      );
      const target = randomUUID();
      const created = await discord.run(channelId, 'heartbeat', 'criar', {
        nome: 'backup',
        intervalo: '30m',
      });
      const id = /\/heartbeats\/([\w-]+)/.exec(created)![1];

      await discord.run(channelId, 'heartbeat', 'mover', {
        nome: 'backup',
        canal: channel(target),
      });

      await request(app.getHttpServer()).post(`/heartbeats/${id}`).expect(204);
      await heartbeats.update(id, {
        lastSignalAt: new Date(Date.now() - 60 * 60 * 1000),
      });
      await heartbeatService.checkHeartbeats();

      await waitFor(() => discord.messagesIn(target).length === 1);
      expect(discord.messagesIn(target)[0].embeds[0].title).toBe(
        'backup parou de dar sinal',
      );
      expect(discord.messagesIn(channelId)).toHaveLength(0);
    });

    it.each([
      ['monitor', 'adicionar', { endereco: 'tcp://127.0.0.1:1' }],
      ['heartbeat', 'criar', { intervalo: '26h' }],
    ])(
      'recusa mover %s para um canal com o mesmo nome ou a partir de outro canal',
      async (command, create, options) => {
        const target = randomUUID();
        const move = (from: string, to: string) =>
          discord.run(from, command, 'mover', {
            nome: 'api',
            canal: channel(to),
          });

        try {
          await discord.run(channelId, command, create, {
            nome: 'api',
            ...options,
          });
          expect(await move(target, randomUUID())).toContain('Nenhum');

          await discord.run(target, command, create, {
            nome: 'api',
            ...options,
          });
          expect(await move(channelId, target)).toContain('Já existe');
          expect(await discord.run(channelId, command, 'listar')).toContain(
            'api',
          );
        } finally {
          await discord.run(channelId, command, 'remover', { nome: 'api' });
          await discord.run(target, command, 'remover', { nome: 'api' });
        }
      },
    );
  });

  it('mostra os campos, os botões e publica sem som quando o site pede', async () => {
    const { path, token } = await createWebhook('loja');

    await post(path, token, {
      title: 'Novo pedido',
      fields: [{ name: 'Total', value: 'R$ 150,00' }],
      buttons: [{ label: 'Ver pedido', url: 'https://loja.exemplo.com/1' }],
      silent: true,
    }).expect(202);

    await waitFor(() => discord.messagesIn(channelId).length === 1);
    const [message] = discord.messagesIn(channelId);
    expect(message.embeds[0].fields).toEqual([
      { name: 'Total', value: 'R$ 150,00', inline: true },
    ]);
    expect(message.components[0].components[0]).toMatchObject({
      label: 'Ver pedido',
      url: 'https://loja.exemplo.com/1',
    });
    expect(message.flags).toBe(MessageFlags.SuppressNotifications);
  });

  it('atualiza a mensagem publicada em vez de criar outra', async () => {
    const loja = await createWebhook('loja');
    const blog = await createWebhook('blog');
    const titles = () =>
      discord.messagesIn(channelId).map(({ embeds }) => embeds[0].title);

    await post(loja.path, loja.token, {
      title: 'Deploy iniciado',
      updateKey: 'deploy-1',
    }).expect(202);
    // A mesma chave em outro webhook é outra mensagem
    await post(blog.path, blog.token, {
      title: 'Deploy do blog',
      updateKey: 'deploy-1',
    }).expect(202);
    await waitFor(() => titles().length === 2);

    await post(loja.path, loja.token, {
      title: 'Deploy concluído',
      level: 'success',
      updateKey: 'deploy-1',
    }).expect(202);
    await waitFor(() => titles().includes('Deploy concluído'));

    expect(titles()).toEqual(['Deploy concluído', 'Deploy do blog']);
  });

  it('agrupa pela groupKey erros com textos diferentes', async () => {
    const { path, token } = await createWebhook('loja');

    for (const id of [1, 2, 3]) {
      await post(path, token, {
        title: `Falha no pedido ${id}`,
        level: 'error',
        groupKey: 'gateway',
      }).expect(202);
    }
    await closeRepeatWindows();

    await waitFor(() => discord.messagesIn(channelId).length === 2);
    expect(discord.messagesIn(channelId)[1].embeds[0]).toMatchObject({
      title: 'Falha no pedido 1',
      description: 'Ocorreu mais 2 vezes em 5 minutos.',
    });
  });

  describe('GitHub', () => {
    const createGithubWebhook = async () => {
      const reply = await discord.run(channelId, 'webhook', 'criar', {
        nome: 'repo',
        origem: 'github',
      });
      return {
        path: /(\/webhooks\/[\w-]+)/.exec(reply)![1],
        secret: /Secret: `(\S+)`/.exec(reply)![1],
      };
    };
    const deliver = (
      path: string,
      secret: string,
      event: string,
      payload: object,
    ) => {
      const body = JSON.stringify(payload);
      return request(app.getHttpServer())
        .post(path)
        .set('Content-Type', 'application/json')
        .set('X-GitHub-Event', event)
        .set(
          'X-Hub-Signature-256',
          `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`,
        )
        .send(body);
    };
    const push = {
      ref: 'refs/heads/main',
      repository: { full_name: 'octo/loja' },
      commits: [
        {
          id: 'a'.repeat(40),
          message: 'fix: corrige o frete',
          url: 'https://github.com/octo/loja/commit/a',
          author: { name: 'Mona' },
        },
      ],
    };

    it('publica a entrega assinada e ignora os eventos que não interessam', async () => {
      const { path, secret } = await createGithubWebhook();

      await deliver(path, secret, 'star', { action: 'created' }).expect(202);
      await deliver(path, secret, 'push', push).expect(202);

      await waitFor(() => discord.messagesIn(channelId).length > 0);
      expect(
        discord.messagesIn(channelId).map(({ embeds }) => embeds[0].title),
      ).toEqual(['[octo/loja] 1 commit em main']);
    });

    it('aceita entregas maiores que o limite padrão de 100 KB', async () => {
      const { path, secret } = await createGithubWebhook();

      await deliver(path, secret, 'push', {
        ...push,
        padding: 'a'.repeat(500_000),
      }).expect(202);
    });

    it('recusa assinatura errada e webhook que não foi criado para o GitHub', async () => {
      const github = await createGithubWebhook();
      const common = await createWebhook('loja');

      await deliver(github.path, 'outro', 'push', push).expect(401);
      await deliver(common.path, common.token, 'push', push).expect(401);
    });
  });

  it('limita as requisições por webhook sem afetar os outros', async () => {
    const loja = await createWebhook('loja');
    const blog = await createWebhook('blog');

    for (let i = 0; i < 120; i++) {
      await post(loja.path, loja.token).expect(202);
    }

    await post(loja.path, loja.token).expect(429);
    await post(blog.path, blog.token).expect(202);
  });

  it('agenda nova tentativa quando o Discord está fora do ar', async () => {
    const { path, token } = await createWebhook();
    discord.isOffline = true;

    try {
      await post(path, token).expect(202);
      await waitFor(async () => (await queue.getDelayedCount()) === 1);
    } finally {
      discord.isOffline = false;
    }

    const [job] = await queue.getDelayed();
    await job.promote();
    await waitFor(() => discord.messagesIn(channelId).length === 1);
  });

  it('avisa no canal quando um serviço monitorado cai e quando volta', async () => {
    let status = 500;
    const site = createServer((_, res) => res.writeHead(status).end());
    await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));
    const { port } = site.address() as AddressInfo;
    const monitorService = app.get(MonitorService, { strict: false });

    try {
      await discord.run(channelId, 'monitor', 'adicionar', {
        nome: 'site',
        endereco: `http://127.0.0.1:${port}`,
      });

      await monitorService.checkTargets();
      await monitorService.checkTargets();
      expect(await discord.run(channelId, 'monitor', 'listar')).toContain('🔴');

      status = 200;
      await monitorService.checkTargets();
      expect(await discord.run(channelId, 'monitor', 'listar')).toContain('🟢');

      await waitFor(() => discord.messagesIn(channelId).length === 2);
      expect(
        discord.messagesIn(channelId).map(({ embeds }) => embeds[0].title),
      ).toEqual(['site está fora do ar', 'site voltou ao ar']);
    } finally {
      site.close();
      await discord.run(channelId, 'monitor', 'remover', { nome: 'site' });
    }
  });

  it('agrupa erros idênticos e publica o total ao fim da janela', async () => {
    const { path, token } = await createWebhook('loja');
    const error = { title: 'Banco fora do ar', level: 'error' };

    for (let i = 0; i < 5; i++) {
      await post(path, token, error).expect(202);
    }
    await post(path, token, { ...error, title: 'Outro erro' }).expect(202);

    await closeRepeatWindows();
    await waitFor(() => discord.messagesIn(channelId).length === 3);
    expect(
      discord
        .messagesIn(channelId)
        .map(({ embeds: [{ title, description }] }) => [title, description]),
    ).toEqual([
      ['Banco fora do ar', undefined],
      ['Outro erro', undefined],
      ['Banco fora do ar', 'Ocorreu mais 4 vezes em 5 minutos.'],
    ]);

    // Encerrada a janela, uma nova ocorrência volta a ser avisada na hora
    await post(path, token, error).expect(202);
    await waitFor(() => discord.messagesIn(channelId).length === 4);
    await closeRepeatWindows();
  });

  it('publica todas as notificações iguais que não são problemas', async () => {
    const { path, token } = await createWebhook('loja');

    await post(path, token, { title: 'Novo pedido' }).expect(202);
    await post(path, token, { title: 'Novo pedido' }).expect(202);

    await waitFor(() => discord.messagesIn(channelId).length === 2);
  });

  it('menciona o cargo do canal só nos erros', async () => {
    const { path, token } = await createWebhook('loja');
    await discord.run(channelId, 'canal', 'mencionar', {
      cargo: { id: 'plantao' },
    });

    await post(path, token, { title: 'Novo pedido' }).expect(202);
    await waitFor(() => discord.messagesIn(channelId).length === 1);
    await post(path, token, { title: 'Falhou', level: 'error' }).expect(202);
    await waitFor(() => discord.messagesIn(channelId).length === 2);

    const [info, error] = discord.messagesIn(channelId);
    expect(info.allowedMentions.roles).toEqual([]);
    expect(error.content).toBe('<@&plantao> 🚨 loja');
    expect(error.allowedMentions.roles).toEqual(['plantao']);
    await closeRepeatWindows();
  });

  it('não aceita o @everyone como cargo a mencionar', async () => {
    const reply = await discord.run(channelId, 'canal', 'mencionar', {
      cargo: { id: 'servidor' },
    });

    expect(reply).toContain('Escolha um cargo');
  });

  it('avisa quando a rotina para de dar sinal e quando volta', async () => {
    const heartbeatService = app.get(HeartbeatService, { strict: false });
    const heartbeats = app.get<Repository<Heartbeat>>(
      getRepositoryToken(Heartbeat),
      { strict: false },
    );
    const reply = await discord.run(channelId, 'heartbeat', 'criar', {
      nome: 'backup',
      intervalo: '26h',
    });
    const id = /\/heartbeats\/([\w-]+)/.exec(reply)![1];
    const hoursAgo = (hours: number) =>
      new Date(Date.now() - hours * 60 * 60 * 1000);

    await heartbeats.update(id, { lastSignalAt: hoursAgo(25) });
    await heartbeatService.checkHeartbeats();
    await heartbeats.update(id, { lastSignalAt: hoursAgo(27) });
    await heartbeatService.checkHeartbeats();
    await heartbeatService.checkHeartbeats();

    await request(app.getHttpServer()).post(`/heartbeats/${id}`).expect(204);
    await heartbeatService.checkHeartbeats();

    await waitFor(() => discord.messagesIn(channelId).length === 2);
    expect(
      discord.messagesIn(channelId).map(({ embeds }) => embeds[0].title),
    ).toEqual(['backup parou de dar sinal', 'backup voltou a dar sinal']);
    await request(app.getHttpServer())
      .post(`/heartbeats/${randomUUID()}`)
      .expect(404);
  });

  it('resume o dia só nos canais que pediram e recomeça a contagem', async () => {
    const summaryService = app.get(SummaryService, { strict: false });
    const { path, token } = await createWebhook('loja');
    await post(path, token, { title: 'Novo pedido' }).expect(202);
    await post(path, token, { title: 'Falhou', level: 'error' }).expect(202);
    const silentChannelId = channelId;
    channelId = randomUUID();
    const blog = await createWebhook('blog');
    await post(blog.path, blog.token).expect(202);
    await post(blog.path, blog.token, { level: 'error', title: 'x' });
    await discord.run(channelId, 'canal', 'resumo', { ativo: true });
    await closeRepeatWindows();

    await summaryService.sendDailySummaries();
    await summaryService.sendDailySummaries();

    const summaries = (id: string) =>
      discord
        .messagesIn(id)
        .filter(({ content }) => content.includes('Resumo diário'))
        .map(({ embeds }) => embeds[0].description);
    await waitFor(() => summaries(channelId).length === 2);
    expect(summaries(channelId)).toEqual([
      '**Webhooks**\n• blog: 2 eventos (1 com erro)',
      '**Webhooks**\n• blog: 0 eventos',
    ]);
    expect(summaries(silentChannelId)).toEqual([]);
  });

  /** Adianta o fim das janelas de agrupamento abertas. */
  async function closeRepeatWindows() {
    await waitFor(async () => (await queue.getWaitingCount()) === 0);
    for (const job of await queue.getDelayed()) {
      await job.promote();
    }
    await waitFor(
      async () => (await queue.getJobCountByTypes('waiting', 'active')) === 0,
    );
  }
});

async function waitFor(condition: () => boolean | Promise<boolean>) {
  const deadline = Date.now() + 4000;
  while (!(await condition())) {
    if (Date.now() > deadline) {
      throw new Error('A condição esperada não aconteceu a tempo');
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
