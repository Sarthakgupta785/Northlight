/* Puts the shared rules where the original's own code looks for them. */
import dates from '/shared/dates.js';
import typing from '/shared/typing.js';
import sentence from '/shared/sentence.js';
import commands from '/shared/commands.js';
import calendar from '/shared/calendar-files.js';
import workout from '/shared/workout.js';

window.WP = { dates, mend: typing, parse: sentence, change: commands, ics: calendar, train: workout };
