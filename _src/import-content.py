#!/usr/bin/env python3
"""يحوّل ملفات الكابشنات والمصادر والكروت إلى ملف JSON لكل منشور + نسخة من الكارت.

    python3 _src/import-content.py /downloads/captions-XXXX.md /downloads/sources-XXXX.md /downloads
"""
import glob, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_POSTS = os.path.join(HERE, 'posts')
OUT_CARDS = os.path.join(HERE, 'cards')
CAT = {'ayah': 'ayat', 'hadith': 'hadith', 'hikma': 'hikma', 'dua': 'dua', 'adhkar': 'adhkar'}

SEC = re.compile(r'^## .*?\(`([a-z0-9-]+)`\)\s*$')


def sections(text):
    out, cur = [], None
    for line in text.splitlines():
        m = SEC.match(line.strip())
        if m:
            if cur:
                out.append(cur)
            cur = {'slug': m.group(1), 'lines': []}
        elif cur is not None:
            cur['lines'].append(line)
    if cur:
        out.append(cur)
    return out


def blocks(lines):
    out, buf = [], []
    for line in lines:
        if line.strip() == '':
            if buf:
                out.append(buf); buf = []
        else:
            buf.append(line.rstrip())
    if buf:
        out.append(buf)
    return out


def main(cap_file, src_file, cards_dir):
    caps = {}
    for s in sections(open(cap_file, encoding='utf-8').read()):
        body = '\n'.join(s['lines'])
        m = re.search(r'```\n(.*?)\n```', body, re.S)
        caption = m.group(1) if m else body.strip()
        parts = blocks(caption.splitlines())
        head = parts[0]
        quote = head[:-1] if len(head) > 1 else head
        caps[s['slug']] = dict(
            caption=caption,
            quote=' '.join(quote).strip(),
            attribution=(head[-1] if len(head) > 1 else '').strip(),
            commentary=' '.join(parts[1]) if len(parts) > 1 else '',
            tags=' '.join(parts[2]) if len(parts) > 2 else '',
        )

    srcs = {}
    for s in sections(open(src_file, encoding='utf-8').read()):
        body = '\n'.join(s['lines'])
        f = lambda n: (re.search(r'\*\*' + re.escape(n) + r':\*\*\s*(.+)', body) or [None, ''])[1].strip()
        srcs[s['slug']] = dict(reference=f('المرجع'), source_url=f('الرابط الذي قرأته'), source_url2=f('رابط ثانٍ'))

    cards = {}
    for p in glob.glob(os.path.join(cards_dir, 'd*-*.png')):
        m = re.search(r'/d(\d)-([a-z]+)-[0-9a-f]+\.png$', p)
        if m:
            cards['d%s-%s' % (m.group(1), m.group(2))] = p

    os.makedirs(OUT_POSTS, exist_ok=True)
    os.makedirs(OUT_CARDS, exist_ok=True)
    n = 0
    for slug, c in caps.items():
        kind = slug.split('-')[1]
        day = int(re.search(r'^d(\d+)', slug).group(1))
        if slug not in cards:
            sys.exit('كارت ناقص: ' + slug)
        shutil.copyfile(cards[slug], os.path.join(OUT_CARDS, slug + '.png'))
        rec = dict(slug=slug, category=CAT.get(kind, kind), day=day, order=0, **c, **srcs.get(slug, {}))
        with open(os.path.join(OUT_POSTS, slug + '.json'), 'w', encoding='utf-8') as fh:
            json.dump(rec, fh, ensure_ascii=False, indent=2)
        n += 1
    print('كتبت', n, 'ملف منشور في', OUT_POSTS)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])
