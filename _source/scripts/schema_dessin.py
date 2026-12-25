"""Dessin du schéma de la chaîne agentique (géométrie seulement ; le contenu est dans schema_chaine.py).

Trois couloirs (Claude, GitHub, Firebase), des cartes numérotées qu'on touche, des arrêts entre elles.
Sommaire : les couloirs · le tracé · le chapitre de la page (texte, styles, feuille de détail).
"""
import json
from html import escape as e

LX={'C':(14,136),'G':(168,128),'F':(312,84)}
def draw(rows,label,mid,D):
    """Le SVG du schéma : une ligne de `rows` par étape, arrêt ou titre de phase ; D donne les textes."""
    y=0;o=[];pos={};W=400
    def txt(x,yy,s,c): o.append(f'<text x="{x}" y="{yy:.1f}" class="{c}">{e(s)}</text>')
    # bandeau des couloirs
    for k,n in (('C','Claude'),('G','GitHub'),('F','Firebase')):
        x,w=LX[k]; o.append(f'<rect x="{x}" y="0" width="{w}" height="30" rx="6" class="h{k}"/><text x="{x+w/2}" y="20" class="hd">{n}</text>')
    def info(x,yy): o.append(f'<circle cx="{x}" cy="{yy}" r="11" class="inf"/><text x="{x}" y="{yy+4.6}" class="ii">i</text>')
    y=40; prev=None
    for r in rows:
        o.append(None)
        if 'phase' in r:
            y+=6; o.append(f'<rect x="0" y="{y}" width="400" height="24" class="ph"/>'); txt(388,y+16.5,r['phase'],'pt'); y+=36; prev_gap=True; continue
        if r['k']=='X':
            y-=6; H=38; px,py,pk=prev
            o.append(f'<path d="M{px} {py}V{y-1}" class="l" marker-end="url(#{mid})"/>')
            c=r["c"]; o.append(('OPEN',r['id'])); o.append(f'<rect x="{14 if c=="a" else 8}" y="{y}" width="{382 if c=="a" else 388}" height="{H}" rx="19" class="x{c}"/><circle cx="30" cy="{y+19}" r="11" class="k{c}"/><text x="30" y="{y+24}" class="kk{c}">{"?" if c=="q" else "↻"}</text>')
            o.append(f'<text x="48" y="{y+23.5}" class="{"s" if r["c"]=="a" else "t"} xl">{e(r["t"])}</text>'); info(377,y+19); o.append('</g>')
            prev=(px,y+H,pk); y+=H+22; continue
        if r['k']=='R':
            y+=2; H=128; px,py,pk=prev
            o.append(f'<path d="M{px} {py}V{y-1}" class="l" marker-end="url(#{mid})"/>')
            o.append(('OPEN',f'e{r["n"]}')); o.append(f'<rect x="14" y="{y}" width="382" height="{H}" rx="10" class="rt{" new" if r.get("tag") else ""}"/>')
            o.append(f'<circle cx="15" cy="{y+3}" r="11" class="nb"/><text x="15" y="{y+7.3}" class="nt">{r["n"]}</text>'+(f'<circle cx="388" cy="{y+3}" r="11" class="tg"/><text x="388" y="{y+7.3}" class="nt">I</text>' if r.get('tag') else ''))
            txt(205,y+20,r['t'],'t')
            n=len(r['ag']); pas=374/n; bw=pas-16
            for i,(a,b) in enumerate(r['ag']):
                x=18+8+i*pas; o.append(f'<rect x="{x:.1f}" y="{y+32}" width="{bw:.1f}" height="50" rx="8" class="ag"/>'); txt(round(x+bw/2,1),y+51,a,'t'); txt(round(x+bw/2,1),y+67,b,'s')
                if i<n-1: o.append(f'<path d="M{x+bw+1:.1f} {y+57}H{x+pas-1:.1f}" class="l" marker-start="url(#{mid})" marker-end="url(#{mid})"/>')
            for i,q in enumerate(r['s']): txt(205,y+100+14*i,q,'s')
            info(385,y+3); o.append('</g>'); pos[r['n']]=(14,y,H); prev=(82,y+H,'T'); y+=H+24; continue
        def h(t,s): return 12+15*len(t)+14*len(s)+4
        tag=r.get('tag'); chips=r.get('chips',[])
        k=r['k']; x,w=(14,382) if k=='T' else LX[k]
        tl,sl=r['t'],r.get('s',[])
        H=h(tl,sl)+(4 if k!='T' else 0); CH=[h(c[1],c[2]) for c in chips]; RH=max([H]+CH)
        cy=y+RH/2; by=cy-H/2
        cx=x+w/2
        if prev:
            px,py,pk=prev; top=by
            if r.get('noarrow'): pass
            elif abs(px-cx)<1 or k=='T' or pk=='T':
                ax=cx if pk=='T' else px
                o.append(f'<path d="M{ax} {py}V{top-1}" class="l" marker-end="url(#{mid})"/>')
            else:
                m=y-11
                o.append(f'<path d="M{px} {py}V{m}H{cx}V{top-1}" class="l" marker-end="url(#{mid})"/>')
        cls=r.get('cls','b'+k)+(' must' if r.get('must') else '')+(' ag' if r.get('ag') else '')+(' lock' if r.get('lock') else '')+(' new' if tag else '')
        o.append(('OPEN',f'e{r["n"]}')); o.append(f'<rect x="{x}" y="{by}" width="{w}" height="{H}" rx="8" class="{cls}"/>')
        o.append(f'<circle cx="{x+1}" cy="{by+3}" r="11" class="nb"/><text x="{x+1}" y="{by+7.3}" class="nt">{r["n"]}</text>')
        ty=by+19
        for s in tl: txt(cx,ty,s,'t'); ty+=15
        ty-=.5
        for s in sl: txt(cx,ty,s,'s'); ty+=14
        if tag: o.append(f'<circle cx="{min(x+w-2,388)}" cy="{by+3}" r="11" class="tg"/><text x="{min(x+w-2,388)}" y="{by+7.3}" class="nt">{tag}</text>')
        for c,ch in zip(chips,CH):
            ck,ct,cs,d=c[:4]; ctag=c[4] if len(c)>4 else None
            xx,ww=LX[ck]; yy=cy-ch/2
            o.append(f'<rect x="{xx}" y="{yy}" width="{ww}" height="{ch}" rx="4" class="chip c{ck}{" new" if ctag else ""}"/>')
            t2=yy+18
            for s in ct: txt(xx+ww/2,t2,s,'ct'); t2+=15
            for s in cs: txt(xx+ww/2,t2-1,s,'s'); t2+=14
            if ctag: o.append(f'<circle cx="{min(xx+ww-2,388)}" cy="{yy+3}" r="11" class="tg"/><text x="{min(xx+ww-2,388)}" y="{yy+7.3}" class="nt">{ctag}</text>')
            a,b=(x+w,xx) if xx>x else (x,xx+ww)
            st=f' marker-start="url(#{mid})"' if d in('in','both') else ''
            en=f' marker-end="url(#{mid})"' if d in('out','both') else ''
            o.append(f'<path d="M{a+(2 if xx>x else -2)} {cy}H{b-(2 if xx>x else -2)}" class="l d"{st}{en}/>')
        if r.get('must'): o.append(f'<circle cx="44" cy="{by+H/2}" r="14" class="km"/><text x="44" y="{by+H/2+6.5}" class="kkm">!</text>')
        info(min(x+w-1,385),by+3); o.append('</g>'); pos[r['n']]=(x,by,H); prev=(cx,by+H,k); 
        y+=RH+24
    for r in rows:
        if 'back' in r:
            x,by,H=pos[r['n']]; x2,b2,h2=pos[r['back']]; g=r.get('g',5)
            o.append(f'<path d="M{x} {by+H-9}H{g}V{b2+h2-9}H{x2-1}" class="l ko" marker-end="url(#{mid}k)"/>')
    o=[(f'<g class="tap" role="button" tabindex="0" data-k="{q[1]}" aria-label="{e(D[q[1]]["t"])} : détail">' if isinstance(q,tuple) else q) for q in o if q]
    H=y-8
    mk=''.join(f'<marker id="{i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="{c}"/></marker>' for i,c in((mid,'mk'),(mid+'k','mkk')))
    return f'<svg viewBox="0 0 {W} {H:.0f}" role="img" aria-label="{e(label)}"><defs>{mk}</defs>{"".join(o)}</svg>'


# ---------- Le chapitre de la page ----------
# Styles limités au schéma (#c-schema) et à sa feuille de détail (#fd), pour ne pas toucher au reste.
STYLE = """
:root{color-scheme:light dark}
#c-schema,#fd{--bg:light-dark(#fff,#10212d);--ink:light-dark(#0c2333,#e7eff5);--mut:light-dark(#4b5563,#aab4c3);--ph:light-dark(#e8eef2,#1b2f3d);--C:light-dark(#d6e6ff,#173a75);--A:light-dark(#e4d9fb,#452f78);--G:light-dark(#dfe3e9,#38414e);--F:light-dark(#ffdcc0,#723a10);--T:light-dark(#ffe68a,#6b5400);--ln:light-dark(#3c4654,#b3bfce);--red:light-dark(#c4201a,#ff8a80)}
#c-schema svg{display:block;width:100%;height:auto;margin:14px 0}
#c-schema text{fill:var(--ink);text-anchor:middle;font-size:12px}
#c-schema .t{font-size:12.8px;font-weight:800}#c-schema .ct{font-size:12.3px;font-weight:700}#c-schema .pt{font-size:13.5px;font-weight:800;text-anchor:end}#c-schema .hd{font-size:14px;font-weight:800;fill:#fff}#c-schema .xl{text-anchor:start}
.hC{fill:#0a4fd0}.hG{fill:#2b323c}.hF{fill:#b84a00}#c-schema .ph{fill:var(--ph)}
.bC{fill:var(--C)}.bG{fill:var(--G)}.bF{fill:var(--F)}.bT{fill:var(--T)}#c-schema .ag{fill:var(--A)}.lock{stroke:var(--ink);stroke-width:2.4}
.chip{fill:var(--bg);stroke:var(--ln);stroke-width:1}.nb{fill:var(--ink)}#c-schema .nt{fill:var(--bg);font-size:12px;font-weight:800}
#c-schema .l{fill:none;stroke:var(--ln);stroke-width:1.6}#c-schema .d{stroke-dasharray:4 3}#c-schema .ko{stroke:var(--red)}.mk{fill:var(--ln)}.mkk{fill:var(--red)}.rt{fill:var(--ph)}
.tap{cursor:pointer}.tap:focus-visible{outline:3px solid var(--red);outline-offset:3px}.inf{fill:var(--bg);stroke:var(--ink);stroke-width:1.6}#c-schema .ii{font-size:13px;font-weight:800;font-style:italic}
.xq{fill:var(--bg);stroke:light-dark(#b98a00,#e0b93a);stroke-width:2;stroke-dasharray:6 4}.kq{fill:var(--T)}#c-schema .kkq,#c-schema .kka{font-size:14px;font-weight:800}.xa{fill:var(--bg);stroke:var(--ph);stroke-width:1.5}.ka{fill:var(--ph)}
.must{stroke:var(--red);stroke-width:3.5}.km{fill:var(--red)}#c-schema .kkm{fill:var(--bg);font-size:19px;font-weight:800}
.nb3,.leg,.st0{list-style:none;padding:0}.nb3 li{display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center}.nb3 b{font-size:2.1rem;line-height:1.1;color:var(--accent)}
.leg li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;align-items:center;margin-bottom:8px}.leg i{font-style:normal;font-weight:800;width:28px;height:28px;border-radius:50%;display:grid;place-items:center}.l1{background:var(--red);color:var(--bg)}.l2{background:var(--T)}.l3{background:var(--ph)}
.key{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:14px}.key span::before{content:"";display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:6px;vertical-align:-2px;background:var(--c)}
.st0 button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:minmax(0,1fr) 26px;gap:2px 10px;align-items:center;width:100%;padding:11px 0;border-top:1px solid var(--ph)}.st0 button:focus-visible{outline:3px solid var(--red)}.st0 span{grid-column:1;color:var(--mut);font-size:.9rem}.st0 i{grid-area:1/2/3/3;width:24px;height:24px;border:1.6px solid var(--ink);border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:14px}
#fd{border:0;padding:0;margin:auto auto 0;width:100%;max-width:640px;max-height:82dvh;border-radius:18px 18px 0 0;background:var(--bg);color:var(--ink);overflow:auto}#fd::backdrop{background:rgb(0 0 0/.55)}
#fc{padding:6px 18px 4px}#fc h2{margin:.6em 0;font-size:1.35rem}#fc p{margin:0 0 12px}#fc strong{display:block;font-size:14px;color:var(--mut)}#fc .ar{border:2px solid var(--red);border-radius:12px;padding:10px 12px;margin-bottom:12px}#fc .aq{border:2px dashed light-dark(#b98a00,#e0b93a)}#fc .aa{border-color:var(--ph)}#fc .ar p:last-child{margin:0}
.bt{position:sticky;bottom:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;padding:10px 18px 16px;background:var(--bg)}.bt button{font:700 16px Figtree,system-ui,sans-serif;min-height:46px;border:0;border-radius:10px;background:var(--ph);color:var(--ink);cursor:pointer}.bt #ok{background:var(--ink);color:var(--bg)}
"""

# La feuille qui s'ouvre quand on touche une carte, avec Avant / Fermer / Après.
_JS = r'''{const D=__D__,A=__A__,O=__O__,d=document.getElementById('fd'),c=document.getElementById('fc');let cur;
const row=(a,b)=>b?`<p><strong>${a}</strong>${b}</p>`:'',stop=x=>`<div class="ar a${x.c}"><p><strong>${{t:'Toujours toi',q:'Toi, selon le cas',a:'Automatique'}[x.c]}</strong><b>${x.t}</b></p><p>${x.pq}</p><p><strong>Qui débloque</strong>${x.qui}. ${x.co}</p></div>`;
const show=k=>{cur=k;const x=D[k];c.innerHTML=`<h2 id="ft">${x.t}</h2>`+(x.pq?row('Pourquoi',x.pq)+row('Qui débloque',x.qui)+row('Comment',x.co):row('Qui',x.qui)+row('Ce qui se passe',x.quoi)+(A[k]||[]).map(i=>stop(D[i])).join('')+row('Résultat',x.io)+row('Avec quoi',x.avec));d.scrollTop=0;if(!d.open)d.showModal()};
const go=n=>show(O[(O.indexOf(cur)+n+O.length)%O.length]);
document.addEventListener('click',e=>{const k=e.target.closest('[data-k]');if(k)show(k.dataset.k);else if(e.target===d)d.close()});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('g[data-k]')){e.preventDefault();show(e.target.dataset.k)}});
document.getElementById('ok').onclick=()=>d.close();document.getElementById('av').onclick=()=>go(-1);document.getElementById('ap').onclick=()=>go(1)}'''


def chapitre(c):
    """Rend (HTML du chapitre, feuille de détail avec son script) à partir du module de contenu `c`."""
    def liste(cas):
        return '<ul class="st0">' + ''.join(
            f'<li><button type="button" data-k="{k}"><b>{d["t"]}</b><i>i</i><span>Qui agit : {d["qui"][0].lower() + d["qui"][1:]}</span></button></li>'
            for k, d in c.D.items() if d.get('c') == cas) + '</ul>'

    ordre = [k for r in c.RANGS for k in ([r['id']] if r.get('k') == 'X' else [f'e{r["n"]}'] if 'n' in r else [])]
    ordre += [k for k in c.D if k not in ordre]
    js = (_JS.replace('__D__', json.dumps(c.D, ensure_ascii=False))
             .replace('__A__', json.dumps(c.ETP)).replace('__O__', json.dumps(ordre)))
    svg = draw(c.RANGS, 'Chaîne en étapes entre Claude, GitHub et Firebase, avec les interventions de François', 'a', c.D)
    corps = f'''<h1>{c.TITRE}</h1>{c.INTRO}
<ul class="leg"><li><i class="l1">!</i><span><b>Toujours toi</b>, à chaque version</span></li><li><i class="l2">?</i><span><b>Toi, selon le cas</b>, si la condition est vraie</span></li><li><i class="l3">↻</i><span><b>Jamais toi</b> : un contrôle ou un frein automatique</span></li></ul>
<div class="key"><span style="--c:var(--T)">Toi</span><span style="--c:var(--C)">Claude</span><span style="--c:var(--A)">Agent</span><span style="--c:var(--G)">GitHub</span><span style="--c:var(--F)">Firebase</span></div>
<p>Touche une carte pour voir le détail.</p>
{svg}
<h2>Quand on a besoin de toi</h2>
<h3>Toujours, une fois par version</h3>{liste('t')}<h3>Seulement dans ces cas</h3>{liste('q')}<h3>Jamais : ça se règle sans toi</h3>{liste('a')}'''
    feuille = ('<dialog id="fd" aria-labelledby="ft"><div id="fc"></div><div class="bt"><button id="av" type="button">Avant</button>'
               '<button id="ok" type="button">Fermer</button><button id="ap" type="button">Après</button></div></dialog><script>' + js + '</script>')
    return corps, feuille
