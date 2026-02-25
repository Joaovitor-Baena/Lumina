import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { FocusPill } from "./components/FocusPill";
import { getCurrentWindow } from '@tauri-apps/api/window';
import './index.css'; // ESTA LINHA É CRUCIAL PARA O TAILWIND FUNCIONAR

const init = async () => {
  const currentWindow = getCurrentWindow();

  if (currentWindow.label === 'pill') {
    document.body.style.background = 'transparent';
    document.body.style.backgroundColor = 'transparent';
  }

  ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
      {currentWindow.label === 'pill' ? <FocusPill /> : <App />}
    </React.StrictMode>
  );
};

init().catch(console.error);
