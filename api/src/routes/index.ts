import { Router } from 'express';
import authRoutes from '@/routes/auth';
import jobsRoutes from '@/routes/jobs';
import billingRoutes from '@/routes/billing';

const router = Router();

router.use('/auth', authRoutes);
router.use('/jobs', jobsRoutes);
router.use('/billing', billingRoutes);

export default router;
