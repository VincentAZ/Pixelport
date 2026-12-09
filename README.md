# Pixelport

**100 offline games in one desktop arcade.** Dodge traffic in a violet coupe, deal a hand of Klondike, or rotate the last wire that brings a whole network to life. Every game, cover, font, and sound comes with Pixelport.

**[Download Pixelport 1.3.0 for Linux x64 (.deb)](https://github.com/VincentAZ/Pixelport/releases/download/v1.3.0/pixelport_1.3.0_amd64.deb)** · **[Build for Windows](#build-for-windows)** · [Run from source](#run-from-source) · [Release notes](https://github.com/VincentAZ/Pixelport/releases/tag/v1.3.0)

![Pixelport’s Discover screen with Sunset Drive in the spotlight and the first eight games on the shelf](docs/screenshots/discover.png)

## Pick a game

| Collection | Games | Try these first |
| --- | ---: | --- |
| Pixelport originals | 10 | Race the three-kilometre highway in **Sunset Drive**, chase apples in **Neon Serpent**, or deal a round of **Pocket Solitaire**. |
| Kenta Cho / ABA Games | 50 | Hold to climb the rotating **C Tower**, aim a jump in **Golf Me**, or charge a shot in **Charge Beam**. |
| Simon Tatham’s Portable Puzzle Collection | 40 | Rotate wires in **Net**, connect islands in **Bridges**, or deduce the safe squares in **Mines**. |

Complete a board or an arcade stage to earn 25 XP. The game announces the clear and shows how close you are to your next level. Every 100 XP advances your player level. Open your profile at the bottom of the sidebar and choose **Game records** to see your clears, best stages and wins by difficulty. Progress is saved on this computer. [View a player’s game records](docs/screenshots/game-records.png)

In **Four in a Row**, **Reversi** and **Twenty One**, use the difficulty slider before the first move. A win names the difficulty you beat and earns 25 XP on Easy, 50 on Normal or 75 on Hard. In Twenty One, Easy shows both dealer cards and previews your next draw. The Hard dealer hits soft 17 and keeps drawing while behind.

![A Four in a Row win on Hard with four highlighted lilac discs and a 75 XP award](docs/screenshots/four-in-a-row.png)

The library also groups games by genre. Choose **All games → Arcade** for the 17 Arcade-tagged titles. **Arcade classics** in the sidebar is a 12-game selection that includes card and board games. Press `/` to search by title or genre, or choose **Surprise me** to jump straight into a game.

## At the controls

A game fills the whole window. The bar along the bottom always shows the keys or mouse buttons the current game listens for, and the start card repeats them. Press any key, or click anywhere, to begin. After a run ends, `Enter` plays again.

| Key | What it does |
| --- | --- |
| `Esc` | Pause, with Restart, How to play and Back to library |
| `F11` | Full screen. `F` also works in the arcade and table games |
| `M` | Mute, in the arcade and table games |
| Arrow keys | In the library, move between games once one has focus. `Enter` plays it |

A controller that reports the standard layout works too. Use the D-pad or left stick to move through the library and menus, `A` to choose, `B` to go back and `Start` to pause. In a game the prompt bar switches to controller buttons as soon as you press one. Controller play has been checked with a simulated controller, not yet with a physical one. Games that follow the mouse pointer, including Pocket Solitaire and most of the puzzles, still need a mouse.

The 50 ABA arcade games give each run **three lives**. Lose one and the playfield blinks, then the stage starts over with your score kept. The click or key that starts a run does not count as your first move. For the original rules, where the first hit ends the run, open your profile and set **Arcade lives** to **1 · Classic**. Relaxed and Classic keep separate personal bests.

In **Pocket Solitaire**, cards turn themselves over. Click the deck to draw, and drag a card or a whole run to move it. Double-click a card to send it wherever it fits, or right-click to send it to its foundation. Once every card is face up, **Finish** plays out the rest. To turn cards over by hand instead, switch off **Auto-flip** above the table. [Watch a deal being played](docs/screenshots/pocket-solitaire.mp4)

In **Block Party**, hold `←` or `→` to slide, press `↑` or `X` to rotate and `Z` to rotate back, hold `↓` to fall faster, and press `Space` to drop. `C` holds a piece for later. A piece that lands can still be nudged for a moment before it locks.

In **Four in a Row**, **Reversi** and **Memory Garden** you can click, or move with the arrow keys and press `Enter`. In **Twenty One**, `H` hits, `S` stands and `Enter` deals.

| Sunset Drive | C Tower |
| --- | --- |
| ![A violet coupe approaching traffic on the mountain highway in Sunset Drive](docs/screenshots/sunset-drive.png) | ![A climber dodging ledges on the art deco skyscraper in C Tower](docs/screenshots/c-tower.png) |
| Steer with `←` and `→`, boost with `↑` and brake with `↓`. Reach the finish before the clock runs out. | Hold to climb faster. Release to slow down as a ledge comes around. |

| Pocket Solitaire | Net |
| --- | --- |
| ![A live Klondike deal with a card drawn from stock and seven tableau columns](docs/screenshots/pocket-solitaire.png) | ![A partially connected Net puzzle with a central power source and rotatable wire tiles](docs/screenshots/net.png) |
| Drag a card or run onto a legal pile, or double-click to send it. Undo a move or ask for a hint. | Rotate the tiles until every terminal connects to the power source. |

Open **How to play** inside any game for the full rules. Returning to the library suspends the current game until you switch games or quit. Puzzle boards and original table games also resume after restarting Pixelport. Favorites, play history, sound settings, and arcade personal bests stay in your local profile.

## Install on Linux

Download **pixelport_1.3.0_amd64.deb** from the [1.3.0 release](https://github.com/VincentAZ/Pixelport/releases/tag/v1.3.0) and open it in your software installer. On Debian or Ubuntu you can also install it from the download folder. Launch **Pixelport** from the applications menu after installation.

```sh
sudo apt install ./pixelport_1.3.0_amd64.deb
```

To build the installer yourself, run `npm ci` and `npm run package` in this checkout. The new `.deb` appears in `dist/`.

## Build for Windows

The 1.3.0 release ships a Linux installer. On Windows, you can build a portable copy from the same release’s source. The Windows steps have yet to be tested on a Windows machine.

1. Install Node.js **22.12 or newer** with npm. [Download Node.js](https://nodejs.org/en/download)
2. Download the source ZIP, choose **Extract All**, and open PowerShell in the extracted folder containing `package.json`. [Pixelport v1.3.0 source ZIP](https://github.com/VincentAZ/Pixelport/archive/refs/tags/v1.3.0.zip)
3. Install the dependencies and build the app.

   ```powershell
   npm.cmd ci
   npm.cmd run package
   ```

4. Open the bundle folder printed at the end of the build and double-click **Pixelport.exe**. With x64 Node.js the path is `dist\Pixelport-win32-x64\Pixelport.exe`.

Keep the whole bundle folder together when moving it or sharing a ZIP. It includes Electron, so players can launch the packaged app without installing Node.js.

## Run from source

Use Node.js **22.12 or newer** and npm. The first installation downloads Electron.

```sh
git clone https://github.com/VincentAZ/Pixelport.git
cd Pixelport
npm ci
npm start
```

For a local browser preview, run `npm run dev` and open [localhost:5173](http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm test` | Launches all 100 games in Electron using a temporary profile. Checks gameplay input, library navigation, saved progress after restart, and offline operation. |
| `xvfb-run -a npm test` | Runs the same suite on a headless Linux machine. |
| `npm run package` | Builds the desktop bundle in `dist/`. On Linux it also builds a Debian installer and requires `dpkg-deb`. |

Linux x64 is the tested desktop target. Set `PIXELPORT_EXECUTABLE` to the path of a packaged binary to run the suite against that build.

## Credits

Kenta Cho made the 50 ABA Games titles and the engine that runs them. Simon Tatham and contributors made the 40 portable puzzles. [ABA Games source](https://github.com/abagames/crisp-game-lib-games/tree/cfb39d2f988feb5918eb83697145b5a35adabf58) · [crisp-game-lib](https://github.com/abagames/crisp-game-lib) · [Portable Puzzle Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/)

Third-party notices are included in the app under **Player settings → Game credits & licenses**. The illustrated covers and their generation prompts are included in the repository. [Third-party notices](app/licenses/) · [Cover artwork and prompts](app/assets/covers/)
