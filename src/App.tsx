import './App.css';
import './styles/global.css';

import Photobooth from './components/Photobooth';

const logoSrc = '/assets/logo/jiggleduo-logo.png';

function App() {
  return (
    <div className="App">
      <header className="app-header">
        <img
          src={logoSrc}
          alt="JiggleDuo Logo"
          className="app-logo"
        />

        <h1>JiggleDuo Photobooth</h1>
      </header>

      <main className="app-main">
        <Photobooth />
      </main>
    </div>
  );
}

export default App;
