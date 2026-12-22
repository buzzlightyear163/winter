"""Builds the WINTER launch video page (index.html): one render(t) function, 1920x1080."""
import hashlib, json, math, random, re, sys
sys.path.insert(0, "/home/claude/scratch/gfx")
import make_gfx as G

crys = json.load(open("/home/claude/scratch/gfx/crystals.json"))
HASHES = [hashlib.sha256(f"WINTER-{s}".encode()).hexdigest() for s in ["01", "07", "12", "23", "31"]]

def segs(d):
    out = []
    for part in re.findall(r"M[^M]+", d):
        nums = [float(x) for x in re.findall(r"-?\d+\.?\d*", part)]
        r = math.hypot(nums[0], nums[1])
        out.append((r, part))
    return out

MAIN = crys[2]
main_segs = segs(MAIN["lines"])
seg_svg = "".join(f'<path class="cs" data-r="{r:.1f}" d="{d}"/>' for r, d in main_segs)
mini = "".join(
    f'<div class="mini"><svg viewBox="-108 -108 216 216"><path d="{c["lines"]}" class="mln"/>'
    + (f'<path d="{c["plates"]}" class="mpl"/>' if c.get("plates") else "")
    + f'<path d="{c["core"]}" class="mco"/></svg><span>{h[:4]}…{h[-4:]}</span></div>'
    for c, h in zip([crys[0], crys[3], crys[4]], [HASHES[0], HASHES[3], HASHES[4]])
)

FACET = G.faceted("#1a5cb0", "#7cbcfb", "#1a5cb0", "#8cc6ff")
rnd = random.Random(7)
B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
ADDR = "".join(rnd.choice(B58) for _ in range(44))
SIG = "".join(rnd.choice("0123456789abcdef") for _ in range(2400))

NM = "/home/claude/winter/node_modules"
html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Geist;src:url(file://{NM}/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2);font-weight:100 900}}
@font-face{{font-family:Mono;src:url(file://{NM}/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2);font-weight:100 900}}
@font-face{{font-family:Serif;font-style:italic;src:url(file://{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2)}}
*{{margin:0;padding:0;box-sizing:border-box}}
:root{{--bg:#f3f5f7;--ink:#0c1117;--mut:#5b6675;--acc:#2a7fd4;--line:#0c111716;--red:#c8433a}}
body{{width:1920px;height:1080px;overflow:hidden;background:var(--bg);font-family:Geist;color:var(--ink);position:relative}}
.grid{{position:absolute;inset:-60px;background-image:linear-gradient(#0c11170d 1px,transparent 1px),linear-gradient(90deg,#0c11170d 1px,transparent 1px);background-size:60px 60px}}
.vig{{position:absolute;inset:0;background:radial-gradient(80% 80% at 50% 45%,#f3f5f700 40%,#e6ebf1 100%)}}
.sc{{position:absolute;inset:0;opacity:0}}
em{{font-family:Serif;font-style:italic;font-weight:400;color:var(--acc);letter-spacing:-.01em}}
.eb{{font-family:Mono;font-size:20px;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}}
.eb b{{color:var(--acc);font-weight:500}}
h2{{font-weight:450;font-size:92px;line-height:1;letter-spacing:-.035em}}
h2 em{{font-size:1.07em}}
p.ld{{font-size:36px;line-height:1.35;color:#2b3542;letter-spacing:-.01em;max-width:640px}}
.card{{background:#fff;border:1px solid var(--line);border-radius:22px;box-shadow:0 40px 80px -50px #0c111750}}
.mono{{font-family:Mono}}
.pill{{display:inline-flex;align-items:center;gap:12px;padding:10px 20px;border-radius:99px;background:#fff;border:1px solid #0c11171c;font-family:Mono;font-size:22px;letter-spacing:.1em;color:var(--ink)}}
.pill i{{width:11px;height:11px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 6px #2a7fd422}}
.pill span{{color:var(--mut)}}
.w{{display:inline-block}}
/* S1 */
.s1 .wrap{{position:absolute;left:150px;top:190px;width:1620px}}
.s1 h2{{font-size:90px;margin-top:28px;white-space:nowrap}}
.s1 .keys{{margin-top:70px;padding:40px 48px;width:fit-content}}
.s1 .row{{display:grid;grid-template-columns:300px 1fr;align-items:center;gap:20px}}
.s1 .row+.row{{margin-top:28px;padding-top:28px;border-top:1px dashed #0c111722}}
.s1 .k{{font-family:Mono;font-size:19px;letter-spacing:.14em;color:var(--mut)}}
.s1 .v{{font-family:Mono;font-size:38px;letter-spacing:.02em;white-space:nowrap}}
.s1 .v.red{{color:var(--red)}}
.s1 .l2{{margin-top:44px;font-size:44px;letter-spacing:-.02em;color:#2b3542}}
/* S2 */
.s2 .c{{position:absolute;left:0;right:0;top:150px;text-align:center}}
.s2 svg.fx{{width:360px;height:360px;display:block;margin:0 auto;filter:drop-shadow(0 26px 30px #1d5fae38)}}
.s2 .wm{{font-size:190px;font-weight:550;letter-spacing:-.04em;line-height:1;margin-top:34px}}
.s2 .tg{{font-size:64px;letter-spacing:-.03em;margin-top:22px;font-weight:420}}
.s2 .tg em{{font-size:1.08em}}
.s2 .pl{{margin-top:40px}}
/* S3 */
.left{{position:absolute;left:150px;top:250px;width:700px}}
.left h2{{margin-top:30px}}
.left p.ld{{margin-top:36px}}
.s3 .rc{{position:absolute;left:960px;top:150px;width:820px;padding:40px 46px}}
.s3 .hd{{display:flex;justify-content:space-between;font-family:Mono;font-size:18px;letter-spacing:.14em;color:var(--mut);padding-bottom:22px;border-bottom:1px solid #0c111714}}
.s3 .jl{{font-family:Mono;font-size:28px;margin-top:22px;display:flex;gap:18px;align-items:center}}
.s3 .jk{{color:var(--acc);width:250px}}
.s3 .bar{{height:20px;border-radius:6px;background:linear-gradient(90deg,#dfe6ee,#eef2f6);flex:0 0 auto}}
.s3 .sig{{margin-top:30px;padding:22px 24px;border-radius:14px;background:#f5f8fb;border:1px solid #0c111710;height:206px;overflow:hidden;position:relative}}
.s3 .sig .sl{{font-family:Mono;font-size:16px;letter-spacing:.14em;color:var(--mut);display:flex;justify-content:space-between}}
.s3 .sig .hx{{font-family:Mono;font-size:19px;line-height:1.5;color:#3d4a5b;word-break:break-all;margin-top:12px}}
.s3 .stamp{{position:absolute;right:-30px;top:-34px;padding:16px 24px;border-radius:14px;background:var(--acc);color:#fff;font-family:Mono;font-size:22px;letter-spacing:.08em;box-shadow:0 20px 40px -18px #1d5fae90}}
.s3 .stamp b{{display:block;font-size:15px;letter-spacing:.16em;opacity:.8;font-weight:400}}
/* S4 */
.s4 .plate{{position:absolute;left:150px;top:130px;width:820px;height:820px;padding:34px 40px}}
.s4 .plate .hd{{display:flex;justify-content:space-between;font-family:Mono;font-size:18px;letter-spacing:.14em;color:var(--mut)}}
.s4 .hash{{font-family:Mono;font-size:18px;color:#3d4a5b;margin-top:16px;letter-spacing:.02em;white-space:nowrap;overflow:hidden}}
.s4 .plate svg{{position:absolute;left:110px;top:150px;width:600px;height:600px}}
.cs{{fill:none;stroke:var(--acc);stroke-width:6.5;stroke-linecap:round}}
.cpl{{fill:#2a7fd41a;stroke:var(--acc);stroke-width:2.5}}
.cco{{fill:var(--ink)}}
.s4 .left{{left:1090px;width:700px}}
.s4 .minis{{display:flex;gap:22px;margin-top:56px}}
.mini{{width:200px;padding:16px 16px 14px;background:#fff;border:1px solid var(--line);border-radius:16px;text-align:center}}
.mini svg{{width:150px;height:150px;display:block;margin:0 auto 8px}}
.mini span{{font-family:Mono;font-size:16px;color:var(--mut)}}
.mln{{fill:none;stroke:var(--acc);stroke-width:7;stroke-linecap:round}}
.mpl{{fill:#2a7fd41a;stroke:var(--acc);stroke-width:3}}
.mco{{fill:var(--ink)}}
/* S5 */
.s5 .dg{{position:absolute;left:960px;top:170px;width:820px;height:740px}}
.node{{position:absolute;padding:26px 30px;background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 30px 60px -44px #0c111760}}
.node .t{{font-family:Mono;font-size:17px;letter-spacing:.14em;color:var(--mut)}}
.node .n{{font-size:40px;letter-spacing:-.02em;margin-top:8px;font-weight:480}}
.n-fee{{left:0;top:0;width:330px}}
.n-vault{{left:250px;top:260px;width:540px;padding:32px 36px;border-color:#2a7fd455}}
.n-vault .keys{{display:flex;gap:16px;margin-top:22px}}
.key{{font-family:Mono;font-size:26px;padding:10px 18px;border-radius:10px;border:1px solid #0c111720;position:relative}}
.key.on{{background:var(--acc);color:#fff;border-color:var(--acc)}}
.key .x{{position:absolute;left:10px;right:10px;top:50%;height:3px;background:var(--red);transform-origin:left}}
.n-out{{left:0;top:560px;width:330px}}
.arrow{{position:absolute;stroke:var(--acc);stroke-width:4;fill:none;stroke-linecap:round}}
.dot{{position:absolute;width:16px;height:16px;border-radius:50%;background:var(--acc);margin:-8px 0 0 -8px}}
.n-vault .fill{{height:12px;border-radius:6px;background:#e7edf4;margin-top:24px;overflow:hidden}}
.n-vault .fill i{{display:block;height:100%;background:var(--acc);border-radius:6px}}
/* S6 */
.s6 .c{{position:absolute;left:0;right:0;top:200px;text-align:center}}
.s6 .brand{{display:inline-flex;align-items:center;gap:26px}}
.s6 .brand svg{{width:120px;height:120px;filter:drop-shadow(0 14px 18px #1d5fae30)}}
.s6 .brand span{{font-size:110px;font-weight:550;letter-spacing:-.04em}}
.s6 .cta{{font-size:56px;letter-spacing:-.02em;margin-top:56px;color:#2b3542;font-weight:420}}
.s6 .url{{font-size:120px;letter-spacing:-.04em;font-weight:500;color:var(--acc);margin-top:6px}}
.s6 .chips{{display:flex;gap:16px;justify-content:center;margin-top:48px}}
.chip{{font-family:Mono;font-size:22px;padding:12px 20px;border-radius:12px;background:#fff;border:1px solid var(--line);color:#2b3542}}
.chip b{{color:var(--acc);font-weight:500}}
.s6 .pl{{margin-top:44px}}
.flash{{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}}
</style></head><body>
<div class="grid" id="grid"></div><div class="vig"></div>

<section class="sc s1" id="s1"><div class="wrap">
  <div class="eb">FIG. 00 — <b>The problem</b></div>
  <h2 id="s1h"><span class="w">Every</span> <span class="w">Solana</span> <span class="w">wallet</span> <span class="w">is</span> <span class="w">one</span> <span class="w"><em>Ed25519</em></span> <span class="w">key.</span></h2>
  <div class="card keys" id="s1k">
    <div class="row"><div class="k">ADDRESS = PUBLIC KEY</div><div class="v" id="addr"></div></div>
    <div class="row" id="s1r2"><div class="k">PRIVATE KEY</div><div class="v red" id="priv"></div></div>
  </div>
  <div class="l2" id="s1l2">A big enough quantum computer can work the key out from the address.</div>
</div></section>

<section class="sc s2" id="s2"><div class="c">
  <svg class="fx" id="s2x" viewBox="0 0 64 64">{FACET}</svg>
  <div class="wm" id="s2w">{''.join(f'<span class="w">{ch}</span>' for ch in 'WINTER')}</div>
  <div class="tg" id="s2t">Every launch, <em>quantum-safe.</em></div>
  <div class="pl" id="s2p"><span class="pill"><i></i>LIVE <span>· Raydium LaunchLab</span></span></div>
</div></section>

<section class="sc s3" id="s3">
  <div class="left" id="s3l"><div class="eb">FIG. 01 — <b>Signed receipt</b></div>
    <h2>Every launch is <em>signed.</em></h2>
    <p class="ld">CA, supply, creator and fee recipient, signed with ML-DSA-44 and written on Solana in the launch.</p></div>
  <div class="card rc" id="s3c">
    <div class="hd"><span>RECEIPT.JSON</span><span></span></div>
    <div class="jl"><span class="jk">"ca"</span><span class="bar" style="width:420px"></span></div>
    <div class="jl"><span class="jk">"supply"</span><span class="bar" style="width:260px"></span></div>
    <div class="jl"><span class="jk">"creator"</span><span class="bar" style="width:400px"></span></div>
    <div class="jl"><span class="jk">"fee_recipient"</span><span class="bar" style="width:380px"></span></div>
    <div class="jl"><span class="jk">"time"</span><span class="bar" style="width:220px"></span></div>
    <div class="sig"><div class="sl"><span>SIGNATURE</span><span id="sigb">0 / 2,420 BYTES</span></div><div class="hx" id="sighx"></div></div>
    <div class="stamp" id="stamp"><b>SIGNED WITH</b>ML-DSA-44 · FIPS 204</div>
  </div>
</section>

<section class="sc s4" id="s4">
  <div class="card plate" id="s4p">
    <div class="hd"><span>FIG. 02 — FROST CRYSTAL</span><span style="color:var(--acc)">Q-SAFE</span></div>
    <div class="hash" id="hash"></div>
    <svg viewBox="-108 -108 216 216"><g id="cg">{seg_svg}</g>{('<path id="cpl" class="cpl" d="'+MAIN['plates']+'"/>') if MAIN.get('plates') else ''}<path id="cco" class="cco" d="{MAIN['core']}"/></svg>
  </div>
  <div class="left" id="s4l"><div class="eb">FIG. 02 — <b>Frost crystal</b></div>
    <h2>Grown from <em>the hash.</em></h2>
    <p class="ld">Same receipt, same crystal. Change one byte and a different one grows.</p>
    <div class="minis" id="minis">{mini}</div></div>
</section>

<section class="sc s5" id="s5">
  <div class="left" id="s5l"><div class="eb">FIG. 03 — <b>Winternitz vault</b></div>
    <h2>Fees under a <em>one-time key.</em></h2>
    <p class="ld">Every coin's creator fees sit in its own vault. Each withdrawal retires the key and moves the rest to a fresh one.</p></div>
  <div class="dg" id="dg">
    <svg style="position:absolute;inset:0;width:820px;height:740px;overflow:visible">
      <path id="a1" class="arrow" d="M165 132 C 165 200, 300 200, 360 258"/>
      <path id="a2" class="arrow" d="M360 470 C 300 530, 165 520, 165 558"/>
    </svg>
    <div class="node n-fee" id="nf"><div class="t">LAUNCHLAB</div><div class="n">Creator fees</div></div>
    <div class="node n-vault" id="nv"><div class="t">VAULT · HASH-BASED KEY</div><div class="n">Winternitz vault</div>
      <div class="fill"><i id="fill"></i></div>
      <div class="keys"><span class="key" id="k0">key #0<span class="x" id="k0x"></span></span><span class="key" id="k1">key #1</span></div></div>
    <div class="node n-out" id="no"><div class="t">WITHDRAWAL</div><div class="n">To your wallet</div></div>
    <div class="dot" id="d1"></div><div class="dot" id="d2"></div><div class="dot" id="d3"></div>
  </div>
</section>

<section class="sc s6" id="s6"><div class="c">
  <div class="brand" id="s6b"><svg viewBox="0 0 64 64">{FACET}</svg><span>WINTER</span></div>
  <div class="cta" id="s6c">Launch one.</div>
  <div class="url" id="s6u">launchwinter.xyz</div>
  <div class="chips" id="s6h"><span class="chip"><b>ML-DSA-44</b> · signed receipt</span><span class="chip"><b>Winternitz</b> · creator vault</span><span class="chip"><b>Verify</b> · in your browser</span></div>
  <div class="pl" id="s6p"><span class="pill"><i></i>LIVE <span>· Raydium LaunchLab</span></span></div>
</div></section>
<div class="flash" id="flash"></div>

<script>
const ADDR={json.dumps(ADDR)}, SIG={json.dumps(SIG)}, HASH={json.dumps(HASHES[2])};
const B58={json.dumps(B58)};
const $=id=>document.getElementById(id);
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const p=(t,a,b)=>cl((t-a)/(b-a));
const eo=x=>1-Math.pow(1-x,3);
const eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const back=x=>{{const c=1.6;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)}};
function rise(el,k,dy=40){{el.style.opacity=k;el.style.transform=`translateY(${{(1-k)*dy}}px)`}}
function hsh(i,s){{let x=Math.sin(i*12.9898+s*78.233)*43758.5453;return x-Math.floor(x)}}
// scene windows [start,end], 0.45 s crossfades
const S=[[0,3.9],[3.9,7.3],[7.3,11.6],[11.6,15.4],[15.4,19.4],[19.4,23.5]];
const F=.45;
const segEls=[...document.querySelectorAll('.cs')];
segEls.forEach(e=>{{const L=e.getTotalLength();e.style.strokeDasharray=L;e.dataset.L=L}});
const hw1=[...document.querySelectorAll('#s1h .w')], wmL=[...document.querySelectorAll('#s2w .w')];
const minis=[...document.querySelectorAll('.mini')], chips=[...document.querySelectorAll('#s6h .chip')];
const a1=$('a1'),a2=$('a2');const L1=a1.getTotalLength(),L2=a2.getTotalLength();a1.style.strokeDasharray=L1;a2.style.strokeDasharray=L2;
function along(path,L,k,dot){{const pt=path.getPointAtLength(L*k);dot.style.left=pt.x+'px';dot.style.top=pt.y+'px'}}

window.render=function(t){{
  $('grid').style.transform=`translate(${{-t*6}}px,${{-t*3}}px)`;
  S.forEach(([a,b],i)=>{{
    const el=$('s'+(i+1));
    const o=(i==0?1:eio(p(t,a-F/2,a+F/2)))*(i==S.length-1?1:1-eio(p(t,b-F/2,b+F/2)));
    el.style.opacity=o; el.style.visibility=o>0.001?'visible':'hidden';
  }});
  // S1 — the problem
  {{const l=t-S[0][0];
    hw1.forEach((w,i)=>rise(w,eo(p(l,.15+i*.09,.55+i*.09)),30));
    rise($('s1k'),eo(p(l,.7,1.2)),50);
    $('addr').textContent=ADDR;
    const r2=eo(p(l,1.5,1.9));$('s1r2').style.opacity=r2;
    // private key scrambles, then locks in left to right
    const lock=p(l,2.0,3.3);let s='';
    for(let i=0;i<44;i++){{const fixed=i/44<lock;s+=fixed?B58[Math.floor(hsh(i,1)*58)]:B58[Math.floor(hsh(i,Math.floor(l*30)+2)*58)];}}
    $('priv').textContent=s;
    rise($('s1l2'),eo(p(l,1.9,2.4)),30);
  }}
  // S2 — reveal
  {{const l=t-S[1][0];
    const k=back(p(l,.1,1.0));const x=$('s2x');x.style.transform=`scale(${{.55+.45*k}}) rotate(${{(1-eo(p(l,.1,1.2)))*-40}}deg)`;x.style.opacity=cl(p(l,.05,.4));
    wmL.forEach((w,i)=>rise(w,eo(p(l,.55+i*.06,1.0+i*.06)),60));
    rise($('s2t'),eo(p(l,1.2,1.7)),30);
    rise($('s2p'),eo(p(l,1.6,2.0)),24);
  }}
  // S3 — signed receipt
  {{const l=t-S[2][0];
    rise($('s3l'),eo(p(l,.1,.6)),36);
    rise($('s3c'),eo(p(l,.2,.75)),60);
    [...document.querySelectorAll('#s3c .jl')].forEach((e,i)=>{{const k=eo(p(l,.5+i*.16,.85+i*.16));e.style.opacity=k;e.style.transform=`translateX(${{(1-k)*-24}}px)`}});
    const sk=p(l,1.4,3.0);const n=Math.floor(sk*SIG.length*.13);$('sighx').textContent=SIG.slice(0,Math.max(0,n));
    $('sigb').textContent=Math.round(sk*2420).toLocaleString('en-US')+' / 2,420 BYTES';
    const st=p(l,3.0,3.35);const sb=$('stamp');sb.style.opacity=cl(st*3);sb.style.transform=`scale(${{1.6-.6*back(st)}}) rotate(${{-4+4*eo(st)}}deg)`;
  }}
  // S4 — crystal from the hash
  {{const l=t-S[3][0];
    rise($('s4p'),eo(p(l,.05,.6)),50);
    rise($('s4l'),eo(p(l,.2,.7)),36);
    const hk=p(l,.4,1.1);$('hash').textContent='sha256 '+HASH.slice(0,Math.round(hk*64));
    const co=$('cco');const ck=back(p(l,.9,1.3));co.style.transformOrigin='0 0';co.style.transform=`scale(${{ck}})`;co.style.opacity=cl(p(l,.9,1.0));
    segEls.forEach(e=>{{const r=+e.dataset.r;const st=1.05+r/100*1.25;const k=eo(p(l,st,st+.45));e.style.strokeDashoffset=e.dataset.L*(1-k);e.style.opacity=k>0?1:0}});
    const pl=$('cpl');if(pl)pl.style.opacity=eo(p(l,2.4,2.9));
    minis.forEach((m,i)=>rise(m,eo(p(l,2.4+i*.15,2.9+i*.15)),30));
  }}
  // S5 — vault
  {{const l=t-S[4][0];
    rise($('s5l'),eo(p(l,.1,.6)),36);
    rise($('nf'),eo(p(l,.2,.7)),40);rise($('nv'),eo(p(l,.35,.85)),40);
    a1.style.strokeDashoffset=L1*(1-eo(p(l,.7,1.2)));
    ['d1','d2','d3'].forEach((d,i)=>{{const k=p(l,1.0+i*.25,1.6+i*.25);const el=$(d);el.style.opacity=k>0&&k<1?1:0;along(a1,L1,eio(k),el)}});
    $('fill').style.width=(eo(p(l,1.3,2.3))*78-eo(p(l,2.9,3.4))*30)+'%';
    $('no').style.opacity=eo(p(l,2.4,2.8));$('no').style.transform=`translateY(${{(1-eo(p(l,2.4,2.8)))*30}}px)`;
    a2.style.strokeDashoffset=L2*(1-eo(p(l,2.5,3.0)));
    // key #0 retires, key #1 takes over
    const r=p(l,2.9,3.3);$('k0x').style.transform=`scaleX(${{eo(r)}})`;
    $('k0').className='key'+(r<.5?' on':'');$('k0').style.opacity=1-.45*eo(r);
    $('k1').className='key'+(r>=.5?' on':'');$('k1').style.opacity=.35+.65*eo(p(l,1.0,1.4));
  }}
  // S6 — end
  {{const l=t-S[5][0];
    const b=$('s6b');b.style.opacity=eo(p(l,.1,.6));b.style.transform=`scale(${{.9+.1*back(p(l,.1,.8))}})`;
    rise($('s6c'),eo(p(l,.5,.9)),30);rise($('s6u'),eo(p(l,.7,1.2)),40);
    chips.forEach((c,i)=>rise(c,eo(p(l,1.1+i*.12,1.5+i*.12)),24));
    rise($('s6p'),eo(p(l,1.6,2.0)),20);
  }}
  // frost flash into the reveal
  $('flash').style.opacity=.85*Math.max(0,1-Math.abs(t-S[1][0])/.22);
}};
window.render(0);
</script></body></html>"""
open("/home/claude/scratch/video/index.html", "w").write(html)
print("ok", len(main_segs), "segments")
