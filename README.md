# Pixelport

**100 offline games in one desktop arcade.** Dodge traffic in a violet coupe, deal a hand of Klondike, or rotate the last wire that brings a whole network to life. Every game, cover, font, and sound comes with Pixelport.

**[Download public release v1.0.1 for Linux x64 (.deb)](https://github.com/VincentAZ/Pixelport/releases/download/v1.0.1/pixelport_1.0.1_amd64.deb)** · **[Build for Windows](#build-for-windows)** · [Run from source](#run-from-source) · [Release notes](https://github.com/VincentAZ/Pixelport/releases/tag/v1.0.1)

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

In **Pocket Solitaire**, click an exposed card to turn it over. Click the deck or drag its top card to the waste pile to draw face down. Drag a face-up card or a whole run to move it. [Watch the card movements](docs/screenshots/pocket-solitaire.mp4)

| Sunset Drive | C Tower |
| --- | --- |
| ![A violet coupe approaching traffic on the mountain highway in Sunset Drive](docs/screenshots/sunset-drive.png) | ![A climber dodging ledges on the art deco skyscraper in C Tower](docs/screenshots/c-tower.png) |
| Steer with the arrow keys. Reach the finish before the clock runs out. | Hold to climb faster. Release to slow down as a ledge comes around. |

| Pocket Solitaire | Net |
| --- | --- |
| ![A live Klondike deal with a card drawn from stock and seven tableau columns](docs/screenshots/pocket-solitaire.png) | ![A partially connected Net puzzle with a central power source and rotatable wire tiles](docs/screenshots/net.png) |
| Drag a card or run onto a legal pile, or select the card and its destination. Undo a move or ask for a hint. | Rotate the tiles until every terminal connects to the power source. |

Open **How to play** inside any game for its controls. Press `Esc` to pause. Returning to the library suspends the current game until you switch games or quit. Puzzle boards and original table games also resume after restarting Pixelport. Favorites, play history, sound settings, and arcade personal bests stay in your local profile.

## Install on Linux

To install the version with player levels, difficulty sliders, and the illustrated playfields shown here, run `npm ci` and `npm run package` in this checkout. Open the new `.deb` in `dist/` with your software installer.

The public v1.0.1 download can also be installed from its download folder on Debian or Ubuntu. Launch **Pixelport** from the applications menu after installation.

```sh
sudo apt install ./pixelport_1.0.1_amd64.deb
```

## Build for Windows

The v1.0.1 release ships a Linux installer. On Windows, you can build a portable copy from the same release’s source. The Windows steps have yet to be tested on a Windows machine.

1. Install Node.js **22.12 or newer** with npm. [Download Node.js](https://nodejs.org/en/download)
2. Download the source ZIP, choose **Extract All**, and open PowerShell in the extracted folder containing `package.json`. [Pixelport v1.0.1 source ZIP](https://github.com/VincentAZ/Pixelport/archive/refs/tags/v1.0.1.zip)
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
