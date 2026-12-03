import express from 'express';
import {
  register,
  login,
  getCurrentUser,
  logout,
  deleteCurrentUser,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getCurrentUser);
router.post('/logout', logout);
router.delete('/me', protect, deleteCurrentUser);

export default router;
