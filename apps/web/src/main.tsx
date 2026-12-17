import '@fontsource/gochi-hand/latin-400.css';
import '@fontsource/patrick-hand/latin-400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { registerSW } from 'virtual:pwa-register';
import { queryClient, flush } from './lib/data';
import { SheetProvider, ToastProvider } from './lib/ui';
import App from './App';
import './styles.css';

// Offline reading: the week, library and lists are kept on the device between visits.
const persister = createSyncStoragePersister({ storage: window.localStorage, key: 'familymenu.cache', throttleTime: 1000 });
registerSW({ immediate: true });
flush();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 1000 * 60 * 60 * 24 * 14, buster: 'v2',
      dehydrateOptions: { shouldDehydrateQuery: q => q.queryKey[0] === 'family' || q.queryKey[0] === 'memberships' } }}>
      <ToastProvider><SheetProvider><App /></SheetProvider></ToastProvider>
    </PersistQueryClientProvider>
  </StrictMode>
);
