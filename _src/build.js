#!/usr/bin/env node
/*
 * يبني موقع «زاد القلب» من ملفات البيانات.
 *
 * إضافة منشور = بيانات فقط، من غير أي تعديل في الكود:
 *   1) حط صورة الكارت في  _src/cards/<slug>.png   (1080×1350)
 *   2) ضيف ملف           _src/posts/<slug>.json   (انسخ أي ملف موجود وعدّل)
 *   3) شغّل              node _src/build.js
 * تفاصيل الحقول في _src/README.md.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = __dirname;
const SITE = path.join(HERE, '..');
const { site, categories } = JSON.parse(fs.readFileSync(path.join(HERE, 'categories.json'), 'utf8'));
const base = site.base.endsWith('/') ? site.base : site.base + '/';

// ---------- helpers ----------
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const abs = (p) => (/^https?:/i.test(p) ? p : base + String(p).replace(/^\//, ''));

// ---------- data ----------
// المحتوى: content.json (ملف واحد) هو المصدر الأساسي، ولو مش موجود نقرأ ملف لكل منشور.
const contentFile = path.join(HERE, 'content.json');
const catOf = (v) => {
  const t = String(v || '').trim();
  return categories.find((c) => c.id === t || c.name === t || c.short === t || (c.aliases || []).includes(t)) ||
         categories.find((c) => t && (c.name.includes(t) || t.includes(c.name))) ||
         categories[0];
};

let posts;
if (fs.existsSync(contentFile)) {
  const raw = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
  const list = Array.isArray(raw) ? raw : (raw.posts || raw.items || []);
  posts = list.map((r, i) => {
    const cat = catOf(r.type || r.category || r.label);
    const src = r.url || r.source_url || '';
    const bodyTxt = Array.isArray(r.body) ? r.body.join('\n') : (r.body || r.quote || '');
    return {
      slug: r.slug,
      category: cat.id,
      day: Number(r.day || 0) || (100000 - i),
      order: Number(r.order || 0) || i,
      title: r.title || '',
      quote: bodyTxt,
      attribution: r.source_line || r.label || '',
      commentary: r.reflection || r.commentary || '',
      tags: r.tags || '',
      caption: r.post_text || bodyTxt,
      reference: r.ref || r.source_line || '',
      source_url: /^https?:/i.test(src) && !/mo-khalefa\.github\.io/.test(src) ? src : '',
      source_url2: /^https?:/i.test(r.url2 || '') ? r.url2 : '',
      image: r.image || '',
      note: r.note || '',
      published: r.publish || '',
      secondCard: Boolean(r.second_card),
    };
  });
} else {
  posts = fs
    .readdirSync(path.join(HERE, 'posts'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(HERE, 'posts', f), 'utf8')));
}
posts.sort((a, b) => (b.day - a.day) || ((a.order || 0) - (b.order || 0)) || a.slug.localeCompare(b.slug));

for (const p of posts) {
  const c = categories.find((x) => x.id === p.category) || catOf(p.category);
  p.cat = c;
  p.url = base + 'posts/' + p.slug + '/';
  p.ogTitle = p.title || (p.quote + (p.attribution ? ' — ' + p.attribution : ''));
}

const byCat = categories.map((c) => ({ ...c, posts: posts.filter((p) => p.category === c.id) }));

// الفيديوهات: ملف بيانات مستقل، وملفاتها في _src/videos/
const videosFile = path.join(HERE, 'videos.json');
const videosRaw = fs.existsSync(videosFile) ? JSON.parse(fs.readFileSync(videosFile, 'utf8')) : { videos: [] };
const videos = (Array.isArray(videosRaw) ? videosRaw : (videosRaw.videos || [])).map((v, i) => {
  const p = posts.find((x) => x.slug === v.slug) || null;
  const cat = catOf(v.section || (p && p.category) || v.type);
  return {
    ...v,
    order: Number(v.order || 0) || i,
    post: p,
    cat,
    title: v.title || (p ? p.title : ''),
    quote: p ? p.quote : (v.quote || v.title || ''),
    commentary: p ? p.commentary : (v.commentary || ''),
    sourceLine: v.source_line || (p ? p.attribution : ''),
    reference: v.ref || (p ? p.reference : ''),
    source_url: v.source_url || (p ? p.source_url : ''),
    tags: p ? p.tags : (v.tags || ''),
    caption: p ? p.caption : (v.title || ''),
    url: base + 'videos/' + v.slug + '/',
    posterFile: v.poster || '',
    videoFile: v.video || '',
  };
});
const videoOfCat = (id) => videos.find((v) => v.cat && v.cat.id === id) || null;
const videoOfPost = (slug) => videos.find((v) => v.slug === slug) || null;
const dur = (s) => { const t = Math.max(0, Math.round(Number(s) || 0)); return ar(Math.floor(t / 60)) + ':' + ar(String(t % 60).padStart(2, '0')); };

// ---------- design ----------
const CSS = `
:root{--bg:#0a0f0c;--bg2:#0d1411;--ink:#f4efe4;--muted:#9caa9f;--gold:#d9b96a;--gold-dim:#a98d47;--line:rgba(255,255,255,.09);--surface:rgba(255,255,255,.035);--radius:18px}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{background:var(--bg);color:var(--ink);font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;line-height:1.9;font-size:17px;-webkit-font-smoothing:antialiased}
body::before{content:"";position:fixed;inset:0 0 auto 0;height:420px;background:radial-gradient(80% 100% at 50% 0%,rgba(217,185,106,.10),transparent 70%);pointer-events:none;z-index:0}
a{color:inherit;text-decoration:none}
img{max-width:100%;display:block}
.wrap{position:relative;z-index:1;width:100%;max-width:1080px;margin:0 auto;padding:0 18px}
h1,h2,h3,.amiri{font-family:"Amiri","Noto Naskh Arabic",Georgia,serif;font-weight:700}
/* top bar */
.top{position:sticky;top:0;z-index:20;background:rgba(10,15,12,.82);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.top .in{max-width:1080px;margin:0 auto;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{display:flex;align-items:center;gap:9px;font-weight:700;font-size:1.05rem;white-space:nowrap;flex:0 0 auto}
.mark{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-family:"Amiri",serif;font-size:1.25rem;font-weight:700;color:#12180f;background:linear-gradient(145deg,#e7cd8b,#c9a44f);box-shadow:0 4px 14px rgba(217,185,106,.25)}
.top nav{display:flex;gap:13px;font-size:.88rem;color:var(--muted);overflow-x:auto;white-space:nowrap;scrollbar-width:none;min-width:0}
.top nav::-webkit-scrollbar{display:none}
.top nav a:hover{color:var(--gold)}
/* hero */
.hero{text-align:center;padding:54px 0 30px}
.hero .byline{font-size:.82rem;color:var(--muted);margin-bottom:12px;font-weight:600}
.hero .kicker{display:inline-block;font-size:.82rem;letter-spacing:0;color:var(--gold);border:1px solid rgba(217,185,106,.35);border-radius:999px;padding:4px 14px;margin-bottom:18px}
.hero h1{font-size:clamp(2.6rem,9vw,4.2rem);line-height:1.25}
.hero .tag{color:var(--gold);font-size:1.12rem;font-weight:600;margin-top:6px}
.hero p.lead{max-width:520px;margin:14px auto 0;color:var(--muted);font-size:1rem}
.ready{display:inline-block;max-width:100%;margin-top:16px;padding:9px 20px;border-radius:14px;border:1px solid rgba(217,185,106,.5);background:rgba(217,185,106,.13);color:#f0dca6;font-size:.98rem;font-weight:700;line-height:1.7}
@media(min-width:560px){.ready{font-size:1.02rem}}
.rule{width:64px;height:1px;background:linear-gradient(90deg,transparent,var(--gold-dim),transparent);margin:24px auto 0}
/* chips */
.chips{display:flex;gap:9px;overflow-x:auto;padding:16px 18px 18px;scrollbar-width:none;justify-content:center;flex-wrap:wrap}
.chips::-webkit-scrollbar{display:none}
.chip{flex:0 0 auto;border:1px solid var(--line);border-radius:999px;padding:7px 15px;font-size:.88rem;color:var(--ink);background:var(--surface);transition:border-color .15s,color .15s}
.chip:hover{border-color:var(--gold-dim);color:var(--gold)}
.chip b{color:var(--gold);font-weight:700;margin-inline-start:5px;font-size:.8rem}
/* sections */
section.cat{padding:26px 0 6px;scroll-margin-top:64px}
summary.cat-h{list-style:none;display:flex;align-items:center;gap:10px;padding:6px 0;cursor:pointer;font-family:"Amiri","Noto Naskh Arabic",Georgia,serif;font-size:1.7rem;font-weight:700;line-height:1.45;color:inherit}
summary.cat-h::-webkit-details-marker{display:none}
summary.cat-h::marker{content:""}
summary.cat-h:hover .nm{color:var(--gold)}
summary.cat-h:focus-visible{outline:2px solid var(--gold-dim);outline-offset:4px;border-radius:8px}
summary.cat-h .n{font-size:.82rem;color:var(--muted);font-family:"Cairo",sans-serif;font-weight:600;margin-inline-start:auto}
.chev{display:flex;align-items:center;color:var(--muted);transition:color .15s}
.chev svg{width:20px;height:20px;transition:transform .2s ease}
summary.cat-h:hover .chev{color:var(--gold)}
details.cat:not([open]) .chev svg{transform:rotate(-90deg)}
details.cat[open]>summary~*{animation:reveal .2s ease both}
@keyframes reveal{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.posts-inner{padding-bottom:4px}
.dot{width:9px;height:9px;border-radius:50%;background:var(--accent);display:inline-block;box-shadow:0 0 12px var(--accent)}
.cat-h .n{font-size:.82rem;color:var(--muted);font-family:"Cairo",sans-serif}
.cat-p{color:var(--muted);font-size:.92rem;margin-bottom:16px}
.grid{display:grid;gap:14px;grid-template-columns:1fr}
@media(min-width:560px){.grid{grid-template-columns:1fr 1fr}}
@media(min-width:900px){.grid{grid-template-columns:repeat(3,1fr)}}
.pcard{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;transition:transform .16s,border-color .16s,background .16s}
.pcard:hover,.pcard:focus-visible{transform:translateY(-3px);border-color:rgba(217,185,106,.45);background:rgba(255,255,255,.06);outline:none}
.pcard .thumb{aspect-ratio:4/5;background:#0f1512;overflow:hidden}
.pcard .thumb img{width:100%;height:100%;object-fit:cover}
.pcard .body{padding:12px 13px 14px}
.pcard .q{font-family:"Amiri",serif;font-size:1.06rem;line-height:1.75;color:var(--ink);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.pcard .a{color:var(--accent);font-size:.8rem;margin-top:7px;font-weight:600}
.empty{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px;text-align:center;color:var(--muted);font-size:.9rem}
.empty b{color:var(--accent);font-weight:700}
/* post page */
.post-wrap{max-width:720px;margin:0 auto;padding:22px 18px 10px;position:relative;z-index:1}
.crumb{font-size:.85rem;color:var(--muted);margin-bottom:14px}
.crumb a:hover{color:var(--gold)}
.crumb span{margin:0 7px;color:#4b564d}
.post-h{text-align:center;margin-bottom:18px}
.badge{display:inline-block;font-size:.78rem;font-weight:700;color:#12180f;background:var(--accent);border-radius:999px;padding:3px 13px}
.post-h h1{font-size:clamp(1.5rem,5vw,2rem);margin-top:12px;line-height:1.5}
.cardimg{width:100%;max-width:460px;height:auto;margin:0 auto;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.6)}
.dl{text-align:center;margin-top:9px;font-size:.82rem;color:var(--muted)}
.dl a{border-bottom:1px dotted rgba(156,170,159,.5)}
.dl a:hover{color:var(--gold)}
.share{max-width:460px;margin:20px auto 0;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:15px}
.share h2{font-size:.98rem;font-family:"Cairo",sans-serif;text-align:center;margin-bottom:11px;color:var(--ink)}
.btn{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;margin-top:9px;padding:13px 14px;border-radius:13px;font-family:inherit;font-size:1rem;font-weight:700;border:0;cursor:pointer;line-height:1.4;transition:filter .15s,background .15s}
.btn svg{width:18px;height:18px;flex:0 0 auto;fill:currentColor}
.btn.fb{background:linear-gradient(90deg,#e7cd8b,#c9a44f);color:#1a1408}
.btn.fb:hover{filter:brightness(1.06)}
.btn.wa{background:#1f9d55;color:#fff}
.btn.wa:hover{filter:brightness(1.08)}
.btn.ghost{background:rgba(255,255,255,.07);color:var(--ink);border:1px solid var(--line);font-size:.92rem;padding:11px}
.btn.ghost:hover{background:rgba(255,255,255,.12)}
.hint{font-size:.8rem;color:var(--muted);text-align:center;margin-top:10px;line-height:1.7}
.textbox{margin-top:22px}
blockquote.quote{font-family:"Amiri",serif;font-size:clamp(1.3rem,4.4vw,1.65rem);line-height:2;text-align:center;white-space:pre-line;color:var(--ink);background:linear-gradient(180deg,rgba(217,185,106,.07),rgba(217,185,106,.02));border:1px solid rgba(217,185,106,.18);border-radius:var(--radius);padding:22px 18px}
blockquote.quote .attr{display:block;font-family:"Cairo",sans-serif;font-size:.86rem;color:var(--accent);margin-top:14px;font-weight:600}
.comm{margin-top:18px;color:#dfe4dc;font-size:1.02rem;line-height:2}
.tags{margin-top:14px;color:var(--muted);font-size:.86rem;word-spacing:2px}
.srcbox{margin-top:22px;border-top:1px solid var(--line);padding-top:16px;font-size:.88rem;color:var(--muted);line-height:1.9}
.srcbox b{color:var(--ink);font-weight:700}
.srcbox a{color:var(--gold);border-bottom:1px dotted rgba(217,185,106,.45)}
.pn{display:flex;justify-content:space-between;gap:12px;margin:26px auto 0;font-size:.87rem;color:var(--muted)}
.pn a{border-bottom:1px dotted rgba(156,170,159,.4);max-width:48%}
.pn a:hover{color:var(--gold)}
/* footer */
footer{margin-top:44px;border-top:1px solid var(--line);padding:26px 18px 34px;text-align:center;color:var(--muted);font-size:.86rem;position:relative;z-index:1}
footer .fb-brand{display:flex;align-items:center;justify-content:center;gap:8px;color:var(--ink);font-weight:700;margin-bottom:8px}
footer .mark{width:26px;height:26px;border-radius:8px;font-size:.95rem}
footer a.c{color:var(--ink);border-bottom:1px dotted rgba(244,239,228,.35)}
footer a.c:hover{color:var(--gold)}
footer .wa-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;margin-top:14px;background:#1f9d55;color:#fff;border-radius:999px;padding:11px 22px;font-weight:700;font-size:.95rem;box-shadow:0 8px 22px rgba(31,157,85,.22)}
footer .wa-btn svg{width:20px;height:20px;fill:currentColor;flex:0 0 auto}
footer .wa-btn:hover,footer .wa-btn:focus-visible{filter:brightness(1.08);outline:none}
/* videos */
.pcard.extra-card{display:none}
.morebtn{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin:16px 0 4px;padding:13px 16px;font-family:inherit;font-weight:700;font-size:.95rem;color:#d9b96a;background:rgba(217,185,106,.07);border:1px solid rgba(217,185,106,.34);border-radius:14px;cursor:pointer;transition:background .16s}
.morebtn:hover,.morebtn:focus-visible{background:rgba(217,185,106,.14)}
.morebtn b{font-weight:700;font-size:.85rem;opacity:.78}
.vgrid{display:grid;gap:12px;grid-template-columns:repeat(2,1fr)}
@media(min-width:560px){.vgrid{grid-template-columns:repeat(3,1fr)}}
@media(min-width:900px){.vgrid{grid-template-columns:repeat(4,1fr)}}
.vcard{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;transition:transform .16s,border-color .16s,background .16s}
.vcard:hover,.vcard:focus-visible{transform:translateY(-3px);border-color:rgba(217,185,106,.45);background:rgba(255,255,255,.06);outline:none}
.vcard .p{aspect-ratio:9/16;background:#0f1512;position:relative;overflow:hidden}
.vcard .p img{width:100%;height:100%;object-fit:cover}
.vcard .play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.55));color:#fff}
.vcard .play svg{width:42px;height:42px;fill:currentColor;opacity:.92;filter:drop-shadow(0 2px 8px rgba(0,0,0,.6))}
.vcard .t{padding:10px 11px 2px;font-size:.92rem;line-height:1.6;font-weight:700;display:block}
.vcard .vt-src{display:block;padding:0 11px 12px;font-size:.76rem;color:var(--muted)}
.vdur{position:absolute;inset-inline-start:6px;bottom:6px;background:rgba(0,0,0,.74);color:#fff;font-size:.7rem;padding:1px 7px;border-radius:999px}
/* كارت الفيديو المميز جوه القسم */
.vfeat{display:grid;grid-template-columns:104px 1fr;background:linear-gradient(180deg,rgba(217,185,106,.08),rgba(255,255,255,.03));border:1px solid rgba(217,185,106,.38);border-radius:var(--radius);overflow:hidden;margin-bottom:14px;transition:border-color .16s,transform .16s}
.vfeat:hover,.vfeat:focus-visible{transform:translateY(-2px);border-color:var(--gold);outline:none}
.vfeat .vf-thumb{position:relative;aspect-ratio:9/16;background:#0f1512;overflow:hidden;display:block}
.vfeat .vf-thumb img{width:100%;height:100%;object-fit:cover}
.vfeat .vf-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff}
.vfeat .vf-play svg{width:34px;height:34px;fill:currentColor;filter:drop-shadow(0 2px 8px rgba(0,0,0,.7))}
.vfeat .vf-dur{position:absolute;inset-inline-start:6px;bottom:6px;background:rgba(0,0,0,.74);color:#fff;font-size:.7rem;padding:1px 7px;border-radius:999px}
.vfeat .vf-body{display:flex;flex-direction:column;justify-content:center;gap:5px;padding:14px 14px 14px 12px}
.vfeat .vf-kicker{font-size:.76rem;font-weight:700;color:var(--gold);display:flex;align-items:center;gap:7px}
.vfeat .vf-kicker b{background:var(--gold);color:#12180f;border-radius:999px;padding:1px 9px;font-size:.7rem}
.vfeat .vf-title{font-family:"Amiri",serif;font-size:1.16rem;line-height:1.5;font-weight:700}
.vfeat .vf-src{font-size:.82rem;color:var(--muted)}
.vfeat .vf-cta{margin-top:4px;font-size:.82rem;font-weight:700;color:var(--gold)}
@media(min-width:560px){.vfeat{grid-template-columns:134px 1fr}}
.pvwrap{margin-top:18px}
.pvwrap .vplayer{max-width:300px;margin:0 auto}
.pvkick{text-align:center;font-size:.8rem;font-weight:700;color:var(--gold);margin-bottom:8px}
.pvwrap .vnote{font-size:.82rem;color:var(--muted);text-align:center;margin-top:8px}
.vwrap{display:flex;justify-content:center}
.vplayer{display:block;width:100%;height:auto;max-width:calc((100vh - 260px) * 9 / 16);max-height:calc(100vh - 260px);aspect-ratio:9/16;object-fit:contain;background:#000;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.6)}
@media(max-width:560px){.vplayer{max-width:100%;max-height:none}}

.sharebar{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.sb{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:10px 3px;border-radius:14px;color:#fff;font-size:.7rem;font-weight:700;font-family:inherit;border:0;cursor:pointer;text-align:center;line-height:1.35;text-decoration:none}
.sb svg{width:20px;height:20px;fill:currentColor}
.sb.wa{background:#1f9d55}.sb.ig{background:linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)}.sb.tg{background:#2795c9}.sb.x{background:#15181c;border:1px solid rgba(255,255,255,.22)}.sb.fb{background:#1877f2}.sb.cp{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22)}
.sb:hover,.sb:focus-visible{filter:brightness(1.12);outline:none}
@media(max-width:420px){.sharebar{gap:6px}.sb{font-size:.62rem;padding:9px 2px;gap:4px}.sb svg{width:18px;height:18px}}
.ig-hint{margin-top:8px}
`;

const ICON_FB = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`;
const ICON_WA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;
const ICON_TG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>`;
const ICON_X = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
const ICON_IG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>`;
const ICON_LINK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4a5 5 0 0 0 0-10z"/></svg>`;

// ---------- share row: واتساب / تيليجرام / X / فيسبوك / نسخ الرابط ----------
const shareUrls = (url, text) => ({
  wa: 'https://wa.me/?text=' + encodeURIComponent(text ? text + '\n' + url : url),
  tg: 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text || ''),
  x: 'https://x.com/intent/post?text=' + encodeURIComponent(text || '') + '&url=' + encodeURIComponent(url),
  fb: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url),
});
const shareBar = (url, text, heading, hint) => {
  const l = shareUrls(url, text);
  return `  <div class="share">
    <h2>${heading}</h2>
    <div class="sharebar">
      <a class="sb wa" href="${esc(l.wa)}" target="_blank" rel="noopener">${ICON_WA}<span>واتساب</span></a>
      <a class="sb tg" href="${esc(l.tg)}" target="_blank" rel="noopener">${ICON_TG}<span>تيليجرام</span></a>
      <a class="sb x" href="${esc(l.x)}" target="_blank" rel="noopener">${ICON_X}<span>X</span></a>
      <a class="sb fb" href="${esc(l.fb)}" target="_blank" rel="noopener">${ICON_FB}<span>فيسبوك</span></a>
      <button class="sb ig" type="button" data-ig="${esc(text || '')}" data-ig-url="${esc(url)}">${ICON_IG}<span>إنستجرام</span></button>
      <button class="sb cp" type="button" data-copy="${esc(url)}" data-label="انسخ الرابط">${ICON_LINK}<span>انسخ الرابط</span></button>
    </div>
    <p class="hint ig-hint" hidden></p>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
  </div>`;
};

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;600;700&display=swap">`;

const head = ({ title, desc, canonical, ogTitle, ogDesc, ogImage, ogW = 1200, ogH = 630, root, ogType = 'article', video = null }) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="ar_AR">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(ogDesc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(abs(ogImage))}">
<meta property="og:image:secure_url" content="${esc(abs(ogImage))}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${ogW}">
<meta property="og:image:height" content="${ogH}">
<meta property="og:image:alt" content="${esc(ogTitle)}">${video ? `
<meta property="og:video" content="${esc(video.url)}">
<meta property="og:video:secure_url" content="${esc(video.url)}">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="${video.w}">
<meta property="og:video:height" content="${video.h}">` : ''}
${video ? `<meta name="twitter:card" content="player">
<meta name="twitter:player" content="${esc(video.page)}">
<meta name="twitter:player:width" content="1080">
<meta name="twitter:player:height" content="1920">
<meta name="twitter:player:stream" content="${esc(video.url)}">
<meta name="twitter:player:stream:content_type" content="video/mp4">` : `<meta name="twitter:card" content="summary_large_image">`}
<meta name="twitter:title" content="${esc(ogTitle)}">
<meta name="twitter:description" content="${esc(ogDesc)}">
<meta name="twitter:image" content="${esc(abs(ogImage))}">
<meta name="theme-color" content="#0a0f0c">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
${FONTS}
<style>${CSS}</style>`;

const topbar = (root) => `<header class="top"><div class="in">
  <a class="brand" href="${root}index.html"><span class="mark">ز</span><span>${esc(site.name)}</span></a>
  <nav>${categories.map((c) => `<a href="${root}#${c.id}">${esc(c.short)}</a>`).join('')}</nav>
</div></header>`;

const footer = () => `<footer>
  <div class="fb-brand"><span class="mark">ز</span> ${esc(site.name)}</div>
  <div><a class="c" href="${esc(site.appsUrl)}"><span dir="ltr">© ${site.year} ${esc(site.owner)}</span></a> — كل الحقوق محفوظة.</div>
  <a class="wa-btn" href="${esc(site.wa)}?text=${encodeURIComponent('رأيي في زاد القلب إن...')}" target="_blank" rel="noopener">${ICON_WA}<span>يهمني رأيك</span></a>
</footer>`;

const copyScript = `<script>
function openSection(id){
  var d=document.getElementById(id);
  if(d&&d.tagName==='DETAILS'&&!d.open){d.open=true;}
}
document.querySelectorAll('.chip').forEach(function(a){
  a.addEventListener('click',function(){openSection(this.getAttribute('href').slice(1));});
});
if(location.hash){openSection(location.hash.slice(1));}
window.addEventListener('hashchange',function(){openSection(location.hash.slice(1));});
function zadAr(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d];});}
document.querySelectorAll('.morebtn').forEach(function(b){
  b.addEventListener('click',function(){
    var grid=document.getElementById(b.getAttribute('data-target'));
    if(!grid){return;}
    var hid=grid.querySelectorAll('.pcard.extra-card'), shown=0;
    for(var i=0;i<hid.length&&shown<6;i++){hid[i].classList.remove('extra-card');shown++;}
    var left=grid.querySelectorAll('.pcard.extra-card').length;
    var cnt=b.querySelector('b');
    if(cnt){cnt.textContent='+'+zadAr(left);}
    if(!left){b.parentNode.removeChild(b);}
  });
});
document.querySelectorAll('[data-ig]').forEach(function(b){
  var hint=b.parentNode.parentNode.querySelector('.ig-hint');
  var text=b.getAttribute('data-ig')||'';
  var url=b.getAttribute('data-ig-url')||location.href;
  var full=text?text+'\\n'+url:url;
  var say=function(msg){if(hint){hint.textContent=msg;hint.hidden=false;}};
  var fallbackCopy=function(){
    var ta=document.createElement('textarea');
    ta.value=full;ta.setAttribute('readonly','');
    ta.style.position='fixed';ta.style.top='-1000px';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);
    var ok=false;try{ok=document.execCommand('copy');}catch(e){ok=false;}
    document.body.removeChild(ta);return ok;
  };
  b.addEventListener('click',function(){
    if(navigator.share){
      navigator.share({text:text||undefined,url:url}).catch(function(){});
      return;
    }
    window.open('https://www.instagram.com/','_blank','noopener');
    var okMsg='النص واللينك اتنسخوا. الصقهم في ستوري أو بوست على إنستجرام.';
    var waitMsg='بنجهّز النص واللينك. لو مااتنسخش لوحدهم، انسخهم من زر «انسخ الرابط» والصقهم في إنستجرام.';
    say(waitMsg);
    var settle=function(ok){say(ok?okMsg:waitMsg);};
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(full).then(function(){settle(true);},function(){settle(fallbackCopy());});
    }else{
      settle(fallbackCopy());
    }
  });
});
document.querySelectorAll('[data-copy]').forEach(function(b){
  var t=b.querySelector('span')||b;
  var label=b.getAttribute('data-label')||t.textContent;
  var done=function(){t.textContent='اتنسخ ✓';setTimeout(function(){t.textContent=label;},2000);};
  var fallback=function(){
    var ta=document.createElement('textarea');
    ta.value=b.getAttribute('data-copy');
    ta.setAttribute('readonly','');
    ta.style.position='fixed';ta.style.top='-1000px';ta.style.opacity='0';
    document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);
    var ok=false;try{ok=document.execCommand('copy');}catch(e){ok=false;}
    document.body.removeChild(ta);
    if(ok){done();}else{t.textContent='انسخه من شريط العنوان';}
  };
  b.addEventListener('click',function(){
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(b.getAttribute('data-copy')).then(done,fallback);}
    else{fallback();}
  });
});
</script>`;

// كارت الفيديو المميز اللي بيظهر أول كل قسم
const featVideo = (v) => `      <a class="vfeat" href="videos/${esc(v.slug)}/">
        <span class="vf-thumb"><img src="videos/${esc(v.slug)}/poster.webp" alt="" width="540" height="960" loading="lazy" decoding="async"><span class="vf-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span><span class="vf-dur">${dur(v.duration_seconds)}</span></span>
        <span class="vf-body"><span class="vf-kicker"><b>فيديو</b>${esc(v.cat.name)}</span><span class="vf-title">${esc(v.title)}</span><span class="vf-src">${esc(v.sourceLine)}</span><span class="vf-cta">شغّل الفيديو ›</span></span>
      </a>`;

// ---------- landing ----------
function buildIndex() {
  const total = posts.length;
  const chips = byCat
    .map((c) => `<a class="chip" href="#${c.id}">${esc(c.short)}${c.posts.length ? `<b>${ar(c.posts.length)}</b>` : ''}</a>`)
    .concat(videos.length ? `<a class="chip" href="#videos">فيديوهات<b>${ar(videos.length)}</b></a>` : '')
    .join('');

  const sections = byCat
    .map((c) => {
      const cards = c.posts.map(
          (p) => `        <a class="pcard" href="posts/${esc(p.slug)}/">
          <div class="thumb"><img src="posts/${esc(p.slug)}/thumb.webp" alt="" width="440" height="550" loading="lazy" decoding="async"></div>
          <div class="body" style="--accent:${c.accent}"><p class="q">${esc(p.title || p.quote)}</p><p class="a">${esc(p.attribution)}${p.published ? ` · <time datetime="${esc(p.published)}">${ar(p.published)}</time>` : ''}</p></div>
        </a>`
        );
      const allCards = cards.map((h, i) => (i < 6 ? h : h.replace('class="pcard"', 'class="pcard extra-card"'))).join('\n');
      const hiddenCount = Math.max(0, cards.length - 6);
      const moreBlock = hiddenCount
        ? `\n      <button class="morebtn" type="button" data-target="grid-${c.id}"><span class="mt">عرض المزيد</span> <b>+${ar(hiddenCount)}</b></button>`
        : '';
      const cvs = videos.filter((v) => v.cat && v.cat.id === c.id);
      const cv = cvs[0] || null;
      const vfeat = cv ? featVideo(cv) + '\n' : '';
      const inner = c.posts.length
        ? `${vfeat}<div class="grid" id="grid-${c.id}">\n${allCards}\n      </div>${moreBlock}`
        : `${vfeat}<p class="empty">القسم متجهز — <b>${esc(c.name)}</b> هتنزل هنا أول ما المحتوى يوصل.</p>`;
      const countLabel = (c.posts.length ? ar(c.posts.length) + ' منشور' : 'قريبًا') + (cvs.length ? ' · ' + ar(cvs.length) + ' فيديو' : '');
      const open = c.id === byCat[0].id;
      return `    <details class="cat" id="${c.id}" style="--accent:${c.accent}"${open ? ' open' : ''}>
      <summary class="cat-h"><span class="dot"></span><span class="nm">${esc(c.name)}</span><span class="n">${countLabel}</span><span class="chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5 12 15.5 18 9.5"/></svg></span></summary>
      <p class="cat-p">${esc(c.desc)}</p>
      <div class="posts-inner">
      ${inner}
      </div>
    </details>`;
    })
    .join('\n');

  const videosSection = videos.length
    ? `    <details class="cat" id="videos" style="--accent:#d8a0a0">
      <summary class="cat-h"><span class="dot"></span><span class="nm">فيديوهات</span><span class="n">${ar(videos.length)} فيديو</span><span class="chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5 12 15.5 18 9.5"/></svg></span></summary>
      <p class="cat-p">كل الفيديوهات في مكان واحد — تشغّل أي واحد منهم هنا أو تشاركه.</p>
      <div class="posts-inner">
        <div class="vgrid">
${videos.map((v) => `          <a class="vcard" href="videos/${esc(v.slug)}/"><span class="p"><img src="videos/${esc(v.slug)}/poster.webp" alt="" width="540" height="960" loading="lazy" decoding="async"><span class="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span><span class="vdur">${dur(v.duration_seconds)}</span></span><span class="t">${esc(v.title)}</span><span class="vt-src">${esc(v.cat.name)} · ${esc(v.sourceLine)}</span></a>`).join('\n')}
        </div>
      </div>
    </details>`
    : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
${head({
    title: `${site.name} | ${site.tagline}`,
    desc: site.desc,
    canonical: base,
    ogTitle: `${site.name} — ${site.tagline}`,
    ogDesc: site.desc,
    ogImage: 'og.png',
    root: '',
  })}
</head>
<body>
${topbar('')}
<div class="wrap">
  <div class="hero">
    <div class="byline"><span dir="ltr">Mo Khalefa Ai</span></div>
    <span class="kicker">${posts.some(p => p.published) ? 'المنشورات اليومية' : 'منشورات دينية موثقة'}</span>
    <h1>${esc(site.name)}</h1>
    <div class="tag">${esc(site.tagline)}</div>
    <p class="lead">آية تقرأها، حديث تتعلمه، وحكمة تسكن القلب. كل منشور في صفحته، وكل كلمة معاها مصدرها.</p>
    <div class="ready">منشورات جاهزة للنشر<br>على أي منصة تواصل اجتماعي</div>
    <div class="rule"></div>
  </div>
  <nav class="chips">${chips}</nav>
  <main>
${sections}
${videosSection}
  </main>
  ${shareBar(base, `${site.name} — ${site.tagline}`, 'شارك زاد القلب', 'كل منشور جوه صفحته، فتقدر تشارك الصفحة كلها أو أي منشور لوحده.')}
</div>
${footer()}
${copyScript}
</body>
</html>
`;
}

// ---------- post page ----------
function buildPost(p) {
  const i = posts.indexOf(p);
  const newer = i > 0 ? posts[i - 1] : null;
  const older = i < posts.length - 1 ? posts[i + 1] : null;
  const fbShare = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(p.url);
  const waShare = 'https://wa.me/?text=' + encodeURIComponent(p.caption + '\n\n' + p.url);
  const pv = videoOfPost(p.slug);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
${head({
    title: `${p.attribution || p.cat.name} | ${site.name}`,
    desc: p.commentary || p.cat.desc,
    canonical: p.url,
    ogTitle: p.ogTitle,
    ogDesc: p.commentary || p.cat.desc,
    ogImage: p.url + 'og.jpg',
    ogW: 1200,
    ogH: 630,
    root: '../../',
    ogType: 'article',
    video: pv ? { url: abs('videos/' + pv.slug + '/' + pv.videoFile), page: abs('videos/' + pv.slug + '/'), w: 1080, h: 1920 } : null,
  })}
</head>
<body>
${topbar('../../')}
<div class="post-wrap" style="--accent:${p.cat.accent}">
  <nav class="crumb"><a href="../../index.html">${esc(site.name)}</a><span>›</span><a href="../../index.html#${p.cat.id}">${esc(p.cat.name)}</a></nav>

  <div class="post-h">
    <span class="badge">${esc(p.cat.name)}</span>
    <h1>${esc(p.title || p.attribution)}</h1>
  </div>

  <img class="cardimg" src="card.webp" alt="${esc(p.ogTitle)}" width="1080" height="1350">
  <div class="dl"><a href="card.png" download>${p.secondCard ? 'نزّل الكارت الأول' : 'نزّل صورة الكارت'}</a></div>
${p.secondCard ? `<img class="cardimg" style="margin-top:16px" src="card-2.webp" alt="الصلاة الإبراهيمية، الجزء الثاني" width="1080" height="1350"><div class="dl"><a href="card-2.png" download>نزّل الكارت الثاني</a></div>` : ''}
${pv ? `
  <div class="pvwrap">
    <div class="pvkick">فيديو المنشور</div>
    <video class="vplayer" controls playsinline preload="metadata" poster="../../videos/${esc(pv.slug)}/poster.jpg" width="1080" height="1920">
      <source src="../../videos/${esc(pv.slug)}/${esc(pv.videoFile)}" type="video/mp4">
      متصفحك مش بيدعم تشغيل الفيديو.
    </video>
    <div class="vnote"><a href="../../videos/${esc(pv.slug)}/">صفحة الفيديو</a> · <a href="../../videos/${esc(pv.slug)}/${esc(pv.videoFile)}" download>نزّل الفيديو</a>${pv.audio_credit ? ` · ${esc(pv.audio_credit)}` : ''}</div>
  </div>` : ''}

${shareBar(p.url, p.quote, 'شارك المنشور', 'الزرار بيفتح نافذة البوست في فيسبوك، وإنت اللي بتختار تنشر ولا تلغي.')}

  <div class="textbox">
    <blockquote class="quote">${esc(p.quote)}<span class="attr">${esc(p.attribution)}</span></blockquote>
    ${p.note && p.published ? `<p class="hint">${esc(p.note)}</p>` : ''}
    ${p.commentary ? `<p class="comm">${esc(p.commentary)}</p>` : ''}
    ${p.tags ? `<p class="tags">${esc(p.tags)}</p>` : ''}
    <button class="btn ghost" type="button" data-copy="${esc(p.caption)}" data-label="انسخ نص المنشور كامل" style="margin-top:16px">انسخ نص المنشور كامل</button>
  </div>

  <div class="srcbox">
    <div><b>المصدر:</b> ${esc(p.reference || '—')}</div>
    ${p.source_url ? `<div style="margin-top:5px"><a href="${esc(p.source_url)}" target="_blank" rel="noopener">افتح المصدر اللي اتراجع منه</a>${p.source_url2 ? ` · <a href="${esc(p.source_url2)}" target="_blank" rel="noopener">رابط تاني</a>` : ''}</div>` : ''}
  </div>

  <nav class="pn">
    <span>${newer ? `<a href="../${esc(newer.slug)}/">الأحدث: ${esc(newer.attribution)}</a>` : ''}</span>
    <span>${older ? `<a href="../${esc(older.slug)}/">الأقدم: ${esc(older.attribution)}</a>` : ''}</span>
  </div>
</div>
${footer()}
${copyScript}
</body>
</html>
`;
}

// ---------- video page ----------
function buildVideo(v) {
  const i = videos.indexOf(v);
  const newer = i > 0 ? videos[i - 1] : null;
  const older = i < videos.length - 1 ? videos[i + 1] : null;
  const post = v.post;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
${head({
    title: `${v.title} — فيديو | ${site.name}`,
    desc: v.sourceLine || site.desc,
    canonical: v.url,
    ogTitle: `${v.title} — فيديو`,
    ogDesc: v.sourceLine || site.desc,
    ogImage: v.url + 'og.jpg',
    ogW: 1200,
    ogH: 630,
    root: '../../',
    ogType: 'video.other',
    video: { url: v.url + v.videoFile, page: v.url, w: 1080, h: 1920 },
  })}
</head>
<body>
${topbar('../../')}
<div class="post-wrap" style="--accent:${v.cat.accent}">
  <nav class="crumb"><a href="../../index.html">${esc(site.name)}</a><span>›</span><a href="../../index.html#${v.cat.id}">${esc(v.cat.name)}</a></nav>

  <div class="post-h">
    <span class="badge">${esc(v.cat.name)} · فيديو</span>
    <h1>${esc(v.title)}</h1>
  </div>

  <div class="vwrap">
    <video class="vplayer" controls playsinline preload="metadata" poster="poster.jpg" width="1080" height="1920">
      <source src="${esc(v.videoFile)}" type="video/mp4">
      متصفحك مش بيدعم تشغيل الفيديو.
    </video>
  </div>
  <div class="dl"><a href="${esc(v.videoFile)}" download>نزّل الفيديو</a>${v.audio_credit ? ` · <span>${esc(v.audio_credit)}</span>` : ''}</div>

${shareBar(v.url, v.quote || v.title, 'شارك الفيديو', 'الزرار بيفتح نافذة البوست في فيسبوك، وإنت اللي بتختار تنشر ولا تلغي.')}

  <div class="textbox">
    <blockquote class="quote">${esc(v.quote)}<span class="attr">${esc(v.sourceLine)}</span></blockquote>
    ${v.commentary ? `<p class="comm">${esc(v.commentary)}</p>` : ''}
    ${v.tags ? `<p class="tags">${esc(v.tags)}</p>` : ''}
    <button class="btn ghost" type="button" data-copy="${esc(v.caption)}" data-label="انسخ نص الفيديو" style="margin-top:16px">انسخ نص الفيديو</button>
  </div>

  <div class="srcbox">
    <div><b>المصدر:</b> ${esc(v.reference || '—')}</div>
    ${v.source_url ? `<div style="margin-top:5px"><a href="${esc(v.source_url)}" target="_blank" rel="noopener">افتح المصدر اللي اتراجع منه</a></div>` : ''}
    ${post ? `<div style="margin-top:10px"><a href="../../posts/${esc(post.slug)}/">المنشور المكتوب: ${esc(post.title)}</a></div>` : ''}
  </div>

  <nav class="pn">
    <span>${newer ? `<a href="../${esc(newer.slug)}/">فيديو تاني: ${esc(newer.title)}</a>` : ''}</span>
    <span>${older ? `<a href="../${esc(older.slug)}/">فيديو تاني: ${esc(older.title)}</a>` : ''}</span>
  </nav>
</div>
${footer()}
${copyScript}
</body>
</html>
`;
}

// ---------- write ----------
fs.writeFileSync(path.join(SITE, 'index.html'), buildIndex(), 'utf8');
for (const p of posts) {
  if (process.env.ZAD_ONLY_NEW === '1' && !process.env.ZAD_NEW_SLUGS.split(',').includes(p.slug)) continue;
  const dir = path.join(SITE, 'posts', p.slug);
  fs.mkdirSync(dir, { recursive: true });
  const card = path.join(HERE, 'cards', path.basename(p.image || p.slug + '.png'));
  if (!fs.existsSync(card)) throw new Error('الكارت مش موجود: ' + card);
  execFileSync('magick', [card, '-quality', '86', path.join(dir, 'card.webp')]);
  execFileSync('magick', [card, '-resize', '440x550', '-quality', '82', path.join(dir, 'thumb.webp')]);
  fs.copyFileSync(card, path.join(dir, 'card.png'));
  const ogImg = path.join(HERE, 'og', p.slug + '.jpg');
  if (fs.existsSync(ogImg)) fs.copyFileSync(ogImg, path.join(dir, 'og.jpg'));
  if (p.secondCard) {
    const second = path.join(HERE, 'cards', p.slug + '-2.png');
    fs.copyFileSync(second, path.join(dir, 'card-2.png'));
    execFileSync('magick', [second, '-quality', '86', path.join(dir, 'card-2.webp')]);
  }
  fs.writeFileSync(path.join(dir, 'index.html'), buildPost(p), 'utf8');
}
const vdir = path.join(HERE, 'videos');
const onlyVids = process.env.ZAD_NEW_VIDEO_SLUGS ? process.env.ZAD_NEW_VIDEO_SLUGS.split(',') : null;
if (process.env.ZAD_ONLY_NEW !== '1' || onlyVids) for (const v of videos) {
  if (onlyVids && !onlyVids.includes(v.slug)) continue;
  const out = path.join(SITE, 'videos', v.slug);
  fs.mkdirSync(out, { recursive: true });
  const posterSrc = path.join(vdir, v.posterFile);
  const videoSrc = path.join(vdir, v.videoFile);
  if (!fs.existsSync(posterSrc)) throw new Error('البوستر مش موجود: ' + posterSrc);
  if (!fs.existsSync(videoSrc)) throw new Error('الفيديو مش موجود: ' + videoSrc);
  fs.copyFileSync(posterSrc, path.join(out, 'poster.jpg'));
  execFileSync('magick', [posterSrc, '-resize', '540x960', '-quality', '82', path.join(out, 'poster.webp')]);
  fs.copyFileSync(videoSrc, path.join(out, path.basename(v.videoFile)));
  const ogVid = path.join(HERE, 'og', v.slug + '.jpg');
  if (fs.existsSync(ogVid)) fs.copyFileSync(ogVid, path.join(out, 'og.jpg'));
  fs.writeFileSync(path.join(out, 'index.html'), buildVideo(v), 'utf8');
}
console.log('built zad-alqalb: index.html + ' + posts.length + ' post pages + ' + videos.length + ' video pages');
