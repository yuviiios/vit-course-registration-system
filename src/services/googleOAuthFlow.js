const { createHash, randomBytes } = require('node:crypto');

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const STATE_TTL_MS = 10 * 60 * 1000;
const EXCHANGE_TTL_MS = 2 * 60 * 1000;

const createToken = () => randomBytes(32).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('base64url');
const isToken = (value) => typeof value === 'string' && TOKEN_PATTERN.test(value);

// These records live in Mongo so waiting for Google or a Render redeploy
// does not depend on an in-memory session. Only hashes of codes are stored.
class GoogleOAuthFlow {
  constructor(db) {
    this.collection = db.collection('oauthFlows');
  }

  async createState(challenge) {
    if (!isToken(challenge)) throw new TypeError('Invalid code challenge');
    const state = createToken();
    await this.collection.insertOne({
      _id: hash(state), kind: 'state', challenge,
      expiresAt: new Date(Date.now() + STATE_TTL_MS),
    });
    return state;
  }

  async consumeState(state) {
    if (!isToken(state)) return null;
    return this.collection.findOneAndDelete({
      _id: hash(state), kind: 'state', expiresAt: { $gt: new Date() },
    });
  }

  async createExchange(studentId, challenge) {
    if (!studentId || !isToken(challenge)) throw new TypeError('Invalid OAuth flow');
    const code = createToken();
    await this.collection.insertOne({
      _id: hash(code), kind: 'exchange', studentId, challenge,
      expiresAt: new Date(Date.now() + EXCHANGE_TTL_MS),
    });
    return code;
  }

  async consumeExchange(code, verifier) {
    if (!isToken(code) || !isToken(verifier)) return null;
    // Match the browser's verifier before consuming so an invalid request
    // cannot burn someone else's code. Atomic deletion prevents replay.
    return this.collection.findOneAndDelete({
      _id: hash(code), kind: 'exchange', challenge: hash(verifier),
      expiresAt: { $gt: new Date() },
    });
  }
}

module.exports = { GoogleOAuthFlow, isToken, hash };
