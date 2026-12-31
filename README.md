# Northlight

A day planner for Windows that keeps your data on your own PC. You type your day in plain sentences, and tasks, meals, workouts, habits, savings and money end up in one place. A small companion page on the iPhone brings the reminders, also while the PC is off.

![Today: the day in one line, with the workout, water, habits and the focus timer](docs/pictures/today.jpg)

> "Northlight" is a working name. This started as one person's planner, so some things are the way one person likes them: amounts are in rupees, the texts are English only, and a day ends at 6:00 AM.

## What it does

| | |
|---|---|
| **Plan by typing** | "Buy milk, call Sam at 5pm and submit the form on friday" becomes three things. Ctrl + Alt + N opens the box over any program |
| **Today and Week** | One line for the whole day, lists, hours, month, deadlines, life areas, drag and drop |
| **Habits, goals, water** | Fair streaks, amounts, goals that count a habit by themselves |
| **Workout** | Plans, sets, personal bests, and a body that lights up where you trained |
| **Diet** | Your own meals to choose from, the day's total, and a target if you want one. It starts empty |
| **Money and savings** | Spending in one sentence, budgets, savings goals, a 365-day challenge |
| **Focus, journal, reviews** | A timer, a page a day, a weekly review, and a monthly report as a PDF |
| **iPhone companion** | Good morning, Good night, ticks, meals and sets, also without signal |

**How to use it all:** [the user guide](docs/user-guide.md).

| | |
|---|---|
| ![Week](docs/pictures/week.jpg) | ![Workout](docs/pictures/workout.jpg) |
| ![Diet](docs/pictures/diet.jpg) | ![Money](docs/pictures/money.jpg) |

<img src="docs/pictures/phone.jpg" alt="The companion page on a phone" width="260">

The names, meals and numbers in the pictures are made up. None of them come with the planner.

## Your data

- **Everything is in one file on your PC.** There is no account, no tracking and no advertising.
- **Daily backups** by itself, in a second folder that you choose.
- **The phone part is optional.** Without it nothing leaves your PC. With it, your plan for the coming days goes through a small helper in *your own* free Cloudflare account, encrypted so that only your PC and your phone can read it.

## Try it

You need Windows 10 or 11 and [Node.js](https://nodejs.org) 24.

```
npm install
npm start
```

This opens the planner with an empty practice folder, `practice-data`, inside the project.

## Install it for real

1. **Choose where your data goes.** In `package.json`, under `planner`, set `data` and `backups`. `~` is your Windows user folder. A backup on another disk is safer.
2. **Make the installer:**

   ```
   node tools/installer.mjs
   ```

3. Open the file it made in `out/installer`. It needs no administrator password.

The installer isn't signed, so Windows may warn you about an unknown publisher.

**It starts empty.** No tasks, no meals, no diet and no target come with it. Add your own meals under Settings, "Your meals", or switch Diet off under Settings, "Sections".

## The iPhone part

See [Setting up the phone](docs/phone-setup.md). It takes a free Cloudflare account and iOS 16.4 or later.

> **Never share an installer that you made after this step.** It contains the pass between your PC and your helper. The same goes for the folder `private`.

## How it is built

Plain JavaScript in [Electron](https://www.electronjs.org), with SQLite from Node itself. No framework, and nothing to compile.

| Folder | What is in it |
|---|---|
| `shared` | The rules: dates, sentences, meals, money, reminders. No screens and no saving, so the PC, the phone and the helper all use the same ones |
| `background` | The part behind the window: the data file, backups, the lock, the way to the phone |
| `window` | The screens and the look |
| `phone` | The companion page |
| `helper` | What runs at Cloudflare |
| `tools` | Making the installer, the online part, the icon and the backgrounds |
| `checks` | The tests |
| `original` | The single-file planner that all of this grew from |

### Checks

```
npm run check                 quick checks of all the rules
node checks/diet.mjs          one part in the real window, with practice data
```

The files in `checks` that end in `.test.mjs` are the quick ones. The others open the real window.

**Changing a part that came from the original:** `window/shell`, most of `window/screens` and some of `shared` are made from `original/` plus the list of changes in `tools/changes.mjs`. `checks/unchanged.test.mjs` proves that nothing else differs. Either put your change on that list and run `node tools/changes.mjs`, or take the part off the list in that check and edit it freely.

## Taking part

Ideas and faults are welcome as issues. Please don't put your own planner data, backups or anything from `private` into one.

## Licence

The planner's own code is under the [MIT licence](LICENSE). The aurora photo by Lukas Seitz, the Albert Sans font and the muscle outlines have licences of their own: see [LICENCES.md](LICENCES.md).
