/* Food rules that are built in: none. The planner adds up and compares with your target, and gives no other advice about what to eat.
   In a copy that is only for you, you can write rules here. diet.js asks for these names:
     has(name, what)          what a rule looks for in a meal, as { fish: true }
     broken(m, more, often)   the rules that a day breaks, as [{ rule: 'fish', slots: ['dinner'] }]. m holds the four meals, more what was added to them
     weekly(has)              true for what is counted from Monday to Sunday; often is that count, without this day
     SAY, WHY, SHORT          what is said about each rule: in full, on an option that would break it, and in two or three words
     EITHER                   two things of which a meal has one or the other, so that the planner asks which. has() then says { choose: true }
     HELP                     a line under "What's in it", in Settings
   Unlike the meals, rules written here do stand on the phone's page, which anybody can read who knows its address. No screens, no saving, no internet. */
export const has = () => ({}), broken = () => [], weekly = () => false;
export const SAY = {}, WHY = {}, SHORT = {}, EITHER = [], HELP = '';
