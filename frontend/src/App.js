// src/App.js
import React, { useState } from 'react';
import AdminDashboard from './AdminDashboard';
import axios from 'axios';
import './App.css';

const API_URL = '';

function App() {
  const [appView, setAppView] = useState('voter');
  const [view, setView] = useState('verify');
  const [voterId, setVoterId] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('error');

  const candidates = [
    { id: 'CANDIDATE_JOKER',   name: 'The Joker',   tagline: 'Why so serious about policy?' },
    { id: 'CANDIDATE_PENGUIN', name: 'The Penguin', tagline: 'Gotham first, always.' },
    { id: 'CANDIDATE_RIDDLER', name: 'The Riddler', tagline: 'Enigmatic solutions for complex problems.' },
  ];

  const handleVerify = async () => {
    setMessage('');
    try {
      await axios.post(`${API_URL}/authenticate`, { voter_id: voterId });
      setView('vote');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Verification failed.');
      setMessageType('error');
    }
  };

  const handleVote = async (candidateId) => {
    setMessage('');
    try {
      await axios.post(`${API_URL}/vote`, { voter_id: voterId, candidate_id: candidateId });
      setMessage('Your vote has been securely recorded.');
      setMessageType('success');
      setView('voted');
    } catch (error) {
      setMessage(error.response?.data?.message || 'An error occurred.');
      setMessageType('error');
      setView('voted');
    }
  };

  const handleReset = () => {
    setVoterId('');
    setMessage('');
    setView('verify');
  };

  const steps = ['Verify', 'Vote', 'Confirm'];
  const stepIndex = view === 'verify' ? 0 : view === 'vote' ? 1 : 2;

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">
          <span className="nav-logo">⬡</span>
          <span className="nav-title">VOTECHAIN</span>
        </div>
        <div className="nav-links">
          <button
            className={`nav-btn ${appView === 'voter' ? 'active' : ''}`}
            onClick={() => setAppView('voter')}
          >
            Voter Terminal
          </button>
          <button
            className={`nav-btn ${appView === 'admin' ? 'active' : ''}`}
            onClick={() => setAppView('admin')}
          >
            Admin
          </button>
        </div>
      </nav>

      {appView === 'voter' ? (
        <main className="voter-main">
          <div className="voter-container">

            {/* Step indicator */}
            <div className="steps">
              {steps.map((step, i) => (
                <div
                  key={step}
                  className={`step ${i <= stepIndex ? 'active' : ''} ${i < stepIndex ? 'done' : ''}`}
                >
                  <div className="step-dot">
                    {i < stepIndex ? '✓' : i + 1}
                  </div>
                  <span className="step-label">{step}</span>
                  {i < steps.length - 1 && <div className="step-line" />}
                </div>
              ))}
            </div>

            {/* Card */}
            <div className="voter-card">
              {message && (
                <div className={`alert ${messageType}`}>{message}</div>
              )}

              {view === 'verify' && (
                <div className="view-content">
                  <h1 className="view-heading">Verify Identity</h1>
                  <p className="view-sub">Enter your Voter ID to access the ballot.</p>
                  <input
                    type="text"
                    className="voter-input"
                    placeholder="e.g. ID1001"
                    value={voterId}
                    onChange={(e) => setVoterId(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && voterId && handleVerify()}
                  />
                  <button className="btn-primary" onClick={handleVerify} disabled={!voterId}>
                    Verify &amp; Continue →
                  </button>
                </div>
              )}

              {view === 'vote' && (
                <div className="view-content">
                  <h1 className="view-heading">Cast Your Vote</h1>
                  <p className="view-sub">Select one candidate. This action is final and cannot be undone.</p>
                  <div className="candidates-grid">
                    {candidates.map((c) => (
                      <button key={c.id} className="candidate-card" onClick={() => handleVote(c.id)}>
                        <div className="candidate-avatar">{c.name[4]}</div>
                        <div className="candidate-info">
                          <div className="candidate-name">{c.name}</div>
                          <div className="candidate-tagline">{c.tagline}</div>
                        </div>
                        <div className="candidate-arrow">→</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {view === 'voted' && (
                <div className="view-content voted-view">
                  <div className={`voted-icon ${messageType}`}>
                    {messageType === 'success' ? '✓' : '✕'}
                  </div>
                  <h1 className="view-heading">
                    {messageType === 'success' ? 'Vote Recorded' : 'Error'}
                  </h1>
                  <p className="view-sub">{message}</p>
                  <button className="btn-secondary" onClick={handleReset}>
                    Return to Home
                  </button>
                </div>
              )}
            </div>

          </div>
        </main>
      ) : (
        <AdminDashboard />
      )}
    </div>
  );
}

export default App;