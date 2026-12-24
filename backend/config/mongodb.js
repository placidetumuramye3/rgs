import mongoose from "mongoose";

export async function connectMongoDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("Missing required environment variable: MONGODB_URI");
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  return mongoose.connection;
}

export async function disconnectMongoDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
