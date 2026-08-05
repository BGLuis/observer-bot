export interface IBotProvider {
  /**
   * Inicializa a conexão com o provedor do bot
   */
  connect(): Promise<void>;

  /**
   * Envia uma mensagem padronizada para o destino
   * @param destinationId ID do canal/chat de destino
   * @param payload Objeto contendo titulo, descricao e status
   */
  sendMessage(destinationId: string, payload: any): Promise<boolean>;
}
