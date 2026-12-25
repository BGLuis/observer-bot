import { Injectable, Logger } from '@nestjs/common';
import {
  Client,
  DiscordAPIError,
  MessageFlags,
  RESTJSONErrorCodes,
} from 'discord.js';
import type { SendableChannels } from 'discord.js';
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
    message: NotificationMessage,
  ): Promise<string | null> {
    try {
      const channel = await this.fetchChannel(destinationId);
      if (!channel) {
        return null;
      }

      const { id } = await channel.send({
        ...toDiscordMessage(message),
        flags: message.silent ? MessageFlags.SuppressNotifications : undefined,
      });

      this.logger.log(
        `Mensagem enviada com sucesso para o canal ${destinationId}`,
      );
      return id;
    } catch (error) {
      this.logger.error(
        `Falha ao enviar mensagem para ${destinationId}`,
        error,
      );
      return null;
    }
  }

  async editMessage(
    destinationId: string,
    messageId: string,
    message: NotificationMessage,
  ): Promise<string | null> {
    try {
      const channel = await this.fetchChannel(destinationId);
      if (!channel) {
        return null;
      }

      await channel.messages.edit(messageId, toDiscordMessage(message));
      return messageId;
    } catch (error) {
      if (
        error instanceof DiscordAPIError &&
        error.code === RESTJSONErrorCodes.UnknownMessage
      ) {
        return this.sendMessage(destinationId, message);
      }
      this.logger.error(
        `Falha ao atualizar mensagem em ${destinationId}`,
        error,
      );
      return null;
    }
  }

  async deleteMessage(destinationId: string, messageId: string): Promise<void> {
    try {
      const channel = await this.fetchChannel(destinationId);
      await channel?.messages.delete(messageId);
    } catch (error) {
      this.logger.warn(`Falha ao apagar mensagem em ${destinationId}`, error);
    }
  }

  private async fetchChannel(
    destinationId: string,
  ): Promise<SendableChannels | null> {
    const channel = await this.client.channels.fetch(destinationId);
    if (channel?.isSendable()) {
      return channel;
    }
    this.logger.error(
      `Canal de texto inválido ou não encontrado: ${destinationId}`,
    );
    return null;
  }
}

function toDiscordMessage({
  content,
  embeds,
  components,
  mentionRoleId,
}: NotificationMessage) {
  return {
    content: mentionRoleId ? `<@&${mentionRoleId}> ${content}` : content,
    embeds,
    // Vazio, e não ausente: assim uma atualização remove os botões anteriores.
    components: components ?? [],
    // O conteúdo vem de fora: sem isso, um webhook poderia mencionar @everyone ou outro cargo.
    allowedMentions: {
      parse: [],
      roles: mentionRoleId ? [mentionRoleId] : [],
    },
  };
}
