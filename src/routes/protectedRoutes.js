import express from 'express';
import {
  getDashboard,
  getModeratorPanel,
  getAdminPanel,
} from '../controllers/protectedController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Protected route for any logged-in user
router.get('/dashboard', protect, getDashboard);

// Role-based access control routes
router.get('/moderator', protect, authorizeRoles('moderator', 'admin'), getModeratorPanel);
router.get('/admin', protect, authorizeRoles('admin'), getAdminPanel);

export default router;
