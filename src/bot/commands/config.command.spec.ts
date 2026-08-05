import { Test, TestingModule } from '@nestjs/testing';
import { ConfigCommand } from './config.command';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OutboundDestination } from '../../database/entities/outbound-destination.entity';

describe('ConfigCommand', () => {
  let command: ConfigCommand;
  let repoMock: any;

  beforeEach(async () => {
    repoMock = {
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConfigCommand,
        {
          provide: getRepositoryToken(OutboundDestination),
          useValue: repoMock,
        },
      ],
    }).compile();

    command = module.get<ConfigCommand>(ConfigCommand);
  });

  it('deve avisar se o comando for disparado fora de um canal valido', async () => {
    const interactionMock = {
      reply: jest.fn(),
    };
    
    await command.onConfig([interactionMock] as any);

    expect(interactionMock.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.stringContaining('Use este comando dentro de um canal') })
    );
  });

  it('deve salvar no banco e responder com sucesso se houver um channelId', async () => {
    const interactionMock = {
      channelId: 'ch-123',
      reply: jest.fn(),
    };
    
    await command.onConfig([interactionMock] as any);

    expect(repoMock.create).toHaveBeenCalled();
    expect(repoMock.save).toHaveBeenCalled();
    expect(interactionMock.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.stringContaining('foi registrado') })
    );
  });
});
