import { useState } from 'react';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';
import Admin from './components/Admin.jsx';

export default function App() {
  const [role, setRole] = useState('');

  return (
    <main>
      <h1>LabSlot</h1>
      {!role ? <Login onLogin={setRole} /> : role === 'staff' ? <Admin /> : <Dashboard />}
    </main>
  );
}