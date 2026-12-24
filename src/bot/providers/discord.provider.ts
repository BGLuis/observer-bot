import { Injectable, Logger } from '@nestjs/common';
import { Client } from 'discord.js';
import type { NotificationMessage } from '../../notification/notification-message';
import { IBotProvider } from '../interfaces/bot-provider.interface';

@Injectable()
export class DiscordProvider implements IBotProvider {
  private readonly logger = new Logger(DiscordProvider.name);

  // O pacote Necord automaticamente disponibiliza a instância do Client via Injeção de Dependência.
  // Não precisamos instanciar um new Client()!
  constructor(private readonly client: Client) {}

  async sendMessage(
    destinationId: string,
    { content, embeds, mentionRoleId }: NotificationMessage,
  ): Promise<boolean> {
    try {
      const channel = await this.client.channels.fetch(destinationId);

      if (!channel?.isSendable()) {
        this.logger.error(
          `Canal de texto inválido ou não encontrado: ${destinationId}`,
        );
        return false;
      }

      await channel.send({
        content: mentionRoleId ? `<@&${mentionRoleId}> ${content}` : content,
        embeds,
        // O conteúdo vem de fora: sem isso, um webhook poderia mencionar @everyone ou outro cargo.
        allowedMentions: {
          parse: [],
          roles: mentionRoleId ? [mentionRoleId] : [],
        },
      });

      this.logger.log(
        `Mensagem enviada com sucesso para o canal ${destinationId}`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Falha ao enviar mensagem para ${destinationId}`,
        error,
      );
      return false;
    }
  }
}
