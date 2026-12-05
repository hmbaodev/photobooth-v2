import './App.css';
import './styles/global.css';

import Photobooth from './components/Photobooth';

function App() {
  return (
    <div className="App">
      <header className="app-header">
        <img src="/logo-moon-in-starlight.png" className="app-logo" />
        <h1>Moon in Starlight</h1>
      </header>

      <main className="app-main">
        <Photobooth />
      </main>
    </div>
  );
}

export default App;
