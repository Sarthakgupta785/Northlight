# What this planner uses

The planner’s own code is under the MIT licence, see `LICENSE`. These parts come from others and keep their own licences. All of them are free.

| What | From | Licence |
|---|---|---|
| Background photo | Lukas Seitz, on Unsplash: https://unsplash.com/photos/a-green-and-purple-aurora-above-a-snowy-mountain-hKEkRTw8E80 | Unsplash licence: https://unsplash.com/license. **Not MIT**: free to use, but it may not be sold as it is |
| The other backgrounds: sunrise, moonlit sea, rainy city, starry night | Drawn for this planner by its own code (`tools/looks/draw.py`). Nothing in them comes from anybody else | MIT, like the code |
| Albert Sans, the letters | The Albert Sans Project Authors: https://github.com/usted/Albert-Sans | SIL Open Font Licence 1.1, see `licences/albert-sans-OFL.txt` |
| Muscle outlines | react-native-body-highlighter, (c) 2022 ELABBASSI Hicham | MIT, see `licences/muscle-outlines-MIT.txt` |
| The drawn body, dark and lit | Shaded for this planner over those outlines | MIT, like the code |
| Electron 45.8.2, runs the app | The Electron project | MIT |
| Playwright 1.66.1, only for testing | Microsoft | Apache 2.0 |
| electron-builder 26.18.0, only for making the installer | The electron-builder project | MIT |
| NSIS 3.0.4.1, the installer itself | The NSIS project | zlib/libpng, with some parts under other free licences |
| 7-Zip 24.09, packs the installer | Igor Pavlov | LGPL, with some parts under BSD |

Electron also brings 12 small helper packages for installing it. All are MIT, ISC, Apache 2.0 or BlueOak, and none of them is part of the finished app.

electron-builder brings 274 more helper packages. All have free licences (MIT, ISC, BSD, BlueOak, Apache 2.0, Python 2.0, WTFPL or 0BSD), and none of them is part of the finished app.
