import { Logger } from '@nestjs/common';
import { Client, DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';
import { DiscordProvider } from './discord.provider';

describe('DiscordProvider', () => {
  const fetch = jest.fn();
  const send = jest.fn();
  const edit = jest.fn();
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
    fetch.mockResolvedValue({
      isSendable: () => true,
      send,
      messages: { edit },
    });
    send.mockResolvedValue({ id: 'msg-1' });
  });

  it('envia a mensagem sem permitir que o conteúdo mencione alguém', async () => {
    expect(await provider.sendMessage('123', message)).toBe('msg-1');
    expect(send).toHaveBeenCalledWith({
      content: '@everyone oi',
      embeds: [],
      components: [],
      allowedMentions: { parse: [], roles: [] },
    });
  });

  it('retorna null se o canal não existe ou não aceita mensagens', async () => {
    fetch.mockResolvedValueOnce(null);
    expect(await provider.sendMessage('123', message)).toBeNull();

    fetch.mockResolvedValueOnce({ isSendable: () => false });
    expect(await provider.sendMessage('123', message)).toBeNull();
  });

  it('retorna null se o Discord recusa a mensagem', async () => {
    send.mockRejectedValue(new Error('Missing Permissions'));
    expect(await provider.sendMessage('123', message)).toBeNull();
  });

  it('publica outra mensagem se a que seria atualizada foi apagada', async () => {
    edit.mockRejectedValue(
      new DiscordAPIError(
        { code: RESTJSONErrorCodes.UnknownMessage, message: 'Unknown Message' },
        RESTJSONErrorCodes.UnknownMessage,
        404,
        'PATCH',
        '',
        {},
      ),
    );

    expect(await provider.editMessage('123', 'apagada', message)).toBe('msg-1');
  });

  it('retorna null se a atualização falha por outro motivo, sem duplicar', async () => {
    edit.mockRejectedValue(new Error('Discord fora do ar'));

    expect(await provider.editMessage('123', 'msg-0', message)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
