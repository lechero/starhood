import { Title } from '@solidjs/meta';
import { Loading } from 'solid-js';

import { SignInNote } from './components/Account';
import { TopBar } from './components/TopBar';
import { Router } from './router';
import './App.css';

export default function App() {
  return (
    <Router>
      {(props) => (
        <>
          <Title>Void Mogul</Title>
          <TopBar />
          <SignInNote />
          <Loading fallback={<PageLoading />}>{props.children}</Loading>
        </>
      )}
    </Router>
  );
}

function PageLoading() {
  return (
    <main class="grid min-h-dvh place-items-center text-muted">
      <p class="tabular text-xs tracking-widest uppercase">Loading…</p>
    </main>
  );
}
