const express = require('express');
const mountGoogleOAuthRoutes = require('./googleOAuthRoutes');
const { rateLimit } = require('express-rate-limit');
const AuthController = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, error: 'Too many attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function createAuthRoutes(db) {
  const router = express.Router();
  const authController = new AuthController(db);

  // Email/Password auth
  router.post('/register', authLimiter, authController.register);
  router.post('/login', authLimiter, authController.login);
  router.post('/refresh', authController.refreshToken);
  router.post('/logout', protect, authController.logout);

  // Protected routes
  router.get('/me', protect, authController.getProfile);
  router.put('/me', protect, authController.updateProfile);

  mountGoogleOAuthRoutes(router, db);

  return router;
}

module.exports = createAuthRoutes;
