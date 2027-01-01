import { guardianLanguage } from "./language.js?v=097"
const escapeText = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const duration = seconds => [Math.floor(seconds/3600), Math.floor(seconds/60)%60, Math.floor(seconds)%60]
  .map(n => String(n).padStart(2,"0")).join(":");

function liveTimes(d,elapsed){
  const stale=elapsed>20;
  const seconds=Math.max(0,Math.min(20,elapsed));
  const slots=d.playing_slots||[];
  const running=d.power==="on" && (["game","mqtt"].includes(d.signal) && slots.length>0 || d.signal==="unassigned");
  const counts=d.counts.map((used,i)=>Math.floor(used+(running&&(i===0||slots.includes(i-1))?seconds:0)));
  const left=d.balances.map((balance,i)=>Math.max(0,balance-(counts[i]-Math.floor(d.counts[i]))));
  return {counts,left,stale};
}

function controlView(d,elapsed,interrupted){
  const p=d.pause,rest=p?.stage==="rest",waiting=p?.stage==="wait",ready=p?.stage==="ready";
  const gap=elapsed>20||["gap","uncertain"].includes(d.signal)||p?.stage==="unknown";
  const asleep=d.signal==="off"&&d.power==="off",awake=d.power==="on",active=(["mqtt","game"].includes(d.signal)||(d.signal==="unassigned"&&d.mode==="shared"));
  const exhausted=d.rule==="Limit wykorzystany"||(!d.left&&(d.mode==="shared"||active));
  const restricted=!!(d.blocked||d.rule||waiting||exhausted);
  const notice=d.notice||"",failed=/błąd|Brak potwierdzenia|Nie można potwierdzić|nadal aktywna\. /i.test(notice);
  const attempt=/^Uśpienie |^PS5 nadal aktywna · restart/.test(notice);
  const reason=d.blocked?"Blokada do północy":waiting?"Obowiązkowa przerwa":d.rule||(exhausted?"Limit wykorzystany":"");
  let tone="blue",title="Przerwy wyłączone",hint="Obowiązują ustawione godziny i limity.",time="",caption="",progress=null;
  if(p?.stage==="play"){
    const n=Math.max(0,p.left-(p.playing?elapsed:0));
    title=p.playing?"Do przerwy":"Do przerwy w grze";
    time=n?duration(n):"Sprawdzam…";caption=p.playing?"Odliczanie":"Licznik zatrzymany";
    hint="Po "+p.play/60+" min gry · "+p.rest/60+" min odpoczynku.";
    progress=100*(1-n/p.play);
    if(n<=300&&p.playing)tone="amber";
  }
  if(gap){
    tone="amber";title=elapsed>20?"Brak aktualizacji":"Brak potwierdzenia z PS5";
    hint=(reason?reason+" · ":"")+"Nie można potwierdzić spoczynku ani powrotu do gry.";
    time="";progress=null;
  }else if(rest&&asleep){
    const n=Math.max(0,p.seconds-elapsed);
    tone="violet";title="Przerwa trwa";time=n?duration(n):"Sprawdzam…";caption="Do końca przerwy";
    hint="MQTT potwierdza spoczynek PS5. "+(d.blocked||exhausted||p.restriction?"Po przerwie nadal sprawdź limit i blokady.":"Włączenie PS5 wcześniej rozpocznie odliczanie od nowa.");
    progress=100*(1-n/p.rest);
  }else if(awake&&(restricted||attempt||failed)){
    time="";progress=null;
    const early=interrupted&&waiting;
    tone=early||failed||(restricted&&active&&!attempt)?"red":"amber";
    title=early?"Przerwano odpoczynek":failed?"Nie potwierdzono uśpienia":exhausted&&active?"Limit minął · tytuł nadal aktywny":attempt?"Trwa próba uśpienia":"PS5 nadal włączona";
    hint=[reason,early?"PS5 włączyła się przed końcem przerwy.":active?"MQTT nadal zgłasza uruchomiony tytuł.":"Brak potwierdzenia spoczynku.",waiting?"Potrzeba "+p.rest/60+" min ciągłego spoczynku.":""].filter(Boolean).join(" · ");
  }else if(ready||asleep&&restricted){
    tone="mint";title=ready?"Przerwa zaliczona":"Spoczynek potwierdzony";
    hint=reason||p?.restriction||"Minął wymagany czas odpoczynku.";time="";progress=null;
  }
  const mqtt=gap?"Stan niepewny":asleep?"Spoczynek":active?"Tytuł aktywny":awake?"Włączona":"Brak danych";
  const event=(d.log||[]).find(row=>row[2]===notice);
  const at=event?event[0].slice(0,10)===d.day?event[0].slice(11,19):event[0].slice(5,16).replace("T"," "):"";
  const value=time?time.replace(/^00:/,""):gap?"?":tone==="red"?"!":tone==="mint"?"✓":tone==="amber"?"…":"–";
  const label=time?(rest?"do końca przerwy":"do przerwy"):gap?"brak danych":ready?"zaliczona":asleep&&restricted?"spoczynek":restricted||failed||attempt?"kontrola PS5":"bez przerw";
  const fill=Math.max(0,Math.min(100,progress??(tone==="blue"?0:100)));
  const detail=time?(rest?"Spoczynek potwierdzony":p.playing?"Gra · "+p.play/60+" min → "+p.rest/60+" min przerwy":"Odliczanie wstrzymane"):title;
  return `<div class="cgDial"><div class="dial" data-tone="${tone}" style="--fill:${fill}%" title="${escapeText(hint)}"><div><b style="font-size:${value.length>5?18:26}px">${escapeText(value)}</b></div></div><small class="cgBelow">${label}</small></div>
    <div class="cgInfo"><b>${escapeText(detail)}</b>${d.enforce?"":" · Tylko obserwacja"}${!time&&restricted||gap||interrupted||failed?"<br>"+escapeText(hint):""}
    ${notice?`<details><summary>Ostatni komunikat ${escapeText(at)}</summary>${escapeText(notice)} · MQTT: ${mqtt}</details>`:""}</div>`;
}

class GuardianPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.shadowRoot.innerHTML = `<style>
      dialog{background:#111c30;border:1px solid #517597;border-radius:24px;color:white;padding:0}dialog::backdrop{background:#060c1ed9}
      .window{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;margin:8px 0}.window input{width:100%;min-width:0;box-sizing:border-box}.quick{display:flex;gap:6px;flex-wrap:wrap}.quick button{color:#91fae3;border:1px solid #357c80;background:#103139}
      :host{display:block;background:#0c1221;color:#f4f7ff;min-height:100vh;font:16px/1.45 system-ui}
      main{max-width:820px;margin:auto;padding:18px 16px 80px}
      header,nav,.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      header{font-size:20px;font-weight:700;margin-bottom:20px}
      header small{margin-left:auto;color:#8be8db;font-size:12px}
      article,form,details{background:#172239;border:1px solid #33435c;border-radius:20px;padding:16px;margin:12px 0}
      article{background:linear-gradient(125deg,#203e70,#15253f 75%)}
      .warn{border-color:#ffb357;color:#ffdaac}
      strong{font-size:clamp(38px,10vw,72px);font-variant-numeric:tabular-nums;letter-spacing:-.04em}
      h2{font-size:19px;margin:8px 0}p{margin:6px 0}small,label{color:#bccbe2}
      .row{padding:12px 0;border-bottom:1px solid #ffffff19;overflow-wrap:anywhere}
      .row span{flex:1;min-width:120px}
      input,select,button{font:inherit;color:inherit;background:#263853;border:1px solid #465d80;border-radius:12px;min-height:44px;padding:8px 12px;box-sizing:border-box;max-width:100%}
      input[type=number]{width:90px}input[type=checkbox]{min-height:0}
      button,summary{cursor:pointer}button.active,button.primary{background:#88eddb;color:#092839;font-weight:650}
      form label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0}
      form button{margin-top:8px}#error{color:#ffbf96}summary{font-weight:600}
      progress{width:100%;height:9px;accent-color:#87e7d3}
      main{max-width:720px}nav{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;margin:12px 0}
      nav button{min-width:0;padding:10px 3px;font-size:clamp(12px,3.3vw,16px);min-height:46px}
      main>nav{background:#111d30;border-radius:16px;padding:4px;gap:2px}
      main>nav button:not(.active){background:transparent;border-color:transparent;color:#c1cee1}
      article{padding:22px;background:radial-gradient(ellipse at 100% 0,#184959,transparent 70%),#142440}
      article h2{margin:0 0 12px;font-size:18px;overflow-wrap:anywhere}
      article strong{line-height:1.2;color:#fff}
      .notice{padding:11px 14px;background:#080f23aa;border-radius:12px;color:#ffdfa6;margin-top:14px}
      button[data-action=end]{background:#85efdb;color:#092a2d;font-weight:700}
      button:disabled{opacity:.5;cursor:default}
      details{margin-top:16px}progress{display:block;margin:12px 0 0}
      [hidden]{display:none!important}
      #settings{background:transparent;border:none;padding:0}
      .group{background:#162339;border:1px solid #314460;border-radius:18px;margin:14px 0;padding:18px}
      .group h2{margin:0 0 7px}.group p{color:#c6d6e9;font-size:15px}
      .group label{color:#fff;flex-wrap:wrap;font-weight:550}
      .group select{max-width:100%}.group details{margin-bottom:0;background:#0e192b}
      .group input[type=checkbox]{width:24px;height:24px;accent-color:#71dfc7}
      .example{border-left:3px solid #74e5cd;padding:8px 12px;background:#102032;border-radius:4px}
      #settings footer{position:sticky;bottom:0;background:#0c1221;padding:8px 0;display:flex;align-items:center;gap:12px}
      #settings footer button{margin:0;flex:1}output{color:#8be8db}
      .days{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center}
      .days.pair{grid-template-columns:1.2fr 1fr 1fr}
      .days input[type=number]{width:100%;min-width:0;box-sizing:border-box;padding:8px 4px}
      .days small{overflow-wrap:anywhere;font-size:12px}
      #gate{max-width:410px;margin:8vh auto;padding:25px}
      #gate input,#gate button{width:100%;box-sizing:border-box;margin:7px 0}
      #gate p{color:#c6d6e9}#gate output{color:#ffd2a4}
     :host{background:radial-gradient(ellipse at 70% 0,#1d2544,transparent 52%),#0e1017;color:#f4f6ff;display:block;font:15px/1.5 system-ui;min-height:100vh;color-scheme:dark}
main{max-width:1140px;margin:auto;padding:24px 3% 60px;box-sizing:border-box}
main.open{padding-left:210px}aside{position:fixed;inset:0 auto 0 0;background:#0f1119;width:182px;border-right:1px solid #282b37;padding:30px 15px;box-sizing:border-box;z-index:3}
main:not(.open) aside,main.open header .brand,[hidden]{display:none!important}
.brand{display:flex;align-items:center;gap:12px;font-size:17px;font-weight:750;letter-spacing:-.5px}.brand i,#gate:before{display:grid;place-items:center;min-width:38px;height:42px;font:24px system-ui;background:linear-gradient(125deg,#637eff,#3457d5);border-radius:14px;box-shadow:0 5px 22px #456aff44;color:white}
aside nav{display:flex;flex-direction:column;align-items:stretch;margin-top:38px}aside nav button{text-align:left;background:none;border:none;color:#b4bdd0;font-weight:600;padding:12px}aside nav button:before{content:attr(data-icon);margin-right:13px;color:#abc1ff}aside nav button.active{background:#233151;color:#e1ebff}
header{margin:0 0 24px}header small,.pill{padding:6px 11px;background:#839aff16;color:#c5d2ff;border:1px solid #abbfff22;border-radius:30px;font-size:12px;letter-spacing:0}
h1{font-size:30px;letter-spacing:-1.3px;margin:0;line-height:1.2}h2{font-size:17px;margin:0;letter-spacing:-.45px}
small,#gate p,.group p{color:#acb7cd;font-weight:400;font-size:13px}
article,form,details,.group,#gate{background:linear-gradient(125deg,#1c202c,#181c26);border:1px solid #ffffff12;border-radius:19px;box-shadow:0 14px 30px #0001}
#gate{margin:9vh auto;padding:32px}#gate:before{content:'◈';width:48px;height:48px;margin-bottom:20px}#gate h2{font-size:26px}#gate input{height:52px}
button,input,select,.quick button{background:#232a3b;border:1px solid #373f55;color:#edf2ff;transition:background .2s,transform .2s}button:hover,.quick button:hover{background:#334573}button:active{transform:scale(.97)}button.primary,button[data-action=end]{background:#5473eb;color:white;border:0}button.warn{background:#482535;color:#ffbdcd}
input:focus{outline:2px solid #779bff}
section{display:grid;grid-template-columns:1.18fr 1fr;gap:16px}section article{margin:0;min-width:0;display:flex;flex-direction:column;padding:21px}section article:nth-child(2){background:radial-gradient(ellipse at 100% 0,#26335c,transparent 62%),#191d28}
.top,.meter,.game{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.top button{background:none;border:0;color:#9eb5ff;padding:0;min-height:36px}.pill{font-weight:650}.pill.live{color:#85eac6;background:#143830}.live:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:#59e3aa;margin-right:7px;animation:beacon 2s infinite}
@keyframes beacon{50%{box-shadow:0 0 0 6px #52e6ae24}}
.meter{flex:1;min-height:178px;padding:14px 0}.meter strong{display:block;font-size:clamp(26px,3vw,44px);letter-spacing:-1.4px;margin:6px 0}.meter small:first-child{font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
.dial{display:grid;place-items:center;width:clamp(108px,11vw,145px);aspect-ratio:1;background:conic-gradient(var(--ink) var(--fill),#2a3040 0);border-radius:50%}.dial div{width:82%;height:82%;display:grid;place-content:center;text-align:center;background:#191d27;border-radius:50%}.dial b{font-size:30px;letter-spacing:-1px}.dial small{font-size:11px}
.stats{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #ffffff12;padding-top:16px;flex-wrap:wrap}.stats b{display:block;font-size:18px}.stats small{font-size:12px}.game{justify-content:flex-start;margin:21px 0;flex-wrap:nowrap;overflow-wrap:anywhere;font-size:19px}.game i{display:grid;place-items:center;min-width:56px;height:56px;background:linear-gradient(135deg,#b0d0ff,#7475c2);border-radius:15px;color:#182039;font-weight:900;font-style:normal}.game small{display:block}.row{font-size:14px}.row:last-child{border:0}.row b{color:#c3d4ff}section .row span{color:#bbc5d8}.notice{grid-column:1/-1;margin:0}
.quick{margin:14px 0}.quick button{flex:1;white-space:nowrap}#body{margin-top:16px}#body article{padding:18px}#settings footer{background:#10121a}.window label{display:grid;grid-template-columns:auto 1fr}
@media(max-width:1000px){section{grid-template-columns:1fr}}
@media(max-width:680px){main.open{padding:12px}aside{position:static;width:100%;padding:4px;background:transparent;border:0}aside .brand,aside>small{display:none}aside nav{display:grid;grid-template-columns:repeat(4,1fr);margin:0 0 14px;gap:3px}aside nav button{text-align:center;padding:7px 2px;font-size:12px}aside nav button:before{display:block;margin:0;font-size:16px}header{margin-bottom:12px}h1{font-size:21px}header small{font-size:10px}section article{padding:14px}.stats b{font-size:15px}.stats small{font-size:11px}.meter{min-height:140px}.window label{display:block}#gate{padding:18px}}
@media(prefers-reduced-motion:reduce){.live:before{animation:none}}
.quest{--q:#ffcf75;display:grid;grid-template-columns:45px minmax(0,1fr) auto;align-items:center;gap:12px;margin-top:15px;padding:14px 10px;border-radius:16px;background:linear-gradient(110deg,#ffc55a13,#0f1424);overflow-wrap:anywhere}
.quest.review{--q:#73f0cd;background:linear-gradient(110deg,#19dcb82b,#0f1424)}
.quest small{color:var(--q);display:block}.quest em{color:var(--q);font:700 14px system-ui}.quest svg{width:42px;height:42px;stroke:var(--q);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.quest .hand{transform-origin:24px 24px;animation:tick 12s linear infinite}.review .bell{transform-origin:24px 9px;animation:ring 3s ease infinite}.review .pulse{transform-origin:center;animation:ripple 2s ease-out infinite}
@keyframes tick{to{transform:rotate(360deg)}}@keyframes ring{0%,28%,100%{transform:rotate(0)}7%,21%{transform:rotate(-15deg)}14%{transform:rotate(15deg)}}@keyframes ripple{from{opacity:.85;transform:scale(.65)}to{opacity:0;transform:scale(1.08)}}
@media(prefers-reduced-motion:reduce){.quest svg *{animation:none!important}}
.breakBox{margin:16px 0;padding:15px;background:#101728;border-radius:17px;border:1px solid #374567}.breakBox>label{font-size:17px}.group input[name=breaks]{appearance:none;position:relative;cursor:pointer;border:0;width:54px;height:30px;border-radius:20px;background:#515e78;padding:0;transition:background .25s}.breakBox input[name=breaks]:checked{background:#36bf9f}.breakBox input[name=breaks]:before{content:"";position:absolute;left:4px;top:4px;width:22px;height:22px;background:white;border-radius:50%;transition:transform .25s}.breakBox input:checked:before{transform:translateX(24px)}#breakHint{margin:10px 0;color:#99eddb;font-weight:650}        aside nav button[data-page="Bezpieczeństwo"]{border:1px solid #488f99;background:#113338;color:#96ffea;grid-column:1/-1}
    aside nav button[data-page="Bezpieczeństwo"].active{background:#155358;box-shadow:inset 4px 0 #64f7cf;color:white}
    #safety{background:linear-gradient(135deg,#103439,#101f33 38%);border:1px solid #44858b;border-radius:18px;padding:14px;color:#eefaff}
    #safety summary{padding:10px;line-height:1.8;color:#edfffa;cursor:pointer}
    #safety summary span{display:inline-block;padding:2px 10px;background:#081624;border-radius:12px;margin-left:6px;font-size:13px}
    #safety article,#safety #personal{background:#111d30;border:1px solid #304056;border-radius:14px;margin-top:12px;padding:16px}
    @media(max-width:680px){aside nav button[data-page="Bezpieczeństwo"]:before{display:inline;margin-right:8px}#safety{padding:7px}}
    header #who{display:block;max-width:clamp(78px,22vw,170px);text-overflow:ellipsis;overflow:hidden;white-space:nowrap;color:#9df2dd;font-size:12px;letter-spacing:0;text-transform:none}header #who svg{vertical-align:middle;margin-right:4px}[hidden]{display:none!important}
#guideMenu{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(134px,100%),1fr));gap:8px;margin:12px 0}
#guideMenu button{background:#191f32;border:1px solid #38455e;border-radius:15px;text-align:left;padding:13px;color:#d9e4fa;min-height:70px;margin:0}
#guideMenu button[aria-pressed=true]{background:linear-gradient(130deg,#164548,#162b41);color:#9bffe8;border-color:#56d9bd}
#guideMenu small{display:block;margin-top:4px;color:#c4d3ea;font-weight:400;font-size:12px}
#body button:focus-visible,aside button:focus-visible{outline:3px solid #aff6ff;outline-offset:2px}
#body .insight{border:1px solid #327574;background:linear-gradient(125deg,#133a40,#151d35 85%);border-radius:20px}
.insight h2{margin:5px 0 9px}.insight p{margin:6px 0;color:#c8d8ec}
#trend{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:15px 0;align-items:end;text-align:center}
#trend b{font-size:13px}#trend i{display:block;margin:6px auto;width:64%;border-radius:6px;background:linear-gradient(#78fada,#308bb6);transform-origin:bottom}
#trend .partial i{background:repeating-linear-gradient(45deg,#a37548 0 3px,#ffd295 3px 6px)}
#body .row{flex-wrap:wrap;gap:8px}#body .row span{overflow-wrap:anywhere}
#tasks .row{padding:16px;border-radius:16px;background:#191f30;margin:10px 0;border-left:3px solid #7898eb}
#tasks .row.reviewing{border-color:#fcd278;background:linear-gradient(110deg,#342a24,#191f30)}
#tasks .row span{flex:1 1 175px}#tasks .row small{display:block;margin-top:5px}
#tasks [data-action=approve]{background:#82edcb;color:#092c2b}
#tasks [data-action=remove_task]{background:transparent;color:#ffa5ad}
#body .row button,#body summary{min-height:44px}
#body summary{cursor:pointer;line-height:1.5}
#body .guideNote{padding:12px 15px;border-radius:14px;background:#1a2942;color:#cedeef;margin:12px 0;font-size:14px}
@media(prefers-reduced-motion:no-preference){
@keyframes gReveal{from{opacity:.3;transform:translateY(5px)}}
@keyframes gRise{from{transform:scaleY(.05)}}
#body.reveal,.group.reveal,#family.reveal,#body details[open]>article{animation:gReveal .24s ease-out}
#trend i{animation:gRise .45s ease-out}
#body button,aside button{transition:background-color .2s,transform .16s}
#body button:active,aside button:active{transform:scale(.98)}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
@media(max-width:470px){#guideMenu{grid-template-columns:1fr 1fr}#body article{padding:12px}.top{flex-wrap:wrap}#body .quick button{min-height:44px}}
.cgWrap{container-type:inline-size}
.cgLayout{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:12px;padding:16px 0}
.cgLayout .meter,#controlPS{display:contents}
.cgLayout .meter>div:first-child{grid-column:1}
.cgLayout .meter>.dial{grid-column:2}
.cgDial{grid-column:3;grid-row:1}
.cgLayout.dual .cgDial{grid-row:1/3}
.cgInfo{grid-column:1/-1;text-align:center;color:#c7d4ed;line-height:1.45;font-size:13px;overflow-wrap:anywhere}
.cgInfo b,.cgDial b{color:var(--ink);font-variant-numeric:tabular-nums}
.cgInfo summary{cursor:pointer;color:#afbed8}
#controlPS{--ink:#72dafa}
#controlPS[data-tone=amber]{--ink:#ffd178}
#controlPS[data-tone=red]{--ink:#ff899d}
#controlPS[data-tone=violet]{--ink:#cba6ff}
#controlPS[data-tone=mint]{--ink:#7ff1bb}
@container(max-width:460px){
.cgLayout{grid-template-columns:1fr 1fr;justify-items:center;text-align:center;gap:10px}
.cgLayout .meter>div:first-child{grid-column:1/-1}
.cgLayout .meter>.dial{grid-column:1}
.cgLayout .cgDial{grid-column:2;grid-row:2}
.cgLayout.dual .meter>div:first-child{grid-column:1}
.cgLayout.dual .meter>.dial{grid-column:2}
.cgLayout.dual .cgDial{grid-column:1;grid-row:3}
.cgLayout.dual .cgInfo{grid-column:2;grid-row:3}
.cgLayout .dial{width:min(42cqw,120px)}
}
@media(prefers-reduced-motion:no-preference){.cgDial[data-tone=red],.cgDial[data-tone=amber]{animation:watchPulse 2s infinite alternate}@keyframes watchPulse{to{box-shadow:0 0 18px color-mix(in srgb,var(--ink) 32%,transparent)}}}
main.open{padding:12px clamp(8px,2.5vw,28px) 60px}
main.open aside{position:relative;inset:auto;width:100%;padding:5px;margin:0 0 12px;background:#101b30;border:1px solid #364c6e;border-radius:19px;z-index:1}
main.open aside .brand,main.open aside>small{display:none}
main.open aside nav{display:grid;grid-auto-flow:row;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:0}
main.open aside nav button[data-page]{grid-column:auto;min-height:57px;white-space:normal;overflow-wrap:anywhere;text-align:center;line-height:1.2;font-size:14px;color:#dae7ff;padding:7px 3px;border-radius:14px}
main.open aside nav button[data-page]:before{display:block;margin:0 0 4px;color:#90c7ff;font-size:19px}
main.open aside nav button[data-page].active{background:linear-gradient(125deg,#3554ae,#28447a);box-shadow:inset 0 -3px #73e7ff;color:white}
main.open aside nav button[data-page="Bezpieczeństwo"].active{background:#155358;box-shadow:inset 0 -3px #64f7cf}
#guideMenu button{overflow-wrap:anywhere;min-width:0}
@media(max-width:760px){main.open aside nav{grid-template-columns:repeat(6,minmax(0,1fr))}main.open aside nav button[data-page]{grid-column:span 2;font-size:13px;min-height:47px}main.open aside nav button[data-page]:nth-child(n+4){grid-column:span 3}main.open aside nav button[data-page]:before{font-size:16px}}
.playTools{border-top:1px solid #ffffff20;margin-top:14px;padding-top:5px}
.playHours{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:9px 0;font-size:14px}
.playHours span,.playTools small{color:#b8c5dd}
.minutes,.powerTools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:9px 0}
.powerTools{grid-template-columns:1fr 1fr;margin:14px 0 0}
.playTools button{min-height:44px;border-radius:13px;padding:7px 2px;font-size:clamp(12px,3.4vw,15px);font-weight:700;background:#173951;color:#99ebff;border:1px solid #397795}
.powerTools button{background:#292956;color:#dedaff;border-color:#585896}
.powerTools button:last-child{background:#472032;color:#ffb5c7;border-color:#964962}
.playTools button:disabled{opacity:.45}
.playTools button:enabled:hover{filter:brightness(1.2)}
.playTools button:enabled:active{transform:scale(.96)}
.meter strong,.stats b{font-variant-numeric:tabular-nums}
@media(max-width:360px){.minutes{grid-template-columns:1fr 1fr}}
#settings #juniorAccess{background:linear-gradient(130deg,#142c49,#151932);border:1px solid #37597b;border-radius:20px;padding:18px}
#juniorState,#jrWarning{color:#ffda87;font-size:14px}
.jrGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr));gap:12px;margin:16px 0}
.jrGrid>div{--t:#66f4db;background:linear-gradient(140deg,#134247,#102536);border:1px solid #287675;padding:16px;border-radius:17px;overflow-wrap:anywhere}
.jrGrid>div+div{--t:#d3b7ff;background:linear-gradient(140deg,#392a64,#211b40);border-color:#6c53a2}
.jrGrid svg{display:block;width:30px;fill:none;stroke:var(--t);stroke-width:1.7;margin-bottom:10px}
.jrGrid strong{display:block;color:var(--t);margin-top:6px;font-size:17px}
#settings .jrGrid p{color:#e3ebfa;line-height:1.45;margin-bottom:0}
#guideMenu button[data-area=junior][aria-pressed=true],#settings #jrAccount,#settings #jrTasks{background:#174961;color:#aaf5ff;border:1px solid #36bad7}
#settings #jrNotify{background:#402e62;color:#eddbff;border:1px solid #a883ef}
#settings #rewardAccess #presets .active{background:#ffd37d;color:#241903}
@media(max-width:470px){#guideMenu button[data-area=family]{grid-column:1/-1}}
#settings #juniorAccess details{margin:10px 0;padding:12px;background:#101b30;border-radius:14px}
#settings #juniorAccess summary{cursor:pointer;color:#b9ddff;font-weight:650}
.jrSamples{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;margin:12px 0}
.jrSamples span{background:#382960;border-radius:12px;padding:10px 2px;font-size:13px;color:white}
.jrSamples b{display:block;margin-top:5px;color:#bbe3ff}
.jrSamples span:nth-child(2){background:#104549}.jrSamples span:last-child{background:#5b2344}
#settings #jrDemo,#settings #jrNotify,#settings #jrAccount,#settings #jrTasks,#settings #routeUser,button[data-go]{background:#153b67;color:#c5e8ff;border:1px solid #438ed2}
#settings footer button.primary,#tasks button[data-action=approve],button[data-action=unlock]{background:#6be6bd;color:#062f25;border:1px solid #7ff3cf}
#tasks button[data-action=remove_task],#tasks button[data-action=reject],.playTools button[data-action=today]{background:#502034;color:#ffd6dd;border:1px solid #c65775}
#settings footer button:disabled{opacity:.48}
.cgLayout #controlPS>.cgDial,.cgLayout .cgDial{display:grid;justify-items:center;align-content:center;gap:5px}
.cgDial .dial{color:var(--ink)}.cgBelow{text-align:center;font-size:13px;color:#d6e5ff}
#guardianLang{background:#192b47;color:#f3f8ff;border-radius:10px;padding:6px;width:auto;max-width:84px;min-width:0}
@media(max-width:500px){header #guardianLang{max-width:68px}header .brand{font-size:12px}}
</style><main><aside><div class="brand"><i>◈</i>PS5<br>Guardian</div><small>Kontrola rodzicielska</small><nav></nav></aside><header><button aria-label="Menu">☰</button><span class="brand">PS5 Parental Control</span><h1></h1><select id="guardianLang" aria-label="Język / Language"><option value="auto">Auto</option><option value="pl">PL</option><option value="en">EN</option></select><small>Zablokowano</small><button hidden id="lock">Zablokuj</button></header><form id="gate"></form>
      <div role="alert" id="error"></div><div id="taskAlert" role="status"></div><section></section><div id="body"></div></main>`;
    this.find = selector => this.shadowRoot.querySelector(selector);
    this.find("header button").onclick = () => this.dispatchEvent(new CustomEvent("hass-toggle-menu",{bubbles:true,composed:true}));
    this.askConfirm=message=>window.confirm(this.language.text(message))
    this.language=guardianLanguage(this.shadowRoot,()=>this.home?.language,this.find("#guardianLang"))
    this.page = "Dzisiaj";
    this.find("#taskAlert").onclick = e=>{
      if(!this.data) return;
      this.page="Zadania";
      this.render(true);
      if(!this.data.admin && this.data.alert) this.sync("ack");
    };
    this.find("nav").onclick = e => {
      if (e.target.tagName !== "BUTTON") return;
      if(this.page===e.target.dataset.page)return;
      if(["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent)&&!this.askConfirm("Opuścić ustawienia bez zapisywania zmian?"))return;
      this.page=e.target.dataset.page; if(this.page==="Zadania"&&!this.data.enabled){this.page="Ustawienia";this.group="tasks"}
      this.render(true);
    };
    this.find("#body").onclick = e => {
      const {action,id} = e.target.dataset;
      if (["end","today","unlock"].includes(action) && !this.askConfirm(e.target.textContent+"?")) return;
      if(action==="remove_task"){
        const t=this.data.tasks[id];
        if(!t||!this.askConfirm("Usunąć zadanie „"+t.title+"”? Przyznane minuty pozostaną."))return;
        this.sync(action,{id,status:t.status});return
      }
      if (action) this.sync(action,action==="extend"?{minutes:Number(id),slot:Number(e.target.dataset.slot)}:{id});
    };
    this.find("#body").onsubmit = e => {
      e.preventDefault();
      const form = e.target, fields=form.elements;
      const values = new FormData(form);
      if(form.id==="weekly"){
        const nums=k=>values.getAll(k).map(Number);
        if(this.askConfirm("Zapisać limity? Zmniejszenie czasu może spowodować uśpienie konsoli."))this.sync("daily_limits",{limits:nums("limits"),second:nums("second")});return
      }
      if(form.id==="grant"){
        if(["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent)){form.querySelector("output").textContent="Najpierw zapisz ustawienia.";return}
        const user=values.get("user"),rights=values.getAll("rights");
        if(!user||!rights.length){form.querySelector("output").textContent="Wybierz osobę i uprawnienia.";return}
        const family=values.get("loginMode")==="ha";
        if(this.askConfirm(this.data.candidates[user]+" · "+Array.from(form.querySelectorAll("input:checked"),input=>input.closest("label").textContent.trim()).join(", ")+" · "+(family?"Bez PIN-u Guardiana na wszystkich urządzeniach tego konta HA.":"Logowanie Guardiana wymagane.")+" Zapisać dostęp?"))this.sync("delegate",{user,rights,family});return
      }
      if(form.id==="parents"){
        if(["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent)){form.querySelector("output").textContent="Najpierw zapisz ustawienia.";return}
        const all=values.get("policy")==="auto",ids=all?[]:values.getAll("parent");
        const names=ids.map(id=>this.data.eligible[id]).join(", ");
        if(this.askConfirm((all?"Pełny panel otrzymają wszyscy obecni i przyszli administratorzy HA.":names?"Wybrani administratorzy HA · "+names:"Żaden dodatkowy administrator HA nie otrzyma dostępu.")+"\nWłaściciel i rodzice z osobnymi uprawnieniami zachowają dostęp. Zapisać?"))this.sync("parents",{all,ids});
        return;
      }
      if (form.id === "settings") {
        if(form.querySelector("footer button").disabled) return;
        if(values.has("enabled") && (!values.get("child") || Number(values.get("cap"))<1)){
          this.find("#settings output").textContent="Wybierz konto i przyznaj co najmniej 1 minutę.";
          return;
        }
        if(values.has("enforce") && !this.data.enforce && !this.askConfirm("Włączyć automatyczne usypianie PS5 po limicie lub przy blokadzie?")) return;
        const plan={hours:values.getAll("from").map((v,i)=>[v,values.getAll("to")[i]]),holiday:[values.get("vf"),values.get("vt")],start:values.get("start"),until:values.get("until"),minutes:Number(values.get("holidayMinutes")),breaks:fields.breaks.checked,play:Number(fields.play.value)||60,rest:Number(fields.rest.value)||10};
        this.sync("settings",{plan,mode:values.get("mode"),second:values.getAll("second").map(Number),enforce:values.has("enforce"),limits:values.getAll("limit").map(Number),cap:Number(values.get("cap")),
          ...Object.fromEntries(["junior_screen","junior_speaker","junior_style","junior_sound"].filter(k=>values.has(k)).map(k=>[k,values.get(k)])),junior_browser:values.has("junior_browser"),junior_voice:values.has("junior_voice"),phone_decisions:values.has("phone_decisions"),parent_phone:values.get("parent_phone")||"",child_phone:values.get("child_phone")||"",enabled:values.has("enabled"),child:values.get("child")});
      } else if(["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent)){
        form.querySelector("output").textContent="Najpierw zapisz zmiany ustawień.";
      } else this.sync("add",{title:values.get("title"),reward:Number(values.get("reward"))});
    };
  }
  set hass(value) {
    if(this.home && this.home.user?.id!==value.user?.id)this.lockPanel()
    this.home=value
    this.language.refresh()
    if(this.isConnected&&!this.checked)this.checkGate()
  }
  connectedCallback(){
    this.language.start()
    this.onUse=e=>{
      if(!this.token||!e.isTrusted||document.hidden)return;
      if(Date.now()>=this.until){this.lockPanel();return}
      this.armIdle();
      if(!this.touchJob)this.touchJob=setTimeout(()=>{
        this.touchJob=null;const session=this.token;
        if(session)this.home.callWS({type:"ps5_guardian/access",op:"touch",session}).catch(()=>{if(session===this.token)this.lockPanel()})
      },1200)
    };
    for(const k of ["pointerdown","keydown","wheel","touchmove"])this.addEventListener(k,this.onUse,{passive:true});
    this.hideGate=()=>{if(document.hidden)this.lockPanel()}
    this.leave=()=>this.lockPanel()
    document.addEventListener("visibilitychange",this.hideGate)
    window.addEventListener("pagehide",this.leave)
    this.find("#lock").onclick=this.leave
    this.poll=setInterval(()=>{if(this.token)this.sync()},10000)
    if(this.home)this.checkGate()
  }
  armIdle(){
    clearTimeout(this.lockJob);
    this.until=Date.now()+this.idle*60000;
    this.lockJob=setTimeout(()=>this.lockPanel(),this.idle*60000);
  }
  disconnectedCallback(){
    this.language.stop()
    for(const k of ["pointerdown","keydown","wheel","touchmove"])this.removeEventListener(k,this.onUse);
    clearInterval(this.controlJob);clearInterval(this.poll)
    document.removeEventListener("visibilitychange",this.hideGate)
    window.removeEventListener("pagehide",this.leave)
    this.lockPanel()
    this.checked=false
  }
  lockPanel(){
    clearInterval(this.controlJob);this.lastRest=null;this.earlyWake=false;
    clearTimeout(this.lockJob);clearTimeout(this.touchJob);this.touchJob=null;
    this.recoverUntil=0;
    this.shadowRoot.querySelector("dialog")?.close();
    const session=this.token
    this.find("main").classList.remove("open");this.find("h1").textContent="";this.token=null
    this.generation=(this.generation||0)+1
    this.data=null
    this.page="Dzisiaj";this.group="play"
    for(const el of ["section","nav","#body","#taskAlert","#error"])this.find(el).replaceChildren()
    this.find("header small").textContent="Zablokowano"
    this.find("#lock").hidden=true
    this.find("#gate").hidden=false
    this.find("#gate").reset()
    if(session)this.home.callWS({type:"ps5_guardian/access",op:"lock",session}).catch(()=>{})
    if(this.isConnected&&this.home)this.checkGate()
  }
  async checkGate(){
    this.checked=true
    const gate=this.find("#gate")
    const epoch=this.generation
    gate.hidden=false
    gate.innerHTML="<h2>Panel rodzica</h2>"
    try{
      const info=await this.home.callWS({type:"ps5_guardian/access",op:"status"})
      if(epoch!==this.generation||!this.isConnected)return
      const setup=!info.configured
      if(setup&&!info.owner){gate.textContent="Właściciel HA musi najpierw ustawić hasło Guardiana.";return}
      if(info.family){
        this.find("header small").textContent="Konto HA";
        gate.classList.remove("httpsGate");
        gate.innerHTML=`<h2>Panel rodzica</h2><p>${escapeText(this.home.user.name)} · dostęp przez konto Home Assistant</p><button class="primary">Wejdź do panelu</button><output role="alert"></output>`;
        gate.onsubmit=async e=>{
          e.preventDefault();
          const btn=gate.querySelector("button");
          if(btn.disabled||epoch!==this.generation)return;
          btn.disabled=true;
          try{
            const resp=await this.home.callWS({type:"ps5_guardian/access",op:"family"});
            if(!this.isConnected||epoch!==this.generation||document.hidden){
              this.home.callWS({type:"ps5_guardian/access",op:"lock",session:resp.session}).catch(()=>{});return;
            }
            this.token=resp.session;this.idle=resp.idle;this.armIdle();this.recoverUntil=0;
            gate.hidden=true;this.find("#lock").hidden=false;this.find("#lock").textContent="Wyjdź";this.sync();
          }catch(err){gate.querySelector("output").textContent=err.message||"Brak dostępu"}
          finally{btn.disabled=false}
        };
        return;
      }
      this.find("#lock").textContent="Zablokuj";
      if(!window.isSecureContext || location.protocol!=="https:"){
        this.find("header small").textContent="Wymagane HTTPS";
        gate.onsubmit=e=>e.preventDefault();
        gate.innerHTML=`<style>
        #gate.httpsGate:before{display:none}
        .httpsGate .key{display:grid;place-items:center;width:50px;height:50px;border:1px solid #56dccb66;background:#10383e;color:#85f1de;border-radius:16px;margin-bottom:18px}
        #gate.httpsGate h2{font-size:22px;line-height:1.2;margin:0}
        #gate.httpsGate p{font-size:15px;line-height:1.45;color:#d2ddeb}
        .httpsGate a{display:flex;align-items:center;justify-content:center;gap:9px;border-radius:14px;padding:16px 10px;background:linear-gradient(110deg,#85f4dc,#8dcfff);color:#071f32;font-weight:750;text-decoration:none;text-align:center;line-height:1.3}
        .httpsGate a:focus-visible{outline:3px solid white;outline-offset:4px}
        .httpsGate small{display:block;text-align:center;margin:10px 0 18px;overflow-wrap:anywhere}
        .httpsGate details{padding:12px;font-size:14px}
        </style><span class="key"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg></span>
        <h2>Bezpieczne logowanie</h2>
        <p>Guardian wymaga HTTPS, zanim wpiszesz PIN lub hasło.</p>

        <details><summary>Jak otworzyć panel?</summary><p>Połącz telefon z domowym Wi-Fi. Jeśli Home Assistant poprosi o logowanie, użyj własnego konta. Jeśli zobaczysz ostrzeżenie o certyfikacie, nie wpisuj danych.</p></details>`;
        gate.classList.add("httpsGate");
        return
      }
      gate.innerHTML=`<h2>${setup?"Ustaw hasło rodzica":"Panel rodzica"}</h2>
        <p>${setup?"Wybierz osobne hasło Guardiana dla uprawnionych rodziców. Minimum 12 znaków.":"Wpisz hasło Guardiana, aby przejść do ustawień."}</p>
        <input type="password" aria-label="Hasło Guardiana" required maxlength="128" autocomplete="off" placeholder="Hasło Guardiana">
        ${setup?'<input type="password" required maxlength="128" aria-label="Powtórz hasło" autocomplete="off" placeholder="Powtórz hasło">':""}
        <button class="primary">${setup?"Ustaw hasło i otwórz":"Odblokuj"}</button><output role="alert"></output>`
      if(info.kind==="pin"){
        const inp=gate.querySelector("input");inp.inputMode="numeric";inp.placeholder="PIN";inp.setAttribute("aria-label","PIN");inp.maxLength=12;gate.querySelector("p").textContent="Wpisz swój PIN Guardiana.";
      }
      if(info.second){
        if(info.trusted)gate.querySelector("button").insertAdjacentHTML("beforebegin",'<p style="color:#70e2bb">✓ Zaufana sesja HA · bez kodu 2FA</p>');
        else{
          gate.querySelector("button").insertAdjacentHTML("beforebegin",`<input type="password" autocomplete="off" aria-label="Authenticator" placeholder="Kod 2FA lub kod awaryjny" maxlength="32" required>
          ${info.remember?`<label style="display:flex;align-items:center;gap:10px"><input type="checkbox" name="remember" style="width:21px;height:21px;accent-color:#7ce6ca">Zapamiętaj to urządzenie</label>
          <div id="trustFields" hidden><small>Tylko na prywatnym urządzeniu. Po wylogowaniu z HA podaj kod ponownie.</small>
          <input name="nickname" maxlength="48" placeholder="Nazwa np. mój iPhone" aria-label="Nazwa urządzenia" autocomplete="off">
          <label>Pamiętaj przez <select name="days">${[1,7,14,30,90].map(n=>`<option value="${n}" ${n===30?"selected":""}>${n} ${n===1?"dzień":"dni"}</option>`).join("")}</select></label></div>`:""}`);
          const remember=gate.querySelector("[name=remember]");
          if(remember)remember.onchange=()=>{gate.querySelector("#trustFields").hidden=!remember.checked;gate.querySelector("[name=nickname]").required=remember.checked}
        }
      }
      if(setup)gate.oninput=()=>{
        const [a,b]=gate.querySelectorAll("input")
        gate.querySelector("output").textContent=a.value.trim().length<12?"Minimum 12 znaków · wpisano "+a.value.trim().length:a.value!==b.value?"Powtórz identyczne hasło":"✓ Hasła zgodne"
      }
      else gate.oninput=null
      gate.onsubmit=async e=>{
        e.preventDefault()
        const [a,b]=gate.querySelectorAll("input"), out=gate.querySelector("output"), btn=gate.querySelector("button")
        if(btn.disabled||epoch!==this.generation)return
        if(setup&&a.value.trim().length<12){out.textContent="Wpisz co najmniej 12 znaków";return}
        if(setup&&a.value!==b.value){out.textContent="Hasła się różnią";return}
        btn.disabled=true
        try{
          const remember=gate.querySelector("[name=remember]")?.checked;
          const promise=this.home.callWS({type:"ps5_guardian/access",op:setup?"setup":"unlock",password:a.value,otp:info.second&&!info.trusted?b.value:"",days:remember?Number(gate.elements.days.value):0,label:remember?gate.elements.nickname.value.trim():""})
          a.value="";if(b)b.value=""
          const resp=await promise
          if(!this.isConnected||epoch!==this.generation||document.hidden){
            this.home.callWS({type:"ps5_guardian/access",op:"lock",session:resp.session}).catch(()=>{})
            return
          }
          this.token=resp.session
          this.idle=resp.idle||15;this.armIdle()
          this.recoverUntil=resp.recovered?Date.now()+290000:0
          gate.hidden=true
          this.find("#lock").hidden=false
          this.sync()
        }catch(err){if(info.trusted&&err.message?.includes("Wymagany kod"))this.checkGate();else out.textContent=err.message||"Nie można odblokować"}
        finally{btn.disabled=false}
      }
    }catch(err){gate.textContent=err.message||"Brak dostępu"}
  }
  askPin(setup,otp=false){
    return new Promise(resolve=>{
      const dlg=document.createElement("dialog");
      dlg.innerHTML=`<form method="dialog"><h2>${setup?"Ustaw PIN rodzica":"Potwierdź zmianę"}</h2>
        <label>PIN · 6 cyfr<input autofocus type="password" inputmode="numeric" autocomplete="off" required maxlength="6" pattern="[0-9]{6}"></label>
        ${setup?'<label>Powtórz PIN<input type="password" inputmode="numeric" autocomplete="off" required maxlength="6"></label>':""}
        <p role="alert"></p><button type="button">Anuluj</button> <button class="primary">Potwierdź</button></form>`;
      if(!setup&&this.data.auth_kind!=="legacy"){
        const a=dlg.querySelector("input"),pin=this.data.auth_kind==="pin";
        a.removeAttribute("pattern");a.inputMode=pin?"numeric":"text";a.maxLength=pin?12:128;
        a.parentElement.firstChild.textContent=pin?"Twój PIN":"Twoje hasło"
      }
      if(otp){
        const a=dlg.querySelector("input");a.inputMode="numeric";a.maxLength=6;a.pattern="[0-9]{6}";
        a.parentElement.firstChild.textContent="Nowy kod z Authenticatora";dlg.querySelector("h2").textContent="Weryfikacja 2FA"
      }
      this.shadowRoot.append(dlg);
      let value="";
      dlg.querySelector("button").onclick=()=>dlg.close();
      dlg.querySelector("form").onsubmit=e=>{
        e.preventDefault();
        const [a,b]=dlg.querySelectorAll("input");
        if(b&&a.value!==b.value){dlg.querySelector("p").textContent="Kody są różne";return}
        value=a.value;dlg.close()
      };
      dlg.onclose=()=>{dlg.remove();resolve(value)};
      dlg.showModal()
    })
  }
  async sync(action="read",args={}) {
    if (!this.home?.user || !this.token) return;
    const session=this.token;
    if (this.busy) {
      if (action !== "read") this.find("#error").textContent = "Trwa odświeżanie. Spróbuj ponownie.";
      return;
    }
    this.attempted = true;
    this.busy = true;
    try {
      let pin="";
      if(action!=="read"&&!this.data?.family_session){
        if(!this.data?.pin_ready && action!=="pin_setup")throw Error("Najpierw ustaw PIN w zakładce Dzisiaj.");
        pin=await this.askPin(action==="pin_setup");
        if(!pin||session!==this.token)return;
      }
      let current_otp="";
      if(this.data?.mfa&&["parents","delegate","settings"].includes(action)){
        current_otp=await this.askPin(false,true);if(!current_otp||session!==this.token)return
      }
      const data = await this.home.callWS({type:"ps5_guardian/request",session,action,args,pin,current_otp});
      if(this.token!==session)return;
      const refresh = !this.data || action !== "read" || this.data.admin !== data.admin;
      this.receivedAt=performance.now();
      this.data = data;
      if(action==="add")this.page="Dzisiaj";
      this.render(refresh);
      const watch=this.find("#watch");
      if(this.recoverUntil>Date.now())this.find("#error").textContent="Użyto kodu awaryjnego. W ciągu 5 minut ustaw ponownie zabezpieczenia w sekcji Bezpieczeństwo.";
      if(watch&&data.safety)watch.textContent=data.safety.health+" · Kopia "+(data.safety.backup?data.safety.backup.slice(0,16).replace("T"," "):"w przygotowaniu");
      if(action==="add")this.find("h1").scrollIntoView({block:"start"});
      if(action==="delegate"){this.find("#family").scrollIntoView({block:"center"});this.find("#savedRole").textContent="✓ Zapisano dostęp"}
      if(action==="daily_limits")this.find("#weekly output").textContent="✓ Zapisano limity";
      if(!data.rights&&action==="parents"){this.find("#adminOptions").open=true;this.find("#parents output").textContent="Zapisano dostęp";}
      if(action==="settings") this.find("#settings output").textContent="Zapisano";
      if(action==="remove_task")this.find("#taskResult").textContent="Usunięto zadanie";
      if(!data.rights&&["submit","approve","reject"].includes(action)) this.find("#taskResult").textContent=({add:"Wysłano do panelu dziecka",submit:"Zgłoszono do sprawdzenia",approve:"Przyznano dodatkowy czas",reject:"Zwrócono zadanie do poprawy"})[action];
      if (refresh&&!(this.recoverUntil>Date.now())) this.find("#error").textContent = "";
    } catch (err) {
      if(this.token!==session)return;
      if(["locked","unauthorized"].includes(err.code)){this.lockPanel();return}
      this.find("#error").textContent = err.message || "Brak połączenia";
      if (action==="settings" && this.find("#settings output")) this.find("#settings output").textContent=this.find("#error").textContent;
      if (action === "read" || err.code==="unauthorized") {
        this.data = null;
        for (const s of ["section","nav","#body","#taskAlert"]) this.find(s).replaceChildren();
      }
    } finally { this.busy = false; }
  }
  securityUI(body,d){
    if(!d.auth_kind||!d.trust)return;
    const desc=(kind,mfa)=>({legacy:"Dotychczasowe hasło + PIN do zmian",pin:"PIN",password:"Hasło"}[kind]||"Dotychczasowe logowanie")+(mfa?" + Authenticator":"");
    const users=d.safety?{...Object.fromEntries(Object.keys(d.delegates||{}).filter(id=>d.candidates?.[id]).map(id=>[id,d.candidates[id]])),...Object.fromEntries((d.parents||[]).filter(id=>d.eligible?.[id]).map(id=>[id,d.eligible[id]]))}:{};
    const panel=document.createElement("details");
    panel.id="safety";
    panel.open=this.page==="Bezpieczeństwo";
    panel.innerHTML=`<summary><b>🛡️ Ochrona konta</b> · ${desc(d.auth_kind,d.mfa)} <span style="color:${d.mfa?'#78fbd0':'#ffda89'}"> 2FA ${d.mfa?'włączone':'wyłączone'}</span></summary>
    <style>#safety input:not([type=checkbox]),#safety select{box-sizing:border-box;min-width:0;width:100%;margin-top:6px}#safety label{display:block;margin:14px 0}#safety [hidden]{display:none!important}#safety code{display:block;user-select:all;overflow-wrap:anywhere;padding:12px;background:#0c1728;color:#a1eedb}#safety output{display:block;margin-top:10px;color:#ffd397}#safety .safegrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:14px}</style>
    ${d.safety?'<article><b>Stan ochrony</b><p id="watch"></p><small>Kontrola co 30 s · kopia lokalna co 5 min. Alerty znajdziesz w powiadomieniach HA.</small></article>':""}
    <article><h2>Blokada panelu</h2><label>Po bezczynności <select id="idleM">${[1,5,10,15].map(n=>`<option value="${n}" ${n===d.trust.idle?"selected":""}>${n} min</option>`).join("")}</select></label>
    <button type="button" id="saveIdle">Zapisz czas blokady</button>
    <p><small>Zmiana karty blokuje panel od razu. Odświeżanie danych nie wydłuża sesji.</small></p>
    <output id="idleResult" role="status"></output></article><article><h2>Zaufane urządzenia · ${d.trust.devices.length}</h2>
    ${!d.mfa?"<p>Najpierw włącz Authenticator poniżej. Przy następnym logowaniu zaznacz „Zapamiętaj to urządzenie”.</p>":!d.trust.devices.length?"<p>Brak zaufanych urządzeń. Na prywatnym urządzeniu zaznacz tę opcję podczas logowania z 2FA.</p>":d.trust.devices.map(v=>`<div class="row"><span><b>${escapeText(v.label)}</b>${v.current?" · tutaj":""}<br><small>Do ${new Date(v.until*1000).toLocaleString("pl-PL",{dateStyle:"short",timeStyle:"short"})}</small></span><button class="warn" type="button" data-forget="${v.id}">Cofnij zaufanie</button></div>`).join("")+'<button type="button" data-forget="all">Cofnij wszystkim moim urządzeniom</button>'}
    <output id="deviceResult" role="status"></output></article>
    <details><summary>Jak działa ochrona konta?</summary><p>1. Ustaw własny PIN lub hasło w sekcji Logowanie rodzica.</p><p>2. Jeśli włączysz 2FA, połącz aplikację Authenticator i zachowaj kod odzyskiwania poza telefonem.</p><p>3. Zapamiętane urządzenie nadal wymaga PIN-u lub hasła. Pomija tylko drugi kod przy wejściu.</p><p>Dostęp dla innej osoby zmienisz w Ustawieniach, w sekcji Rodzina.</p></details>
    <form id="personal" autocomplete="off"><h2>Logowanie rodzica</h2>
    <label>Dla kogo<select name="target"><option value="">Moje konto</option>${Object.entries(users).map(([id,n])=>`<option value="${id}">${escapeText(n)}</option>`).join("")}</select></label>
    <p id="method"></p><div class="safegrid">
    <label>Sposób wejścia<select name="kind"><option value="password">Hasło · 12–128 znaków</option><option value="pin">PIN · 4–12 cyfr</option></select></label>
    <label id="factor"><input type="checkbox" name="second"> Authenticator · 2FA</label></div>
    <small id="factorNote"></small>
    <div class="safegrid"><label>Nowe dane<input name="fresh" type="password" required autocomplete="new-password"></label>
    <label>Powtórz<input name="again" type="password" required autocomplete="new-password"></label></div>
    <div id="pairBox" hidden><button type="button" id="pairBtn">Połącz Authenticator</button>
    <div hidden id="pairKey"><p>Dodaj klucz ręcznie w aplikacji jako PS5 Guardian. Wybierz kod czasowy. Nie udostępniaj klucza.</p><code></code>
    <label>Kod z aplikacji<input name="otp" type="text" inputmode="numeric" maxlength="6" autocomplete="off"></label></div></div>
    <label>Potwierdź swoim obecnym ${d.auth_kind==="password"?"hasłem":"PIN-em"}<input name="current" type="password" required autocomplete="off" maxlength="128"></label>
    <button class="primary">Zapisz logowanie</button> <button type="button" id="resetAuth">Anuluj</button><output role="status"></output>
    </form>`;
    body.prepend(panel);
    if(d.safety)panel.querySelector("#watch").textContent=d.safety.health+" · Kopia "+(d.safety.backup?d.safety.backup.slice(0,16).replace("T"," "):"w przygotowaniu");
    const form=panel.querySelector("form"),f=form.elements,q=k=>panel.querySelector(k),out=form.querySelector("output");
    const call=args=>this.home.callWS({type:"ps5_guardian/access",session:this.token,...args});
    const changeDevice=async args=>{
      if(this.busy||!this.token)return;
      if(!this.askConfirm("Zastosować zmianę i zablokować wszystkie sesje Guardiana na Twoim koncie?"))return;
      const session=this.token;this.busy=true;
      try{
        const password=await this.askPin(false);
        if(!password||session!==this.token)return;
        const current_otp=d.mfa?await this.askPin(false,true):"";
        if((d.mfa&&!current_otp)||session!==this.token)return;
        await call({...args,password,current_otp});
        this.lockPanel()
      }catch(err){q(args.op==="idle"?"#idleResult":"#deviceResult").textContent=err.message}
      finally{this.busy=false}
    };
    q("#saveIdle").onclick=()=>changeDevice({op:"idle",minutes:Number(q("#idleM").value)});
    for(const b of panel.querySelectorAll("[data-forget]"))b.onclick=()=>changeDevice({op:"forget",device:b.dataset.forget});
    const refresh=()=>{
      const other=!!f.namedItem("target").value,pin=f.kind.value==="pin";
      q("#factor").hidden=other;q("#pairBox").hidden=other||!f.second.checked;
      q("#factorNote").textContent=other?"Rodzic sam paruje 2FA. Zmiana zachowa jego istniejący drugi składnik.":f.second.checked?"Sparuj aplikację przed zapisem. Decyzje z powiadomień będą wyłączone dla wszystkich rodziców.":(d.mfa?"Zapis wyłączy Twoje 2FA. ":"")+(pin?"Dla lepszej ochrony wybierz co najmniej 6 cyfr. ":"")+"Zmiany potwierdzasz tym samym sposobem.";
      for(const el of [f.fresh,f.again]){el.inputMode=pin?"numeric":"text";el.maxLength=pin?12:128;el.minLength=pin?4:12;el.placeholder=pin?"Nowy PIN":"Nowe hasło"}
      f.otp.value="";q("code").textContent="";q("#pairKey").hidden=true;out.textContent="";
    };
    const choose=()=>{
      const [kind,mfa]=f.namedItem("target").value?(d.safety.methods[f.namedItem("target").value]||["legacy",false]):[d.auth_kind,d.mfa];
      f.kind.value=kind==="pin"?"pin":"password";f.second.checked=mfa&&!f.namedItem("target").value;
      f.fresh.value=f.again.value=f.current.value="";
      q("#method").textContent="Teraz · "+desc(kind,mfa);refresh();
    };
    f.namedItem("target").onchange=choose;f.second.onchange=refresh;f.kind.onchange=()=>{f.fresh.value=f.again.value="";refresh()};choose();
    panel.ontoggle=()=>{if(!panel.open){form.reset();choose()}};
    q("#resetAuth").onclick=()=>{panel.open=false};
    q("#pairBtn").onclick=async()=>{
      try{const response=await call({op:"pair"});if(panel.isConnected&&panel.open&&!f.namedItem("target").value&&f.second.checked){q("code").textContent=response.key;q("#pairKey").hidden=false}}
      catch(err){out.textContent=err.message}
    };
    form.onsubmit=async e=>{
      e.stopPropagation();e.preventDefault();
      if(this.busy)return;
      if(f.fresh.value!==f.again.value){out.textContent="Wpisane wartości się różnią.";return}
      const second=!f.namedItem("target").value&&f.second.checked;
      if(second&&!/^\d{6}$/.test(f.otp.value)){out.textContent="Połącz aplikację i wpisz 6 cyfr.";return}
      if(!this.askConfirm("Zmienić logowanie · "+f.namedItem("target").selectedOptions[0].textContent+"? Wybrane konto zostanie wylogowane z Guardiana."))return;
      this.busy=true;
      try{
        const current_otp=d.mfa&&!(Date.now()<this.recoverUntil&&!f.namedItem("target").value)?await this.askPin(false,true):"";
        if(!this.token||!panel.isConnected)return;
        if(d.mfa&&!current_otp&&!(Date.now()<this.recoverUntil&&!f.namedItem("target").value))return;
        const response=await call({op:"secure",current_otp,target:f.namedItem("target").value,kind:f.kind.value,new_value:f.fresh.value,password:f.current.value,second,otp:f.otp.value});
        if(!panel.isConnected)return;
        form.reset();choose();
        if(response.relogin){
          this.lockPanel();
          if(response.recovery){
            const dlg=document.createElement("dialog");dlg.innerHTML='<h2>Zapisz kod awaryjny</h2><p>Jednorazowo zastąpi kod z aplikacji. Przechowuj go poza HA. Przy logowaniu poczekaj na kolejny kod z aplikacji.</p><code style="display:block;user-select:all;overflow-wrap:anywhere"></code><br><button>Zapisano bezpiecznie</button>';
            dlg.querySelector("code").textContent=response.recovery;dlg.querySelector("button").onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();this.shadowRoot.append(dlg);dlg.showModal()
          }
        }else{out.textContent="Zapisano. Rodzic loguje się nowymi danymi.";d.safety.methods[response.target]=[response.kind,response.mfa];this.data.safety.methods[response.target]=[response.kind,response.mfa]}
      }catch(err){f.current.value="";out.textContent=err.message}
      finally{this.busy=false}
    };
  }
  render(refresh) {
    const d = this.data;
    clearInterval(this.controlJob);
    if(!d.rights){
      if(d.pause?.stage==="rest"&&d.signal==="off"){this.lastRest=Date.now()+d.pause.seconds*1000;this.earlyWake=false}
      else if(d.pause?.stage==="wait"&&d.power==="on"&&this.lastRest>Date.now()){this.earlyWake=true;this.lastRest=null}
      else if(d.pause?.stage!=="wait"){this.earlyWake=false;this.lastRest=null}
    }
    this.find("header small").textContent=d.enforce?"Zasady aktywne":"Tryb obserwacji";
    if(this.home?.user?.name){
      const who=document.createElement("span");
      who.id="who";who.title="Zalogowano jako "+this.home.user.name;
      who.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 6 0 0 1 16 0v3"/></svg>'+escapeText(this.home.user.name);
      this.find("header small").append(who);
    }
    if(d.rights){
      this.find("section").hidden=false;
      this.find("main").classList.add("open");this.find("h1").textContent="Panel rodzica";
      this.find("nav").replaceChildren();this.find("#taskAlert").replaceChildren();
      const can=r=>d.rights.includes(r),body=this.find("#body");
      const items=Object.entries(d.tasks||{}).map(([id,t])=>`<article><h2>${escapeText(t.title)}</h2><button class="primary" data-action="approve" data-id="${id}">Przyznaj ${t.reward} min</button> <button data-action="reject" data-id="${id}">Odrzuć</button></article>`).join("");
      this.find("section").innerHTML=`<article><h2>Pozostało · ${duration(d.left)}</h2>PS5 · ${d.power==="on"?"Włączona":d.power==="off"?"Spoczynek":"Brak danych"} ${can("sleep")?(d.enforce?'<button data-action="end" '+(d.power==="on"?"":"disabled")+'>Uśpij PS5</button>':"· Usypianie wyłączone"):""}</article>${can("tasks")?(items||"<article>Brak zgłoszeń do zatwierdzenia</article>"):""}`;
      this.find("section").onclick=e=>{if(e.target.dataset.action)body.onclick(e)};
      if(refresh)body.innerHTML=(can("time")?(d.mode==="shared"?["Dodatkowy czas"]:(d.profile_names||["Profil 1","Profil 2"])).map((n,i)=>`<article><h2>${n}</h2><div class="quick">${[10,15,30,60].map(m=>`<button data-action="extend" data-slot="${i}" data-id="${m}">+${m} min</button>`).join("")}</div></article>`).join(""):"")+(can("limits")?`<form id="weekly"><h2>Minuty na dzień</h2>${(d.mode==="shared"?["limits"]:["limits","second"]).map((k,i)=>`<details><summary>${d.mode==="shared"?"Wspólny limit":(d.profile_names||["Profil 1","Profil 2"])[i]}</summary>${d[k].map((m,j)=>`<label>${["Pon","Wt","Śr","Czw","Pt","Sob","Niedz"][j]}<input name="${k}" type="number" min="0" max="1440" required value="${m}"></label>`).join("")}</details>`).join("")}<button class="primary">Zapisz limity</button><output></output></form>`:"");
      if(refresh&&d.auth_kind&&!d.family_session)this.securityUI(body,d);
      if(refresh&&d.family_session)body.insertAdjacentHTML("beforeend",'<p class="guideNote">Dostęp przez konto Home Assistant. Na współdzielonym urządzeniu wyloguj się z HA po zakończeniu.</p>');
      return
    }
    const waiting=Object.values(d.tasks||{}).filter(t=>t.status===(d.admin?"pending":"open")).length;
    const alertText=d.alert||(waiting?(d.admin?"Do zatwierdzenia":"Do wykonania")+" · "+waiting:"");
    this.find("#taskAlert").innerHTML=alertText&&this.page!=="Zadania"?`<button class="primary" style="width:100%;margin-bottom:14px;overflow-wrap:anywhere">${escapeText(alertText)} · Otwórz →</button>`:"";
    const shared=d.mode==="shared";
    const warning = ["uncertain","gap"].includes(d.signal);
    const source = warning?"Pomiar wstrzymany":d.source?"Źródło · "+d.source:"Poprzednia wersja serwera · wymagany restart HA";
    this.find("main").classList.add("open");
    this.find("h1").textContent=this.page;
    this.find("section").hidden=this.page!=="Dzisiaj";
    const tasks=Object.values(d.tasks||{}), log=d.log||[];
    const game=(["mqtt","game"].includes(d.signal)||(d.signal==="unassigned"&&d.mode==="shared")), state=d.signal==="unassigned"?"Gra bez rozpoznanego profilu":warning?"Brak potwierdzenia":game?"Gra uruchomiona":d.power==="on"?"Brak zgłoszonej gry":"Spoczynek";
    const info=(label,val)=>`<div class="row"><span>${escapeText(label)}</span><b>${escapeText(val)}</b></div>`;
    const meter=(label,left,used,limit)=>{
      const percent=Math.min(100,Math.round(used*100/Math.max(1,left+used)));
      return `<div class="meter"><div><small>${label}</small><strong>${duration(left)}</strong><small>Limit dzienny · ${limit} min</small></div>
      <div class="dial" style="--fill:${percent}%;--ink:${percent>=90?'#ff8b9b':'#86a8ff'}"><div><b>${percent}%</b><small>wykorzystano</small></div></div></div>`
    };
    const hours=d.today.hours;
    const parts=String(d.reason||"").split(" — ");
    this.find("section").innerHTML=`<article><div class="top"><h2>Czas gry dzisiaj</h2><span class="pill ${game?"live":""}">${game?"Naliczanie aktywne":warning?"Pomiar wstrzymany":d.signal==="off"?"PS5 w spoczynku":"Brak zgłoszonej gry"}</span></div>
    <div class="cgWrap"><div class="cgLayout ${shared?"":"dual"}">${shared?meter("Pozostało wspólnie",d.left,d.counts[0],d.today.limits[0]):(d.profile_names||["Profil 1","Profil 2"]).map((n,i)=>meter(n,d.balances[i+1],d.counts[i+1],d.today.limits[i])).join("")}
    <div id="controlPS"></div></div></div><div class="stats"><div><small>Wykorzystano</small><b>${duration(d.counts[0])}</b></div><div><small>Nagrody</small><b>+${d.bonus} min</b></div><div><small>Niepewny czas</small><b>${duration(d.uncertain)}</b></div></div>
    <div class="playTools">
      <div class="playHours"><span>${d.today.vacation?"Wakacje":"Godziny gry"}</span><b>${hours[0]===hours[1]?"Cała doba":hours.join(" – ")}</b></div>
      ${(shared?["Wspólny czas"]:d.profile_names).map((name,i)=>name?`<div class="playHours"><b>${escapeText(name)}</b><span>Dziś +${d.extensions[i]} min</span></div><div class="minutes">${[10,15,30,60].map(m=>`<button data-action="extend" data-slot="${i}" data-id="${m}" aria-label="Dodaj ${m} min · ${escapeText(name)}">+${m} min</button>`).join("")}</div>`:"").join("")}
      <small>Do północy · przerwy i blokady nadal obowiązują</small>
      ${d.admin&&d.enforce?`<div class="powerTools"><button data-action="end" ${d.power==="on"?"":"disabled"}>Uśpij PS5</button><button data-action="${d.blocked?"unlock":"today"}">${d.blocked?"Zdejmij blokadę":"Zablokuj na dziś"}</button></div>`:""}
    </div></article>

    <article><div class="top"><h2>PlayStation 5</h2><span class="pill ${d.power==="on"&&!warning?"live":""}">${warning?"Sprawdź dane":d.power==="on"?"Włączona":"Spoczynek"}</span></div>
    <div class="game"><i>PS</i><div><b>${escapeText(game?parts.slice(1).join(" — ")||"Gra":state)}</b><small>${escapeText(game?parts[0]:d.reason)}</small></div></div>
    ${warning?`<p class="guideNote">Czas nie rośnie. ${d.signal==="gap"?"Sprawdź, czy wybrane źródło ma połączenie z konsolą.":"Sprawdź profil i uruchomiony tytuł w szczegółach pomiaru."}</p>`:""}
    ${info("Aktywność",state)}${info("Źródło pomiaru",d.source||"PS5 MQTT")}${info("Po wyczerpaniu czasu",d.enforce?"Próba uśpienia":"Tylko obserwacja")}</article>
    ${tasks.some(t=>["open","pending"].includes(t.status))?`<article><div class="top"><h2>Zadania</h2><button data-go="Zadania">Otwórz →</button></div>
    ${tasks.filter(t=>["open","pending"].includes(t.status)).reverse().sort((a,b)=>Number(b.status==="pending")-Number(a.status==="pending")).map(t=>{
      const review=t.status==="pending";
      const art=review?'<circle class="pulse" cx="24" cy="24" r="21"/><g class="bell"><path d="M12 32h24l-3-5v-6a9 9 0 0 0-18 0v6zM21 36q3 5 6 0M24 9v3"/></g>':'<circle cx="24" cy="24" r="18"/><path d="M24 24l8 4"/><path class="hand" d="M24 24V11"/>';
      return `<div class="quest ${review?"review":""}"><svg viewBox="0 0 48 48" aria-hidden="true">${art}</svg><div><b>${escapeText(t.title)}</b><small>${review?"Do zatwierdzenia":"Oczekuje na wykonanie"}</small></div><em>+${t.reward} min</em></div>`
    }).join("")}</article>`:""}
    <article><div class="top"><h2>Ostatnie wydarzenia</h2><button data-go="Historia">Historia →</button></div>${log.slice(0,3).map(([stamp,actor,msg])=>info(msg,stamp.slice(0,10)===d.day?stamp.slice(11,16):stamp.slice(5,10))).join("")||"<small>Brak wpisów</small>"}</article>`;
    this.find("section").onclick=e=>{if(e.target.dataset.action)return body.onclick(e);if(e.target.dataset.go){this.page=e.target.dataset.go;this.render(true)}};
    const pages=["Dzisiaj","Zadania","Historia","Ustawienia","Bezpieczeństwo"];
    if(refresh)this.find("nav").innerHTML=pages.map((p,i)=>`<button aria-current="${this.page===p?"page":"false"}" data-page="${p}" data-icon="${["⌂","☑","◷","⚙","🛡️"][i]}" class="${this.page===p?"active":""}">${i?p:"Start"}</button>`).join("");
    const body = this.find("#body");
    if(refresh&&body.classList?.remove){
      body.classList.remove("reveal");
      requestAnimationFrame(()=>body.classList.add("reveal"));
    }
    if(this.page==="Bezpieczeństwo"){
      if(refresh){
        body.innerHTML="";
        if(d.auth_kind&&d.trust)this.securityUI(body,d);
        else body.textContent="Brak danych o zabezpieczeniach. Odśwież panel.";
      }
      return;
    }
    if (this.page === "Dzisiaj") {
      const row = (title,value)=>`<div class="row"><span>${title}</span><b>${escapeText(value)}</b></div>`;
      const monitor=this.find("#controlPS");
      if(monitor?.querySelector&&monitor.isConnected){
        const start=this.receivedAt??performance.now();
        const meters=Array.from(this.shadowRoot.querySelectorAll("section .meter"));
        const used=this.find("section .stats b"),badge=this.find("section .pill");
        const draw=()=>{
          const elapsed=(performance.now()-start)/1000;
          const live=liveTimes(d,elapsed);
          if(live.stale){badge.textContent="Brak aktualnych danych";badge.classList.remove("live")}
          used.textContent=duration(live.counts[0]);
          meters.forEach((meter,i)=>{
            const k=shared?0:i+1, left=live.left[k], played=live.counts[k];
            meter.querySelector("strong").textContent=duration(left);
            const dial=meter.querySelector(".dial");
            const pct=Math.min(100,Math.round(played*100/Math.max(1,played+left)));
            dial.style.setProperty("--fill",pct+"%");
            dial.style.setProperty("--ink",pct>=90?"#ff8b9b":"#86a8ff");
            dial.querySelector("b").textContent=pct+"%";
          });
          const html=controlView(d,Math.floor(elapsed),this.earlyWake);
          if(monitor._previous!==html){const open=monitor.querySelector("details")?.open;monitor.innerHTML=html;if(open&&monitor.querySelector("details"))monitor.querySelector("details").open=true;monitor.dataset.tone=monitor.querySelector("[data-tone]").dataset.tone;monitor._previous=html}
        };
        draw();this.controlJob=setInterval(draw,1000)
      }

      body.innerHTML = (!d.pin_ready?(d.eligible?'<button class="primary" data-action="pin_setup">Ustaw PIN rodzica</button>':'Poproś właściciela HA o ustawienie PIN-u'):"")+
        "<details><summary>Szczegóły pomiaru"+"</summary>"+(source?"<p>"+escapeText(source)+"</p>":"")+row(d.profile_names?.[0]||"Profil 1",duration(d.counts[1]))+row(d.profile_names?.[1]||"Profil 2",duration(d.counts[2]))+
        row("PS5 włączona",duration(d.used))+
        row("Niepewna aktywność",duration(d.uncertain))+row("Brak danych",duration(d.gap))+
        row("Zasilanie PS5",d.power)+row("Aktywność MQTT",d.activity) + "<p><small>Liczymy czas, gdy dodatek zgłasza tytuł i jeden rozpoznany profil. Jeśli MQTT nie odróżnia gry od menu, pauzy lub filmu, ten czas też może się wliczać. Profil nie potwierdza, kto trzyma kontroler.</small></p>";
      const details=body.querySelector("details");
      while(details.nextSibling) details.append(details.nextSibling);
      details.open=!!this.expanded;
      details.ontoggle=()=>{if(details.isConnected)this.expanded=details.open};
    } else if (this.page === "Historia") {
      const past=d.history||[],week=past.slice(0,7).reverse();
      const value=x=>x.counts?.[0]??x.game??0;
      const valid=week.filter(x=>x.counts&&x.gap===0&&x.uncertain===0).map(value).sort((a,b)=>a-b);
      const mid=Math.floor(valid.length/2),median=valid.length?(valid[mid]+valid[Math.floor((valid.length-1)/2)])/2:0;
      const peak=Math.max(60,...week.map(value));
      const insight=`<article class="insight"><small>OSTATNIE 7 ZAPISANYCH DNI · OBA PROFILE</small>
      <h2>${valid.length>=3?"Typowy dzień · "+Math.round(median/60)+" min":"Poznaję rytm gry · "+valid.length+" z 3 dni"}</h2>
      <div id="trend">${week.map(x=>`<div class="${(!x.counts||x.gap||x.uncertain)?"partial":""}"><b>${Math.round(value(x)/60)}</b><i style="height:${Math.max(3,Math.round(70*value(x)/peak))}px"></i><small>${escapeText(x.day.slice(8))}.${escapeText(x.day.slice(5,7))}</small></div>`).join("")}</div>
      <p>${week.length?"Minuty naliczone przez Guardiana. Paski w prążki oznaczają niepełne dane.":"Pierwszy wykres pojawi się po zakończeniu dnia."}</p>
      <small>Mediana z dni bez braków i niepewnej aktywności. Nie zmienia limitów.</small></article>`;
      const chart=body.querySelector("#trend")?.closest("article");
      const keepChart=!refresh&&chart&&chart.dataset.day===d.day;
      if(keepChart)chart.remove();
      body.innerHTML = insight+"<h2>Podsumowania dzienne</h2>"+past.map(day=>`<div class="row"><span>${escapeText(day.day)}<br><small>PS5 włączona ${duration(day.used)} · brak danych ${duration(day.gap)} · niepewne ${duration(day.uncertain||0)}</small></span><b>${duration(value(day))}</b></div>`).join("")+"<h2>Ostatnie zdarzenia</h2>"+
        d.log.map(([time,user,message])=>`<div class="row"><span>${escapeText(message)}<br><small>${escapeText(time.slice(0,16).replace("T"," "))} · ${escapeText(user)}</small></span></div>`).join("");
      const next=body.querySelector("#trend").closest("article");
      next.dataset.day=d.day;
      if(keepChart)next.replaceWith(chart);
    } else if (this.page === "Zadania") {
      if(refresh)body.innerHTML=`${d.admin?'<div class="top"><h2>Zadania i prośby</h2><button id="toRewards">＋ Nowe zadanie</button></div>':""}<div id="taskResult" role="status"></div><div id="tasks"></div>`;
      if(d.admin)this.find("#toRewards").onclick=()=>{this.page="Ustawienia";this.group="tasks";this.render(true);this.find("#add input")?.focus()};
      this.find("#taskResult").textContent=d.admin?"Dziś przyznano "+d.bonus+" z "+d.cap+" minut nagród.":d.alert||"Po wykonaniu zadania kliknij „Wykonałem” i poczekaj na decyzję rodzica.";
      this.find("#tasks").innerHTML = Object.entries(d.tasks).sort((a,b)=>Number(b[1].status==="pending")-Number(a[1].status==="pending")).map(([id,t])=>{
        const button = (a,label)=>`<button data-action="${a}" data-id="${id}">${label}</button>`;
        let controls = t.status==="declined"?"Odmowa":"Zatwierdzone";
        if(t.status==="open") controls = d.admin?"Oczekuje na wykonanie":button("submit","Wykonałem");
        if(t.status==="pending") controls = d.admin?button("approve","Przyznaj "+t.reward+" min")+button("reject",t.extra?"Odmów":"Do poprawy"):"Czeka na rodzica";
        if(d.admin&&!t.extra)controls+=`<button class="warn" data-action="remove_task" data-id="${id}">Usuń</button>`;
        const stage={open:"Do wykonania",pending:"Czeka na decyzję",declined:"Odrzucono",done:"Zatwierdzono"}[t.status]||"Zakończone";
        return `<div class="row ${t.status==="pending"?"reviewing":""}"><span><b>${escapeText(t.title)}</b><small>${stage} · ${t.reward} min</small></span>${controls}</div>`;
      }).join("") || "<p>Brak zadań</p>";
    } else if (refresh) {
      const days = ["Poniedziałek","Wtorek","Środa","Czwartek","Piątek","Sobota","Niedziela"];
      const pickJunior=(field,label,options)=>{
        const chosen=d[field]??(field==="junior_speaker"?"":"")
        const list=Object.entries(options)
        if(chosen&&!Object.hasOwn(options,chosen))list.push([chosen,"Niedostępne · "+chosen])
        return `<label>${label}<select name="${field}">${list.map(([id,text])=>`<option value="${escapeText(id)}" ${id===chosen?"selected":""}>${escapeText(text)}${field==="junior_speaker"&&options[id]?" · "+escapeText(id.slice(13)):""}</option>`).join("")}</select></label>`
      }
      const phone=(field,label)=>`<label>${label}<select name="${field}"><option value="">Tylko panel</option>${(d.phones||[]).map(k=>`<option value="${escapeText(k)}" ${d[field]===k?"selected":""}>${escapeText(k.replace("mobile_app_","").replaceAll("_"," "))}</option>`).join("")}</select></label>`;
      const p=d.plan||{};
      const times=(pair=["00:00","00:00"],a="from",b="to")=>`<div class="window"><label>Od<input type="time" required name="${a}" value="${pair[0]}"></label><label>Do<input type="time" required name="${b}" value="${pair[1]}"></label></div>`;
      body.innerHTML = `<form id="settings">
        <div class="group"><h2>Czas gry</h2>
        <label>Jak liczyć czas?<select name="mode"><option value="shared">Jeden limit dla obu profili</option><option value="separate" ${shared?"":"selected"}>Osobny limit dla każdego</option></select></label>
        <p id="modeHelp"></p>
        <details><summary>Plan tygodnia · minuty dziennie</summary>
        <p>60 minut to godzina. Wpisz 0, jeśli na ten dzień nie przyznajesz czasu podstawowego.</p>
        <div class="days"><small>Dzień</small><small id="first"></small><small class="dual">${d.profile_names?.[1]||"Profil 2"}</small>
        ${days.map((day,i)=>`<span>${day}</span><input aria-label="${day} limit" name="limit" type="number" min="0" max="1440" required value="${d.limits[i]}"><input class="dual" aria-label="${day} profil 2" name="second" type="number" min="0" max="1440" required value="${d.second[i]}">`).join("")}</div></details>
        <details><summary>Godziny gry</summary><p>Takie same godziny pozwalają grać przez całą dobę. Poza wybranym przedziałem Guardian usypia całą konsolę, także podczas oglądania filmów, jeśli włączysz wykonywanie zasad.</p>
        ${days.map((day,i)=>`<b>${day}</b>${times(p.hours?.[i])}`).join("")}</details>
        <div class="breakBox"><label>Obowiązkowe przerwy<input type="checkbox" name="breaks" role="switch" ${(p.breaks??(p.play>0))?"checked":""}></label>
        <div id="breakTimes" class="window"><label>Gra (min)<input type="number" required min="1" max="1440" name="play" value="${p.play||60}"></label><label>Przerwa (min)<input type="number" required min="1" max="1440" name="rest" value="${p.rest||10}"></label></div>
        <div id="breakHint" role="status"></div><small>Oba profile mają wspólną przerwę. Odliczanie zaczyna się po potwierdzeniu spoczynku PS5. Pauza w grze się nie liczy. Zmiany zatwierdź przyciskiem „Zapisz ustawienia”.</small></div>
        <details><summary>Wakacje</summary><p>Plan zastępuje godziny i limit obu profili do końca wybranego dnia. Wyczyść obie daty, żeby go wyłączyć.</p>
        <div class="window"><label>Początek<input type="date" name="start" value="${p.start||""}"></label><label>Ostatni dzień<input type="date" name="until" value="${p.until||""}"></label></div>
        ${times(p.holiday,"vf","vt")}<label>Minuty dziennie<input type="number" required min="0" max="1440" name="holidayMinutes" value="${p.minutes??120}"></label></details></div>
        <div class="group"><h2>Co zrobić po upływie czasu?</h2>
        <label>Usypiaj PS5 automatycznie<input name="enforce" type="checkbox" ${d.enforce?"checked":""}></label>
        <p id="enforceHelp"></p></div>
        <div class="group" id="juniorAccess">
          <div class="top"><h2>Karta Junior</h2><strong id="juniorState" role="status"></strong></div>
          <p>Wybierz konto do podglądu czasu i przerw. Dostęp obejmuje też wspólne ekrany Cast z kartą Junior.</p>
            <label>Login w Home Assistant<select name="child"><option value="">Bez dostępu do Junior</option>
            ${Object.entries(d.users).map(([id,name])=>`<option value="${id}" ${id===d.child?"selected":""}>${escapeText(name)}</option>`).join("")}</select></label>
          <p id="jrCastMissing" style="color:#ffc887">Google Hub czeka na konto. Wybierz login dziecka powyżej i zapisz.</p>
          <details class="jrGuide"><summary>Jak dodać kartę Junior?</summary>
            <p>${d.cards_status==="ready"?"Karty są zarejestrowane. Odśwież pulpit.":"Dodaj moduł w zasobach pulpitu, jeśli brakuje kart."}</p>
            <p>Edytuj pulpit → Dodaj kartę → wpisz <b>PS5 Junior</b>. Wybierz wygląd i zapisz.</p>
            <div class="jrSamples" aria-label="Przykładowe wyglądy"><span>Kosmos<b>✦ 42 min</b></span><span>Orbita<b>◔ 70%</b></span><span>Puls<b>▰▰▰▱</b></span></div>
            <button type="button" id="jrDemo">▷ Pokaż krok po kroku</button>
            ${d.cards_status==="ready"?"":'<code style="overflow-wrap:anywhere">/ps5_guardian_static/guardian-time-card.js?v=097</code>'}
          </details>
          <details class="jrAccessInfo"><summary>Telefon i Google Hub</summary><div class="jrGrid">
            <div><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/></svg><b>Telefon dziecka</b><strong id="jrPhone"></strong><p>Na telefonie otwórz pulpit z kartą Junior na tym samym koncie.</p></div>
            <div><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="3"/><path d="M9 17l-2 4h10l-2-4M11 14h2"/></svg><b>Google Nest Hub</b><strong id="jrHub"></strong><p>Home Assistant Cast używa wspólnego konta. Wszystkie ekrany Cast z kartą Junior mogą zobaczyć dane i zgłaszać zadania lub prosić o czas, gdy zadania są włączone.</p></div>
          </div>
          </details><p id="jrWarning" hidden></p>
          <button type="button" id="jrTasks">Zadania i nagrody →</button>
          <button type="button" id="jrNotify">Powiadomienia →</button>
        </div>
        <div class="group" id="rewardAccess"><h2>Zadania i nagrody</h2>
          <button type="button" id="jrAccount"></button>
          <label>Włącz zadania i prośby o czas<input name="enabled" type="checkbox" ${d.enabled?"checked":""}></label>
          <p>Dziecko zgłasza wykonanie zadania. Minuty doliczymy dopiero po Twojej zgodzie.</p>
          <div id="rewards">
            <h2>Dzienny limit nagród</h2>
            <div id="presets">${[15,30,45,60].map(n=>`<button type="button" data-min="${n}">${n} min</button>`).join(" ")}</div>
            <label>Maksymalna liczba minut dziennie<input name="cap" type="number" min="0" max="1440" required value="${d.cap}"></label>
            <p id="bonusHelp"></p><p id="recipient"></p>
            <details><summary>Jak działa nagroda?</summary><p id="exampleReward"></p></details>
        </div></div>
        ${d.phones?`<div class="group"><h2>Powiadomienia</h2>
          <style>
          .notifyRoute{--accent:#90baff;background:linear-gradient(115deg,#1d2e49,#141c30);border:1px solid #43516e;border-left:4px solid var(--accent);padding:15px;margin:12px 0;border-radius:15px;min-width:0}
          .notifyRoute h3{font-size:17px;color:var(--accent);margin:0 0 10px}
          .notifyRoute label{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;font-weight:650;justify-content:space-between}
          .notifyRoute select{width:100%;max-width:100%;min-height:44px;background:#10192c;color:white;border:1px solid #617293;border-radius:12px;padding:9px;text-overflow:ellipsis}
          .notifyRoute small{display:block;color:#ccd8eb;line-height:1.45}
          .notifyRoute input{accent-color:var(--accent)}
          .notifyRoute .sample{border-radius:16px;background:linear-gradient(125deg,#38455a,#282e46);padding:14px;color:white;line-height:1.4;margin-top:12px}
          .sample b{display:block;font-size:13px;color:var(--accent);margin-bottom:6px}
          </style>
          <style>
          #routeMap{background:linear-gradient(115deg,#123737,#192544);padding:16px;border-radius:16px;display:grid;gap:7px;overflow-wrap:anywhere}
          #routeMap strong{font-size:20px;color:#85ffe1}
          #routeMap span{color:#d7e5ff;font-size:14px}
          #routeChange{color:#ffcf88;margin-top:8px}
          .notifyRoute{border-left:1px solid #43516e;border-top:3px solid var(--accent)}
          .routePair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr));gap:12px}
          .routePair label{min-width:0}
          </style>
          <div id="routeMap" aria-live="polite"><strong id="routeTarget"></strong><span id="routeChannels"></span><span id="routeParent"></span></div>
          <div class="notifyRoute" style="--accent:#68f0ce"><h3>01 · Kto odbiera zadania?</h3>
          <div class="routePair"><button id="routeUser" type="button"></button>
          ${phone("child_phone","Telefon użytkownika")}</div>
          <small>Wybierz telefon dziecka. Lista zawiera też telefony innych domowników.</small>
          <div id="routeChange" hidden>Zmiana konta dotyczy całego Juniora. Sprawdź zadania i wybierz ponownie urządzenia przed zapisem.</div>
          <h3 style="margin-top:18px">Wiadomość na telefon</h3>
          ${pickJunior("junior_style","Gotowy tekst",{mission:"Misja · zachęta i nagroda",short:"Krótki · zadanie i minuty",private:"Dyskretny · bez treści i minut"})}
          ${pickJunior("junior_sound","Sposób dostarczenia",{normal:"Standardowy · dźwięk telefonu",quiet:"Cichy · bez dźwięku"})}
          <small>Telefon decyduje o dźwięku i widoczności na blokadzie. Tryb dyskretny ukrywa szczegóły wiadomości.</small>
          <div class="sample"><b>PS5 Parental Control · przykład</b><span id="juniorExample"></span></div>
          <small id="juniorDestination"></small></div>
          <div class="notifyRoute" style="--accent:#d1a4ff"><h3>02 · Ekran</h3>
          <label>Pokazuj przez 20 sekund<input type="checkbox" name="junior_browser" ${d.junior_browser?"checked":""}></label>
          ${pickJunior("junior_screen","Ekran Browser Mod",{"":"Otwarte ekrany użytkownika",...(d.junior_devices?.junior_screen||{})})}
          <small>Wybór urządzenia kieruje wiadomość na ten ekran niezależnie od zalogowanego konta. Działa przy otwartym HA. Nie zastępuje powiadomienia na telefonie.</small></div>
          <div class="notifyRoute" style="--accent:#ffc477"><h3>03 · Głos</h3>
          <label>Powiedz o nowym zadaniu<input type="checkbox" name="junior_voice" ${d.junior_voice?"checked":""}></label>
          ${pickJunior("junior_speaker","Głośnik lub ekran",d.junior_devices?.junior_speaker||{})}
          <small id="juniorSpoken"></small><small>Piper mówi raz, bez nazwy zadania. Pomija muzykę. Na Hubie może przerwać obraz. Wybierz odtwarzacz obsługujący mowę z HA.</small></div>          <div class="notifyRoute"><h3>04 · Gdzie trafiają prośby o czas i zgłoszenia?</h3><small>Tu przychodzą zgłoszenia wykonania i prośby o dodatkowe minuty.</small>
          ${phone("parent_phone","Telefon rodzica")}
          ${d.phone_locked?"<p>2FA aktywne · przyciski decyzji są wstrzymane dla wszystkich. Użyj panelu.</p>":""}
          <label>Decyzje z powiadomienia<input type="checkbox" name="phone_decisions" ${d.phone_decisions?"checked":""}></label>
          <small>Po odblokowaniu telefonu uprawniony rodzic może przyznać minuty bez PIN-u lub odesłać zadanie do poprawy. Przyciski wygasają po 30 min, o północy, po zapisie ustawień lub restarcie. Prośby o czas bez zadania rozpatrujesz w panelu.</small>
          <details><summary>Podgląd na iPhonie</summary><article style="background:linear-gradient(145deg,#38466b,#202535)"><small>HOME ASSISTANT · teraz</small><h2>PS5 Parental Control</h2><b>Zadanie do zatwierdzenia</b><p>🏆 Sprzątanie pokoju · +15 min</p><div class="row">✓ Przyznaj 15 min</div><div class="row">↩ Do poprawy</div></article><small>Przykład po przytrzymaniu powiadomienia. Wygląd zależy od iOS.</small></details>
          </div>

          <small>Prośby i nagrody korzystają z tego samego dziennego limitu. Dziecko może wysłać jedną prośbę naraz, co 5 minut.</small></div>`:""}
        <footer><button class="primary">Zapisz ustawienia</button><output role="status"></output></footer></form>`;
      if(d.enabled)body.insertAdjacentHTML("afterbegin",`<form id="add"><h2>Nowe zadanie dla dziecka</h2>
      <p>Minuty zostaną doliczone po Twoim zatwierdzeniu w zakładce Zadania.</p>
      <label>Co trzeba zrobić?<input name="title" maxlength="100" placeholder="Np. Wynieś śmieci" required></label>
      <label>Nagroda w minutach<input name="reward" type="number" min="1" max="${d.cap}" value="${Math.min(d.cap,15)}" required></label>
      <button class="primary">Wyślij dziecku</button><output role="status"></output></form>`);
      else body.insertAdjacentHTML("afterbegin",'<p id="setupTasks" class="guideNote">Wybierz konto w Junior, włącz zadania i zapisz ustawienia. Tutaj pojawi się formularz nowego zadania.</p>');
      if(d.eligible){
        const admins=Object.entries(d.eligible);
        const familyNames=Object.keys(d.delegates||{}).map(id=>d.candidates?.[id]).filter(Boolean);
        body.insertAdjacentHTML("beforeend",`<form id="parents">
        <style>
        #parents #adminOptions{padding:0;margin:0;border:0;background:none}
        #adminOptions>summary{display:flex;align-items:center;gap:12px;cursor:pointer;list-style:none;min-height:46px;text-align:left}
        #adminOptions>summary::-webkit-details-marker{display:none}
        #adminOptions>summary::after{content:"";width:10px;height:10px;border:solid #89e6d4;border-width:0 2px 2px 0;transform:rotate(45deg);margin:0 8px 4px auto;transition:transform .2s}
        #adminOptions[open]>summary::after{transform:rotate(225deg)}
        #adminOptions>summary small{display:block;margin-top:4px;font-size:14px;font-weight:500;color:#b7cce4}
        #adminOptions>summary strong{color:#ffd18f;display:block;font-size:14px}
        #adminOptions>.top{margin-top:16px;border-top:1px solid #354864;padding-top:14px}
        #parents .policies{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:12px;margin:16px 0}
        #parents .policy{display:flex;align-items:flex-start;justify-content:flex-start;gap:12px;margin:0;padding:16px;border-radius:17px;background:#182337;border:2px solid #39455e;cursor:pointer;transition:.2s}
        #parents .policy.chosen{background:linear-gradient(125deg,#123c42,#172838);border-color:#61e4c7}
        #parents .policy input{appearance:auto;accent-color:#60f3d0;width:20px;height:20px;min-width:20px;margin:0;padding:0}
        #parents .policy small{display:block;color:#c5d3e9;line-height:1.5;margin-top:6px}
        #parents .effect{padding:14px;background:#101828;border-left:3px solid #83aaff;border-radius:10px;line-height:1.5;margin:12px 0}
        #parents [hidden]{display:none!important}#parents .accent{color:#83f4d7;font-size:14px}
</style>
        <details id="adminOptions"><summary><span><b>Opcje zaawansowane</b><small>Administratorzy HA · ${d.all_parents?"Dostęp automatyczny":"Wybieram sam"}</small><strong id="policyDirty" hidden>Niezapisany wybór</strong></span></summary>
        <div class="top"><h2>Administratorzy HA</h2><button type="button" id="policyHelp">▷ Jak to działa?</button></div>
        <span class="accent">✓ Zapisany tryb · ${d.all_parents?"Automatyczny":"Wybieram sam"}</span>
        <p>Kto poza Tobą ma dostać pełny panel Guardiana jako administrator HA?</p>
        <div class="policies">
        <label class="policy"><input type="radio" name="policy" value="manual" ${d.all_parents?"":"checked"}><span><b>Wybieram sam</b><small>Nowy administrator czeka na Twoją zgodę. Zaznaczasz go poniżej.</small></span></label>
        <label class="policy"><input type="radio" name="policy" value="auto" ${d.all_parents?"checked":""}><span><b>Wszyscy automatycznie</b><small>Każdy obecny i przyszły administrator HA dostaje dostęp bez Twojej dodatkowej zgody.</small></span></label>
        </div>
        <div id="selectedParents">${admins.map(([id,name])=>`<label>${escapeText(name)}<input type="checkbox" name="parent" value="${escapeText(id)}" ${d.parents.includes(id)?"checked":""}></label>`).join("")||"<small>Jesteś jedynym administratorem HA. Nowe konta administratorów pojawią się tutaj.</small>"}</div>
        <div class="effect" aria-live="polite"><b id="policyTitle"></b><div id="accessHint"></div></div>
        <div class="row"><span>${escapeText(this.home.user.name||"Ty")} · właściciel</span><b class="accent">Stały dostęp</b></div>
        ${familyNames.length?`<div class="row"><span>${escapeText(familyNames.join(", "))} · rodzice</span><b>Bez zmian</b></div>`:""}
        <details><summary>Co może administrator?</summary><p>Może zmieniać zasady gry, przyznawać czas, zatwierdzać zadania i usypiać PS5. Nadal potrzebuje hasła Guardiana i PIN-u do zmian. Tylko Ty zarządzasz dostępem. Konto dziecka jest wykluczone.</p></details>
        <div style="margin-top:14px"><button type="submit" class="primary" disabled>Zapisz wybór</button> <button type="button" id="undoPolicy" hidden>Cofnij</button> <output role="status"></output></div></details></form>`);
        const pf=this.find("#parents"),boxes=[...pf.querySelectorAll("[name=parent]")];
        const updateParents=()=>{
          const auto=pf.elements.namedItem("policy").value==="auto";
          for(const r of pf.querySelectorAll("[name=policy]"))r.parentElement.classList.toggle("chosen",r.checked);
          this.find("#selectedParents").hidden=auto;
          const changed=auto!==d.all_parents||(!auto&&boxes.some(b=>b.checked!==d.parents.includes(b.value)));
          const selected=boxes.filter(b=>auto||b.checked).map(b=>d.eligible[b.value]);
          this.find("#policyTitle").textContent=(changed?"Po zapisaniu":"Teraz")+" · "+(selected.length?selected.join(", "):"bez dodatkowych administratorów");
          this.find("#accessHint").textContent=auto?"Przykład: jutro dodasz administratora HA. Od razu będzie mógł odblokować Guardiana.":"Przykład: jutro dodasz administratora HA. Dostanie dostęp dopiero po zaznaczeniu jego konta i zapisaniu wyboru.";
          pf.querySelector("[type=submit]").disabled=!changed;
          this.find("#undoPolicy").hidden=!changed;this.find("#policyDirty").hidden=!changed;
          pf.querySelector("output").textContent=changed?"Niezapisany wybór":"";
        };
        this.find("#undoPolicy").onclick=()=>{pf.reset();updateParents()};
        pf.onchange=updateParents;updateParents();
        const roles={tasks:"Zatwierdzanie zadań",time:"Dodatkowe minuty",sleep:"Usypianie PS5",limits:"Zmiana limitów dziennych"};
        const people=d.candidates||{},grants=d.delegates||{};
        
        pf.insertAdjacentHTML("beforebegin",`<article id="family"><h2>Dostęp rodziców</h2><small>Osobne uprawnienia w Guardianie</small> <button id="familyHelp" type="button">▷ Jak dodać?</button>
        ${Object.entries(grants).map(([id,rr])=>`<article><b>${escapeText(people[id]||"Konto niedostępne")}</b><p class="accent">${d.family_login?.[id]&&!d.safety?.methods?.[id]?.[1]?"Tylko konto HA":"Logowanie Guardiana"}</p><p>${rr.map(r=>roles[r]).join(" · ")}</p>${people[id]?`<button data-edit="${id}">Zmień</button>`:""} <button class="warn" data-revoke="${id}">Odbierz dostęp</button></article>`).join("")}
        <p><button class="primary" id="invite">＋ Dodaj rodzica</button> <output id="savedRole"></output></p>
        <form id="grant" hidden style="display:none"><label>1 · Osoba lub konto HA<select required name="user"><option value="">Wybierz osobę</option>${Object.entries(people).map(([id,n])=>`<option value="${id}">${escapeText(n)}</option>`).join("")}</select></label>
        <article><label>2 · Logowanie rodzica<select name="loginMode"><option value="guardian">Wymagaj PIN-u lub hasła Guardiana</option><option value="ha">Tylko konto HA · bez dodatkowego hasła</option></select></label><p id="modeHint"></p></article>
        <h3>3 · Co może zrobić ta osoba?</h3>
        ${Object.entries(roles).map(([r,n])=>`<label style="padding:10px 0;border-bottom:1px solid #ffffff18">${n}<input type="checkbox" name="rights" value="${r}"></label>`).join("")}
        <p><small>Do rozpatrywania próśb o czas zaznacz „Zatwierdzanie zadań” i „Dodatkowe minuty”. Każdy rodzic widzi stan PS5 i pozostały czas.</small></p>
        <div id="grantReview" class="guideNote" aria-live="polite"></div><button class="primary">Zapisz dostęp rodzica</button> <button type="button" id="cancelRole">Anuluj</button><output role="status"></output></form>
        <details><summary>Jak rodzic otwiera panel?</summary><p>Na swoim koncie HA otwiera <a style="color:#8bf4de" href="/ps5-guardian-rodzic">panel rodzica</a>. Sposób logowania wybierasz dla każdej osoby przyciskiem „Zmień”. Konto dziecka jest wykluczone.</p></details></article>`);
        const g=this.find("#grant"),sel=g.elements.namedItem("user");
        const login=g.elements.namedItem("loginMode");
        const hint=()=>{g.querySelector("#modeHint").textContent=login.options[1].disabled?"Aktywne 2FA wymaga logowania Guardiana.":login.value==="ha"?"Każdy, kto korzysta z tego konta HA, może wykonać zaznaczone czynności bez PIN-u. Używaj na osobistym koncie.":"Po zalogowaniu do HA rodzic podaje też PIN lub hasło Guardiana."};
        login.onchange=hint;
        const load=()=>{login.options[1].disabled=!!d.safety?.methods?.[sel.value]?.[1];login.value=d.family_login?.[sel.value]&&!login.options[1].disabled?"ha":"guardian";hint();for(const c of g.querySelectorAll("input"))c.checked=(grants[sel.value]||[]).includes(c.value);g.querySelector("output").textContent=""};
        const review=()=>{
          const chosen=[...g.querySelectorAll("input:checked")].map(c=>roles[c.value])
          g.querySelector("#grantReview").textContent=!sel.value?(sel.options.length>1?"Wybierz konto rodzica.":"Brak dostępnych kont. W HA dodaj aktywnego użytkownika bez uprawnień administratora. Konto Juniora jest wykluczone."):
            !chosen.length?"Zaznacz co najmniej jedno uprawnienie.":people[sel.value]+" · "+(login.value==="ha"?"Tylko HA":"Logowanie Guardiana")+" · "+chosen.join(", ")
          g.querySelector("button.primary").disabled=!sel.value||!chosen.length
        }
        sel.onchange=()=>{load();review()}
        g.addEventListener("change",review);review()
        const personOptions=rows=>{
          const map=new Map(rows.filter(r=>r.user_id&&people[r.user_id]).map(r=>[r.user_id,r.name]));
          const previous=sel.value;
          sel.replaceChildren(new Option("Wybierz osobę",""));
          for(const matched of [true,false]){
            const group=document.createElement("optgroup");group.label=matched?"Osoby · People":"Pozostałe konta HA";
            for(const [id,n] of Object.entries(people)){
              if(map.has(id)!==matched)continue;
              const raw=map.get(id)||n,short=raw.replace(/^([a-zA-Z]+) phone$/i,(_,v)=>v[0].toUpperCase()+v.slice(1));
              group.append(new Option(matched&&short!==n?short+" · "+n:n,id))
            }
            if(group.children.length)sel.append(group)
          }
          sel.value=previous
        };
        personOptions(Object.values(this.home.states||{}).filter(e=>e.entity_id.startsWith("person.")).map(e=>({user_id:e.attributes.user_id,name:e.attributes.friendly_name})));
        this.home.callWS({type:"person/list"}).then(r=>{if(g.isConnected&&Array.isArray(r.storage))personOptions([...r.storage,...(r.config||[])])}).catch(()=>{});
        
        this.find("#family").onclick=e=>{
          const {edit,revoke}=e.target.dataset;
          if(revoke&&["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent)){this.find("#savedRole").textContent="Najpierw zapisz ustawienia.";return}
          if(revoke&&this.askConfirm("Odebrać dostęp · "+(people[revoke]||"Konto niedostępne")+"?"))this.sync("delegate",{user:revoke,rights:[]});
          if(e.target.id==="cancelRole"){g.hidden=true;g.style.display="none"}
          if(edit||e.target.id==="invite"){g.hidden=false;g.style.display="block";sel.value=edit||"";load();review();g.scrollIntoView({block:"center"});sel.focus({preventScroll:true})}
        };
      }
      const form=body.querySelector("#settings"), fields=form.elements;

      const update=()=>{
        const br=fields.breaks.checked;
        this.find("#breakTimes").hidden=!br;
        fields.play.disabled=fields.rest.disabled=!br;
        this.find("#breakHint").textContent=!br?"Wyłączone · bez obowiązkowych przerw":(fields.enforce.checked?"Aktywne":"Tylko obserwacja · PS5 nie zostanie uśpiona")+" · po "+fields.play.value+" min gry nastąpi "+fields.rest.value+" min przerwy.";
        const both=fields.mode.value==="shared";
        form.querySelectorAll(".dual").forEach(el=>el.hidden=both);
        form.querySelector(".days").classList.toggle("pair",!both);
        this.find("#first").textContent=both?"Razem":(d.profile_names?.[0]||"Profil 1");
        this.find("#modeHelp").textContent=both?"Oba profile korzystają z jednej puli. Przy 120 minutach, po godzinie na jednym profilu zostaje godzina na obu łącznie.":"Każdy profil ma własną pulę. Gdy zmienisz profil, Guardian liczy czas drugiego profilu.";
        this.find("#enforceHelp").textContent=fields.enforce.checked?"Po wyczerpaniu limitu lub blokadzie Guardian próbuje uśpić całą konsolę. Gdy PS5 nadal działa, może ponowić próbę i sprawdzić wynik.":"Tylko obserwacja. Guardian liczy czas i pokazuje wynik. Nie usypia konsoli ani nie restartuje dodatku.";
        if(!fields.child.value)fields.enabled.checked=false;
        this.find("#rewards").hidden=!fields.enabled.checked;
        if(!fields.enabled.checked) fields.cap.value=d.cap;
        const cap=Number(fields.cap.value),uid=fields.child.value;
        const recipient=uid?fields.child.selectedOptions[0].textContent:"Wybierz konto";
        const changed=uid!==(d.child||"");
        this.find("#juniorState").textContent=changed?"Do zapisania":uid?"Konto przypisane":"Brak konta";
        this.find("#jrPhone").textContent=uid?recipient:"Brak dostępu";
        this.find("#jrHub").textContent=uid?"Cast · "+recipient:"Brak dostępu";
        this.find("#jrCastMissing").hidden=!!uid;
        this.find("#jrAccount").textContent="Junior · "+recipient+" →";
        this.find("#jrWarning").hidden=!changed;
        this.find("#jrWarning").textContent=(d.child?"Zmiana konta resetuje zgłoszenia i wybór powiadomień. ":"")+(uid?"Zapisz ustawienia, aby przypisać konto.":"Zapisanie odłączy kartę i wyłączy zadania.");
        fields.enabled.disabled=!uid;
        form.querySelector("footer button").disabled=fields.enabled.checked&&(!uid||cap<Math.max(1,d.bonus)||cap>1440||!Number.isInteger(cap));
        for(const b of form.querySelectorAll("[data-min]")) b.classList.toggle("active",Number(b.dataset.min)===cap);
        const reward=Math.min(15,cap);
        this.find("#exampleReward").textContent="Przykład: "+recipient+" zgłasza posprzątanie przedpokoju. Po Twojej akceptacji dostaje "+reward+" min. Przy takim limicie można przyznać "+Math.floor(cap/Math.max(1,reward))+" takich nagród dziennie. "+(both?"Czas trafia do wspólnej puli.":"Czas trafia na pierwszy profil.");
        this.find("#bonusHelp").textContent="Dziś przyznano "+d.bonus+" min. Można jeszcze przyznać "+Math.max(0,cap-d.bonus)+" min. Niewykorzystane minuty wygasają o północy.";
        this.find("#recipient").textContent=both?"Nagrody zwiększają wspólną pulę obu profili.":"Nagrody trafiają tylko do pierwszego profilu.";
      };
      this.find("#presets").onclick=e=>{
        if(e.target.dataset.min){fields.cap.value=e.target.dataset.min;form.oninput()}
      };

      const routeUser=this.find("#routeUser")
      let lastRecipient=fields.child.value
      const togglePhone=()=>{
        if(routeUser){
          const name=f=>f.selectedOptions[0]?.textContent||"—"
          const uid=fields.child.value
          if(lastRecipient!==uid){
            if(!uid)fields.enabled.checked=false;
            fields.child_phone.value=""
            fields.junior_browser.checked=false
            fields.junior_voice.checked=false
            fields.junior_screen.value=""
            lastRecipient=uid
          }
          routeUser.textContent=uid?"Junior · "+name(fields.child)+" →":"Wybierz konto Junior →"
          this.find("#routeChange").hidden=uid===(d.child||"")
          this.find("#routeTarget").textContent=(uid?name(fields.child):"Wybierz konto")+" → "+(fields.child_phone.value?name(fields.child_phone):"bez telefonu")
          this.find("#routeChannels").textContent=!fields.enabled.checked?"Zadania wyłączone w ustawieniach nagród":!uid?"Brak odbiorcy":[fields.junior_browser.checked?"Ekran · "+name(fields.junior_screen):"Ekran wyłączony",fields.junior_voice.checked?"Głos · "+name(fields.junior_speaker):"Głos wyłączony"].join("   /   ")
          this.find("#routeParent").textContent="Prośby i zgłoszenia → "+name(fields.parent_phone)
        }

        if(fields.junior_style&&!d.junior_devices){
          for(const k of ["junior_style","junior_screen","junior_sound","junior_speaker"])fields[k].disabled=true
          this.find("#juniorDestination").textContent="Wybór urządzeń będzie dostępny po restarcie Home Assistant."
        }else if(fields.junior_style){
          const style=fields.junior_style.value
          this.find("#juniorExample").textContent=style==="private"?"Masz nowe zadanie. Otwórz Junior, żeby zobaczyć szczegóły.":style==="short"?"Wynieś śmieci · +15 min po zatwierdzeniu.":"🎯 Misja: Wynieś śmieci. Do zdobycia +15 min! Po wykonaniu kliknij „Wykonałem”."
          this.find("#juniorDestination").textContent=fields.child_phone.value?"Odbiorca · "+fields.child_phone.selectedOptions[0].textContent+" · "+(fields.junior_sound.value==="quiet"?"cicho":"standardowo"):"Telefon wyłączony. Wybierz urządzenie, aby wysyłać powiadomienia."
          this.find("#juniorSpoken").textContent=fields.junior_voice.checked?"„Masz nowe zadanie w Guardianie."+(style==="mission"?" Sprawdź kartę i zdobądź dodatkowy czas gry.":"")+"”":"Głos wyłączony"
        }
        if(fields.phone_decisions)fields.phone_decisions.disabled=!fields.parent_phone.value};
      const tour=document.createElement("div");
      tour.innerHTML=`<style>.focus83{outline:2px solid #65e3cf;outline-offset:4px;border-radius:14px;scroll-margin:14vh}.tip83{padding:15px;background:linear-gradient(125deg,#153b48,#222848);color:#fff;border-radius:16px;margin:8px 0 15px;box-shadow:0 5px 22px #0003}.tip83 b{color:#91ffec}.tip83 div{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.tip83 button{min-height:42px}@media(prefers-reduced-motion:no-preference){.tip83{animation:guide83 .32s ease-out}@keyframes guide83{from{opacity:0;transform:translateY(-7px)}}}</style><button type="button" class="primary">▷ Pokaż, jak to działa</button>`;
      if(d.eligible){
        const add=document.createElement("button");add.type="button";add.textContent="＋ Dodaj rodzica";add.style.margin="6px";
        add.onclick=()=>this.find("#invite").click();tour.append(add);
      }
      body.prepend(tour);
      const areas=[
        ["play","Czas gry","Limity i przerwy",[...form.querySelectorAll(":scope > .group")].slice(0,2)],
        ["junior","Junior","Konto i Google Hub",[this.find("#juniorAccess")]],
        ["tasks","Zadania","Nagrody i prośby",[this.find("#add")||this.find("#setupTasks"),fields.enabled.closest(".group")]],
        ["notify","Powiadomienia","Telefon, ekran i głos",[fields.parent_phone?.closest(".group")]],
        ["family","Rodzina","Dostęp i role",[this.find("#family"),this.find("#parents")]]
      ].filter(a=>a[3].some(Boolean));
      const menu=document.createElement("div");menu.id="guideMenu";menu.setAttribute("role","group");menu.setAttribute("aria-label","Kategorie ustawień");
      menu.innerHTML=areas.map(([id,n,sub])=>`<button type="button" data-area="${id}">${n}<small>${sub}</small></button>`).join("");
      tour.after(menu);
      const showArea=id=>{
        
        this.group=areas.some(a=>a[0]===id)?id:"play";
        for(const [key,,,nodes] of areas){
          const on=key===this.group;
          menu.querySelector('[data-area="'+key+'"]').setAttribute("aria-pressed",String(on));
          for(const n of nodes)if(n){n.hidden=!on;n.classList.toggle("reveal",on)}
        }
        form.hidden=this.group==="family"&&!["Niezapisane zmiany","Unsaved changes"].includes(this.find("#settings output")?.textContent);
        form.querySelector("footer").hidden=this.group==="family"&&form.hidden;
      };
      menu.onclick=e=>{const a=e.target.closest("button");if(a){
        showArea(a.dataset.area)
      }};
      form.addEventListener("invalid",e=>{const dest=areas.find(a=>a[3].some(n=>n?.contains(e.target)));if(dest){showArea(dest[0]);e.target.closest("details")?.setAttribute("open","")}},true);
      if(this.find("#invite"))this.find("#invite").addEventListener("click",()=>showArea("family"));
      for(const [button,area] of [["jrTasks","tasks"],["jrNotify","notify"],["jrAccount","junior"]]){
        this.find("#"+button).onclick=()=>{showArea(area);menu.scrollIntoView({block:"nearest"})};
      }
      if(routeUser)routeUser.onclick=()=>{showArea("junior");menu.scrollIntoView({block:"nearest"})};
      this.find("#jrNotify").hidden=!routeUser;
      showArea(this.group);

      const tips=[
      [fields.mode.closest("label"),"Limit","Wspólny dzieli czas między oba profile. Osobny daje każdemu własną pulę."],
      [form.querySelector("details"),"Plan tygodnia","Rozwiń plan i ustaw minuty dla każdego dnia. Zero oznacza brak czasu podstawowego."],
      [fields.breaks.closest(".breakBox"),"Przerwy","Włącz i wpisz np. 60 i 10. Po godzinie gry dziecko zobaczy prośbę o uśpienie PS5. Odliczanie ruszy w spoczynku."],
      [fields.enforce.closest("label"),"Usypianie","Włącz, jeśli Guardian ma sam usypiać PS5. Wyłącz, aby tylko obserwować."],
      [this.find("#juniorAccess"),"Junior","Wybierz login dziecka. Google Hub korzysta z niego przez wspólne konto Cast. Zapisz ustawienia."],
      [this.find(".jrGuide"),"Karty Junior","Na pulpicie dziecka wybierz edycję i dodaj kartę. Wyszukaj PS5 Junior, wybierz jeden z trzech wyglądów i zapisz."],
      [fields.enabled.closest(".group"),"Nagrody","Włącz zadania i wybierz dzienny limit nagród. Zapisz ustawienia, potem wyślij zadanie. Minuty przyznaje rodzic."],
      [fields.parent_phone?.closest(".group"),"Telefon","Wybierz odbiorcę. Włącz decyzje z telefonu, aby zatwierdzać zadania bez otwierania panelu."],
      [this.find("#family"),"Dodaj rodzica","Zobacz, jak przyznać dostęp tylko do zadań. Pokaz nie zmienia uprawnień."],
      [this.find("#family"),"Logowanie rodziny","Zmień → Logowanie rodzica. Tylko konto HA oznacza, że na każdym urządzeniu z tą sesją dana osoba użyje wybranych uprawnień bez PIN-u. Przy aktywnym 2FA pozostaw logowanie Guardiana."],
      [this.find("#adminOptions"),"Dostęp","Wybierz „Wybieram sam” albo „Wszyscy automatycznie”. Sprawdź podgląd i zapisz wybór. Osobne uprawnienia rodziców pozostaną bez zmian."]].filter(x=>x[0]);
      let active;
      const guide=i=>{
        if(!tips[i])return;
        const [el,title,msg]=tips[i],dlg=document.createElement("dialog");
        const demo={
         Limit:["Czas gry","Wspólny limit","Osobny limit"],
         "Plan tygodnia":["Plan tygodnia","Poniedziałek · 60 min","Wtorek · 90 min"],
         Przerwy:["Obowiązkowe przerwy","Gra · 60 min","Odpoczynek · 10 min"],
         Usypianie:["Po limicie","Usypiaj PS5","Tryb obserwacji"],
         "Karty Junior":["Edytuj pulpit","＋ Dodaj kartę","Szukaj · PS5 Junior"],
         Junior:["Junior","Wybierz konto HA","Zapisz ustawienia"],
         Nagrody:["Zadania","Włącz zadania","Nagroda · 15 min"],
         Telefon:["Powiadomienia","Telefon rodzica","Decyzje z telefonu"],
         "Dodaj rodzica":["＋ Dodaj rodzica","Osoby · wybierz konto","✓ Zatwierdzanie zadań"],
         "Logowanie rodziny":["Dostęp rodziców","Zmień → Logowanie rodzica","Zapisz dostęp rodzica"],
         Dostęp:["Administratorzy HA","Wybieram sam","Zapisz wybór"]
        }[title];
        dlg.className="walk";dlg.setAttribute("aria-label",title);
        dlg.innerHTML=`<style>
        dialog.walk{box-sizing:border-box;width:min(430px,94vw);max-height:90dvh;overflow:auto;margin:auto;padding:21px;border:1px solid #91c8ff55;border-radius:24px;background:linear-gradient(140deg,#324568,#172039 85%);color:white;box-shadow:0 24px 70px #02041299}
        .walk::backdrop{background:#040a1cb0;backdrop-filter:blur(3px)}
        .walk header,.walk footer{position:static;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;background:none;padding:0;margin:0;min-height:0}
        .walk header{font-size:12px;letter-spacing:1px;color:#98eee6}.walk p{font-size:15px;color:#e3ebff;line-height:1.5}.walk h2{font-size:22px;margin:14px 0 0}.walk button{font-size:14px;padding:9px 12px}
        .demo84{background:#0b152b;border-radius:16px;padding:15px 12%;margin:12px 0;position:relative;pointer-events:none}
        .demo84 div{background:#243756;border:1px solid #58749b;border-radius:10px;padding:8px 12px;font-size:13px;margin:4px;color:white;animation:choice84 4.5s infinite}
        .demo84 div:nth-child(2){animation-delay:1.5s}.demo84 div:nth-child(3){animation-delay:3s}
        .demo84 i{position:absolute;left:73%;top:18%;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 0 0 6px #61fff655,0 0 20px #93fffd;animation:touch84 4.5s infinite}
        @keyframes choice84{0%,27%,100%{background:#243756}8%,21%{background:#14635f;border-color:#76ffe7}}
        @keyframes touch84{0%,22%,100%{top:18%;left:73%}33%,55%{top:47%;left:67%}66%,88%{top:75%;left:72%}12%,45%,78%{transform:scale(.65)}20%,52%,86%{transform:scale(1)}}
        @media(prefers-reduced-motion:reduce){.demo84 *{animation:none!important}}
        </style><header>◈ GUARDIAN · ${i+1} / ${tips.length}<button aria-label="Zamknij" type="button">✕</button></header>
        <div class="demo84" aria-hidden="true">${demo.map(t=>"<div>"+t+"</div>").join("")}<i></i></div>
        <h2>${title}</h2><p>${msg}</p><footer><button type="button" ${i?"":"disabled"}>Wstecz</button><button type="button" class="primary">${title==="Dodaj rodzica"?"Dodaj rodzica":"Pokaż gdzie"}</button><button type="button">${i===tips.length-1?"Gotowe":"Dalej →"}</button></footer>`;
        body.append(dlg);dlg.onclose=()=>dlg.remove();
        dlg.querySelectorAll("button").forEach((btn,j)=>btn.onclick=e=>{
          e.stopPropagation();dlg.close();dlg.remove();
          if(j===1||j===3)guide(i+(j===1?-1:1));
          if(j===2){
            const area=areas.find(a=>a[3].some(n=>n?.contains(el)));
            if(area)showArea(area[0]);
            active?.classList.remove("focus83");active=el;el.classList.add("focus83");
            if(title==="Dodaj rodzica")this.find("#invite").click();
            else {if(el.tagName==="DETAILS")el.open=true;el.scrollIntoView({block:"center",behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}
            setTimeout(()=>el.classList.remove("focus83"),4500)
          }
        });
        if(title==="Dodaj rodzica"){
          const box=dlg.querySelector(".demo84")
          box.className="roleMovie"
          dlg.querySelector("footer .primary").textContent="Otwórz formularz"
          dlg.querySelector("h2").before(dlg.querySelector("header"))
          dlg.querySelector("p").after(box)
          box.innerHTML=`<style>
            .roleMovie{background:#0b1428;border-radius:17px;padding:15px;margin:14px 0;color:#edf4ff}
            .roleMovie .rail{display:flex;gap:5px;margin:12px 0}
            .roleMovie .rail i{height:4px;flex:1;border-radius:4px;background:#344560}
            .roleMovie .rail i.lit{background:#58edc7}
            .roleMovie .phase{color:#80f5da;font-size:12px;letter-spacing:1px}
            .roleMovie .frame{display:grid;gap:6px;margin-top:10px}
            .roleMovie .frame div{padding:10px;background:#192841;border:1px solid #314561;border-radius:11px;font-size:14px;overflow-wrap:anywhere}
            .roleMovie .frame .picked{color:#a5ffe6;background:#103d3c;border-color:#54ddb7;position:relative}
            .roleMovie .explain{display:block;color:#cfdef8;line-height:1.45;font-size:14px;margin:12px 0}
            .roleMovie .actions{display:flex;justify-content:space-between;flex-wrap:wrap;gap:5px}
            .roleMovie .actions button{margin:0;min-height:44px}
            @media(prefers-reduced-motion:no-preference){.roleMovie .picked:after{content:"";position:absolute;right:8px;top:50%;width:10px;height:10px;border-radius:50%;background:#abfff2;animation:touchRole 1.8s ease-out both}
            @keyframes touchRole{0%{transform:translate(-16px,10px)}45%{box-shadow:0 0 0 0 #6affde}100%{box-shadow:0 0 0 15px transparent;opacity:0}}}
          </style><div class="phase"></div><div class="rail"></div><section aria-live="polite"><strong></strong><div class="frame"></div><span class="explain"></span></section><div class="actions"><button type="button" aria-label="Poprzednia scena">←</button><button type="button"></button><button type="button" aria-label="Następna scena">→</button></div>`
          const scenes=[
            ["Wybierz osobę",["Osoby · People","✓ Alex · konto HA"],1,"Wybierz osobiste konto rodzica. Na liście są też konta bez przypisanej osoby."],
            ["Wybierz sposób logowania",["✓ PIN lub hasło Guardiana","Tylko konto HA"],0,"W przykładzie Alex podaje dodatkowo PIN lub hasło. Druga opcja działa na wszystkich urządzeniach tego konta, jeśli pozwala na nią 2FA."],
            ["Nadaj tylko potrzebne prawa",["☑ Zatwierdzanie zadań","☐ Dodatkowe minuty","☐ Usypianie PS5","☐ Zmiana limitów dziennych"],0,"Alex może oceniać zadania. Do próśb o dodatkowy czas potrzebne są obie pierwsze opcje."],
            ["Sprawdź i zapisz",["Alex · Zatwierdzanie zadań","Zapisz dostęp rodzica"],1,"Sprawdź podsumowanie i potwierdź zapis własnym PIN-em lub hasłem. Przy aktywnym 2FA podaj też kod w prawdziwym formularzu."],
            ["Jak rodzic wejdzie do panelu?",["✓ Alex · Zatwierdzanie zadań","Zmień   ·   Odbierz dostęp"],0,"Po zapisie rodzic otwiera /ps5-guardian-rodzic na swoim koncie HA. Tutaj możesz później zmienić albo odebrać dostęp."]]
          const [prev,pause,next]=box.querySelectorAll("button")
          let index=0,timer,playing=!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
          const paint=()=>{
            clearTimeout(timer)
            if(!dlg.parentNode)return
            const [heading,rows,selected,description]=scenes[index]
            box.querySelector(".phase").textContent="POKAZ · "+(index+1)+" / "+scenes.length
            box.querySelector(".rail").innerHTML=scenes.map((_,k)=>k<=index?'<i class="lit"></i>':'<i></i>').join("")
            box.querySelector("strong").textContent=heading
            box.querySelector(".frame").innerHTML=rows.map((row,k)=>'<div class="'+(k===selected?"picked":"")+'">'+row+'</div>').join("")
            box.querySelector(".explain").textContent=description
            prev.disabled=index===0;next.disabled=index===scenes.length-1
            if(next.disabled)playing=false
            pause.textContent=next.disabled?"Powtórz pokaz":playing?"Pauza":"Odtwórz"
            if(playing)timer=setTimeout(()=>{index++;paint()},6000)
          }
          prev.onclick=()=>{playing=false;index--;paint()}
          next.onclick=()=>{playing=false;index++;paint()}
          pause.onclick=()=>{if(next.disabled)index=0;playing=!playing;paint()}
          dlg.addEventListener("close",()=>clearTimeout(timer))
          paint()
        }
        dlg.showModal()
      };
      tour.querySelector("button").onclick=()=>guide(0);
      this.find("#jrDemo").onclick=()=>guide(tips.findIndex(t=>t[1]==="Karty Junior"));
      if(this.find("#policyHelp"))this.find("#policyHelp").onclick=()=>guide(tips.findIndex(t=>t[1]==="Dostęp"));
      if(this.find("#familyHelp"))this.find("#familyHelp").onclick=()=>guide(tips.findIndex(t=>t[1]==="Dodaj rodzica"));
      togglePhone();
      form.oninput=()=>{togglePhone();update();this.find("#settings output").textContent="Niezapisane zmiany"};
      update();

    }
  }
}
if (!customElements.get("ps5-guardian-panel")) customElements.define("ps5-guardian-panel",GuardianPanel);



