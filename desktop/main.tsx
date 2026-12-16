import {createRoot} from 'react-dom/client';
import '../app/globals.css';
import '../app/modern-career.css';
import WorldClient from '../app/play/world-client';
createRoot(document.getElementById('root')!).render(<WorldClient/>);
