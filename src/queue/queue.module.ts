import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { BotModule } from '../bot/bot.module';
import { NotificationsProcessor } from './notifications.processor';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.getOrThrow<string>('REDIS_HOST'),
          port: Number(configService.getOrThrow<string>('REDIS_PORT')),
          password: configService.get<string>('REDIS_PASSWORD'),
        },
      }),
    }),
    BotModule, // Importado para que o Processor consiga usar o DiscordProvider
  ],
  providers: [NotificationsProcessor],
  exports: [BullModule],
})
export class QueueModule {}
