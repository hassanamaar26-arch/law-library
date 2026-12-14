import { imagePaths } from './offline';

describe('offline download list', () => {
  it('collects each local picture once and skips data/remote urls', () => {
    const h = ['<p>x</p><img class="sum" src="img/qada/sum/01.webp" alt="a" loading="lazy">', '<img src="img/qada/sum/01.webp"><img alt="b" src="img/qada/sum/02.webp"><img src="data:image/png;base64,AA"><img src="https://x.y/z.png">'];
    expect(imagePaths(h)).toEqual(['img/qada/sum/01.webp', 'img/qada/sum/02.webp']);
  });
});

describe('pictures outside lesson HTML', () => {
  it('includes plain img/… fields from extras (sharikat summary pages)', () => {
    expect(imagePaths([{ pages: [{ img: 'img/sharikat/sum/01.webp', thumb: 'img/sharikat/sum/01t.webp', title: 'img/ not a path' }] }])).toEqual(['img/sharikat/sum/01.webp', 'img/sharikat/sum/01t.webp']);
  });
  it('finds every picture each subject uses (65 files)', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const subjects = readdirSync('content', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    const all = subjects.flatMap((s) => imagePaths([JSON.parse(readFileSync(`content/${s}/lessons.json`, 'utf8')).map((l: { html: string }) => l.html), JSON.parse(readFileSync(`content/${s}/extras.json`, 'utf8'))]));
    expect(all.length).toBe(65);
  });
});
