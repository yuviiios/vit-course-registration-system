const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const express = require('express');
const passport = require('passport');

process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
process.env.GOOGLE_CALLBACK_URL = 'https://backend.example/api/auth/google/callback';
process.env.FRONTEND_URL = 'https://frontend.example';
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

const { configureGoogleAuth, verifyAccessToken } = require('../src/config/auth');
const { GoogleOAuthFlow, hash } = require('../src/services/googleOAuthFlow');
const mountGoogleOAuthRoutes = require('../src/routes/googleOAuthRoutes');

class MemoryCollection {
  constructor() { this.docs = []; }
  async insertOne(doc) {
    if (this.docs.some((existing) => (doc._id && existing._id === doc._id) ||
      (doc.email && existing.email === doc.email) ||
      ('registrationNumber' in doc && existing.registrationNumber === doc.registrationNumber))) {
      throw Object.assign(new Error('Duplicate'), { code: 11000 });
    }
    this.docs.push(doc);
    return { insertedId: doc._id || this.docs.length };
  }
  matches(doc, query) {
    return Object.entries(query).every(([key, value]) =>
      value && typeof value === 'object' && '$gt' in value ? doc[key] > value.$gt : doc[key] === value);
  }
  async findOne(query) { return this.docs.find((doc) => this.matches(doc, query)) || null; }
  async findOneAndDelete(query) {
    const index = this.docs.findIndex((doc) => this.matches(doc, query));
    return index < 0 ? null : this.docs.splice(index, 1)[0];
  }
  async updateOne(query, update) {
    const doc = await this.findOne(query);
    if (doc) Object.assign(doc, update.$set);
  }
}

const makeDb = () => {
  const collections = new Map();
  return { collection(name) {
    if (!collections.has(name)) collections.set(name, new MemoryCollection());
    return collections.get(name);
  } };
};
const token = () => randomBytes(32).toString('base64url');

test('OAuth state and exchange codes are hashed, expiring, verifier-bound and single-use', async () => {
  const db = makeDb();
  const flow = new GoogleOAuthFlow(db);
  const verifier = token();
  const challenge = hash(verifier);
  const state = await flow.createState(challenge);
  assert.notEqual(db.collection('oauthFlows').docs[0]._id, state);
  assert.equal((await flow.consumeState(state)).challenge, challenge);
  assert.equal(await flow.consumeState(state), null);

  const code = await flow.createExchange('student-1', challenge);
  assert.notEqual(db.collection('oauthFlows').docs[0]._id, code);
  assert.equal(await flow.consumeExchange(code, token()), null);
  assert.equal((await flow.consumeExchange(code, verifier)).studentId, 'student-1');
  assert.equal(await flow.consumeExchange(code, verifier), null);

  const expired = await flow.createState(challenge);
  db.collection('oauthFlows').docs[0].expiresAt = new Date(0);
  assert.equal(await flow.consumeState(expired), null);
  const expiredCode = await flow.createExchange('student-1', challenge);
  db.collection('oauthFlows').docs[1].expiresAt = new Date(0);
  assert.equal(await flow.consumeExchange(expiredCode, verifier), null);
  assert.equal(await flow.consumeState({ $ne: null }), null);
});

test('HTTP flow: direct Google URL, valid callback, token exchange, error redirects and new students', async (t) => {
  const db = makeDb();
  configureGoogleAuth(db.collection('students'));
  const strategy = passport._strategy('google');
  // Replace only external Google calls, retaining real Passport callback and account logic.
  strategy._oauth2.getOAuthAccessToken = (code, params, cb) => {
    assert.equal(params.redirect_uri, process.env.GOOGLE_CALLBACK_URL);
    cb(null, code, 'test-refresh', {});
  };
  strategy.userProfile = (code, done) => {
    const email = code === 'personal' ? 'person@gmail.com' : `${code}@vitstudent.ac.in`;
    done(null, { id: `google-${code}`, displayName: code, emails: [{ value: email, verified: code !== 'unverified' }] });
  };

  const app = express();
  app.use(express.json());
  app.use(passport.initialize());
  const router = express.Router();
  mountGoogleOAuthRoutes(router, db);
  app.use('/api/auth', router);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/auth`;
  const post = (path, payload) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), redirect: 'manual',
  });
  const start = async (verifier) => {
    const response = await post('/google/start', { challenge: hash(verifier) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const { data } = await response.json();
    const url = new URL(data.authorizationUrl);
    assert.equal(url.origin, 'https://accounts.google.com');
    assert.equal(url.pathname, '/o/oauth2/v2/auth');
    assert.equal(url.searchParams.get('redirect_uri'), process.env.GOOGLE_CALLBACK_URL);
    assert.equal(url.searchParams.get('state'), data.state);
    return data.state;
  };
  const callback = (query) => fetch(base + '/google/callback?' + new URLSearchParams(query), { redirect: 'manual' });

  assert.equal((await post('/google/start', { challenge: 'bad' })).status, 400);
  const verifier = token();
  const state = await start(verifier);
  const success = await callback({ code: 'studentone', state });
  assert.equal(success.status, 302);
  assert.equal(success.headers.get('set-cookie'), null);
  const redirect = new URL(success.headers.get('location'));
  assert.equal(redirect.origin + redirect.pathname, process.env.FRONTEND_URL + '/auth/callback');
  const fragment = new URLSearchParams(redirect.hash.slice(1));
  assert.equal(fragment.get('state'), state);
  const code = fragment.get('code');
  assert.equal(redirect.search, '');
  assert.equal((await post('/exchange-token', { code, verifier: token() })).status, 401);
  const exchange = await post('/exchange-token', { code, verifier });
  assert.equal(exchange.status, 200);
  const { data } = await exchange.json();
  assert.equal(verifyAccessToken(data.accessToken).email, 'studentone@vitstudent.ac.in');
  assert.ok(data.refreshToken);
  assert.equal((await post('/exchange-token', { code, verifier })).status, 401);
  assert.match((await callback({ code: 'studentone', state })).headers.get('location'), /google_session_expired/);

  const state2 = await start(token());
  const result2 = await callback({ code: 'studenttwo', state: state2 });
  assert.match(result2.headers.get('location'), /auth\/callback#/);
  assert.equal(db.collection('students').docs.length, 2);
  assert.notEqual(db.collection('students').docs[0].registrationNumber, db.collection('students').docs[1].registrationNumber);

  for (const profile of ['personal', 'unverified']) {
    const failed = await callback({ code: profile, state: await start(token()) });
    assert.match(failed.headers.get('location'), /google_college_email/);
  }
  assert.match((await callback({ error: 'access_denied', state: await start(token()) })).headers.get('location'), /google_cancelled/);
  assert.match((await callback({ code: 'test', state: token() })).headers.get('location'), /google_session_expired/);
  assert.equal(db.collection('students').docs.length, 2);
});
