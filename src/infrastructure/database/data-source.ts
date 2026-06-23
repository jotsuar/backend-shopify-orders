import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Priority: backend/.env → root .env → Docker env vars (already injected by Compose)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });          // backend/.env
dotenv.config({ path: path.resolve(__dirname, '../../../../.env'), override: false }); // root .env

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB,
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  entities: [path.resolve(__dirname, '../entities/*.ts')],
  migrations: [path.resolve(__dirname, './migrations/*.ts')],
  synchronize: false,
});
