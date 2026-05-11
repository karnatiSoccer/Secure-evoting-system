import express from 'express';
import { getElectionVoters, toggleVoterEligibility, endElection, getElectionResults } from '../controllers/adminController.js';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAdmin);

router.get('/elections/:id/voters', getElectionVoters);
router.post('/elections/:id/voters/:voter_id/toggle', toggleVoterEligibility);
router.post('/elections/:id/end', endElection);
router.get('/elections/:id/results', getElectionResults);

export default router;
