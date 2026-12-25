import type { APIEmbed } from 'discord.js';

export interface NotificationMessage {
  level: NotificationLevel;
  content: string;
  embeds: APIEmbed[];
  mentionRoleId?: string;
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
  const title = nonEmptyString(fields.title);
  const message = nonEmptyString(fields.message);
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
        title: title?.slice(0, MAX_TITLE_LENGTH),
        description: message?.slice(0, MAX_DESCRIPTION_LENGTH),
        url: toHttpUrl(fields.url),
        color,
      },
    ],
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

// O Discord rejeita a mensagem inteira quando a URL do embed é inválida.
function toHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    return undefined;
  }
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
}

function toJsonBlock(payload: object): string {
  const json = JSON.stringify(payload, null, 2)
    .slice(0, MAX_RAW_JSON_LENGTH)
    // Um ``` dentro do payload fecharia o bloco de código antes da hora.
    .replaceAll('```', "'''");
  return `\`\`\`json\n${json}\n\`\`\``;
}
