import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';

export interface SentMessage {
  id: string;
  channelId: string;
  content: string;
  embeds: { title?: string; description?: string; fields?: object[] }[];
  components: { components: { label: string; url: string }[] }[];
  allowedMentions: { roles: string[] };
  flags?: number;
}

/** Substitui o Client do discord.js: guarda o que seria enviado e dispara comandos. */
export class FakeDiscord extends EventEmitter {
  sent: SentMessage[] = [];
  isOffline = false;

  readonly channels = {
    fetch: (channelId: string) =>
      Promise.resolve({
        isSendable: () => true,
        send: (message: Omit<SentMessage, 'id' | 'channelId'>) => {
          if (this.isOffline) {
            return Promise.reject(new Error('Discord fora do ar'));
          }
          const sent = { id: randomUUID(), channelId, ...message };
          this.sent.push(sent);
          return Promise.resolve(sent);
        },
        messages: {
          edit: (id: string, changes: Partial<SentMessage>) => {
            const message = this.sent.find((sent) => sent.id === id);
            return Promise.resolve(Object.assign(message!, changes));
          },
          delete: (id: string) => {
            this.sent = this.sent.filter((sent) => sent.id !== id);
            return Promise.resolve();
          },
        },
      }),
  };

  login = () => Promise.resolve();
  destroy = () => Promise.resolve();

  messagesIn(channelId: string): SentMessage[] {
    return this.sent.filter((message) => message.channelId === channelId);
  }

  /** Executa `/<command> <subcommand>` e devolve o texto da resposta. */
  run(
    channelId: string,
    command: string,
    subcommand: string,
    options: Record<string, unknown> = {},
  ): Promise<string> {
    return new Promise((resolve) => {
      this.emit('interactionCreate', {
        channelId,
        guildId: 'servidor',
        client: { user: 'bot' },
        commandName: command,
        isChatInputCommand: () => true,
        isContextMenuCommand: () => false,
        isMessageComponent: () => false,
        isModalSubmit: () => false,
        options: {
          getSubcommandGroup: () => null,
          getSubcommand: () => subcommand,
          getString: (name: string) => options[name],
          getBoolean: (name: string) => options[name],
          getRole: (name: string) => options[name] ?? null,
          getChannel: (name: string) => options[name],
        },
        reply: ({ content }: { content: string }) => resolve(content),
      });
    });
  }
}
