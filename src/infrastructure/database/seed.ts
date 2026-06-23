import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB,
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
});

const INITIAL_INVENTORY = [
  { code: 'BOX_SMALL',  materialName: 'Caja pequeña',       stock: 100 },
  { code: 'BOX_MEDIUM', materialName: 'Caja mediana',        stock: 80  },
  { code: 'BOX_LARGE',  materialName: 'Caja grande',         stock: 50  },
  { code: 'LABEL',      materialName: 'Etiqueta',            stock: 500 },
  { code: 'TAPE',       materialName: 'Cinta',               stock: 200 },
  { code: 'FILLER',     materialName: 'Material de protección', stock: 120 },
];

async function seed() {
  await dataSource.initialize();

  for (const item of INITIAL_INVENTORY) {
    await dataSource.query(
      `INSERT INTO inventory (code, material_name, stock)
       VALUES ($1, $2, $3)
       ON CONFLICT (code) DO UPDATE SET stock = $3`,
      [item.code, item.materialName, item.stock],
    );
    console.log(`Seeded: ${item.code} (stock: ${item.stock})`);
  }

  await dataSource.destroy();
  console.log('Seed completed.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
