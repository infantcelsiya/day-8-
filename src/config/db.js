import mongoose from 'mongoose';

/**
 * Connect to MongoDB using Mongoose.
 * @param {string} [mongoUri] - Optional MongoDB connection string override.
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB(mongoUri = process.env.MONGO_URI) {
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is required to connect to MongoDB.');
  }

  mongoose.set('strictQuery', true);
  const connection = await mongoose.connect(mongoUri);
  return connection;
}

export { connectDB };
