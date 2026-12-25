import { EventEmitter } from 'node:events';

export interface SentMessage {
  channelId: string;
  content: string;
  embeds: { title?: string; description?: string }[];
  allowedMentions: { roles: string[] };
}

/** Substitui o Client do discord.js: guarda o que seria enviado e dispara comandos. */
export class FakeDiscord extends EventEmitter {
  readonly sent: SentMessage[] = [];
  isOffline = false;

  readonly channels = {
    fetch: (channelId: string) =>
      Promise.resolve({
        isSendable: () => true,
        send: (message: Omit<SentMessage, 'channelId'>) => {
          if (this.isOffline) {
            return Promise.reject(new Error('Discord fora do ar'));
          }
          this.sent.push({ channelId, ...message });
          return Promise.resolve();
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
