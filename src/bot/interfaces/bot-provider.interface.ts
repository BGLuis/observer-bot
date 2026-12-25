import type { NotificationMessage } from '../../notification/notification-message';

export interface IBotProvider {
  /**
   * Envia uma mensagem padronizada para o destino
   * @param destinationId ID do canal/chat de destino
   * @returns ID da mensagem publicada, ou `null` se o envio falhar
   */
  sendMessage(
    destinationId: string,
    message: NotificationMessage,
  ): Promise<string | null>;

  /**
   * Substitui o conteúdo de uma mensagem, ou publica outra se ela foi apagada
   * @returns ID da mensagem que ficou no canal, ou `null` se falhar
   */
  editMessage(
    destinationId: string,
    messageId: string,
    message: NotificationMessage,
  ): Promise<string | null>;

  deleteMessage(destinationId: string, messageId: string): Promise<void>;
}
