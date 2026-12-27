import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const project = 'https://github.com/mrprince87/inkbook';

function section(markdown, name) {
  const parts = markdown.split('<!-- ' + name + ' -->');
  assert.equal(parts.length, 2, 'Expected one opening marker for ' + name);
  const end = '<!-- /' + name + ' -->';
  assert.equal(markdown.split(end).length, 2);
  assert(parts[1].includes(end));
  return parts[1].split(end)[0].trim();
}

function paragraphs(markdown, name) {
  const copy = section(markdown, name).split('\n\n');
  for (const p of copy) {
    assert(p.length > 0 && p.length <= 450);
    assert(/^(?:\*\*[^*<>\n]+\*\* )?[\p{L}\p{N}\p{M} .,?!’‘“”'"()–—&-]+$/u.test(p), 'Unexpected feature markup');
  }
  return copy;
}

function screenshots(markdown, name, anchor) {
  const gallery = section(markdown, name);
  const tags = [...gallery.matchAll(/<img src="(https:\/\/is\d+-ssl\.mzstatic\.com\/image\/thumb\/[A-Za-z0-9_./%~-]+)" width="31%" alt="([^"<>\n]+)">/g)];
  assert.equal(tags.length, gallery.match(/<img/g)?.length ?? 0, 'Unexpected screenshot format');
  return tags.map(([tag]) => '  <a href="' + project + '#' + anchor + '">' + tag + '</a>');
}

function rows(images) {
  const result = [];
  for (let i = 0; i < images.length; i += 3) {
    result.push('<p align="center">\n' + images.slice(i, i + 3).join('\n') + '\n</p>');
  }
  return result.join('\n\n');
}

export function sync(profile, showcase) {
  section(profile, 'inkbook');
  const day = paragraphs(showcase, 'day');
  const between = paragraphs(showcase, 'between');
  const history = paragraphs(showcase, 'history');
  const images = [...screenshots(showcase, 'gallery', 'on-tournament-day'),
    ...screenshots(showcase, 'more', 'between-events')];
  assert(images.length > 0 && images.length <= 10);
  // Keep the recap in the preview when available. Show every other screen below.
  const recap = images.findIndex(tag => tag.includes('share-recap.'));
  if (recap > 2) images.splice(2, 0, ...images.splice(recap, 1));
  const preview = day.splice(0, 2);
  const share = between.findIndex(p => p.startsWith('**Share your finish.'));
  if (share >= 0) preview.push(...between.splice(share, 1));
  const release = section(showcase, 'release');
  const version = release.match(/^## What’s new in (\d+(?:\.\d+){0,2})$/m)?.[1];
  assert(version, 'Missing release version');
  const verified = release.match(/<!-- US App Store listing verified in [A-Za-z]+ \d{4} -->/)?.[0];
  const links = '**[Explore InkBook](' + project + ')** · [Download on the App Store](https://apps.apple.com/us/app/id6794263817) · [What’s new in ' + version + '](' + project + '/blob/main/RELEASES.md)';
  const content = [
    rows(images.slice(0, 3)), links, ...preview,
    '<details>\n<summary>More InkBook features</summary>', rows(images.slice(3)),
    ...day, ...between, ...history, '</details>', verified,
  ].filter(Boolean).join('\n\n');
  const start = '<!-- inkbook -->';
  return profile.slice(0, profile.indexOf(start) + start.length) + '\n' + content + '\n' +
    profile.slice(profile.indexOf('<!-- /inkbook -->'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const source = 'https://api.github.com/repos/mrprince87/inkbook/contents/README.md?ref=main';
  const response = await fetch(source, {
    headers: { Accept: 'application/vnd.github.raw+json', 'User-Agent': 'InkBook-profile' },
    redirect: 'error', signal: AbortSignal.timeout(20000),
  });
  assert(response.ok, 'Public showcase returned ' + response.status);
  const before = readFileSync('README.md', 'utf8');
  const after = sync(before, await response.text());
  if (after !== before) writeFileSync('README.md', after);
}
