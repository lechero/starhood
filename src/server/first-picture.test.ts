import { describe, expect, it } from 'vitest';

import { firstPictureFirst, lateScripts, withoutScripts } from './first-picture';

const low = (name: string) => `<link rel="modulepreload" href="/assets/${name}.js" fetchpriority="low">`;
const page = `<html><head><link rel="stylesheet" href="/a.css"><link rel="modulepreload" href="/assets/start.js">${low('deck')}${low('ship')}</head><body>Pip’s ship</body></html>`;
const pictured = page.replace(
  '<link rel="modulepreload" href="/assets/start.js">',
  '<link rel="preload" as="image" href="/first.webp"><link rel="modulepreload" href="/assets/start.js"><script type="module" src="/assets/entry.js" async></script>',
);

describe('the first picture first', () => {
  it('asks later for the scripts that can wait, and for nothing else', () => {
    const sent = lateScripts(page);
    expect(sent).toContain(
      '<link rel="later" href="/assets/deck.js"><link rel="later" href="/assets/ship.js"><script>',
    );
    expect(sent).toContain('<link rel="stylesheet" href="/a.css"><link rel="modulepreload" href="/assets/start.js">');
    expect(sent.endsWith('</script></head><body>Pip’s ship</body></html>')).toBe(true);
  });
  it('keeps every script back where the page names its first picture', () => {
    const sent = lateScripts(pictured);
    expect(sent).toMatch(/<link rel="later" href="\/assets\/start.js">.*<link rel="later" href="\/assets\/deck.js"/);
    expect(sent).toContain('<link rel="start" href="/assets/entry.js">');
    expect(sent).not.toMatch(/rel="modulepreload"|<script type="module"/);
    expect(sent).toContain('<link rel="stylesheet" href="/a.css">');
  });
  it('names only the styles above such a page, and everything above the others', async () => {
    const links =
      '</a.css>; rel=preload; as=style, </assets/start.js>; rel=preload; as=script; crossorigin, </b.js>; rel=preload; as=script';
    expect(withoutScripts(links)).toBe('</a.css>; rel=preload; as=style');
    const above = async (body: string) =>
      (
        await firstPictureFirst(new Response(body, { headers: { 'content-type': 'text/html', link: links } }))
      ).headers.get('link');
    expect(await above(pictured)).toBe('</a.css>; rel=preload; as=style');
    expect(await above(page)).toBe(links);
  });
  it('leaves a page alone that has none', () => {
    expect(lateScripts('<head></head>')).toBe('<head></head>');
  });
  it('gives the same page however it is cut up on the way', async () => {
    const bytes = new TextEncoder().encode(page);
    for (const size of [1, 7, 90, bytes.length]) {
      const body = new ReadableStream({
        start(line) {
          for (let i = 0; i < bytes.length; i += size) line.enqueue(bytes.slice(i, i + size));
          line.close();
        },
      });
      const sent = await firstPictureFirst(
        new Response(body, { status: 203, headers: { 'content-type': 'text/html; charset=utf-8' } }),
      );
      expect(sent.status).toBe(203);
      expect(await sent.text()).toBe(lateScripts(page));
    }
  });
  it('does not touch what is not a page', async () => {
    const answer = Response.json({ page });
    expect(await firstPictureFirst(answer)).toBe(answer);
  });
});
