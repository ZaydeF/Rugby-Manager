RUGBY MANAGER | 14.4.2 Heartland Championship

From a GitHub checkout on Windows: install Node.js 24 and double-click
Play-Rugby-Manager.cmd in the project root. First launch downloads dependencies.
F11 toggles fullscreen. Ctrl+, opens desktop settings. To make a Windows x64
installer, close the game, then run npm run desktop:win in the project root.
Run the setup file under out/windows. The installed app uses its own port.

Browser build (this folder): with Node.js 24, double-click Play-Windows.cmd
or run node play.mjs. Open the displayed address and leave the terminal open.
If 4173 is occupied, the browser launcher chooses another free port.

Saves live in RugbyManagerSaves in your home directory. A 13.0 local career
appears automatically when run as the same user. Export a backup before
upgrading. Copy creates a separate career. Recover restores an earlier save
into a new slot. Import a JSON backup for careers saved elsewhere.
Ctrl+S saves and verifies; Save & exit returns to Careers. Use Ctrl+K to search.
