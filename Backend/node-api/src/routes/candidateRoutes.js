import express from 'express';
import {
  getCandidates,
  addCandidate,
  deleteCandidate
} from '../controllers/candidateController.js';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router({ mergeParams: true });

router.get('/',                requireAuth,  getCandidates);
router.post('/',               requireAdmin, addCandidate);
router.delete('/:candidateId', requireAdmin, deleteCandidate);

export default router;