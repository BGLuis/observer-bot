import { Module } from '@nestjs/common';
import { NecordModule } from 'necord';
import { GatewayIntentBits } from 'discord.js';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DiscordProvider } from './providers/discord.provider';
import { PingCommand } from './commands/ping.command';
import { ConfigCommand } from './commands/config.command';
import { OutboundDestination } from '../database/entities/outbound-destination.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([OutboundDestination]), // Importa a Entidade para poder salvar as configurações
    NecordModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        token: configService.get<string>('DISCORD_BOT_TOKEN') || '',
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
      }),
    }),
  ],
  providers: [DiscordProvider, PingCommand, ConfigCommand],
  exports: [DiscordProvider], 
})
export class BotModule {}
