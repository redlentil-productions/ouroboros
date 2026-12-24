# Ouroboros

A 3D browser snake game: swallow everything that fits, grow until the rest fits too, and never bite your own tail.

Play it at https://ouroboros.lentil.red

## Modes

- **One planet**: swallow all 182 things on a tiny Earth. With others, it's a three-minute match and the longest snake wins.
- **To the sun**: outgrow the Earth, then eat satellites and spacecraft, small planets and asteroids, gas giants and finally the sun. With others, it's a race.

Multiplayer is for up to four snakes, through quick match or a private room with a five-letter code. Browsers without WebGL get a simpler 2D-canvas renderer; add `?simple` to the address to force it.

## Files

- `src/index.html`: the game (page, styles and script)
- `src/api.php`: rooms, matchmaking and the round clock. Stores one small JSON file per room in `rooms/`, which it creates
- `src/rooms.js`: the browser's calls to `api.php`
- `src/app.json`: the card on lentil.red/apps
- `build.py`: builds `dist/` from `src/`
- `dist/`: the built site. Commit it: it is what visitors get
- `.htaccess`: serves `dist/` and hides the rest of the repo

## Working on it

Edit files in `src/`, then:

```
python3 build.py
cd dist && PHP_CLI_SERVER_WORKERS=4 php -S localhost:8000
```

Needs Python 3 and PHP 7.4 or later. three.js r160 loads from jsDelivr. Tuning values such as speed, growth and turning are near the top of the script in `src/index.html`, and the levels are in `STAGES`.

## Deploying

Every push to `main` goes live at https://ouroboros.lentil.red: Hostinger pulls the repo, and nothing is built on the server. Run `python3 build.py` and test before you push.

The card on lentil.red/apps comes from `app.json` in that site's `apps/ouroboros/` folder, which also redirects old links here.
