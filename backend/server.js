import 'dotenv/config';
import { app } from './app.js';
import { checkDatabaseConnection, pool } from './config/db.js';
import { connectMongoDB, disconnectMongoDB } from './config/mongodb.js';

const port = Number(process.env.PORT || 5000);

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  await checkDatabaseConnection();
  console.log('✅ MySQL connection established.');
  if (process.env.MONGODB_URI) {
    await connectMongoDB();
    console.log('✅ MongoDB connection established.');
  } else {
    console.warn('MongoDB is not configured; the API is still using its legacy MySQL data layer.');
  }

  const server = app.listen(port, () => {
    console.log(`🚀 School API running at http://localhost:${port}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received. Closing API server...`);
    server.close(async () => {
      await Promise.all([pool.end(), disconnectMongoDB()]);
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
} catch (error) {
  console.error('❌ Backend startup failed:', error.message);
  await Promise.all([pool.end(), disconnectMongoDB()]);
  process.exit(1);
}
