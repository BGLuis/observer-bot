import { Test, TestingModule } from '@nestjs/testing';
import { DiscordProvider } from './discord.provider';
import { Client } from 'discord.js';

describe('DiscordProvider', () => {
  let provider: DiscordProvider;
  let clientMock: any;

  beforeEach(async () => {
    clientMock = {
      channels: {
        fetch: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscordProvider,
        {
          provide: Client,
          useValue: clientMock,
        },
      ],
    }).compile();

    provider = module.get<DiscordProvider>(DiscordProvider);
  });

  it('deve retornar falso e nao enviar se o canal for invalido', async () => {
    clientMock.channels.fetch.mockResolvedValue(null);
    const result = await provider.sendMessage('123', {});
    expect(result).toBe(false);
  });

  it('deve enviar a mensagem e retornar verdadeiro se encontrar o canal de texto', async () => {
    const channelMock = {
      isTextBased: () => true,
      send: jest.fn().mockResolvedValue(true),
    };
    clientMock.channels.fetch.mockResolvedValue(channelMock);

    const result = await provider.sendMessage('123', { content: 'hello' });

    expect(channelMock.send).toHaveBeenCalled();
    expect(result).toBe(true);
  });
});
