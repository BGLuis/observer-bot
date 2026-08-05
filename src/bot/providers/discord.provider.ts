import { Injectable, Logger } from '@nestjs/common';
import { Client, TextChannel } from 'discord.js';
import { IBotProvider } from '../interfaces/bot-provider.interface';

@Injectable()
export class DiscordProvider implements IBotProvider {
  private readonly logger = new Logger(DiscordProvider.name);

  // O pacote Necord automaticamente disponibiliza a instância do Client via Injeção de Dependência.
  // Não precisamos instanciar um new Client()!
  constructor(private readonly client: Client) {}

  async connect(): Promise<void> {
    // Não precisamos mais fazer o login manualmente (client.login). 
    // O NecordModule já gerencia a inicialização, conexão e reconexão do bot!
    this.logger.debug('A conexão do Discord agora é totalmente gerenciada pelo Necord.');
  }

  // Essa função continua existindo para ser chamada pelo nosso Queue Worker 
  // quando ele quiser "empurrar" um alerta de monitoramento ou webhook.
  async sendMessage(destinationId: string, payload: any): Promise<boolean> {
    try {
      const channel = await this.client.channels.fetch(destinationId);
      
      if (!channel || !channel.isTextBased()) {
        this.logger.error(`Canal de texto inválido ou não encontrado: ${destinationId}`);
        return false;
      }

      await (channel as TextChannel).send({
        content: payload.content || 'Novo Alerta!',
        embeds: payload.embeds || [],
      });
      
      this.logger.log(`Mensagem enviada com sucesso para o canal ${destinationId}`);
      return true;
    } catch (error) {
      this.logger.error(`Falha ao enviar mensagem para ${destinationId}`, error);
      return false;
    }
  }
}
