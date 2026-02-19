import React, { useState } from "react";
import * as api from "../api";
import "./LoginScreen.css";

export function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = username.trim();
      const pass = password.trim();
      await api.login(user, pass); // 👈 backend validates
      api.setAuth(btoa(`${user}:${pass}`)); // store for future
      onLogin();
    } catch (err) {
      api.setAuth(null);
      setError("Invalid username or password");
    } finally {
      setLoading(false);
    }
  };

  /* const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
  
    try {
      await api.login(username, password); // 👈 explicit
      onLogin();
    } catch {
      setError('Invalid username or password');
    } finally {
      setLoading(false);
    }
  };
   */
  /* const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter username and password');
      return;
    }
    setLoading(true);
    try {
      api.setAuth(btoa(`${username.trim()}:${password}`));
      await api.listAnnotations();
      onLogin();
    } catch (err) {
      api.setAuth(null);
      setError(err?.message === 'Failed to list annotations' ? 'Invalid username or password' : err?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }; */

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1 className="login-title">VIPOS</h1>
        <p className="login-subtitle">Sign in to annotate</p>
        <form onSubmit={handleSubmit} className="login-form">
          <label className="login-label">
            Username
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              className="login-input"
              disabled={loading}
            />
          </label>
          <label className="login-label">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="login-input"
              disabled={loading}
            />
          </label>
          {error && <p className="login-error">{error}</p>}
          <button
            type="submit"
            className="btn btn-primary login-submit"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
