# Setting up the phone

The phone planner is a web page, and its reminders have to be sent by something that is awake while your PC is off. Both come from a small helper that you put into your own free Cloudflare account. You do this once.

**You need:** an iPhone with iOS 16.4 or later, a free [Cloudflare](https://www.cloudflare.com) account, and this project on your PC.

**First:** switch on two-step sign-in for the Cloudflare account. The helper also delivers the page, so whoever gets into the account could change it.

## 1. Make the helper

```
node tools/online.mjs make
```

This makes `out/online/helper.js` and two passes. The passes are kept in `private/online.json`, encrypted for your Windows account. Git leaves that folder out. Never publish it.

## 2. Put it online

In the Cloudflare dashboard:

1. **Database:** under *Storage & databases*, *D1 SQLite Database*, create one called `planner`.
2. **Helper:** under *Workers & Pages*, create a Worker called `planner` from the "Hello World" example and deploy it.
3. **Connect the two:** in the Worker's *Settings*, *Bindings*, add a D1 database. The variable name must be `DB`.
4. **The code:** press *Edit code*, replace everything with the contents of `out/online/helper.js`, and deploy.
5. **The clock:** in *Settings*, *Trigger events*, add a cron trigger with `* * * * *`, which means every minute. Save it. The first run can take 15 minutes.

## 3. Tell your PC where it is

Use the address of your Worker:

```
node tools/online.mjs make https://planner.YOUR-NAME.workers.dev
node tools/online.mjs page
node tools/online.mjs check
```

`page` brings the phone planner there. `check` plays a PC and a phone with practice notes, waits until the helper has woken up, and clears everything again.

## 4. Make your installer again

```
node tools/installer.mjs
```

It says "with the way to your phone". Install it, then press **Connect** in Settings, "Your phone", and follow [the user guide](user-guide.md#your-iphone).

**This installer contains your PC's pass, so keep it to yourself.**

## What the helper knows

| It keeps | Can it read it? |
|---|---|
| Your plan for the coming days, your reminders, your ticks | No. Only your PC and your phone have the key |
| When each reminder is due | Yes |
| Your iPhone's address for reminders at Apple | Yes |
| When your devices last asked, and from which internet address | Yes, in Cloudflare's own log |

**What is on the page itself** can be seen by anyone who knows its address. It is the planner without your data. Your meals and your target aren't on it either, not even if you change `shared/meals.js`: the PC sends them inside the encrypted plan.

**Disconnect** in Settings deletes the plan, the reminders and the ticks from the helper. Cloudflare can restore a free database to an earlier moment for 7 days.

## Later

- **A new version of the page:** `node tools/online.mjs page`
- **A new version of the helper:** `node tools/online.mjs make`, then paste `helper.js` at Cloudflare again
