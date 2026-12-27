import test from 'node:test';
import assert from 'node:assert/strict';
import { sync } from './profile.mjs';

const profile = 'Personal introduction\n<!-- inkbook -->\nOld preview\n<!-- /inkbook -->\nOther projects';
const image = name => '<img src="https://is1-ssl.mzstatic.com/image/thumb/' + name + '.png/320x480bb.jpg" width="31%" alt="Screen">';
const sample = [
  ['day', '**Find your table.** Follow pairings.\n\n**Track lore.** Use the counter.'],
  ['gallery', ['home', 'lore', 'standings'].map(image).join('\n')],
  ['more', ['stores', 'share-recap'].map(image).join('\n')],
  ['between', '**Find events.** Search by city.\n\n**Share your finish.** Create a recap.'],
  ['history', 'Revisit your past events.'],
  ['release', '## What’s new in 1.0.1'],
].map(([id, body]) => '<!-- ' + id + ' -->\n' + body + '\n<!-- /' + id + ' -->').join('\n');

test('mirrors all screenshots and copy once while leaving other profile sections alone', () => {
  const result = sync(profile, sample);
  assert.equal(sync(result, sample), result);
  assert(result.startsWith('Personal introduction'));
  assert(result.endsWith('Other projects'));
  assert.match(result, /home.png.*lore.png.*share-recap.png.*<details>.*standings.png.*stores.png/s);
  assert.equal(result.match(/<img /g).length, 5);
  assert.equal(result.match(/Create a recap/g).length, 1);
  assert.match(result, /Revisit your past events/);
});

test('refreshes screenshots, descriptions and release link together', () => {
  const next = sample.replace('home.png', 'feed.png').replace('Follow pairings.', 'Check pairings.\n\n**Follow players.** See their results.').replace('1.0.1', '1.0.2');
  const result = sync(sync(profile, sample), next);
  assert.match(result, /feed.png.*1\.0\.2.*Check pairings.*Follow players/s);
  assert.doesNotMatch(result, /home.png|1\.0\.1|Follow pairings/);
});

test('fails before publishing if the source is broken or contains unexpected markup', () => {
  for (const bad of [sample.replace('<!-- day -->', ''), sample.replace('is1-ssl.mzstatic.com', 'example.org'),
    sample.replace('Follow pairings.', '<img src="example.org">'), sample.replace('1.0.1', 'pending')]) {
    assert.throws(() => sync(profile, bad));
  }
  assert.throws(() => sync(profile + '<!-- inkbook -->', sample));
});
