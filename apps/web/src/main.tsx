import { applyTextSize } from './lib/ui';
try { applyTextSize(localStorage.getItem('familymenu.size') || 'normal') } catch { /* private mode */ }
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/outfit/latin-800.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/fraunces/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { registerSW } from 'virtual:pwa-register';
import { queryClient, flush } from './lib/data';
import { SheetProvider, ToastProvider } from './lib/ui';
import App from './App';
import { Component, type ReactNode } from 'react';

/** If a screen crashes, drop the saved offline copy and offer a clean reload instead of a blank page. */
class Boundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err } }
  componentDidCatch(err: Error) { console.error(err); try { localStorage.removeItem('familymenu.cache') } catch { /* ignore */ } document.getElementById('loader')?.classList.add('done'); document.querySelector('.ld')?.classList.add('done') }
  render() { return this.state.err ? <div className="auth-wrap" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24 }}><div className="auth"><h1>Something went wrong</h1><p>Your data is safe. Reload to try again.</p><button className="btn p" onClick={() => location.reload()}>Reload</button></div></div> : this.props.children }
}
import './styles.css';

// Offline reading: the week, library and lists are kept on the device between visits.
const persister = createSyncStoragePersister({ storage: window.localStorage, key: 'familymenu.cache', throttleTime: 1000 });
registerSW({ immediate: true, onNeedRefresh() { location.reload() } });
// reload once when a new version takes control of an open page
if ('serviceWorker' in navigator) { const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload() } }) }
flush();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 1000 * 60 * 60 * 24 * 14, buster: 'v2',
      dehydrateOptions: { shouldDehydrateQuery: q => q.queryKey[0] === 'family' || q.queryKey[0] === 'memberships' } }}
      // show the saved copy at once, then always fetch fresh data from the server
      onSuccess={() => { queryClient.invalidateQueries() }}>
      <Boundary><ToastProvider><SheetProvider><App /></SheetProvider></ToastProvider></Boundary>
    </PersistQueryClientProvider>
  </StrictMode>
);
