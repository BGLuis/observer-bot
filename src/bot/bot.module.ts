import { Module } from '@nestjs/common';
import { NecordModule } from 'necord';
import { GatewayIntentBits } from 'discord.js';
import { ConfigService } from '@nestjs/config';
import { MonitorModule } from '../monitor/monitor.module';
import { WebhookModule } from '../webhook/webhook.module';
import { DiscordProvider } from './providers/discord.provider';
import { MonitorCommand } from './commands/monitor.command';
import { PingCommand } from './commands/ping.command';
import { WebhookCommand } from './commands/webhook.command';

@Module({
  imports: [
    WebhookModule,
    MonitorModule,
    NecordModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('DISCORD_BOT_TOKEN'),
        intents: [GatewayIntentBits.Guilds],
      }),
    }),
  ],
  providers: [DiscordProvider, PingCommand, WebhookCommand, MonitorCommand],
  exports: [DiscordProvider],
})
export class BotModule {}
