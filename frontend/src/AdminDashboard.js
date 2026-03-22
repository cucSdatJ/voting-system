// src/AdminDashboard.js
import React, { useState, useEffect} from 'react';
import axios from 'axios';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import Login from './Login';
import {io} from 'socket.io-client';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

axios.defaults.withCredentials = true;
const API_URL = '';

// ── Voter Modal ──────────────────────────────────────────────
function VoterModal({ candidate, voters, total, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="modal-label">Voters for</p>
            <h3 className="modal-title">{candidate}</h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="modal-count">{total} vote{total !== 1 ? 's' : ''}</span>
            <button className="modal-close" onClick={onClose}>✕</button>
          </div>
        </div>
        <div className="modal-body">
          {voters.length === 0 ? (
            <p className="modal-empty">No voters recorded yet.</p>
          ) : (
            <ul className="voter-list">
              {voters.map((v, i) => (
                <li key={v.voter_id} className="voter-row">
                  <span className="voter-index">{String(i + 1).padStart(2, '0')}</span>
                  <div className="voter-info">
                    <span className="voter-name">{v.name}</span>
                    <span className="voter-id">{v.voter_id}</span>
                  </div>
                  <span className="voter-check">✓</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Dashboard ───────────────────────────────────────────
function AdminDashboard() {
  const [chartData, setChartData] = useState({ labels: [], datasets: [] });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [message, setMessage] = useState('');
  const [totalVotes, setTotalVotes] = useState(0);
  const [modal, setModal] = useState(null);
  const [loadingModal, setLoadingModal] = useState(false);
  const [connected, setConnected] = useState(false);
  const chartRef = React.createRef();
  const handleLogin = async (username, password) => {
    setMessage('');
    try {
      await axios.post(`${API_URL}/login`, { username, password });
      setIsAuthenticated(true);
    } catch {
      setMessage('Invalid credentials. Please try again.');
    }
  };

  const handleCandidateClick = async (candidateId) => {
    if (!candidateId) return;
    setLoadingModal(true);
    try {
      const res = await axios.get(`${API_URL}/results/${encodeURIComponent(candidateId)}/voters`);
      setModal({ candidate: candidateId, voters: res.data.voters, total: res.data.total });
    } catch (err) {
      console.error('Failed to fetch voters:', err);
    } finally {
      setLoadingModal(false);
    }
  };

  // Effect 1: check session on mount
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        await axios.get(`${API_URL}/status`);
        setIsAuthenticated(true);
      } catch {
        setIsAuthenticated(false);
      }
    };
    checkAuthStatus();
  }, []);

  // Effect 2: poll results when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    const BAR_COLORS    = ['rgba(0,207,255,0.7)', 'rgba(0,229,160,0.7)', 'rgba(255,184,0,0.7)', 'rgba(255,77,114,0.7)'];
    const BORDER_COLORS = ['#00CFFF', '#00E5A0', '#FFB800', '#FF4D72'];

    const updateChart = (results) => {
        const labels = Object.keys(results);
        const data = Object.values(results);
        setTotalVotes(data.reduce((a, b) => a + b, 0));
        setChartData({
          labels,
          datasets: [{
            label: 'Votes',
            data,
            backgroundColor: labels.map((_, i) => BAR_COLORS[i % BAR_COLORS.length]),
            borderColor: labels.map((_, i) => BORDER_COLORS[i % BORDER_COLORS.length]),
            borderWidth: 1,
            borderRadius: 8,
            borderSkipped: false,
          }],
        });
    };
    const socket = io();
    axios.get(`${API_URL}/results`).then(res => updateChart(res.data)).catch(() => {});
    socket.on('result_update', (data) => updateChart(data));
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false)
    );

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: true,
    onClick: (_event, elements) => {
      if (elements.length > 0) {
        const candidate = chartData.labels[elements[0].index];
        handleCandidateClick(candidate);
      }
    },
    onHover: (event, elements) => {
      if (event.native) {
        event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
      }
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0C1426',
        borderColor: 'rgba(0,207,255,0.2)',
        borderWidth: 1,
        titleColor: '#E8EFF8',
        bodyColor: '#00CFFF',
        titleFont: { family: 'Outfit', size: 13, weight: '500' },
        bodyFont:  { family: 'Outfit', size: 14, weight: '600' },
        padding: 12,
        callbacks: {
          label: (ctx) => ` ${ctx.parsed.y} vote${ctx.parsed.y !== 1 ? 's' : ''} · click to view`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: '#5A6B8A', font: { family: 'Outfit', size: 12, weight: '500' } },
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.04)' },
        border: { display: false },
        ticks: { color: '#5A6B8A', font: { family: 'Outfit', size: 12 }, stepSize: 1 },
        beginAtZero: true,
      },
    },
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} message={message} />;
  }

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">LIVE RESULTS</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
            {totalVotes} total vote{totalVotes !== 1 ? 's' : ''} · real-time updates
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="live-badge" style={{borderColor:  connected ? 'rgba(0,229,160,0.2)' : 'rgba(255,77,114,0.2)'}}>
            <div className="live-dot" style={{background: connected? 'var(--success)' : 'var(--danger)'}} />
            {connected ? 'Live' : 'Reconnecting...'}
          </div>
          <button
            className="dashboard-logout"
            onClick={async () => {
              try { await axios.post(`${API_URL}/logout`); } finally {
                setIsAuthenticated(false);
              }
            }}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="chart-card">
        {chartData.labels.length === 0 ? (
          <div className="chart-empty">
            <p style={{ fontSize: 32, marginBottom: 12 }}>🗳️</p>
            <p>No votes recorded yet.</p>
            <p style={{ marginTop: 4, fontSize: 12 }}>
              Results will appear here once voters start casting ballots.
            </p>
          </div>
        ) : (
          <>
            <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 16 }}>
              Click on a bar to see who voted for that candidate.
            </p>
            <Bar ref={chartRef} options={chartOptions} data={chartData} />
          </>
        )}
      </div>

      {loadingModal && (
        <div className="modal-overlay">
          <p style={{ color: 'var(--accent)', fontSize: 14, fontFamily: 'Outfit, sans-serif' }}>
            Loading...
          </p>
        </div>
      )}

      {modal && (
        <VoterModal
          candidate={modal.candidate}
          voters={modal.voters}
          total={modal.total}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

export default AdminDashboard;