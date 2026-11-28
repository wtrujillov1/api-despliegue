import session from 'express-session';

// Las sesiones se guardan en MongoDB; el índice TTL sobre expiresAt elimina las vencidas.
export class MongoSessionStore extends session.Store {
  constructor(collection) {
    super();
    this.sessions = collection;
  }

  get(sid, callback) {
    this.sessions.findOne({ _id: sid, expiresAt: { $gt: new Date() } })
      .then(doc => callback(null, doc ? JSON.parse(doc.data) : null), error => callback(error));
  }

  set(sid, data, callback = () => {}) {
    const expiresAt = data.cookie?.expires ? new Date(data.cookie.expires) : new Date(Date.now() + 8 * 60 * 60 * 1000);
    this.sessions.updateOne({ _id: sid }, { $set: { data: JSON.stringify(data), expiresAt } }, { upsert: true })
      .then(() => callback(null), error => callback(error));
  }

  destroy(sid, callback = () => {}) {
    this.sessions.deleteOne({ _id: sid }).then(() => callback(null), error => callback(error));
  }
}
