import React from 'react';
import ReactDOM from 'react-dom/client';
import {I18nProvider} from './i18n/I18n';
import './styles.css';

const Entry = React.lazy(() => import.meta.env.MODE === "team"
  ? import("./features/team/TeamApp")
  : import("./features/projects/WorkspaceApp"));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <React.Suspense fallback={null}><Entry /></React.Suspense>
    </I18nProvider>
  </React.StrictMode>,
);
