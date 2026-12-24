import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { driverOptions, entities, migrations } from './schema';

if (existsSync('.env')) {
  process.loadEnvFile();
}

// Usado somente pela CLI do TypeORM; a aplicação configura a conexão no DatabaseModule.
export default new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: 'Z',
  entities,
  migrations,
  extra: driverOptions,
});
