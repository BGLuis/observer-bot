import type { NotificationMessage } from '../../notification/notification-message';

export interface IBotProvider {
  /**
   * Envia uma mensagem padronizada para o destino
   * @param destinationId ID do canal/chat de destino
   */
  sendMessage(
    destinationId: string,
    message: NotificationMessage,
  ): Promise<boolean>;
}
