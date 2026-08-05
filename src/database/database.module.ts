import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { User } from './entities/user.entity';
import { MonitorTarget } from './entities/monitor-target.entity';
import { OutboundDestination } from './entities/outbound-destination.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USER'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        entities: [User, MonitorTarget, OutboundDestination],
        synchronize: true, // Atenção: em produção, use migrations
      }),
    }),
    // Registra as entidades para poderem ser injetadas como Repositories
    TypeOrmModule.forFeature([User, MonitorTarget, OutboundDestination]),
  ],
  exports: [TypeOrmModule], // Exporta para outros módulos usarem o banco
})
export class DatabaseModule {}
