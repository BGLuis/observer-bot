import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DiscordProvider } from '../bot/providers/discord.provider';

@Processor('notifications_queue')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly discordProvider: DiscordProvider) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`Processando Job ID ${job.id} (Tipo: ${job.name})...`);
    
    const { platform, destinationId, message } = job.data;

    if (platform === 'DISCORD') {
      // Chama a Interface (Provider) do Discord para enviar a mensagem
      const success = await this.discordProvider.sendMessage(destinationId, message);
      
      if (!success) {
        // Se der erro, lançamos uma exception para que o BullMQ tente novamente mais tarde (Retry)
        throw new Error('Falha ao enviar mensagem para o Discord'); 
      }
    } else {
      this.logger.warn(`Plataforma ${platform} ainda não implementada ou não suportada.`);
    }

    return true; // Sucesso
  }
}
