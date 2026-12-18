import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  assessSymptoms,
  getSymptomHistory,
  getSymptomCatalog,
  deleteSymptomHistoryItem,
  deleteSymptomHistoryBatch
} from '../controllers/symptom.controller.js';

const router = Router();

// Public ML symptom catalog & health metadata
router.get('/catalog', getSymptomCatalog);

// Protect user symptom assessment & history routes
router.use(protect);

router.post('/assess', assessSymptoms);
router.get('/history', getSymptomHistory);
router.delete('/history/:id', deleteSymptomHistoryItem);
router.delete('/history', deleteSymptomHistoryBatch);

export default router;
