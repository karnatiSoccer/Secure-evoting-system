import express from 'express';
import {
  getElections,
  getElectionById,
  createElection,
  updateElection,
  deleteElection,
  registerForElection
} from '../controllers/electionController.js';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/',                     requireAuth, getElections);
router.get('/:id',                  getElectionById);
router.post('/',                    requireAdmin, createElection);
router.put('/:id',                  requireAdmin, updateElection);
router.delete('/:id',               requireAdmin, deleteElection);
router.post('/:id/register',        requireAuth,  registerForElection);

export default router;