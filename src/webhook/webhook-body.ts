import { NOTIFICATION_LEVELS } from '../notification/notification-message';

export const BODY_EXAMPLE = {
  title: 'Novo pedido',
  message: 'Pedido #123 confirmado',
  level: 'success',
  url: 'https://loja.exemplo.com/pedidos/123',
  fields: [
    { name: 'Cliente', value: 'Maria' },
    { name: 'Total', value: 'R$ 150,00' },
  ],
  timestamp: '2026-12-25T10:30:00Z',
  image: 'https://loja.exemplo.com/produto.png',
  buttons: [
    { label: 'Ver pedido', url: 'https://loja.exemplo.com/pedidos/123' },
  ],
};

/** Fora do exemplo porque mudam como a mensagem é publicada, não o que ela mostra. */
export const DELIVERY_OPTIONS = {
  silent: 'true publica sem som',
  groupKey:
    'Texto que identifica o problema: avisos e erros com a mesma chave são agrupados mesmo com conteúdo diferente',
  updateKey:
    'Texto que identifica a mensagem: um novo envio com a mesma chave, em até 7 dias, atualiza a anterior',
};

export const BODY_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    message: { type: 'string' },
    level: { type: 'string', enum: NOTIFICATION_LEVELS, default: 'info' },
    url: { type: 'string' },
    fields: {
      type: 'array',
      maxItems: 25,
      items: {
        type: 'object',
        required: ['name', 'value'],
        properties: {
          name: { type: 'string' },
          value: { type: 'string' },
          inline: { type: 'boolean', default: true },
        },
      },
    },
    timestamp: { type: 'string', format: 'date-time' },
    image: { type: 'string' },
    buttons: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'object',
        required: ['label', 'url'],
        properties: { label: { type: 'string' }, url: { type: 'string' } },
      },
    },
    silent: { type: 'boolean', description: DELIVERY_OPTIONS.silent },
    groupKey: { type: 'string', description: DELIVERY_OPTIONS.groupKey },
    updateKey: { type: 'string', description: DELIVERY_OPTIONS.updateKey },
  },
  example: BODY_EXAMPLE,
  additionalProperties: true,
};
