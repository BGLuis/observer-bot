import { Logger } from '@nestjs/common';
import { Client } from 'discord.js';
import { DiscordProvider } from './discord.provider';

describe('DiscordProvider', () => {
  const fetch = jest.fn();
  const send = jest.fn();
  const provider = new DiscordProvider({
    channels: { fetch },
  } as unknown as Client);
  const message = {
    level: 'info' as const,
    content: '@everyone oi',
    embeds: [],
  };

  beforeEach(() => {
    jest.resetAllMocks();
    Logger.overrideLogger(false);
    fetch.mockResolvedValue({ isSendable: () => true, send });
  });

  it('envia a mensagem sem permitir que o conteúdo mencione alguém', async () => {
    expect(await provider.sendMessage('123', message)).toBe(true);
    expect(send).toHaveBeenCalledWith({
      content: '@everyone oi',
      embeds: [],
      allowedMentions: { parse: [], roles: [] },
    });
  });

  it('retorna false se o canal não existe ou não aceita mensagens', async () => {
    fetch.mockResolvedValueOnce(null);
    expect(await provider.sendMessage('123', message)).toBe(false);

    fetch.mockResolvedValueOnce({ isSendable: () => false });
    expect(await provider.sendMessage('123', message)).toBe(false);
  });

  it('retorna false se o Discord recusa a mensagem', async () => {
    send.mockRejectedValue(new Error('Missing Permissions'));
    expect(await provider.sendMessage('123', message)).toBe(false);
  });
});
