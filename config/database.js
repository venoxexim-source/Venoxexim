const mongoose = require('mongoose');

let isConnected = false;

/**
 * Connect to MongoDB using MONGODB_URI from environment variables.
 * Keeps app resilient if database is temporarily unavailable.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[DB] MONGODB_URI is not configured. Running with static fallback content.');
    return false;
  }

  if (isConnected && mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10
    });
    isConnected = true;
    console.log('[DB] Connected to MongoDB successfully.');
    return true;
  } catch (error) {
    isConnected = false;
    console.error('[DB] MongoDB connection error:', error.message);
    return false;
  }
}

function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

module.exports = {
  connectDatabase,
  isDatabaseReady
};
