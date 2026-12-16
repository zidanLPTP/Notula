import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './styles/index.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { RuteAplikasi } from './app/RuteAplikasi.js';
import { BatasGalat } from './components/BatasGalat.js';
import { PenyediaTema } from './hooks/useTema.js';

const klienQuery = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BatasGalat>
      <PenyediaTema>
        <QueryClientProvider client={klienQuery}>
          <BrowserRouter>
            <RuteAplikasi />
          </BrowserRouter>
        </QueryClientProvider>
      </PenyediaTema>
    </BatasGalat>
  </StrictMode>,
);
