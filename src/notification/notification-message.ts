import { ButtonStyle, ComponentType } from 'discord.js';
import type {
  APIActionRowComponent,
  APIButtonComponentWithURL,
  APIEmbed,
  APIEmbedField,
} from 'discord.js';

export interface NotificationMessage {
  level: NotificationLevel;
  content: string;
  embeds: APIEmbed[];
  components?: APIActionRowComponent<APIButtonComponentWithURL>[];
  mentionRoleId?: string;
  silent?: boolean;
  /** Avisos e erros com a mesma chave são agrupados mesmo com conteúdo diferente. */
  groupKey?: string;
  /** Um novo envio com a mesma chave atualiza a mensagem já publicada. */
  updateKey?: string;
}

const LEVELS = {
  info: { icon: '🔔', color: 0x3498db },
  success: { icon: '✅', color: 0x2ecc71 },
  warning: { icon: '⚠️', color: 0xf1c40f },
  error: { icon: '🚨', color: 0xe74c3c },
};

export type NotificationLevel = keyof typeof LEVELS;
export const NOTIFICATION_LEVELS = Object.keys(LEVELS);

const MAX_TITLE_LENGTH = 256;
const MAX_DESCRIPTION_LENGTH = 4096;
const MAX_RAW_JSON_LENGTH = 3900;
const MAX_EMBED_LENGTH = 6000;
const MAX_FIELDS = 25;
const MAX_FIELD_NAME_LENGTH = 256;
const MAX_FIELD_VALUE_LENGTH = 1024;
const MAX_BUTTONS = 5;
const MAX_BUTTON_LABEL_LENGTH = 80;
const MAX_BUTTON_URL_LENGTH = 512;
const MAX_URL_LENGTH = 2048;

/**
 * Monta a mensagem do Discord. Payloads com `title` ou `message` seguem o
 * formato do hub; qualquer outro JSON é exibido como veio, para que serviços
 * que não conhecem o formato também funcionem.
 */
export function buildNotificationMessage(
  source: string,
  payload: object,
): NotificationMessage {
  const fields = payload as Record<string, unknown>;
  const title = nonEmptyString(fields.title)?.slice(0, MAX_TITLE_LENGTH);
  const message = nonEmptyString(fields.message)?.slice(
    0,
    MAX_DESCRIPTION_LENGTH,
  );
  const level = toLevel(fields.level);
  const { icon, color } = LEVELS[level];
  const content = `${icon} ${source}`;

  if (!title && !message) {
    return {
      level,
      content,
      embeds: [{ description: toJsonBlock(payload), color }],
    };
  }

  return {
    level,
    content,
    embeds: [
      {
        title,
        description: message,
        url: toHttpUrl(fields.url),
        color,
        fields: toFields(
          fields.fields,
          MAX_EMBED_LENGTH - (title?.length ?? 0) - (message?.length ?? 0),
        ),
        timestamp: toTimestamp(fields.timestamp),
        image: toImage(fields.image),
      },
    ],
    components: toButtonRows(fields.buttons),
    silent: fields.silent === true,
    groupKey: toKey(source, fields.groupKey),
    updateKey: toKey(source, fields.updateKey),
  };
}

/** Data que cada pessoa vê no próprio fuso, como "há 3 horas". */
export function relativeTime(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function toLevel(value: unknown): NotificationLevel {
  return typeof value === 'string' && Object.hasOwn(LEVELS, value)
    ? (value as NotificationLevel)
    : 'info';
}

// O Discord rejeita a mensagem inteira quando uma URL é inválida, o que para
// ele inclui endereços sem domínio, como http://localhost.
function toHttpUrl(
  value: unknown,
  maxLength = MAX_URL_LENGTH,
): string | undefined {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    return undefined;
  }
  const { protocol, hostname, href } = new URL(value);
  return ['http:', 'https:'].includes(protocol) &&
    hostname.includes('.') &&
    href.length <= maxLength
    ? href
    : undefined;
}

function toText(value: unknown): string | undefined {
  return nonEmptyString(
    typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : value,
  );
}

function toRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null,
      )
    : [];
}

/** `available` é o que resta do limite de caracteres somados do embed. */
function toFields(value: unknown, available: number): APIEmbedField[] {
  const fields: APIEmbedField[] = [];
  for (const item of toRecords(value)) {
    const name = toText(item.name)?.slice(0, MAX_FIELD_NAME_LENGTH);
    const text = toText(item.value)?.slice(0, MAX_FIELD_VALUE_LENGTH);
    if (!name || !text) {
      continue;
    }
    available -= name.length + text.length;
    if (available < 0 || fields.length === MAX_FIELDS) {
      break;
    }
    fields.push({ name, value: text, inline: item.inline !== false });
  }
  return fields;
}

function toTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function toImage(value: unknown): APIEmbed['image'] {
  const url = toHttpUrl(value);
  return url ? { url } : undefined;
}

function toButtonRows(value: unknown): NotificationMessage['components'] {
  const buttons = toRecords(value)
    .flatMap((item): APIButtonComponentWithURL[] => {
      const label = toText(item.label)?.slice(0, MAX_BUTTON_LABEL_LENGTH);
      const url = toHttpUrl(item.url, MAX_BUTTON_URL_LENGTH);
      return label && url
        ? [{ type: ComponentType.Button, style: ButtonStyle.Link, label, url }]
        : [];
    })
    .slice(0, MAX_BUTTONS);
  return buttons.length
    ? [{ type: ComponentType.ActionRow, components: buttons }]
    : undefined;
}

// Com a origem na chave, dois webhooks do mesmo canal não se misturam.
function toKey(source: string, value: unknown): string | undefined {
  const key = toText(value);
  return key && JSON.stringify([source, key]);
}

function toJsonBlock(payload: object): string {
  const json = JSON.stringify(payload, null, 2)
    .slice(0, MAX_RAW_JSON_LENGTH)
    // Um ``` dentro do payload fecharia o bloco de código antes da hora.
    .replaceAll('```', "'''");
  return `\`\`\`json\n${json}\n\`\`\``;
}
