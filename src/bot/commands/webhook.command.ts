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
  Subcommand,
} from 'necord';
import type { SlashCommandContext } from 'necord';
import { WebhookRouteService } from '../../webhook/webhook-route.service';
import { MoveDto, moveToChannel } from './move';
import { NameDto } from './name.dto';

const WebhookCommandGroup = createCommandGroupDecorator({
  name: 'webhook',
  description: 'Gerencia os webhooks que enviam notificações para este canal',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  contexts: [InteractionContextType.Guild],
});

@Injectable()
@WebhookCommandGroup()
export class WebhookCommand {
  private readonly publicUrl: string;

  constructor(
    private readonly webhookRouteService: WebhookRouteService,
    configService: ConfigService,
  ) {
    this.publicUrl = configService
      .getOrThrow<string>('PUBLIC_URL')
      .replace(/\/+$/, '');
  }

  @Subcommand({
    name: 'criar',
    description: 'Cria um webhook que envia notificações para este canal',
  })
  async onCreate(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name }: NameDto,
  ) {
    const created = await this.webhookRouteService.create(
      interaction.channelId,
      name,
    );

    return interaction.reply({
      content: created
        ? [
            `✅ Webhook **${name}** criado para este canal.`,
            `URL: \`${this.publicUrl}/webhooks/${created.routeId}\``,
            `Token: \`${created.token}\``,
            'Envie o token no cabeçalho `Authorization: Bearer <token>`. Guarde-o agora: ele não será exibido de novo.',
          ].join('\n')
        : `Já existe um webhook chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'listar',
    description: 'Lista os webhooks deste canal',
  })
  async onList(@Context() [interaction]: SlashCommandContext) {
    const routes = await this.webhookRouteService.listByChannel(
      interaction.channelId,
    );

    return interaction.reply({
      content:
        routes
          .map(({ id, name }) => `• **${name}** (\`${id}\`)`)
          .join('\n')
          .slice(0, 2000) || 'Nenhum webhook neste canal.',
      flags: MessageFlags.Ephemeral,
    });
  }

  @Subcommand({
    name: 'mover',
    description: 'Move um webhook para outro canal, com a mesma URL e token',
  })
  onMove(
    @Context() [interaction]: SlashCommandContext,
    @Options() options: MoveDto,
  ) {
    return moveToChannel(
      interaction,
      options,
      this.webhookRouteService,
      'webhook',
      'A URL e o token continuam os mesmos.',
    );
  }

  @Subcommand({
    name: 'remover',
    description: 'Remove um webhook deste canal',
  })
  async onRemove(
    @Context() [interaction]: SlashCommandContext,
    @Options() { name }: NameDto,
  ) {
    const removed = await this.webhookRouteService.remove(
      interaction.channelId,
      name,
    );

    return interaction.reply({
      content: removed
        ? `🗑️ Webhook **${name}** removido.`
        : `Nenhum webhook chamado **${name}** neste canal.`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
