import { useState } from 'react';
import { api, setToken } from '../api.js';

export default function Login({ onLogin }) {
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const { token, role } = await api('/auth/login', Object.fromEntries(new FormData(e.target)));
      setToken(token);
      onLogin(role);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="card login-form" onSubmit={submit}>
      <h2>Sign in to LabSlot</h2>
      <p>Use your student or staff account to book lab equipment.</p>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password" required />
      <button type="submit">Log in</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}