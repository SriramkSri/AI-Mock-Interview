import { useEffect, useState } from 'react';
import Setup from './components/Setup.jsx';
import Interview from './components/Interview.jsx';
import Report from './components/Report.jsx';

// Tiny hash router: #/  |  #/interview/:id  |  #/report/:id
function parseHash() {
  const m = window.location.hash.match(/^#\/(interview|report)\/(\d+)$/);
  return m ? { view: m[1], id: Number(m[2]) } : { view: 'setup', id: null };
}

export default function App() {
  const [route, setRoute] = useState(parseHash);

  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <a href="#/" className="brand">
          <span className="logo">AI</span> Interview Practice
        </a>
      </header>
      <main className="container">
        {route.view === 'setup' && <Setup />}
        {route.view === 'interview' && <Interview key={route.id} id={route.id} />}
        {route.view === 'report' && <Report key={route.id} id={route.id} />}
      </main>
    </div>
  );
}
