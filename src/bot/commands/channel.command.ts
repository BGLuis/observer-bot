import { Injectable } from '@nestjs/common';
import {
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import type { Role } from 'discord.js';
import {
  BooleanOption,
  Context,
  createCommandGroupDecorator,
  Options,
  RoleOption,
  Subcommand,
} from 'necord';
import type { SlashCommandContext } from 'necord';
import { DestinationService } from '../../notification/destination.service';

const ChannelCommandGroup = createCommandGroupDecorator({
  name: 'canal',
  description: 'Configura como este canal recebe as notificações',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  contexts: [InteractionContextType.Guild],
});

export class MentionDto {
  @RoleOption({
    name: 'cargo',
    description: 'Cargo a mencionar; deixe vazio para parar de mencionar',
    required: false,
  })
  readonly role: Role | null;
}

export class SummaryDto {
  @BooleanOption({
    name: 'ativo',
    description: 'Se o canal deve receber o resumo',
    required: true,
  })
  readonly enabled: boolean;
}

@Injectable()
@ChannelCommandGroup()
export class ChannelCommand {
  constructor(private readonly destinationService: DestinationService) {}

  @Subcommand({
    name: 'mencionar',
    description: 'Menciona um cargo nas notificações de erro deste canal',
  })
  async onMention(
    @Context() [interaction]: SlashCommandContext,
    @Options() { role }: MentionDto,
  ) {
    // O cargo @everyone tem o mesmo ID do servidor
    if (role && role.id === interaction.guildId) {
      return interaction.reply({
        content: 'Escolha um cargo específico, não o @everyone.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await this.destinationService.configureDiscordChannel(
      interaction.channelId,
      { mentionRoleId: role?.id ?? null },
    );

    return interaction.reply({
      content: role
        ? `✅ As notificações de erro vão mencionar <@&${role.id}>. Se ninguém for avisado, permita que o cargo seja mencionado nas configurações dele.`
        : '✅ As notificações de erro não vão mencionar nenhum cargo.',
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'resumo',
    description: 'Liga ou desliga o resumo diário das 9h neste canal',
  })
  async onSummary(
    @Context() [interaction]: SlashCommandContext,
    @Options() { enabled }: SummaryDto,
  ) {
    await this.destinationService.configureDiscordChannel(
      interaction.channelId,
      { dailySummary: enabled },
    );

    return interaction.reply({
      content: enabled
        ? '✅ Este canal vai receber o resumo todo dia às 9h.'
        : '✅ Este canal não vai mais receber o resumo diário.',
      flags: MessageFlags.Ephemeral,
    });
  }
}
