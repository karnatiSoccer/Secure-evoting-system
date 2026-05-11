import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import Login from './pages/Login';
import VoterDashboard from './pages/VoterDashboard';
import VotingBooth from './pages/VotingBooth';
import AdminDashboard from './pages/AdminDashboard';
import { Shield } from 'lucide-react';
import './index.css';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = React.useContext(AuthContext);
  if (loading) return <div style={{ color: 'white', textAlign: 'center', marginTop: '20vh' }}>Verifying Identity...</div>;
  if (!user) return <Navigate to="/login" />;
  return children;
};

const Navigation = () => {
  const { user, logout } = React.useContext(AuthContext);
  
  return (
    <nav className="navbar">
      <Link to="/" className="nav-brand">
        <Shield color="var(--accent-color)" />
        <span className="gradient-text">E-VoteSec</span>
      </Link>
      <div className="nav-links">
        {user ? (
          <>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{user.email}</span>
            {user.role === 'admin' && (
              <Link to="/admin" className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem', borderColor: 'var(--accent-color)', color: 'var(--accent-color)' }}>Admin Panel</Link>
            )}
            <button className="btn btn-secondary" onClick={logout} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>Disconnect</button>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>Secure Login</Link>
        )}
      </div>
    </nav>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="app-container">
          <Navigation />
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <VoterDashboard />
              </ProtectedRoute>
            } />
            <Route path="/vote/:id" element={
              <ProtectedRoute>
                <VotingBooth />
              </ProtectedRoute>
            } />
            <Route path="/admin" element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            } />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
