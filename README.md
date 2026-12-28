# Wrathkeepers: The Sundered Realms

**[Play on itch.io](https://californiaapples.itch.io/wrathkeepers-the-sundered-realms)** · [Interactive showcase](https://colelohman.github.io/wrathkeepers-web/showcase.html) · [Balance study](#was-the-dungeon-too-hard-or-was-it-the-wizard) · [Run and test](#run-it-locally) · [Credits](CREDITS.md)

I spend a lot of time looking at spreadsheets. I didn't think I'd need quite so many of them to figure out why a wizard kept dying on the last floor of a dungeon.

Wrathkeepers is a 3D dungeon crawler for one or two players on the same screen. Pick a Warden, Ranger, Arcanist or Valkyrie. Take the short Arcade route through seven realms, or try the full Campaign with branching paths, vaults and optional quests.

![An Arcanist fighting skeletons in the opening dungeon](screenshots/arcanist-v12.png)

I directed the game design, chose what to change and reviewed the results. I used Codex to help implement the game and tests, and image generation for parts of the artwork. This is a playable snapshot of the **v12.0 web beta**. Open `showcase.html` locally for an interactive comparison and screenshot gallery.

## Was the dungeon too hard, or was it the wizard?

In v11, three classes cleared every one of six simulated Hard runs without hunts. The Arcanist cleared two. Lowering enemy difficulty would have made the other three classes even stronger.

The v12 Arcanist has a ward that absorbs a hit and recharges in 16 seconds. Casting cuts two seconds off that wait. Attacks can chain between enemies, giving the wizard a way to thin out a crowd before finding a legendary weapon.

| Hard campaign, no hunts | v11 clears | v12 clears |
| --- | ---: | ---: |
| Arcanist | 2/6 | 5/6 |
| Warden | 6/6 | 6/6 |
| Ranger | 6/6 | 6/6 |
| Valkyrie | 6/6 | 5/6 |

Look at seed **19** in the [v11](tests/campaign-times-v11.csv) and [v12](tests/campaign-times-v12.csv) files. The Arcanist still died on floor 21. The Valkyrie also lost a previously successful run on seed 71. Those are the two I'd replay first with people. These are matched simulations with several changes between versions, not player win rates or proof that a single change caused the difference.

<details><summary>Compare hero selection, chain attacks and local co-op</summary>

![The hero selection screen](screenshots/mage-v12.png)
![Chain attack in the dungeon](screenshots/chain-v12.png)
![Two players sharing one dungeon](screenshots/coop-v12.png)

</details>

## Where to read the code

| Question | Implementation | Check |
| --- | --- | --- |
| Can a barrel block the route? | [Campaign](campaign.js) | [Route traversal](tests/routes.cjs) |
| Which ability absorbs a hit? | [Combat and progression](game.js) | [Talent checks](tests/talents.cjs) |
| What survives a reload? | [Game state](game.js) | [Embedded browser test](tests/iframe.cjs) |
| How are the heroes drawn? | [Hero geometry](heroes3d.js), [Three.js renderer](renderer3d.js) | [In-game capture](screenshots/coop-v12.png) |

## Run it locally

Open `index.html` in a desktop browser with WebGL 2. The renderer and assets are bundled. For a consistent origin for local saves, run `python3 -m http.server 8000 --bind 127.0.0.1` here and open [the game](http://127.0.0.1:8000/) or [the showcase](http://127.0.0.1:8000/showcase.html). Saves are local to the browser, not synced to itch.io.

Move with the arrow keys, attack with Space, cast with E, dash with Shift and pause with Escape. For co-op, connect a standard controller, press a button and choose **Add Player 2**. Two players cannot share the keyboard.

## Verify the build

With Node.js, run the two logic checks. The remaining four use Playwright and Chromium.

```sh
node tests/routes.cjs
node tests/talents.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/progression.cjs
node tests/relics.cjs
node tests/difficulty.cjs
node tests/iframe.cjs
```

The iframe test serves local files to two simulated origins. It does not check a hosted deployment. The CSVs are historical simulation outputs; the six checks above do not regenerate them.

To rebuild the game package from the repository root with Python 3 and esbuild 0.25.10:

```sh
python3 tools/pack_assets.py
esbuild renderer3d.js --bundle --minify --format=iife --alias:three=./vendor/three/build/three.module.js --outfile=renderer3d.bundle.js
python3 tools/build_web.py
```

The result is `dist/Wrathkeepers-web.zip`. It contains the game, not the showcase or developer tools. No upload step is included.

## Credits and reuse

Original work: [all rights reserved](RIGHTS.md). See [credits](CREDITS.md) for AI assistance and the separate terms for included assets and libraries.
