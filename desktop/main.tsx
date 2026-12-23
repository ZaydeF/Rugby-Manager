import {createRoot} from 'react-dom/client';
import '../app/globals.css';
import '../app/modern-career.css';
import Launcher from './launcher';
createRoot(document.getElementById('root')!).render(<Launcher/>);
