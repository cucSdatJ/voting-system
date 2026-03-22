// src/Login.js
import React, { useState } from 'react';

function Login({ onLogin, message }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin(username, password);
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-icon">🔐</div>
        <h2 className="login-heading">ADMIN LOGIN</h2>
        <p className="login-sub">Restricted access — authorized personnel only.</p>

        <form className="login-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="login-input"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
          <input
            type="password"
            className="login-input"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button type="submit" className="login-btn">
            Sign In →
          </button>
        </form>

        {message && <div className="login-alert">{message}</div>}
      </div>
    </div>
  );
}

export default Login;