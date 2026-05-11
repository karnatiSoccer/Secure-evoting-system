import React, { useState, useContext, useEffect, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, UserPlus, Camera } from 'lucide-react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import axios from 'axios';

const Login = () => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    national_id: ''
  });
  
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const webcamRef = useRef(null);
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);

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
    if (isRegistering && !modelsLoaded) {
      loadModels();
    }
  }, [isRegistering, modelsLoaded]);

  const captureFace = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) {
      setError('Camera not ready. Please wait a moment and try again.');
      return;
    }

    setIsCapturing(true);
    setError('');

    try {
      // Try multiple times and pick the best detection
      let bestDetection = null;

      for (let i = 0; i < 3; i++) {
        if (i > 0) await new Promise(r => setTimeout(r, 300));
        const detection = await faceapi
          .detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
          .withFaceLandmarks()
          .withFaceDescriptor();
        if (detection) {
          bestDetection = detection;
          break;
        }
      }

      if (bestDetection) {
        setFaceDescriptor(Array.from(bestDetection.descriptor));
        setError('');
      } else {
        setError('No face detected. Make sure your face is well-lit and centered in the frame.');
      }
    } catch (err) {
      console.error('Face capture error:', err);
      setError('Face capture failed. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegistering) {
        if (!faceDescriptor) {
          setError('Please capture your face to register.');
          return;
        }
        await axios.post('http://localhost:3001/api/auth/register', { ...formData, face_descriptor: JSON.stringify(faceDescriptor) });
        // Automatically log in after registration
        await login(formData.email, formData.password);
        navigate('/dashboard');
      } else {
        await login(formData.email, formData.password);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials or server error.');
    }
  };

  return (
    <div className="container flex justify-center items-center" style={{ minHeight: '80vh' }}>
      <div className="glass-card animate-fade-in" style={{ width: '100%', maxWidth: '400px' }}>
        <div className="text-center mb-2">
          {isRegistering ? <UserPlus size={48} color="var(--accent-color)" /> : <ShieldCheck size={48} color="var(--accent-color)" />}
          <h2 className="mt-2"><span className="gradient-text">{isRegistering ? 'Register Voter' : 'Secure Login'}</span></h2>
          <p style={{ color: 'var(--text-secondary)' }}>{isRegistering ? 'Enroll in the National E-Voting Portal' : 'Access the National E-Voting Portal'}</p>
        </div>
        
        {error && <div style={{ color: 'var(--danger-color)', marginBottom: '1rem', textAlign: 'center' }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          {isRegistering && (
            <>
              <div className="form-group">
                <label>Full Name</label>
                <input type="text" name="full_name" className="form-control" value={formData.full_name} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>National ID Number</label>
                <input type="text" name="national_id" className="form-control" value={formData.national_id} onChange={handleChange} required />
              </div>
              
              <div className="form-group" style={{ textAlign: 'center' }}>
                <label>Face Biometric Registration</label>
                {faceDescriptor ? (
                  <div style={{ color: 'var(--success-color)', padding: '1rem', border: '1px solid var(--success-color)', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.1)' }}>
                    Face captured successfully!
                  </div>
                ) : (
                  <>
                    {!modelsLoaded ? (
                      <div style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Loading biometric models...</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                        <Webcam
                          audio={false}
                          ref={webcamRef}
                          screenshotFormat="image/jpeg"
                          videoConstraints={{ width: 640, height: 480, facingMode: 'user' }}
                          style={{ width: '100%', borderRadius: '12px', border: '2px solid var(--glass-border)' }}
                        />
                        <button type="button" className="btn btn-secondary" onClick={captureFace} disabled={isCapturing}>
                          <Camera size={18} />
                          {isCapturing ? 'Analyzing...' : 'Capture Face'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          
          <div className="form-group">
            <label>Email Address</label>
            <input type="email" name="email" className="form-control" value={formData.email} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Secure Password</label>
            <input type="password" name="password" className="form-control" value={formData.password} onChange={handleChange} required />
          </div>
          
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
            {isRegistering ? 'Enroll Identity' : 'Authenticate Identity'}
          </button>
        </form>
        
        <div className="text-center mt-2">
          <button 
            type="button" 
            style={{ background: 'none', border: 'none', color: 'var(--accent-color)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.9rem' }}
            onClick={() => { setIsRegistering(!isRegistering); setError(''); }}
          >
            {isRegistering ? 'Already enrolled? Secure Login' : 'Need to enroll? Register Identity'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
