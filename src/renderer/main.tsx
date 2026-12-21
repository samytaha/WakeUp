import { createRoot } from 'react-dom/client';
import { MainApp } from './components/MainApp';
import { PopupView } from './components/PopupView';
import './styles.css';

// One bundle, two windows: "#/popup/<key>" renders a reminder popup, anything else the main window.
const popup = /^#\/popup\/(.+)$/.exec(location.hash);
document.body.classList.add(popup ? 'is-popup' : 'is-main');
createRoot(document.getElementById('root')!).render(popup ? <PopupView pendingKey={decodeURIComponent(popup[1])} /> : <MainApp />);
