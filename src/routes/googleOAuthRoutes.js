const passport = require('passport');
const { rateLimit } = require('express-rate-limit');
const AuthService = require('../services/authService');
const { GoogleOAuthFlow, isToken } = require('../services/googleOAuthFlow');

const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, error: 'Too many sign-in attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function mountGoogleOAuthRoutes(router, db) {
  const flow = new GoogleOAuthFlow(db);
  const authService = new AuthService(db);
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const redirectToLogin = (res, error) => res.redirect(`${frontendUrl}/login?error=${error}`);
  const noStore = (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  };

  // Called from the frontend using fetch. When Render is asleep the frontend
  // waits and retries here; it never navigates to Render's loading screen.
  router.post('/google/start', noStore, oauthLimiter, async (req, res) => {
    try {
      if (!isToken(req.body?.challenge)) {
        return res.status(400).json({ success: false, error: 'Invalid sign-in request' });
      }
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CALLBACK_URL) {
        return res.status(503).json({ success: false, error: 'Google sign-in is unavailable' });
      }
      const state = await flow.createState(req.body.challenge);
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: process.env.GOOGLE_CALLBACK_URL,
        response_type: 'code',
        scope: 'openid profile email',
        state,
        prompt: 'select_account',
        hd: 'vitstudent.ac.in', // UX hint only; Passport enforces the domain.
      }).toString();
      return res.json({ success: true, data: { authorizationUrl: url.toString(), state } });
    } catch (error) {
      console.error('[Google OAuth] Could not start sign-in:', error.name);
      return res.status(503).json({ success: false, error: 'Google sign-in is temporarily unavailable' });
    }
  });

  // Old frontend tabs must restart on the updated login page.
  router.get('/google', noStore, (_req, res) => redirectToLogin(res, 'google_restart_required'));

  router.get('/google/callback', noStore, async (req, res, next) => {
    try {
      const authorization = await flow.consumeState(req.query.state);
      if (!authorization) return redirectToLogin(res, 'google_session_expired');
      if (req.query.error) {
        return redirectToLogin(res, req.query.error === 'access_denied' ? 'google_cancelled' : 'google_auth_failed');
      }
      if (typeof req.query.code !== 'string' || !req.query.code) {
        return redirectToLogin(res, 'google_auth_failed');
      }

      // Our state store has already validated and atomically consumed state.
      // No Passport session or cross-site transfer cookie is required.
      return passport.authenticate('google', { session: false }, async (error, user, info) => {
        try {
          if (error || !user) {
            if (error) console.error('[Google OAuth] Provider/account error:', error.name, error.code || '');
            return redirectToLogin(res, info?.code === 'college_email_required' ? 'google_college_email' : 'google_auth_failed');
          }
          const code = await flow.createExchange(user.studentId, authorization.challenge);
          // Fragment is never sent to the frontend HTTP server or as referrer.
          // The code is useless without the verifier stored in this browser.
          const fragment = new URLSearchParams({ code, state: req.query.state });
          return res.redirect(`${frontendUrl}/auth/callback#${fragment}`);
        } catch (error) {
          console.error('[Google OAuth] Could not complete callback:', error.name);
          return redirectToLogin(res, 'google_auth_failed');
        }
      })(req, res, next);
    } catch (error) {
      console.error('[Google OAuth] Could not validate callback:', error.name);
      return redirectToLogin(res, 'google_auth_failed');
    }
  });

  router.post('/exchange-token', noStore, oauthLimiter, async (req, res) => {
    try {
      const exchange = await flow.consumeExchange(req.body?.code, req.body?.verifier);
      if (!exchange) {
        return res.status(401).json({ success: false, error: 'Sign-in expired or invalid. Please try again.' });
      }
      const student = await authService.getProfile(exchange.studentId);
      return res.json({ success: true, data: authService.generateTokens(student) });
    } catch (error) {
      console.error('[Google OAuth] Could not exchange code:', error.name);
      return res.status(500).json({ success: false, error: 'Could not complete sign-in. Please try again.' });
    }
  });
}

module.exports = mountGoogleOAuthRoutes;
