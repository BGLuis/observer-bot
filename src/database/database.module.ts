import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { driverOptions, entities, migrations } from './schema';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.getOrThrow<string>('DB_HOST'),
        port: Number(configService.getOrThrow<string>('DB_PORT')),
        username: configService.getOrThrow<string>('DB_USER'),
        password: configService.getOrThrow<string>('DB_PASSWORD'),
        database: configService.getOrThrow<string>('DB_NAME'),
        timezone: 'Z',
        entities,
        migrations,
        migrationsRun: true,
        synchronize: false,
        extra: driverOptions,
      }),
    }),
    // Registra as entidades para poderem ser injetadas como Repositories
    TypeOrmModule.forFeature(entities),
  ],
  exports: [TypeOrmModule], // Exporta para outros módulos usarem o banco
})
export class DatabaseModule {}
