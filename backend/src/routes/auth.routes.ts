// src/routes/auth.routes.ts

import { Router } from 'express';
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  // getMe, // Comentado porque no existe en auth.controller.ts
  // updateProfile, // Comentado
} from '../controllers/auth.controller';
import { protect } from '../middleware/auth.middleware';

const router = Router();

// Rutas de autenticación
router.post('/register', register);
router.post('/login', login);
router.post('/forgotpassword', forgotPassword);
router.put('/resetpassword/:resettoken', resetPassword);
// router.get('/me', protect, getMe); // Comentado
// router.put('/updateprofile', protect, updateProfile); // Comentado

export default router;