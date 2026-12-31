# Ouroboros

A 3D browser snake game: swallow everything that fits, grow until the rest fits too, and never bite your own tail.

Play it at https://ouroboros.lentil.red

## The journey

Playing alone, a level ends only when everything on it has been eaten. In a race the big things are enough: the castle, the spacecraft, the Moon and the planets.

1. **Earth**: from apples up to a castle. In a race the castle is the way off the planet, and there is one per player, in their colours.
2. **Orbit**: satellites and spacecraft around the Earth.
3. **The inner solar system**: a flat disc with the sun in the middle and distances to scale. Fatten up in the asteroid belt, then eat the moons and planets.
4. **The outer solar system**: a much bigger disc. Asteroids, moons and Saturn's rings first, then Neptune, Uranus, Saturn and Jupiter, and finally the sun.

Every bite makes the snake longer: by castle size it can reach right round the Earth (`EARTH_LONG`), and in space it grows faster still (`long` for each level, all of it times `SPACE_LONG`). When the outer solar system is cleared (in a race, when its last planet is gone) the sun finally fits, but it guards itself with flares (`FLARES`) that lash out from its surface: a thin flickering line shows where the next one will strike. Dodge them, and your own long tail, and swallow it.

Touching a flare, or the sun before it fits, counts as a crash. Alone, a crash starts the level over, or just the finale once only the sun is left; in a race it costs a third of your size.

On the discs the snake speeds up when it is heading into empty space and slows down when it nears something or turns (`CRUISE`, and `cruise` for each level). Alone or as a race: first to swallow the sun wins.

Multiplayer is for up to four snakes, through quick match or a private room with a five-letter code. Browsers without WebGL get a simpler 2D-canvas renderer; add `?simple` to the address to force it.

## Skipping to a level

For testing, type one of these into the room code box and press Join. It starts a solo game there; times from a skipped game are not saved as your fastest.

- `lvl-1`: Earth
- `lvl-2`: Orbit
- `lvl-3`: the inner solar system
- `lvl-4`: the outer solar system
- `lvl-5`: the sun and its flares, at full length

## Files

- `src/index.html`: the game (page, styles and script)
- `src/api.php`: rooms, matchmaking and the round clock. Stores one small JSON file per room in `rooms/`, which it creates
- `src/rooms.js`: the browser's calls to `api.php`
- `src/app.json`: the card on lentil.red/apps
- `src/vr.js`, `src/vr.html`: the VR test page at `/vr/` (solo, two views: tabletop and behind the snake, the first with several ways of steering to compare, listed in `STEERS`). `build.py` adds them to a copy of the game and stops if the lines it hooks into in `src/index.html` have changed
- `build.py`: builds `dist/` from `src/`
- `dist/`: the built site. Commit it: it is what visitors get
- `.htaccess`: serves `dist/` and hides the rest of the repo

## Working on it

Edit files in `src/`, then:

```
python3 build.py
cd dist && PHP_CLI_SERVER_WORKERS=4 php -S localhost:8000
```

Needs Python 3 and PHP 7.4 or later. three.js r160 loads from jsDelivr. Tuning values such as speed, growth and turning are near the top of the script in `src/index.html`, the levels are in `STAGES`, and the orbits are in `O`.

## Deploying

Every push to `main` goes live at https://ouroboros.lentil.red: Hostinger pulls the repo, and nothing is built on the server. Run `python3 build.py` and test before you push.

The build also writes `dist/version.txt`. A tab still running an older version reloads itself from the menu, and the server won't let it into a room.

The card on lentil.red/apps comes from `app.json` in that site's `apps/ouroboros/` folder, which also redirects old links here.
