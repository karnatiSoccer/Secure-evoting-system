import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle2, ChevronRight, Activity } from 'lucide-react';

const VoterDashboard = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchElections = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get('http://localhost:3001/api/elections', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setElections(res.data);
      } catch (err) {
        console.error('Failed to fetch elections:', err);
        setError('Could not load elections. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchElections();

    // Refresh every 30 seconds so vote status stays current
    const interval = setInterval(fetchElections, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="container animate-fade-in">
      <div className="flex justify-between items-center mb-2">
        <div>
          <h2>Welcome, <span className="gradient-text">{user?.full_name || 'Voter'}</span></h2>
          <p style={{ color: 'var(--text-secondary)' }}>National ID verified and secured.</p>
        </div>
        <div className="glass-card" style={{ padding: '0.5rem 1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Activity size={18} color="var(--success-color)" />
          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Blockchain Network Online</span>
        </div>
      </div>

      <h3 className="mt-2">My Elections</h3>
      {loading && <p style={{ color: 'var(--text-secondary)' }}>Loading elections...</p>}
      {error && <p style={{ color: 'var(--danger-color)' }}>{error}</p>}
      {!loading && !error && elections.length === 0 && (
        <p style={{ color: 'var(--text-secondary)' }}>No active elections at the moment.</p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
        {elections.map(election => (
          <div key={election.id} className="glass-card flex flex-col justify-between">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success-color)' }}></span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 1 }}>{election.status}</span>
              </div>
              <h4>{election.title}</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Ends: {new Date(election.end_time).toLocaleDateString()}</p>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ 
                marginTop: '1.5rem', width: '100%', justifyContent: 'space-between',
                opacity: election.has_voted ? 0.6 : 1,
                cursor: election.has_voted ? 'default' : 'pointer',
                background: election.has_voted ? 'var(--success-color)' : ''
              }}
              disabled={election.has_voted}
              onClick={() => !election.has_voted && navigate(`/vote/${election.id}`)}
            >
              <span>{election.has_voted ? '✓ Vote Casted' : 'Enter Voting Booth'}</span>
              {!election.has_voted && <ChevronRight size={18} />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VoterDashboard;
