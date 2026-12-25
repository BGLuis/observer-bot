import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import {
  Context,
  createCommandGroupDecorator,
  Options,
  StringOption,
  Subcommand,
} from 'necord';
import type { SlashCommandContext } from 'necord';
import { parseDuration } from '../../heartbeat/duration';
import { HeartbeatService } from '../../heartbeat/heartbeat.service';
import { relativeTime } from '../../notification/notification-message';
import { MoveDto, moveToChannel } from './move';
import { NameDto } from './name.dto';

const HeartbeatCommandGroup = createCommandGroupDecorator({
  name: 'heartbeat',
  description: 'Avisa neste canal quando uma rotina para de dar sinal',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  contexts: [InteractionContextType.Guild],
});

export class CreateHeartbeatDto extends NameDto {
  @StringOption({
    name: 'intervalo',
    description: 'Tempo máximo entre sinais, com folga: 30m, 26h ou 8d',
    required: true,
    max_length: 10,
  })
  readonly interval: string;
}

@Injectable()
@HeartbeatCommandGroup()
export class HeartbeatCommand {
  private readonly publicUrl: string;

  constructor(
    private readonly heartbeatService: HeartbeatService,
    configService: ConfigService,
  ) {
    this.publicUrl = configService
      .getOrThrow<string>('PUBLIC_URL')
      .replace(/\/+$/, '');
  }

  @Subcommand({
    name: 'criar',
    description: 'Cria uma URL que sua rotina chama ao terminar',
  })
  async onCreate(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name, interval }: CreateHeartbeatDto,
  ) {
    const minutes = parseDuration(interval);
    if (!minutes) {
      return interaction.reply({
        content:
          'Intervalo inválido. Use minutos, horas ou dias, até um ano: `30m`, `26h`, `8d`.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const id = await this.heartbeatService.create(
      interaction.channelId,
      name,
      minutes,
    );

    return interaction.reply({
      content: id
        ? [
            `✅ Heartbeat **${name}** criado. Chame ao final da rotina:`,
            `\`curl -fsS --retry 3 -X POST ${this.publicUrl}/heartbeats/${id}\``,
            'Quem tiver essa URL pode dar o sinal: guarde-a como uma senha.',
          ].join('\n')
        : `Já existe um heartbeat chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'listar',
    description: 'Lista os heartbeats deste canal e o último sinal',
  })
  async onList(@Context() [interaction]: SlashCommandContext) {
    const heartbeats = await this.heartbeatService.listByChannel(
      interaction.channelId,
    );

    return interaction.reply({
      content:
        heartbeats
          .map(
            ({ name, isLate, lastSignalAt }) =>
              `${isLate ? '🔴' : '🟢'} **${name}**: ${relativeTime(lastSignalAt)}`,
          )
          .join('\n')
          .slice(0, 2000) || 'Nenhum heartbeat neste canal.',
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'mover',
    description: 'Move um heartbeat para outro canal, com a mesma URL',
  })
  onMove(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: MoveDto,
  ) {
    return moveToChannel(
      interaction,
      options,
      this.heartbeatService,
      'heartbeat',
      'A URL continua a mesma.',
    );
  }

  @Subcommand({
    name: 'remover',
    description: 'Remove um heartbeat deste canal',
  })
  async onRemove(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name }: NameDto,
  ) {
    const removed = await this.heartbeatService.remove(
      interaction.channelId,
      name,
    );

    return interaction.reply({
      content: removed
        ? `🗑️ Heartbeat **${name}** removido.`
        : `Nenhum heartbeat chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
