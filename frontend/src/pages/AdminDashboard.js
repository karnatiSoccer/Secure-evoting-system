import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { ShieldAlert, Users, CheckCircle, XCircle, Plus, StopCircle, BarChart2, Trophy } from 'lucide-react';

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [elections, setElections] = useState([]);
  const [selectedElection, setSelectedElection] = useState('');
  const [votersData, setVotersData] = useState(null);
  const [resultsData, setResultsData] = useState(null);
  const [candidatesData, setCandidatesData] = useState([]);
  const [activeTab, setActiveTab] = useState('voters');
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddCandidateModal, setShowAddCandidateModal] = useState(false);
  const [newCandidate, setNewCandidate] = useState({ name: '', party: '', symbol: '' });
  const [newElection, setNewElection] = useState({
    title: '',
    description: '',
    start_time: '',
    end_time: '',
    status: 'active'
  });

  useEffect(() => {
    fetchElections();
  }, []);

  useEffect(() => {
    if (selectedElection) {
      const el = elections.find(e => e.id === selectedElection);
      if (el?.status === 'ended') {
        if (activeTab === 'voters') setActiveTab('results');
        fetchResults(selectedElection);
      } else {
        setActiveTab('voters');
        setResultsData(null);
      }
      fetchVoters(selectedElection);
      fetchCandidates(selectedElection);
    } else {
      setVotersData(null);
      setResultsData(null);
    }
  }, [selectedElection, elections]);

  // Auto-refresh voters every 15 seconds to show live vote counts
  useEffect(() => {
    if (!selectedElection) return;
    const el = elections.find(e => e.id === selectedElection);
    if (el?.status !== 'active') return;
    const interval = setInterval(() => fetchVoters(selectedElection), 15000);
    return () => clearInterval(interval);
  }, [selectedElection, elections]);

  const fetchElections = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:3001/api/elections', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setElections(res.data);
      if (res.data.length > 0) {
        setSelectedElection(res.data[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch elections', err);
    }
  };

  const fetchCandidates = async (electionId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:3001/api/elections/${electionId}/candidates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCandidatesData(res.data);
    } catch (err) {
      console.error('Failed to fetch candidates', err);
    }
  };

  const fetchVoters = async (electionId) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:3001/api/admin/elections/${electionId}/voters`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setVotersData(res.data);
    } catch (err) {
      console.error('Failed to fetch voters', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchResults = async (electionId) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`http://localhost:3001/api/admin/elections/${electionId}/results`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResultsData(res.data);
    } catch (err) {
      console.error('Failed to fetch results', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleEligibility = async (voterId, isCurrentlyEligible) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `http://localhost:3001/api/admin/elections/${selectedElection}/voters/${voterId}/toggle`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Update local state
      setVotersData(prev => {
        const newVoters = prev.voters.map(v => 
          v.id === voterId ? { ...v, is_eligible: res.data.is_eligible } : v
        );
        return {
          voters: newVoters,
          summary: {
            ...prev.summary,
            eligible: newVoters.filter(v => v.is_eligible).length,
            non_voted: newVoters.filter(v => v.is_eligible && !v.has_voted).length
          }
        };
      });
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to toggle eligibility');
    }
  };

  const handleAddCandidate = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:3001/api/elections/${selectedElection}/candidates`, newCandidate, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setShowAddCandidateModal(false);
      setNewCandidate({ name: '', party: '', symbol: '' });
      fetchCandidates(selectedElection);
      fetchElections(); // refresh candidate_count
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to add candidate');
    }
  };

  const handleDeleteCandidate = async (candidateId) => {
    if (!window.confirm('Remove this candidate?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:3001/api/elections/${selectedElection}/candidates/${candidateId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchCandidates(selectedElection);
      fetchElections();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete candidate');
    }
  };

  const handleEndElection = async () => {
    if (!window.confirm("Are you sure you want to end this election? Voting will be permanently closed and results finalized.")) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(`http://localhost:3001/api/admin/elections/${selectedElection}/end`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchElections();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to end election');
    }
  };

  const handleCreateElection = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:3001/api/elections', newElection, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setShowCreateModal(false);
      setNewElection({ title: '', description: '', start_time: '', end_time: '', status: 'active' });
      fetchElections();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to create election');
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="container flex justify-center items-center" style={{ minHeight: '80vh' }}>
        <div className="glass-card text-center" style={{ maxWidth: '500px' }}>
          <ShieldAlert size={64} color="var(--danger-color)" style={{ margin: '0 auto' }} />
          <h2 className="mt-2">Access Denied</h2>
          <p style={{ color: 'var(--text-secondary)' }}>You must be an administrator to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2><span className="gradient-text">Admin Control Center</span></h2>
          <p style={{ color: 'var(--text-secondary)' }}>Manage election participation and view statistics.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <select 
            className="form-control" 
            value={selectedElection} 
            onChange={(e) => setSelectedElection(e.target.value)}
            style={{ width: '250px' }}
          >
            <option value="" disabled>Select an Election</option>
            {elections.map(e => (
              <option key={e.id} value={e.id}>{e.title} ({e.status})</option>
            ))}
          </select>
          {elections.find(e => e.id === selectedElection)?.status === 'active' && (
            <button className="btn btn-secondary" style={{ borderColor: 'var(--danger-color)', color: 'var(--danger-color)' }} onClick={handleEndElection}>
              <StopCircle size={18} /> End Election
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={18} /> New Election
          </button>
        </div>
      </div>

      {selectedElection && (
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>
          <button 
            onClick={() => setActiveTab('voters')}
            style={{ background: 'none', border: 'none', color: activeTab === 'voters' ? 'var(--accent-color)' : 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.1rem', fontWeight: activeTab === 'voters' ? 'bold' : 'normal', padding: '0.5rem 1rem', borderBottom: activeTab === 'voters' ? '2px solid var(--accent-color)' : 'none' }}
          >
            <Users size={18} style={{ display: 'inline', marginRight: '0.5rem', verticalAlign: 'text-bottom' }}/> Voters
          </button>
          <button 
            onClick={() => setActiveTab('candidates')}
            style={{ background: 'none', border: 'none', color: activeTab === 'candidates' ? 'var(--accent-color)' : 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.1rem', fontWeight: activeTab === 'candidates' ? 'bold' : 'normal', padding: '0.5rem 1rem', borderBottom: activeTab === 'candidates' ? '2px solid var(--accent-color)' : 'none' }}
          >
            <Trophy size={18} style={{ display: 'inline', marginRight: '0.5rem', verticalAlign: 'text-bottom' }}/> Candidates
          </button>
          {elections.find(e => e.id === selectedElection)?.status === 'ended' && (
            <button 
              onClick={() => setActiveTab('results')}
              style={{ background: 'none', border: 'none', color: activeTab === 'results' ? 'var(--accent-color)' : 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.1rem', fontWeight: activeTab === 'results' ? 'bold' : 'normal', padding: '0.5rem 1rem', borderBottom: activeTab === 'results' ? '2px solid var(--accent-color)' : 'none' }}
            >
              <BarChart2 size={18} style={{ display: 'inline', marginRight: '0.5rem', verticalAlign: 'text-bottom' }}/> Final Results
            </button>
          )}
        </div>
      )}

      {loading && <p style={{ color: 'var(--text-secondary)' }}>Loading data...</p>}

      {activeTab === 'voters' && votersData && !loading && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
            <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Total Registered Voters</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 'bold' }}>{votersData.summary.total_voters}</div>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Eligible for Election</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--accent-color)' }}>{votersData.summary.eligible}</div>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Have Voted</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--success-color)' }}>{votersData.summary.voted}</div>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1rem' }}>Pending Vote</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>{votersData.summary.non_voted}</div>
            </div>
          </div>

          <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid var(--glass-border)' }}>
                  <th style={{ padding: '1rem' }}>Voter Name</th>
                  <th style={{ padding: '1rem' }}>Email</th>
                  <th style={{ padding: '1rem', textAlign: 'center' }}>Voting Status</th>
                  <th style={{ padding: '1rem', textAlign: 'center' }}>Eligibility</th>
                </tr>
              </thead>
              <tbody>
                {votersData.voters.map(voter => (
                  <tr key={voter.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--accent-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 'bold' }}>
                          {voter.full_name.charAt(0)}
                        </div>
                        {voter.full_name}
                      </div>
                    </td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>{voter.email}</td>
                    <td style={{ padding: '1rem', textAlign: 'center' }}>
                      {voter.has_voted ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--success-color)', fontSize: '0.9rem', background: 'rgba(16, 185, 129, 0.1)', padding: '0.25rem 0.5rem', borderRadius: '12px' }}>
                          <CheckCircle size={14} /> Voted
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', fontSize: '0.9rem', background: 'rgba(255, 255, 255, 0.05)', padding: '0.25rem 0.5rem', borderRadius: '12px' }}>
                          Pending
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'center' }}>
                      <button 
                        onClick={() => toggleEligibility(voter.id, voter.is_eligible)}
                        disabled={voter.has_voted}
                        style={{
                          background: voter.is_eligible ? 'var(--success-color)' : 'transparent',
                          border: `1px solid ${voter.is_eligible ? 'var(--success-color)' : 'var(--text-secondary)'}`,
                          color: voter.is_eligible ? 'white' : 'var(--text-secondary)',
                          padding: '0.25rem 1rem',
                          borderRadius: '20px',
                          cursor: voter.has_voted ? 'not-allowed' : 'pointer',
                          fontFamily: 'inherit',
                          fontSize: '0.9rem',
                          opacity: voter.has_voted ? 0.5 : 1,
                          transition: 'all 0.2s'
                        }}
                      >
                        {voter.is_eligible ? 'Eligible' : 'Not Eligible'}
                      </button>
                    </td>
                  </tr>
                ))}
                {votersData.voters.length === 0 && (
                  <tr>
                    <td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No registered voters found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'results' && resultsData && !loading && (
        <div className="animate-fade-in">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center', background: 'linear-gradient(145deg, rgba(56, 189, 248, 0.1) 0%, rgba(56, 189, 248, 0.05) 100%)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: '0.5rem' }}>Total Votes Cast</h3>
              <div style={{ fontSize: '3.5rem', fontWeight: 'bold', color: 'var(--text-primary)', textShadow: '0 0 20px rgba(56,189,248,0.3)' }}>{resultsData.election.totalVotes}</div>
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>out of {resultsData.election.totalEligible} eligible voters</p>
            </div>
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center', background: 'linear-gradient(145deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.05) 100%)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: '0.5rem' }}>Voter Turnout</h3>
              <div style={{ fontSize: '3.5rem', fontWeight: 'bold', color: 'var(--success-color)', textShadow: '0 0 20px rgba(16,185,129,0.3)' }}>{resultsData.election.turnout}%</div>
              <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', marginTop: '1rem', overflow: 'hidden' }}>
                <div style={{ width: `${resultsData.election.turnout}%`, height: '100%', background: 'var(--success-color)', borderRadius: '4px' }}></div>
              </div>
            </div>
          </div>

          <h3 className="mb-2" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Trophy color="var(--warning-color)" /> Official Results</h3>
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            {resultsData.candidates.map((candidate, index) => (
              <div key={candidate.id} style={{ marginBottom: '1.5rem', padding: '1rem', background: index === 0 ? 'rgba(234, 179, 8, 0.05)' : 'rgba(255,255,255,0.02)', borderRadius: '12px', border: index === 0 ? '1px solid rgba(234, 179, 8, 0.2)' : '1px solid rgba(255,255,255,0.05)', position: 'relative' }}>
                {index === 0 && resultsData.election.totalVotes > 0 && <div style={{ position: 'absolute', top: '-12px', right: '20px', background: 'var(--warning-color)', color: '#000', padding: '4px 12px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(234,179,8,0.3)' }}>WINNER</div>}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: index === 0 ? 'var(--warning-color)' : 'var(--accent-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '1.2rem', fontWeight: 'bold', color: index === 0 ? '#000' : '#fff' }}>
                      {candidate.symbol || candidate.name.charAt(0)}
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1.2rem' }}>{candidate.name}</h4>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{candidate.party || 'Independent'}</p>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{candidate.votes} <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 'normal' }}>votes</span></div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{candidate.percentage}%</div>
                  </div>
                </div>
                <div style={{ width: '100%', height: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', overflow: 'hidden' }}>
                  <div style={{ width: `${candidate.percentage}%`, height: '100%', background: index === 0 ? 'var(--warning-color)' : 'var(--accent-color)', borderRadius: '6px', transition: 'width 1s ease-out' }}></div>
                </div>
              </div>
            ))}
            {resultsData.candidates.length === 0 && <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>No candidates found for this election.</p>}
          </div>
        </div>
      )}

      {activeTab === 'candidates' && (
        <div className="animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3>Candidates ({candidatesData.length})</h3>
            <button className="btn btn-primary" onClick={() => setShowAddCandidateModal(true)}>
              <Plus size={18} /> Add Candidate
            </button>
          </div>
          <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid var(--glass-border)' }}>
                  <th style={{ padding: '1rem' }}>Name</th>
                  <th style={{ padding: '1rem' }}>Party</th>
                  <th style={{ padding: '1rem' }}>Symbol</th>
                  <th style={{ padding: '1rem', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {candidatesData.map(c => (
                  <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                    <td style={{ padding: '1rem', fontWeight: 600 }}>{c.name}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>{c.party || '—'}</td>
                    <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>{c.symbol || '—'}</td>
                    <td style={{ padding: '1rem', textAlign: 'center' }}>
                      <button onClick={() => handleDeleteCandidate(c.id)} style={{ background: 'none', border: '1px solid var(--danger-color)', color: 'var(--danger-color)', padding: '0.25rem 0.75rem', borderRadius: '8px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.85rem' }}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {candidatesData.length === 0 && (
                  <tr><td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No candidates yet. Add candidates so voters can vote.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAddCandidateModal && (
        <div className="modal-overlay">
          <div className="modal-content text-left">
            <h3 className="mb-2">Add Candidate</h3>
            <form onSubmit={handleAddCandidate}>
              <div className="form-group">
                <label>Candidate Name</label>
                <input type="text" className="form-control" value={newCandidate.name} onChange={(e) => setNewCandidate({...newCandidate, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Party</label>
                <input type="text" className="form-control" value={newCandidate.party} onChange={(e) => setNewCandidate({...newCandidate, party: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Symbol / Abbreviation</label>
                <input type="text" className="form-control" value={newCandidate.symbol} onChange={(e) => setNewCandidate({...newCandidate, symbol: e.target.value})} placeholder="e.g. A, BJP, INC" />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowAddCandidateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Add Candidate</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content text-left">
            <h3 className="mb-2">Create New Election</h3>
            <form onSubmit={handleCreateElection}>
              <div className="form-group">
                <label>Election Title</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={newElection.title} 
                  onChange={(e) => setNewElection({...newElection, title: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea 
                  className="form-control" 
                  value={newElection.description} 
                  onChange={(e) => setNewElection({...newElection, description: e.target.value})} 
                  rows="3"
                />
              </div>
              <div className="form-group">
                <label>Start Date & Time</label>
                <input 
                  type="datetime-local" 
                  className="form-control" 
                  value={newElection.start_time} 
                  onChange={(e) => setNewElection({...newElection, start_time: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>End Date & Time</label>
                <input 
                  type="datetime-local" 
                  className="form-control" 
                  value={newElection.end_time} 
                  onChange={(e) => setNewElection({...newElection, end_time: e.target.value})} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  className="form-control"
                  value={newElection.status}
                  onChange={(e) => setNewElection({...newElection, status: e.target.value})}
                >
                  <option value="active">Active (voters can vote now)</option>
                  <option value="upcoming">Upcoming (not yet open)</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Create Election
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
