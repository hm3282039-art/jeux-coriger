import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { SlipProvider } from './context/SlipContext.jsx';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SlipProvider>
          <App />
        </SlipProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
