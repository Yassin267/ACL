import { Router } from 'express';
import { signup, login, verifyEmail } from '../controllers/authController.js';

const r = Router();
r.post('/signup', signup);
r.post('/login', login);
r.get('/verify/:token', verifyEmail);
export default r;
