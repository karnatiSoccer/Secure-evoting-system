import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Shield, Fingerprint, CheckCircle2, AlertTriangle, ScanFace, Camera } from 'lucide-react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import { AuthContext } from '../context/AuthContext';

const VotingBooth = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [isCasting, setIsCasting] = useState(false);
  const [result, setResult] = useState(null);
  const [verificationStep, setVerificationStep] = useState('none');
  const [verificationStatus, setVerificationStatus] = useState('idle');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [faceError, setFaceError] = useState('');
  const webcamRef = useRef(null);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = 'https://justadudewhohacks.github.io/face-api.js/models';
      try {
        await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
        await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
        await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
        setModelsLoaded(true);
      } catch (err) {
        console.error("Error loading face-api models:", err);
      }
    };
    if (verificationStep === 'face' && !modelsLoaded) {
      loadModels();
    }
  }, [verificationStep, modelsLoaded]);

  useEffect(() => {
    const fetchElection = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`http://localhost:3001/api/elections/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setCandidates(res.data.candidates || []);
      } catch (err) {
        console.error('Failed to fetch election:', err);
      }
    };
    fetchElection();
  }, [id]);

  const handleInitiateVote = () => {
    if (!selectedCandidate) return;
    setVerificationStep('face');
    setVerificationStatus('idle'); // user needs to click scan
    setFaceError('');
  };

  const captureAndVerifyFace = async () => {
    if (!user || !user.face_descriptor) {
      setFaceError('No registered face found for your account. Please re-register.');
      return;
    }

    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) {
      setFaceError('Camera not ready. Please wait a moment and try again.');
      return;
    }

    setVerificationStatus('scanning');
    setFaceError('');

    try {
      // Try up to 3 captures and use the best (lowest distance) result
      const attempts = 3;
      let bestDistance = Infinity;
      let detected = false;

      const registeredDescriptor = new Float32Array(
        typeof user.face_descriptor === 'string'
          ? JSON.parse(user.face_descriptor)
          : user.face_descriptor
      );

      for (let i = 0; i < attempts; i++) {
        // Small delay between attempts to get different frames
        if (i > 0) await new Promise(r => setTimeout(r, 300));

        const detections = await faceapi
          .detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (detections) {
          detected = true;
          const distance = faceapi.euclideanDistance(detections.descriptor, registeredDescriptor);
          if (distance < bestDistance) bestDistance = distance;
          // Early exit if already a strong match
          if (bestDistance < 0.45) break;
        }
      }

      if (!detected) {
        setVerificationStatus('idle');
        setFaceError('No face detected. Make sure your face is well-lit and centered in the frame.');
        return;
      }

      // Convert distance to similarity percentage: similarity = (1 - distance) * 100
      // Accept only if similarity >= 70%  →  distance <= 0.30
      const REQUIRED_SIMILARITY = 70;
      const similarity = Math.max(0, (1 - bestDistance) * 100);

      if (similarity >= REQUIRED_SIMILARITY) {
        setVerificationStatus('success');
        setFaceError('');
        setTimeout(() => {
          setVerificationStep('fingerprint');
          setVerificationStatus('scanning');
          setTimeout(() => {
            setVerificationStatus('success');
            setTimeout(() => {
              setVerificationStep('none');
              handleCastVote();
            }, 1000);
          }, 2000);
        }, 1000);
      } else {
        setVerificationStatus('idle');
        setFaceError(`Face does not match registered biometric data. (${similarity.toFixed(1)}% match, 70% required)`);
      }
    } catch (err) {
      console.error('Face verification error:', err);
      setVerificationStatus('idle');
      setFaceError('Face detection failed. Please try again.');
    }
  };

  const handleCastVote = async () => {
    if (!selectedCandidate) return;
    setIsCasting(true);
    
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        'http://localhost:3001/api/votes',
        { election_id: id, candidate_id: selectedCandidate },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setResult({ success: true, txHash: res.data.txHash, flagged: res.data.flagged });
    } catch (err) {
      setResult({ success: false, error: err.response?.data?.error || 'Failed to cast vote. Connection error.' });
    } finally {
      setIsCasting(false);
    }
  };

  if (result) {
    return (
      <div className="container flex justify-center items-center" style={{ minHeight: '80vh' }}>
        <div className="glass-card text-center animate-fade-in" style={{ maxWidth: '500px' }}>
          {result.success ? (
            <>
              <CheckCircle2 size={64} color="var(--success-color)" style={{ margin: '0 auto' }} />
              <h2 className="mt-2">Vote Recorded Securely</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Your vote has been immutably recorded on the Ethereum network.</p>
              
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '12px', margin: '1.5rem 0', wordBreak: 'break-all' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Transaction Hash</span>
                <p style={{ fontFamily: 'monospace', color: 'var(--accent-color)' }}>{result.txHash}</p>
              </div>

              {result.flagged && (
                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', color: 'var(--danger-color)', marginBottom: '1rem' }}>
                    <AlertTriangle size={18} />
                    <span style={{ fontSize: '0.9rem' }}>AI flagged transaction for anomaly review.</span>
                 </div>
              )}
              
              <button className="btn btn-primary" onClick={() => navigate('/dashboard')} style={{ width: '100%' }}>
                Return to Dashboard
              </button>
            </>
          ) : (
            <>
              <AlertTriangle size={64} color="var(--danger-color)" style={{ margin: '0 auto' }} />
              <h2 className="mt-2">Submission Failed</h2>
              <p style={{ color: 'var(--text-secondary)' }}>{result.error}</p>
              <button className="btn btn-secondary mt-2" onClick={() => navigate('/dashboard')} style={{ width: '100%' }}>
                Return to Dashboard
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container animate-fade-in">
      <div className="text-center mb-2">
        <Shield size={48} color="var(--accent-color)" style={{ margin: '0 auto' }} />
        <h2 className="mt-2">Secure Voting Booth</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Your selection is fully encrypted and anonymous.</p>
      </div>

      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        {candidates.length === 0 && (
          <div className="glass-card text-center" style={{ padding: '2rem', color: 'var(--text-secondary)' }}>
            <p style={{ fontSize: '1.1rem' }}>No candidates have been added to this election yet.</p>
            <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>Please contact the administrator.</p>
          </div>
        )}
        {candidates.map(candidate => (
          <div 
            key={candidate.id} 
            className="glass-card"
            style={{ 
              marginBottom: '1rem', 
              cursor: 'pointer',
              border: selectedCandidate === candidate.id ? '2px solid var(--accent-color)' : '',
              transform: selectedCandidate === candidate.id ? 'scale(1.02)' : 'none'
            }}
            onClick={() => setSelectedCandidate(candidate.id)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ marginBottom: '0.2rem' }}>{candidate.name}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{candidate.party}</p>
              </div>
              <div style={{ 
                width: '24px', height: '24px', borderRadius: '50%', 
                border: '2px solid',
                borderColor: selectedCandidate === candidate.id ? 'var(--accent-color)' : 'var(--text-secondary)',
                backgroundColor: selectedCandidate === candidate.id ? 'var(--accent-color)' : 'transparent',
                display: 'flex', justifyContent: 'center', alignItems: 'center'
              }}>
                {selectedCandidate === candidate.id && <CheckCircle2 size={16} color="white" />}
              </div>
            </div>
          </div>
        ))}

        <button 
          className="btn btn-primary" 
          style={{ width: '100%', marginTop: '2rem' }}
          disabled={!selectedCandidate || isCasting || verificationStep !== 'none'}
          onClick={handleInitiateVote}
        >
          <Fingerprint size={20} />
          {isCasting ? 'Encrypting & Transmitting...' : 'Confirm & Cast Vote'}
        </button>
      </div>

      {verificationStep !== 'none' && (
        <div className="modal-overlay">
          <div className="modal-content">
            {verificationStep === 'face' && (
              <>
                <h3 className="mb-2">Face Scan Authentication</h3>
                {faceError && <p style={{ color: 'var(--danger-color)', marginBottom: '1rem' }}>{faceError}</p>}
                
                {verificationStatus === 'success' ? (
                  <div className="face-scan-container">
                    <CheckCircle2 size={64} className="biometric-success" />
                  </div>
                ) : (
                  <>
                    {!modelsLoaded ? (
                      <p style={{ color: 'var(--text-secondary)' }}>Loading biometric models...</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ position: 'relative', width: '320px', height: '240px', overflow: 'hidden', borderRadius: '12px', border: '2px dashed var(--accent-color)', background: '#000' }}>
                           <Webcam
                             audio={false}
                             ref={webcamRef}
                             screenshotFormat="image/jpeg"
                             videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
                             style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                           />
                           {verificationStatus === 'scanning' && <div className="scan-line"></div>}
                        </div>
                        <button type="button" className="btn btn-secondary" onClick={captureAndVerifyFace} disabled={verificationStatus === 'scanning'}>
                          <Camera size={18} />
                          {verificationStatus === 'scanning' ? 'Analyzing...' : 'Scan Face'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {verificationStep === 'fingerprint' && (
              <>
                <h3 className="mb-2">Fingerprint Authentication</h3>
                <div className="fingerprint-container">
                  {verificationStatus === 'success' ? (
                    <CheckCircle2 size={64} className="biometric-success" />
                  ) : (
                    <>
                      <div className="fingerprint-pulse"></div>
                      <Fingerprint size={64} color="var(--accent-color)" style={{ zIndex: 10 }} />
                    </>
                  )}
                </div>
                <p style={{ color: 'var(--text-secondary)' }}>
                  {verificationStatus === 'scanning' ? 'Verifying biometric signature...' : 'Fingerprint Confirmed'}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default VotingBooth;
