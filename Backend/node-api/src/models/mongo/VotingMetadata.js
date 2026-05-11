import mongoose from 'mongoose';

const votingMetadataSchema = new mongoose.Schema({
  voter_id:         { type: String, required: true },
  election_id:      { type: String, required: true },
  ip_address:       { type: String },
  device_info:      { type: String },
  session_duration: { type: Number },
  tx_hash:          { type: String },
  timestamp:        { type: Date, default: Date.now }
});

export default mongoose.model('VotingMetadata', votingMetadataSchema);