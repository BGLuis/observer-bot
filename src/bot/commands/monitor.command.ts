import { Injectable } from '@nestjs/common';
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
import { MonitorStatus } from '../../database/entities/monitor-target.entity';
import { parseMonitorType } from '../../monitor/monitor-check';
import { MonitorService } from '../../monitor/monitor.service';
import { MoveDto, moveToChannel } from './move';
import { NameDto } from './name.dto';

const MonitorCommandGroup = createCommandGroupDecorator({
  name: 'monitor',
  description: 'Gerencia os serviços monitorados que alertam neste canal',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  contexts: [InteractionContextType.Guild],
});

export class CreateMonitorDto extends NameDto {
  @StringOption({
    name: 'endereco',
    description: 'https://site.com ou tcp://host:porta',
    required: true,
    max_length: 255,
  })
  readonly address: string;
}

@Injectable()
@MonitorCommandGroup()
export class MonitorCommand {
  constructor(private readonly monitorService: MonitorService) {}

  @Subcommand({
    name: 'adicionar',
    description: 'Avisa neste canal quando o serviço cair ou voltar',
  })
  async onCreate(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name, address }: CreateMonitorDto,
  ) {
    const type = parseMonitorType(address);
    if (!type) {
      return interaction.reply({
        content:
          'Endereço inválido. Use `https://site.com` ou `tcp://host:porta`.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const created = await this.monitorService.create(interaction.channelId, {
      name,
      address,
      type,
    });

    return interaction.reply({
      content: created
        ? `✅ Monitorando **${name}** a cada minuto.`
        : `Já existe um monitor chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'listar',
    description: 'Lista os monitores deste canal e o status atual',
  })
  async onList(@Context() [interaction]: SlashCommandContext) {
    const monitors = await this.monitorService.listByChannel(
      interaction.channelId,
    );

    return interaction.reply({
      content:
        monitors
          .map(
            ({ name, address, currentStatus }) =>
              `${currentStatus === MonitorStatus.UP ? '🟢' : '🔴'} **${name}** (\`${address}\`)`,
          )
          .join('\n')
          .slice(0, 2000) || 'Nenhum monitor neste canal.',
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'mover',
    description: 'Move um monitor para outro canal, com o status atual',
  })
  onMove(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: MoveDto,
  ) {
    return moveToChannel(
      interaction,
      options,
      this.monitorService,
      'monitor',
      'O status atual foi mantido.',
    );
  }

  @Subcommand({
    name: 'remover',
    description: 'Remove um monitor deste canal',
  })
  async onRemove(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name }: NameDto,
  ) {
    const removed = await this.monitorService.remove(
      interaction.channelId,
      name,
    );

    return interaction.reply({
      content: removed
        ? `🗑️ Monitor **${name}** removido.`
        : `Nenhum monitor chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
