import 'dotenv/config';
import mysql from 'mysql2/promise';
import mongoose from 'mongoose';

function quoteIdentifier(identifier) {
  return `\`${identifier.replaceAll('`', '``')}\``;
}

function getTableName(row) {
  return Object.values(row)[0];
}

function getMongoId(row, primaryKeyColumns) {
  if (primaryKeyColumns.length === 1) {
    return row[primaryKeyColumns[0]];
  }
  return primaryKeyColumns
    .map((column) => `${column}=${JSON.stringify(row[column])}`)
    .join('|');
}

async function migrateTable(mysqlConnection, tableName) {
  const identifier = quoteIdentifier(tableName);
  const [primaryKeyRows] = await mysqlConnection.query(
    `SHOW KEYS FROM ${identifier} WHERE Key_name = 'PRIMARY'`
  );
  const primaryKeyColumns = primaryKeyRows
    .sort((left, right) => left.Seq_in_index - right.Seq_in_index)
    .map((row) => row.Column_name);

  if (!primaryKeyColumns.length) {
    throw new Error(`Cannot safely migrate table "${tableName}" without a primary key.`);
  }

  const [rows] = await mysqlConnection.query(`SELECT * FROM ${identifier}`);
  const collection = mongoose.connection.collection(tableName);

  for (let offset = 0; offset < rows.length; offset += 500) {
    const batch = rows.slice(offset, offset + 500).map((row) => {
      const { _id: _sourceId, ...document } = row;
      return {
        updateOne: {
          filter: { _id: getMongoId(document, primaryKeyColumns) },
          update: { $set: document },
          upsert: true
        }
      };
    });
    if (batch.length) {
      await collection.bulkWrite(batch, { ordered: true });
    }
  }

  return rows.length;
}

const mysqlConnection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  timezone: 'Z'
});

try {
  if (!process.env.MONGODB_URI) {
    throw new Error('Set MONGODB_URI in backend/.env before running this migration.');
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
  });

  const [tableRows] = await mysqlConnection.query('SHOW TABLES');
  for (const row of tableRows) {
    const tableName = getTableName(row);
    const count = await migrateTable(mysqlConnection, tableName);
    console.log(`Migrated ${count} rows from ${tableName}.`);
  }
  console.log('✅ MySQL data copied to MongoDB. Source MySQL data was not modified.');
} catch (error) {
  console.error('❌ MySQL-to-MongoDB migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await mysqlConnection.end();
  await mongoose.disconnect();
}
