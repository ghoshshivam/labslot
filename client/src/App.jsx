import { useState } from 'react';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);

  return (
    <main>
      <h1>LabSlot</h1>
      {loggedIn ? <Dashboard /> : <Login onLogin={() => setLoggedIn(true)} />}
    </main>
  );
}