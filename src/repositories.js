import { randomUUID } from 'node:crypto';
import { conflict, notFound } from './errors.js';

const toTask = doc => doc && {
  id: doc._id, title: doc.title, description: doc.description, status: doc.status,
  version: doc.version, createdAt: doc.createdAt, updatedAt: doc.updatedAt,
};

export function repositories(db) {
  const users = db.collection('users');
  const tasks = db.collection('tasks');
  return {
    users: {
      async byName(name) {
        const doc = await users.findOne({ usernameLower: name.toLowerCase() });
        return doc && { id: doc._id, username: doc.username, password_hash: doc.passwordHash, salt: doc.salt };
      },
      async byId(id) {
        const doc = await users.findOne({ _id: id }, { projection: { username: 1 } });
        return doc && { id: doc._id, username: doc.username };
      },
      async create({ username, passwordHash, salt }) {
        const user = { id: randomUUID(), username };
        await users.insertOne({ _id: user.id, username, usernameLower: username.toLowerCase(), passwordHash, salt, createdAt: new Date().toISOString() });
        return user;
      },
    },
    tasks: {
      async list(userId) {
        return (await tasks.find({ userId }).sort({ createdAt: -1, _id: 1 }).toArray()).map(toTask);
      },
      async get(id, userId) {
        const doc = await tasks.findOne({ _id: id, userId });
        if (!doc) throw notFound();
        return toTask(doc);
      },
      async create(userId, input) {
        const now = new Date().toISOString();
        const doc = { _id: randomUUID(), userId, title: input.title, description: input.description, status: input.status, version: 1, createdAt: now, updatedAt: now };
        await tasks.insertOne(doc);
        return toTask(doc);
      },
      async update(id, userId, { version, ...changes }) {
        await this.get(id, userId);
        // La versión forma parte del filtro: si otra edición ya la cambió, no se actualiza nada.
        const updated = await tasks.findOneAndUpdate(
          { _id: id, userId, version },
          { $set: { ...changes, updatedAt: new Date().toISOString() }, $inc: { version: 1 } },
          { returnDocument: 'after' },
        );
        if (!updated) throw conflict();
        return toTask(updated);
      },
      async delete(id, userId, version) {
        await this.get(id, userId);
        const result = await tasks.deleteOne({ _id: id, userId, version });
        if (!result.deletedCount) throw conflict();
        return { id, version };
      },
    },
  };
}
