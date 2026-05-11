import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  action:      { type: String, required: true },
  voter_id:    { type: String },
  election_id: { type: String },
  ip_address:  { type: String },
  user_agent:  { type: String },
  status:      { type: String, enum: ['success', 'failed', 'suspicious'] },
  details:     { type: mongoose.Schema.Types.Mixed },
  timestamp:   { type: Date, default: Date.now }
});

export default mongoose.model('AuditLog', auditLogSchema);