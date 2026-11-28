import { MongoClient } from 'mongodb';

export async function connectDatabase(uri, dbName) {
  if (!uri) throw new Error('Configura MONGODB_URI con la cadena de conexión de MongoDB.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, appName: 'api-tareas' });
  await client.connect();
  const db = client.db(dbName);
  await Promise.all([
    db.collection('users').createIndex({ usernameLower: 1 }, { unique: true }),
    db.collection('tasks').createIndex({ userId: 1, createdAt: -1, _id: 1 }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return { client, db };
}
