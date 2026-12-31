/* The meals to choose from, the target and a note, as they are built in: none. Everybody adds their own in the planner, under Settings, Your meals.
   In a copy that is only for you, you can fill them in here instead:
     AIM     { breakfast: 'something light' }     a few words under the name of a meal: breakfast, lunch, evening or dinner
     TARGET  { kcal: [1900, 2100], protein: [110, 140] }     from and to, for a day
     MEALS   [{ id: 'toast', meal: 'breakfast', name: 'Egg toast', what: '2 eggs, 2 slices of bread', kcal: 430, protein: 22, top: true }]     top: one of your top picks
     FILL    [{ id: 'apple', name: 'An apple', kcal: 95, protein: 0 }]     offered on a day that is under the target
   They never get onto the phone's page, which anybody can read who knows its address (tools/phone-site.mjs): the PC sends them inside the locked plan (shared/phone.js). */
export const AIM = {}, TARGET = null, NOTE = '', MEALS = [], FILL = [];
