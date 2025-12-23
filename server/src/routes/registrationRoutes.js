import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { createReg, deleteReg, myRegistrations, refundReg } from '../controllers/registrationController.js';

const r = Router();
r.use(auth);
r.post('/', createReg);
r.delete('/:id', deleteReg);
r.post('/:id/refund', refundReg);
r.get('/mine', myRegistrations);
export default r;
