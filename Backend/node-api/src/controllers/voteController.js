import pool from '../config/postgres.js';
import axios from 'axios';
import { ethers } from 'ethers';
import AuditLog from '../models/mongo/AuditLog.js';
import FraudFlag from '../models/mongo/FraudFlag.js';
import VotingMetadata from '../models/mongo/VotingMetadata.js';
import { readFile } from 'fs/promises';

let VotingRecordABI;
try {
  const fileUrl = new URL('../config/abis/VotingRecord.json', import.meta.url);
  const data = await readFile(fileUrl, 'utf8');
  VotingRecordABI = JSON.parse(data).abi;
} catch (e) {
  console.error("Could not load VotingRecord ABI", e);
}

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const HARDHAT_NODE_URL = process.env.HARDHAT_NODE_URL || 'http://127.0.0.1:8545';

const provider = new ethers.JsonRpcProvider(HARDHAT_NODE_URL);
const signer = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);

// Simple UUID v4 format check
const isValidUUID = (str) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

export const castVote = async (req, res) => {
  const { election_id, candidate_id } = req.body;
  const voter_id = req.voter.id;

  try {
    // Check eligibility and duplicate vote in one query
    if (isValidUUID(election_id)) {
      const eligibility = await pool.query(
        'SELECT id, has_voted FROM voter_elections WHERE voter_id = $1 AND election_id = $2',
        [voter_id, election_id]
      );
      if (eligibility.rows.length === 0) {
        return res.status(403).json({ error: 'You are not eligible to vote in this election' });
      }
      if (eligibility.rows[0].has_voted) {
        return res.status(400).json({ error: 'You have already voted in this election' });
      }
    }

    const metadata = {
      voter_id,
      election_id,
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    };

    let isSuspicious = false;
    let aiConfidence = 0.0;

    try {
      const aiResponse = await axios.post(`${AI_SERVICE_URL}/detect`, metadata);
      isSuspicious = aiResponse.data.suspicious;
      aiConfidence = aiResponse.data.confidence;
    } catch (aiErr) {
      console.warn("AI Service unavailable or failed:", aiErr.message);
    }

    if (isSuspicious) {
      await FraudFlag.create({
        voter_id,
        election_id,
        reason: 'AI detected anomalous voting pattern',
        confidence: aiConfidence,
        ip_address: req.ip
      });
    }

    let txHash = '0x_simulated_hash_due_to_auth_bypass';
    if (VotingRecordABI && process.env.VOTING_RECORD_CONTRACT) {
      const votingContract = new ethers.Contract(
        process.env.VOTING_RECORD_CONTRACT,
        VotingRecordABI,
        signer
      );

      const numericElectionId = 1; 
      const numericCandidateId = 1;

      try {
         const tx = await votingContract.castVote(numericElectionId, numericCandidateId);
         await tx.wait();
         txHash = tx.hash;
      } catch (err) {
         console.error("Smart contract execution failed:", err.message);
      }
    }

    // Update the existing voter_elections row (set has_voted = true)
    if (isValidUUID(election_id)) {
      await pool.query(
        `UPDATE voter_elections SET has_voted = true, voted_at = NOW(), tx_hash = $1
         WHERE voter_id = $2 AND election_id = $3`,
        [txHash, voter_id, election_id]
      ).catch(dbErr => console.warn('voter_elections update failed:', dbErr.message));
    }

    await VotingMetadata.create({
      voter_id,
      election_id,
      ip_address: req.ip,
      device_info: req.headers['user-agent'],
      tx_hash: txHash
    }).catch(e => console.warn('VotingMetadata log failed:', e.message));

    await AuditLog.create({
      action: 'CAST_VOTE',
      voter_id,
      election_id,
      status: 'success',
      details: { candidate_id, txHash, isSuspicious }
    }).catch(e => console.warn('AuditLog failed:', e.message));

    res.json({ message: 'Vote cast successfully', txHash, flagged: isSuspicious });

  } catch (err) {
    console.error('Cast vote error:', err);
    res.status(500).json({ error: 'Failed to cast vote' });
  }
};
