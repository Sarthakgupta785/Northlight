/* Starts the planner, or first the lock (lock.js). While everything is locked, none of the planner is loaded. */
import './looks.js';
import { opened } from './lock.js';

await opened();
try { await import('./parts.js'); if (window.planner.pin().fresh) window.WP.app.newPin(); } catch (e) { if (window.planner.pin().locked) location.reload(); else throw e; }   /* it was locked again in the same moment */
