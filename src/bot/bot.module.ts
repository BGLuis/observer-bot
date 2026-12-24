import { Module } from '@nestjs/common';
import { NecordModule } from 'necord';
import { GatewayIntentBits } from 'discord.js';
import { ConfigService } from '@nestjs/config';
import { HeartbeatModule } from '../heartbeat/heartbeat.module';
import { MonitorModule } from '../monitor/monitor.module';
import { NotificationModule } from '../notification/notification.module';
import { WebhookModule } from '../webhook/webhook.module';
import { DiscordProvider } from './providers/discord.provider';
import { ChannelCommand } from './commands/channel.command';
import { HeartbeatCommand } from './commands/heartbeat.command';
import { MonitorCommand } from './commands/monitor.command';
import { PingCommand } from './commands/ping.command';
import { WebhookCommand } from './commands/webhook.command';

@Module({
  imports: [
    WebhookModule,
    MonitorModule,
    HeartbeatModule,
    NotificationModule,
    NecordModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        token: configService.getOrThrow<string>('DISCORD_BOT_TOKEN'),
        intents: [GatewayIntentBits.Guilds],
      }),
    }),
  ],
  providers: [
    DiscordProvider,
    PingCommand,
    WebhookCommand,
    MonitorCommand,
    HeartbeatCommand,
    ChannelCommand,
  ],
  exports: [DiscordProvider],
})
export class BotModule {}
