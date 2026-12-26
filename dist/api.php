<?php
/**
 * Ouroboros rooms. One small JSON file per room, read and written under a lock.
 *
 * Each player's browser runs its own snake and posts the path it has taken a few
 * times a second. The server keeps the last few seconds of every path, decides who
 * swallowed what, runs the round clock, and matches strangers in quick match.
 */
const DIR_ROOMS = __DIR__ . '/rooms';
const MAX_PLAYERS = 4;
const RACE_MS     = 2700000;  // a race to the sun is called off after this
const COUNT_MS    = 4000;     // countdown before it
const NEXT_MS     = 14000;    // quick match: pause before the next round
const REGROW_MS   = 25000;    // swallowed things grow back after this
const GONE_MS     = 20000;    // silent players are dropped after this
const KEEP        = 170;      // path points kept per player
const THINGS      = 400;      // ids per world; a thing is world * 1000 + id

define('VERSION', trim((string) @file_get_contents(__DIR__ . '/version.txt')));   // written by build.py

header('Content-Type: application/json');
header('Cache-Control: no-store');

function out($d, int $code = 200) { http_response_code($code); echo json_encode($d); exit; }
function fail(string $e, int $code = 400) { out(['error' => $e], $code); }
function now_ms(): int { return (int) floor(microtime(true) * 1000); }

if (!is_dir(DIR_ROOMS) && !@mkdir(DIR_ROOMS, 0700) && !is_dir(DIR_ROOMS)) fail('io', 500);
if (!is_file(DIR_ROOMS . '/.htaccess')) @file_put_contents(DIR_ROOMS . '/.htaccess', "Require all denied\n");

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('method', 405);
$raw = file_get_contents('php://input', false, null, 0, 20001);
if (strlen($raw) > 20000) fail('too_big', 413);
$in = json_decode($raw, true);
if (!is_array($in)) fail('bad_request');
$a = $_GET['a'] ?? '';

function room_path($code): string {
    $code = is_string($code) ? strtoupper($code) : '';
    if (!preg_match('/^[A-Z]{5}$/', $code)) fail('no_room', 404);
    return DIR_ROOMS . "/$code.json";
}
/** Run $fn(&$room) with the room locked, then save. Returns what $fn returns, or null if there is no room. */
function with_room(string $path, callable $fn) {
    $h = @fopen($path, 'r+');
    if (!$h) return null;
    flock($h, LOCK_EX);
    $room = json_decode(stream_get_contents($h), true);
    if (!is_array($room)) { fclose($h); return null; }
    $res = $fn($room);
    $s = json_encode($room);
    rewind($h); fwrite($h, $s); ftruncate($h, strlen($s)); fflush($h);
    flock($h, LOCK_UN); fclose($h);
    return $res;
}
function create_room(bool $quick): string {
    $files = glob(DIR_ROOMS . '/*.json') ?: [];
    foreach ($files as $f) if (time() - @filemtime($f) > 1800) @unlink($f);
    if (count($files) > 300) fail('busy', 503);
    $abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    for ($try = 0; $try < 20; $try++) {
        $code = '';
        for ($i = 0; $i < 5; $i++) $code .= $abc[random_int(0, strlen($abc) - 1)];
        $h = @fopen(DIR_ROOMS . "/$code.json", 'x');
        if (!$h) continue;
        fwrite($h, json_encode(['code' => $code, 'v' => VERSION, 'quick' => $quick, 'winner' => null, 'end' => 0, 'round' => 0, 'seed' => random_int(1, 1 << 30),
            'start' => 0, 'players' => [], 'eaten' => new stdClass, 'seq' => 0]));
        fclose($h);
        return $code;
    }
    fail('io', 500);
}
function clean_name($n): string {
    $n = is_string($n) ? $n : '';
    $n = trim(preg_replace('/[^\p{L}\p{N} _.\-!?\']/u', '', $n) ?? '');
    return preg_match('/^.{0,12}/u', $n, $m) && $m[0] !== '' ? $m[0] : 'Snake';
}
function start_round(array &$room, int $now) {
    $room['round']++;
    $room['seed'] = random_int(1, 1 << 30);
    $room['start'] = $now + COUNT_MS;
    $room['end'] = $room['start'] + RACE_MS;
    $room['winner'] = null;
    $room['eaten'] = [];
    $room['seq'] = 0;
    foreach ($room['players'] as &$p) { $p['path'] = []; $p['r'] = 0.55; $p['g'] = 0; }
}
/** Drop silent players and move the round along. */
function tick(array &$room, int $now) {
    $room['players'] = array_values(array_filter($room['players'], fn($p) => $now - $p['seen'] < GONE_MS));
    if (!$room['quick']) return;
    $n = count($room['players']);
    $over = $room['start'] && $now > $room['end'];
    if ($n >= 2 && (!$room['start'] || $now > $room['end'] + NEXT_MS)) start_round($room, $now);
    elseif ($n < 2 && $over && $now > $room['end'] + NEXT_MS) { $room['start'] = 0; $room['end'] = 0; $room['winner'] = null; $room['round']++; $room['eaten'] = []; $room['seq'] = 0; }
}
/** Seat a new player, or null when the room is full. */
function seat(array &$room, string $name, int $now) {
    tick($room, $now);
    $used = array_column($room['players'], 's');
    for ($s = 0; $s < MAX_PLAYERS && in_array($s, $used, true); $s++);
    if ($s >= MAX_PLAYERS) return null;
    $tok = bin2hex(random_bytes(8));
    $room['players'][] = ['s' => $s, 'tok' => $tok, 'name' => $name, 'seen' => $now, 'r' => 0.55, 'g' => 0, 'path' => []];
    tick($room, $now);
    return ['room' => $room['code'], 'token' => $tok, 'slot' => $s, 'quick' => $room['quick']];
}

$now = now_ms();

// Different versions build different worlds, so nobody enters a room from an old page.
if (in_array($a, ['create', 'join', 'quick'], true) && ($in['v'] ?? '') !== VERSION) fail('old', 409);

if ($a === 'create') {
    $code = create_room(false);
    out(with_room(room_path($code), function (&$r) use ($in, $now) { return seat($r, clean_name($in['name'] ?? ''), $now); }) ?: ['error' => 'io']);
}

if ($a === 'join') {
    $res = with_room(room_path($in['room'] ?? ''), function (&$r) use ($in, $now) {
        if (($r['v'] ?? '') !== VERSION) return 'old_room';
        return seat($r, clean_name($in['name'] ?? ''), $now) ?? 'full';
    });
    if ($res === null) fail('no_room', 404);
    if ($res === 'old_room') fail('old_room', 409);
    if ($res === 'full') fail('full', 409);
    out($res);
}

if ($a === 'quick') {
    // One caller at a time, so two strangers arriving together land in the same room.
    $q = fopen(DIR_ROOMS . '/quick.txt', 'c+');
    if (!$q) fail('io', 500);
    flock($q, LOCK_EX);
    $codes = array_filter(explode("\n", stream_get_contents($q)));
    $own = null;      // someone waiting alone may ask again; only move them if a better room exists
    if (isset($in['room'], $in['token'])) {
        $own = strtoupper((string) $in['room']);
        $alone = with_room(room_path($own), function (&$r) use ($in, $now) {
            tick($r, $now);
            return ['ok' => count($r['players']) === 1 && hash_equals($r['players'][0]['tok'], (string) $in['token'])];
        });
        if ($alone && !$alone['ok']) out(['stay' => true]);
        if (!$alone) $own = null;
    }
    $keep = []; $res = null; $name = clean_name($in['name'] ?? '');
    foreach ($codes as $code) {
        if (!preg_match('/^[A-Z]{5}$/', $code)) continue;
        if ($code === $own) { $keep[] = $code; continue; }
        $got = with_room(DIR_ROOMS . "/$code.json", function (&$r) use ($name, $now, &$res) {
            tick($r, $now);
            $n = count($r['players']);
            if ($n === 0) return 'empty';
            $left = $r['start'] ? $r['end'] - $now : 0;
            $late = $left > 0 && $now - $r['start'] > 90000;       // not a race that is well under way
            if ($res || $n >= MAX_PLAYERS || $late || ($r['v'] ?? '') !== VERSION) return 'skip';
            return seat($r, $name, $now) ?? 'skip';
        });
        if ($got === null) continue;
        if ($got === 'empty') { @unlink(DIR_ROOMS . "/$code.json"); continue; }
        $keep[] = $code;
        if (is_array($got)) $res = $got;
    }
    if ($res && $own) {
        @unlink(DIR_ROOMS . "/$own.json");
        $keep = array_values(array_diff($keep, [$own]));
    }
    if (!$res && $own) $res = ['stay' => true];
    if (!$res) {
        $code = create_room(true);
        $keep[] = $code;
        $res = with_room(room_path($code), function (&$r) use ($name, $now) { return seat($r, $name, $now); });
    }
    rewind($q); $s = implode("\n", $keep); fwrite($q, $s); ftruncate($q, strlen($s)); fflush($q);
    flock($q, LOCK_UN); fclose($q);
    out($res);
}

if (!in_array($a, ['sync', 'start', 'leave', 'sun'], true)) fail('unknown', 404);

$res = with_room(room_path($in['room'] ?? ''), function (&$room) use ($a, $in, $now) {
    $me = null; $tok = (string) ($in['token'] ?? '');
    foreach ($room['players'] as $i => $p) if (hash_equals($p['tok'], $tok)) { $me = $i; $room['players'][$i]['seen'] = $now; }
    if ($me === null) return 'gone';
    if ($a === 'leave') { array_splice($room['players'], $me, 1); tick($room, $now); return ['ok' => true]; }
    tick($room, $now);
    foreach ($room['players'] as $i => $p) if ($p['tok'] === $tok) $me = $i;

    $end = $room['end'] ?? 0;
    if ($a === 'start' && count($room['players']) >= 2 && (!$end || $now > $end)) { start_round($room, $now); $end = $room['end']; }

    $fresh = (int) ($in['round'] ?? -1) === $room['round'];
    // the first to swallow the sun ends the race for everyone
    if ($a === 'sun' && $fresh && $room['winner'] === null && $now > $room['start'] && $now < $end
        && ($room['players'][$me]['g'] ?? 0) === 3) { $room['winner'] = $room['players'][$me]['s']; $room['end'] = $end = $now; }
    if ($a === 'sync' && $fresh && $room['start']) {
        $p = &$room['players'][$me];
        $last = $p['path'] ? end($p['path'])[0] : 0;
        foreach (array_slice(is_array($in['path'] ?? null) ? $in['path'] : [], 0, 60) as $q) {
            if (!is_array($q) || count($q) !== 10) continue;
            $ok = true; foreach ($q as $v) if (!is_int($v) && !is_float($v)) $ok = false;
            if (!$ok || $q[0] <= $last || $q[0] > $now + 2000 || $q[0] > $end + 500) continue;
            $q = array_values($q);
            $q[5] = max(0.5, min(9, $q[5]));
            $q[8] = max(0, min(3, (int) $q[8]));
            $q[9] = max(1, min(20000, (int) $q[9]));
            $p['path'][] = $q; $p['r'] = $q[5]; $p['g'] = $q[8]; $last = $q[0];
        }
        if (count($p['path']) > KEEP) $p['path'] = array_slice($p['path'], -KEEP);
        $slot = $p['s'];
        unset($p);
        if ($now >= $room['start'] && $now < $end + 1000)
            foreach (array_slice(is_array($in['eat'] ?? null) ? $in['eat'] : [], 0, 40) as $id) {
                if (!is_int($id) || $id < 0 || $id >= 4000 || $id % 1000 >= THINGS) continue;
                $was = $room['eaten'][$id] ?? null;
                if ($was && $now - $was[1] < REGROW_MS) continue;        // someone else got there first
                $room['eaten'][$id] = [++$room['seq'], $now, $slot];
            }
    }
    $cur = is_array($in['cur'] ?? null) ? $in['cur'] : [];
    $players = [];
    foreach ($room['players'] as $i => $p) {
        $from = $fresh ? (float) ($cur[$p['s']] ?? 0) : 0;
        $players[] = ['s' => $p['s'], 'name' => $p['name'], 'r' => $p['r'], 'g' => $p['g'] ?? 0,
            'path' => $i === $me ? [] : array_values(array_filter($p['path'], fn($q) => $q[0] > $from))];
    }
    $seq = $fresh ? (int) ($in['seq'] ?? 0) : 0; $ev = [];
    foreach ($room['eaten'] as $id => $e) if ($e[0] > $seq) $ev[] = [(int) $id, $e[1], $e[2]];
    if (!$room['eaten']) $room['eaten'] = new stdClass;
    return ['now' => now_ms(), 'round' => $room['round'], 'seed' => $room['seed'], 'start' => $room['start'], 'end' => $end, 'winner' => $room['winner'] ?? null,
        'seq' => $room['seq'], 'players' => $players, 'ev' => $ev];
});
if ($res === null) fail('no_room', 404);
if ($res === 'gone') fail('gone', 410);
out($res);
