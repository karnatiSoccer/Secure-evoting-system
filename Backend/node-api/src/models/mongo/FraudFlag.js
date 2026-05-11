import mongoose from 'mongoose';

const fraudFlagSchema = new mongoose.Schema({
  voter_id:    { type: String, required: true },
  election_id: { type: String },
  reason:      { type: String },
  confidence:  { type: Number },
  ip_address:  { type: String },
  resolved:    { type: Boolean, default: false },
  timestamp:   { type: Date, default: Date.now }
});

export default mongoose.model('FraudFlag', fraudFlagSchema);