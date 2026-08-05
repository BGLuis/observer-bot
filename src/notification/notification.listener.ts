import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class NotificationListener {
  private readonly logger = new Logger(NotificationListener.name);

  constructor(
    @InjectQueue('notifications_queue') private notificationsQueue: Queue,
  ) {}

  @OnEvent('webhook.received')
  async handleWebhookReceived(event: { routeId: string; payload: any }) {
    this.logger.log(`Evento recebido! Rota: ${event.routeId}`);
    
    // TODO: Consultar o banco de dados (Tabela AlertRouting/OutboundDestination) 
    // para saber para qual plataforma e ID enviar. 
    // Por enquanto, enviamos um Job genérico para o Redis (Mock)
    
    await this.notificationsQueue.add('send_alert', {
      platform: 'DISCORD',
      destinationId: 'ID_DO_SEU_CANAL_AQUI', // Substitua depois ao testar
      message: {
        content: '🔔 Novo Webhook Recebido no Observer Bot!',
        embeds: [{
          title: `Payload da Rota: ${event.routeId}`,
          description: `\`\`\`json\n${JSON.stringify(event.payload, null, 2).substring(0, 3900)}\n\`\`\``,
          color: 0x00ff00 // Verde
        }]
      }
    });

    this.logger.log(`Job de notificação adicionado na Fila com sucesso!`);
  }
}
