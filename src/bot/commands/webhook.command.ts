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
import { WebhookRouteService } from '../../webhook/webhook-route.service';
import { MoveDto, moveToChannel } from './move';
import { NameDto } from './name.dto';

const WebhookCommandGroup = createCommandGroupDecorator({
  name: 'webhook',
  description: 'Gerencia os webhooks que enviam notificações para este canal',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
  contexts: [InteractionContextType.Guild],
});

const GITHUB = 'github';

// Não estende NameDto: o necord registraria a opção herdada por último, e o
// Discord recusa uma opção obrigatória depois de uma opcional.
export class CreateWebhookDto {
  @StringOption({
    name: 'nome',
    description: 'Nome de identificação, único neste canal',
    required: true,
    max_length: 100,
  })
  readonly name: string;

  @StringOption({
    name: 'origem',
    description: 'Quem envia: escolha GitHub para receber os eventos dele',
    required: false,
    choices: [{ name: 'GitHub', value: GITHUB }],
  })
  readonly source: string | null;
}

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
    @Options() { name, source }: CreateWebhookDto,
  ) {
    const isGithub = source === GITHUB;
    const created = await this.webhookRouteService.create(
      interaction.channelId,
      name,
      isGithub,
    );

    return interaction.reply({
      content: created
        ? [
            `✅ Webhook **${name}** criado para este canal.`,
            ...(isGithub
              ? [
                  'No repositório, abra **Settings > Webhooks > Add webhook** e preencha:',
                  `Payload URL: \`${this.publicUrl}/webhooks/${created.routeId}\``,
                  'Content type: `application/json`',
                  `Secret: \`${created.token}\``,
                  'Em **Let me select individual events**, marque Pushes, Pull requests, Issues, Workflow runs e Releases. Guarde o secret agora: ele não será exibido de novo.',
                ]
              : [
                  `URL: \`${this.publicUrl}/webhooks/${created.routeId}\``,
                  `Token: \`${created.token}\``,
                  'Envie o token no cabeçalho `Authorization: Bearer <token>`. Guarde-o agora: ele não será exibido de novo.',
                ]),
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
