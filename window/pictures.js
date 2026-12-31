/* Loads every picture completely before anything is drawn. In the original they were packed inside the page, so they were always there;
   as files they could still be arriving, and the engine then decodes them more roughly. They are kept, so they never load twice. */
import { pictures } from './looks.js';   /* the background */
const NAMES = ['front', 'back', 'front-big', 'back-big'].flatMap((n) => [`body-${n}-dark.webp`, `body-${n}-lit.webp`]);
const kept = window.plannerPictures = NAMES.map((name) => { const i = new Image(); i.src = '/look/media/' + name; return i; });
/* A missing picture must never stop the planner from opening. */
await Promise.allSettled([pictures(), ...kept.map((i) => i.decode())]);
