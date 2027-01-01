import { guardianLanguage } from "./language.js?v=097"
class GuardianTimeCard extends HTMLElement {
  constructor(){
    super()
    const root=this.attachShadow({mode:"open"})
    root.innerHTML=`<style>
    :host{display:block;container-type:inline-size}
    *{box-sizing:border-box}ha-card{display:block;position:relative;isolation:isolate;overflow:hidden;border-radius:24px;color:#f7fcff;background:linear-gradient(155deg,#102c53,#141632 56%,#0d1329);border:1px solid #7a9ae34a;font:15px/1.4 system-ui;padding:18px;box-shadow:0 9px 28px #02092830}
    .sky{position:absolute;inset:0 0 auto;height:210px;overflow:hidden;z-index:-1;background:radial-gradient(ellipse at 90% 15%,#7542c981,transparent 57%);mask-image:linear-gradient(black 72%,transparent)}
    .sky:before,.sky:after{content:"";position:absolute;inset:-50px;background:radial-gradient(1.2px 1.2px at 20% 40%,#fff,transparent),radial-gradient(1px 1px at 67% 25%,#bdeeff,transparent);background-size:73px 67px,43px 51px;animation:stars 18s linear infinite}
    .sky:after{animation:blink 3s infinite alternate;transform:translateX(20px)}
    .sky svg{position:absolute;right:0;top:-4px;width:155px;height:100px}
    .ship{animation:fly 3.8s ease-in-out infinite}.flame{animation:blink .32s infinite alternate}
    header,.line,footer,.meters{display:flex;align-items:center;gap:10px}
    header{height:44px;letter-spacing:.06em;font-weight:800;font-size:18px}
    header ha-icon{color:#69ebff;--mdc-icon-size:31px}
    .meters{margin:26px 0 12px;align-items:flex-end}
    .meters>div{flex:1;min-width:0}.meters>div+div{padding-left:14px;border-left:1px solid #fff3}
    small{color:#ccdaf9;font-size:14px}
    strong{display:block;font-size:29px;font-size:clamp(22px,7.2cqw,38px);font-weight:750;letter-spacing:-.055em;font-variant-numeric:tabular-nums;white-space:nowrap}
    .left{color:#6ef5df}.empty .left{color:#ffc785}
    .track{background:#ffffff20;border-radius:30px;height:9px;overflow:hidden;margin-bottom:16px}
    .track i{display:block;height:100%;border-radius:30px;background:linear-gradient(90deg,#8d84ff,#41d7f6,#70f2cd,#8d84ff);background-size:200% 100%;animation:flow 4s linear infinite;transition:width .8s}
    .line{padding:14px;margin:10px 0;background:linear-gradient(118deg,#353073,#1d2950);border:1px solid #908dff66;border-radius:17px;flex-wrap:wrap;animation:enter .42s ease-out}
    .line span{flex:1;min-width:125px;overflow-wrap:anywhere}.line b{display:block;color:#ffe09c;font-size:14px;margin-bottom:4px}
    .line ha-icon{color:#ffda79;animation:star 3s ease infinite;--mdc-icon-size:27px}
    button{border:0;font:650 14px system-ui;cursor:pointer;border-radius:14px;min-height:45px;padding:9px 12px;color:#0d2240;background:#76f0d9;transition:transform .18s}
    button:active{transform:scale(.94)}footer button{flex:1;color:#f5f8ff;border:1px solid #7da0e589;background:#283860;padding:8px}
    output:not(:empty){display:block;margin-top:10px;color:#ffdda3}p{margin:12px 0 7px}
    @keyframes stars{to{transform:translate(-73px,0)}}@keyframes blink{from{opacity:.35}to{opacity:1}}
    @keyframes fly{0%,100%{transform:translate(0,2px)}50%{transform:translate(5px,-4px)}}
    @keyframes flow{to{background-position:-200% 0}}@keyframes enter{from{opacity:0;transform:translateY(6px)}}
    @keyframes star{0%,60%,100%{transform:rotate(0)}70%{transform:rotate(-14deg)}80%{transform:rotate(12deg)}}
    .mission{display:grid;gap:6px}.mission button{width:100%;font-size:16px;min-height:52px;color:#042f35;background:linear-gradient(110deg,#7feac7,#a2ebff,#75efc0);background-size:200% 100%;animation:flow 6s linear infinite;box-shadow:0 4px 18px #54f5da24}
    .waiting{background:linear-gradient(120deg,#183866,#19424c)}
    .waiting ha-icon{animation:spin 3s ease-in-out infinite;color:#89ebff}
    .waiting i{display:inline-block;width:6px;height:6px;margin:0 2px;background:#70e5fe;border-radius:50%;animation:hop 1.2s infinite}
    .waiting i:nth-child(2){animation-delay:.15s}.waiting i:nth-child(3){animation-delay:.3s}
    #reward:not(:empty){position:relative;overflow:hidden;background:linear-gradient(116deg,#126058,#194574);border-radius:16px;padding:14px;margin:10px 0;animation:enter .35s ease-out;text-align:center}
    #reward.again:not(:empty){background:#513854}#reward b{display:block;font-size:25px;color:#ffe593;animation:pop .7s ease-out}
    #reward button{min-height:38px;padding:5px 18px;margin-top:9px}
    #reward i{position:absolute;top:-10px;width:6px;height:10px;animation:confetti 1.9s ease-in both;pointer-events:none}
    @keyframes confetti{to{transform:translate(var(--dx),220px) rotate(620deg);opacity:.2}}
    @keyframes pop{0%{transform:scale(.6)}60%{transform:scale(1.15)}}
    @keyframes spin{50%{transform:rotate(180deg)}100%{transform:rotate(360deg)}}
    @keyframes hop{40%{transform:translateY(-5px)}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
    #pause:not([hidden]){margin:16px 0;display:flex;align-items:center;gap:15px;border:1px solid #9cf6ff42;border-radius:20px;padding:15px;background:radial-gradient(ellipse at 0% 100%,#203f72,transparent 85%),#131e40;color:#92ecff}
    #pause[data-mode=rest]{background:radial-gradient(ellipse at 5% 85%,#6347a8,#221d50);color:#e3d2ff}
    #pause[data-mode=wait],#pause[data-mode=soon]{background:linear-gradient(125deg,#56324e,#392549);color:#ffd593}
    #pause[data-mode=ready]{background:linear-gradient(110deg,#145954,#143348);color:#9dffe3}
    #pause .orbit{position:relative;display:grid;place-items:center;flex:0 0 65px;aspect-ratio:1;border-radius:50%;background:conic-gradient(currentColor var(--progress),#ffffff24 0)}
    #pause .orbit:before{content:"";position:absolute;inset:5px;border-radius:50%;background:#161e40}
    #pause ha-icon{position:relative;--mdc-icon-size:30px;animation:floatRest 3s ease-in-out infinite}
    #pause b{display:block;color:white;font-size:clamp(24px,7cqw,34px);font-variant-numeric:tabular-nums;line-height:1.2}
    #pause small{display:block;color:#edefff;font:500 13px/1.4 system-ui;letter-spacing:normal;text-transform:none;margin-top:4px}
    #pause span{font:700 14px system-ui}
    @keyframes floatRest{50%{transform:translateY(-3px) rotate(-9deg)}}
    @media(prefers-reduced-motion:reduce){#pause ha-icon{animation:none}}
    ha-card{--tone:#74f3dc;--accent:#85cfff;background:radial-gradient(ellipse at 95% 0,#39367c 0,transparent 44%),linear-gradient(155deg,#132a50,#101629 60%,#101928);padding:clamp(12px,4cqw,22px);border:1px solid #839dfa55}
    .sky{height:230px;pointer-events:none}.sky svg{top:50px;width:36%;height:auto;right:1%}
    header{height:34px;gap:7px;font-size:15px}header ha-icon{--mdc-icon-size:26px;color:var(--tone)}
    .badge{margin-left:auto;display:flex;align-items:center;gap:7px;font-size:12px;font-weight:650;letter-spacing:0;border-radius:20px;background:#0b112bba;color:var(--tone);padding:6px 10px}
    .badge:before{content:"";width:7px;height:7px;background:currentColor;box-shadow:0 0 10px currentColor;border-radius:50%}
    ha-card[data-state=playing] .badge:before{animation:breath 1.7s ease-in-out infinite}
    ha-card[data-state=blocked],ha-card[data-state=low]{--tone:#ffc683}
    ha-card[data-state=offline]{--tone:#ccd2e6}
    ha-card[data-state=rest]{--tone:#d6b7ff}
    .meters{margin:18px 0 9px;display:grid;gap:4px}
    .meters>div+div{order:-1;border:0;padding:0}
    .meters>div:first-child{display:flex;gap:8px;align-items:center}
    .meters>div:first-child strong{font-size:15px;letter-spacing:0;color:white}
    .meters .left{font-size:clamp(32px,11.5cqw,56px);color:var(--tone);font-weight:800;line-height:1.12;text-shadow:0 4px 23px #42e5ff1f}
    .meters small{font-size:14px;letter-spacing:0;text-transform:none}
    .track{margin:14px 0 8px;height:8px;background:#ffffff1a}.track i{background:linear-gradient(90deg,#898aff,var(--tone));animation:none;position:relative}
    [data-state=playing] .track i:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#ffffff66,transparent);animation:glide 3s infinite}
    .meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;color:#c8daf8}
    #title{overflow-wrap:anywhere}#percent{white-space:nowrap;color:var(--tone);font-variant-numeric:tabular-nums}
    .line{background:linear-gradient(110deg,#292954,#1b2340);padding:14px;gap:10px}
    .line span{font-weight:700;font-size:17px}.line span b{font-size:13px;letter-spacing:.01em}
    .line.waiting{background:linear-gradient(110deg,#163d52,#192945);border-color:#65e2e94d}
    .line.waiting b{color:#8cf3ff}
    .mission button{background:linear-gradient(105deg,#73f1d3,#8ad9ff);min-height:48px;font-size:15px;width:100%}
    .mission small{display:block;text-align:center;font-size:12px;margin-top:6px}
    main h3{font:750 15px system-ui;margin:16px 0 9px;color:#ecf1ff}
    main p{font-size:14px;color:#dae6ff}footer{gap:8px;flex-wrap:wrap}
    footer button{background:#27365c;border:1px solid #7289cb88;min-width:70px;min-height:48px;font-size:16px}
    button:focus-visible,summary:focus-visible{outline:3px solid #fff;outline-offset:2px}
    #explain{margin-top:12px;color:#c6d4f6;font-size:13px}
    #explain summary{cursor:pointer;min-height:36px;line-height:36px}
    #explain p{margin:4px 0 10px}
    #reward:not(:empty){border:1px solid #6bf8bf73;padding:18px}
    #reward button{min-height:44px}
    @keyframes breath{50%{opacity:.55;transform:scale(.8)}}
    @keyframes glide{from{transform:translateX(-100%)}to{transform:translateX(115%)}}
    @container(max-width:330px){.sky svg{width:30%;top:63px}.badge{font-size:11px;padding:6px}.brandWord{display:none}#pause .orbit{flex-basis:46px}.line{padding:11px}#pause:not([hidden]){padding:12px;gap:10px}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
    ha-card.denied .track,ha-card.denied .meters,ha-card.denied .meta{display:none!important}ha-card.denied output{display:block;color:#ffe2a5;line-height:1.5;padding:12px}ha-card.hub{padding:11px 14px;border-radius:18px;font-size:14px}
.hub header{height:28px;font-size:15px}.hub .sky svg{display:none}
.hub .meters{display:flex;align-items:center;justify-content:space-between;margin:6px 0;gap:8px}.hub .meters>div:first-child{display:block;order:2;text-align:right}.hub .meters .left{font-size:28px}.hub .meters small{font-size:12px}.hub .track{margin:4px 0;height:5px}
.hub #title{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.hub #pause:not([hidden]){padding:5px 10px;margin:6px 0;gap:8px;border-radius:12px}
.hub #pause .orbit{flex:0 0 30px}.hub #pause .orbit ha-icon{--mdc-icon-size:17px}.hub #pause>div:last-child{display:flex;flex:1;align-items:center;justify-content:space-between;flex-wrap:wrap}
.hub #pause b{font-size:18px;margin:0}.hub #pause span{font-size:13px}.hub #pause small{display:none}
.hub #pause:is([data-mode=wait],[data-mode=ready],[data-mode=unknown]) small{display:block;width:100%;font-size:12px}
.hub main{margin:0;display:block}.hubNav,.brief,.hub footer{display:flex;align-items:center;gap:6px;margin:0}.hub button{min-height:42px;padding:6px 9px;font-size:14px;border-radius:12px;white-space:nowrap}
.hubNav button{background:#263559;color:#dae7ff;flex:1;border:1px solid #455981}.hubNav button[aria-pressed=true]{background:#374e88;color:white;border-color:#89afff}
.hubBody{min-height:64px;display:grid;align-items:center;padding-top:5px}.brief{justify-content:space-between}.brief span{overflow-wrap:anywhere;font-size:15px;font-weight:700;max-height:74px;overflow:auto}.brief b{color:#8ff3de;font-size:12px;display:block}.brief button{flex-shrink:0}
@media(prefers-reduced-motion:no-preference){.hubBody{animation:hubEnter .28s ease-out}@keyframes hubEnter{from{opacity:.45;transform:translateY(4px)}}}
ha-card.hub{display:flex;flex-direction:column}.hub main{order:-2}.hub header{order:-3}.hub output{order:-1}.hub .hubBody{min-height:58px}.hub.priority .hubBody{background:linear-gradient(112deg,#462e74,#154455);border:1px solid #ad96ff;border-radius:14px;padding:7px 9px;margin-top:5px}.hub.priority .brief b{color:#ffdf8c}.hub .hubNav{margin-top:5px}.hub .brief button{background:linear-gradient(135deg,#92ffd7,#6ae2ff);color:#06253c}
@media(prefers-reduced-motion:no-preference){.hub.priority .brief button{animation:notifyHub 2.4s ease-in-out infinite}@keyframes notifyHub{50%{box-shadow:0 0 13px #85ffdb77}}}
ha-card[data-layout=orbit],ha-card[data-layout=pulse]{
  --accent:#52f6ce;--halo:#124f54;--base:#061b28;
  background:radial-gradient(ellipse at 90% 0,var(--halo),transparent 75%),var(--base)}
ha-card[data-layout=pulse]{--accent:#ffc074;--halo:#742255;--base:#24142f}
ha-card[data-layout] .meters strong{font-variant-numeric:tabular-nums}
ha-card:not([data-layout=space]) .sky{display:none}
ha-card[data-layout] .track i{background:linear-gradient(90deg,#817bfa,var(--accent,#63eeff))}
ha-card[data-layout=orbit] .meters{display:flex;align-items:center;justify-content:space-evenly;gap:12px}
ha-card[data-layout=orbit] .meters>div:first-child{display:grid;order:2;text-align:left}
ha-card[data-layout=orbit] .meters>div:last-child{display:flex;flex-direction:column;justify-content:center;align-items:center;position:relative;isolation:isolate;flex:none;width:clamp(112px,41cqw,175px);aspect-ratio:1;border-radius:50%;background:conic-gradient(var(--accent) var(--remaining,0%),#ffffff1c 0);box-shadow:0 0 28px #23ebba1a}
ha-card[data-layout=orbit] .meters>div:last-child:before{content:"";position:absolute;inset:7px;border-radius:50%;background:var(--base);z-index:-1}
ha-card[data-layout=orbit] .meters .left{font-size:clamp(17px,6cqw,30px);color:var(--accent);letter-spacing:-.5px}
ha-card[data-layout=orbit] .meters small{font-size:11px;letter-spacing:0}
ha-card[data-layout=orbit] .meters>div:first-child strong{font-size:clamp(15px,5cqw,23px)}
ha-card[data-layout=orbit].hub .meters>div:last-child{width:112px}
ha-card[data-layout=orbit].hub .left{font-size:18px}
ha-card[data-layout=pulse] .meters{display:flex;flex-direction:column-reverse;align-items:stretch;gap:5px}
ha-card[data-layout=pulse] .meters>div:first-child{display:flex;align-items:center;justify-content:space-between;order:0}
ha-card[data-layout=pulse] .meters>div:first-child strong{font-size:16px}
ha-card[data-layout=pulse] .meters>div:last-child{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;text-align:left}
ha-card[data-layout=pulse] .meters .left{font-size:clamp(27px,10cqw,48px);color:var(--accent)}
ha-card[data-layout=pulse] .track{height:10px;mask:repeating-linear-gradient(90deg,#000 0 4%,transparent 4% 5%)}
ha-card[data-layout=pulse].hub .meters .left{font-size:28px}
ha-card[data-layout][data-theme=city]{--accent:#ffbaf0;--halo:#83235f;--base:#20173a}
ha-card[data-layout][data-theme=field]{--accent:#aeef81;--halo:#266442;--base:#071d27}
ha-card[data-layout][data-theme=arena]{--accent:#ffcb87;--halo:#74322d;--base:#221724}
ha-card[data-layout][data-theme=blocks]{--accent:#9cdeff;--halo:#294a94;--base:#111838}
ha-card[data-theme]:not([data-theme=""]){background:radial-gradient(ellipse at 85% 0,var(--halo),transparent 80%),var(--base)}
ha-card button[data-id]:enabled{background:#6be6bd;color:#082b22;border:1px solid #a1ffdf}
ha-card button[data-min]:enabled{background:#164477;color:#dbeeff;border:1px solid #589bdd}
ha-card button:disabled{opacity:.6}
#pause .breakClock{display:grid;place-items:center;flex:none;gap:4px}
#pause .breakClock .orbit{width:100px;flex:none}
#pause .breakClock b{position:relative;font-size:19px;letter-spacing:0}
#pause .breakClock span{font-size:13px;text-align:center}
#pause .breakClock+small{flex:1;min-width:0}
.hub #pause:has(.breakClock){justify-content:center}
.hub #pause .breakClock .orbit{width:80px}
.hub #pause .breakClock b{font-size:15px}
</style><ha-card>
    <div class="sky" aria-hidden="true"><svg viewBox="0 0 170 110">
    <defs><radialGradient id="planet" cx=".3" cy=".2" r=".8"><stop stop-color="#ffd3ff"/><stop offset=".38" stop-color="#bb78fc"/><stop offset="1" stop-color="#391989"/></radialGradient>
    <linearGradient id="metal" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#ceeafa"/><stop offset="1" stop-color="#5685be"/></linearGradient></defs>
    <g transform="rotate(-24 115 44)"><ellipse cx="115" cy="44" rx="55" ry="10" fill="none" stroke="#eeb3ff" stroke-width="3"/>
    <circle cx="115" cy="44" r="31" fill="url(#planet)"/><path d="M60 44a55 10 0 0 0 110 0" fill="none" stroke="#ffe0fc" stroke-width="3"/></g>
    <g class="ship"><g transform="translate(52 48) rotate(-38)">
    <path class="flame" d="M0 -5Q-9 -6 -33 0Q-10 7 0 5" fill="#39e9ff"/><path d="M0 -3L-20 0L0 3" fill="white"/>
    <path d="M21 -7Q12 -23 -5 -18L2 -5V5L-5 18Q12 23 21 7" fill="#528bff"/>
    <path d="M0 -7Q24 -21 46 0Q24 21 0 7Z" fill="url(#metal)"/><path d="M34 -8L46 0L34 8Z" fill="#fe766b"/>
    <circle cx="21" cy="0" r="7" fill="#172350"/><circle cx="21" cy="0" r="5" fill="#49ccff"/><circle cx="20" cy="-2" r="2" fill="#fff"/>
    </g></g></svg></div>
    <header><ha-icon icon="mdi:controller"></ha-icon>PS5 <span class="brandWord">JUNIOR</span><span class="badge" id="status">Łączenie…</span></header>
    <div class="meters"><div><small>Wykorzystano dziś</small><strong>—</strong></div><div><small>Pozostały czas</small><strong class="left">—</strong></div></div>
    <div class="track" role="progressbar" aria-label="Pozostały czas"><i></i></div><div class="meta"><span id="title"></span><b id="percent"></b></div><div id="pause" hidden></div><div id="reward" role="status"></div><main>Łączenie…</main><output role="status"></output><details hidden id="explain"><summary>Jak zdobyć minuty?</summary><p>1. Zrób zadanie i naciśnij „Wykonałem”.</p><p>2. Poczekaj na decyzję rodzica. Dopiero po jego zgodzie dostajesz minuty.</p><p>3. Możesz też poprosić o czas przyciskiem z liczbą minut. Dodatkowy czas nie znosi przerwy ani blokady.</p></details></ha-card>`
    this.language=guardianLanguage(root,()=>this.h?.language)
    this.statusEl=root.querySelector("#status")
    this.caption=root.querySelector("#title")
    this.percent=root.querySelector("#percent")
    this.help=root.querySelector("#explain")
    this.pauseBox=root.querySelector("#pause")
    this.main=root.querySelector("main")
    this.msg=root.querySelector("output")
    this.reward=root.querySelector("#reward")
    this.reward.onclick=e=>{if(e.target.closest("button"))this.reward.replaceChildren()}
    this.main.onclick=e=>{
      const b=e.target.closest("button")
      if(!b)return
      if(b.dataset.tab){
        if(b.dataset.tab==="extra"){this.hubPage="extra";this.hold=Date.now()+18000;this.hubRender()}
        else this.turnPage()
        return
      }
      if(this.busy){this.msg.textContent="Trwa odświeżanie. Spróbuj za chwilę.";return}
      if(b.dataset.id){
        this.msg.textContent="Wysyłanie…"
        this.sync("submit",{id:b.dataset.id})
      }
      else if(b.dataset.min){this.msg.textContent="Wysyłanie…";this.sync("extra",{minutes:Number(b.dataset.min)})}
    }
  }
  static getStubConfig(){return {}}
  setConfig(config={}){
    this.activityId=config.activity_entity||""
    this.shadowRoot.querySelector("ha-card").dataset.layout=this.constructor.layout||"space"
  }
  getCardSize(){return 6}
  set hass(h){
    const changed=this.h?.user?.id!==h.user?.id
    this.h=h
    this.language?.refresh()
    if(changed){this.clear();this.sync()}
  }
  clear(){
    if(this.statusEl){this.statusEl.textContent="Brak danych";this.percent.textContent="";this.caption.textContent="";this.help.hidden=true;this.help.open=false}
    this.headJob=null;this.hubPage=null;this.hubRender=null;this.turnPage=null;this.lastDecision=null;this.hubData=null;this.previousClock=null;this.pending=false;clearInterval(this.clockJob)
    this.showBreak(null);this.reward.replaceChildren();this.last="";this.main.textContent="";this.msg.textContent=""
    for(const el of this.shadowRoot.querySelectorAll("strong"))el.textContent="—"
    const tile=this.shadowRoot.querySelector("ha-card")
    tile.dataset.theme=""
    tile.style.setProperty("--remaining","0%")
    this.shadowRoot.querySelector(".track i").style.width="0%"
  }
  showClock(d){
    if(!this.statusEl)return
    clearInterval(this.clockJob)
    const el=this.shadowRoot.querySelector("ha-card"),start=performance.now()
    const clock=sec=>[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(x=>String(x).padStart(2,"0")).join(":")
    const prior=this.previousClock
    const moved=prior&&prior.used<d.used&&prior.left>d.left&&start-prior.at<21000
    this.previousClock={used:d.used,left:d.left,at:start}
    const first=this.shadowRoot.querySelector(".left")
    const tick=()=>{
      const age=Math.floor((performance.now()-start)/1000)
      const a=this.h?.states?.[d.activity_entity||this.activityId],attr=a?.attributes||{},p=d.pause
      const offline=d.missing===true||age>20||p?.stage==="unknown"||attr.device_status==="offline"||["unavailable","unknown"].includes(a?.state)
      const launched=d.playing??(a?.state==="playing"&&attr.power==="AWAKE"&&attr.device_status==="online")
      const playing=launched&&!offline&&!d.blocked&&(p?.stage==="play"||!p)&&(d.playing===true||(d.mode==="shared"&&p?p.playing===true:moved))
      const left=Math.max(0,Math.ceil(d.left)-(playing?age:0))
      const pct=Math.round(100*left/Math.max(1,d.used+d.left))
      const [state,title]=d.blocked?["blocked","Blokada na dziś"]:offline?["offline","Sprawdzam…"]:!left?["low","Koniec czasu"]:p?.stage==="rest"?["rest","Odpoczynek"]:p?.stage==="wait"?["rest","Czas na przerwę"]:launched?["playing","Uruchomiono"]:attr.power==="STANDBY"?["sleep","Spoczynek"]:attr.power==="AWAKE"?["idle","PS5 włączona"]:["idle","Plan dnia"]
      el.dataset.state=state
      const game=launched&&!offline&&!d.blocked?String(attr.title_name||attr.game||attr.lan_title||""):""
      el.dataset.theme=/grand theft auto|gta/i.test(game)?"city":/fifa|ea sports fc|rocket league/i.test(game)?"field":/warzone|call of duty/i.test(game)?"arena":/roblox|minecraft/i.test(game)?"blocks":""
      el.style.setProperty("--remaining",offline?"0%":pct+"%")
      this.shadowRoot.querySelector(".meters strong").textContent=age>20?"—":clock(Math.floor(d.used)+(playing?age:0))
      if(this.statusEl.textContent!==title)this.statusEl.textContent=title
      this.caption.textContent=age>20?"Czekam na dane Guardiana":d.blocked?"Blokada do północy":offline?"Stan PS5 niepotwierdzony":launched&&(attr.title_name||attr.game||attr.lan_title)?String(attr.title_name||attr.game||attr.lan_title):d.mode==="shared"?"Wspólny limit":"Twój limit"
      this.percent.textContent=age>20?"":pct+"% zostało"
      first.textContent=age>20?"—":clock(left)
      const bar=this.shadowRoot.querySelector(".track")
      bar.firstElementChild.style.width=pct+"%"
      bar.setAttribute("aria-valuenow",pct)
    }
    tick();this.clockJob=setInterval(tick,1000)
    this.help.hidden=d.admin||!d.enabled
  }
  showBreak(d){
    const p=d?.pause, box=this.pauseBox
    if(!box)return
    clearInterval(this.countdown)
    box.hidden=!p
    if(!p){box.replaceChildren();this.mode=null;return}
    const start=performance.now(),rest=p.stage==="rest",play=p.stage==="play"
    const draw=()=>{
      const drift=Math.floor((performance.now()-start)/1000)
      const seconds=Math.max(0,(play?p.left:p.seconds)-((play&&p.playing)||rest?drift:0))
      const mode=drift>20||p.stage==="unknown"?"unknown":play&&p.playing&&seconds<=300?"soon":p.stage
      const fmt=n=>[...(n>=3600?[Math.floor(n/3600)]:[]),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,"0")).join(":")
      const rule=p.restriction||(!d.left?"Limit na dziś wykorzystany":"")
      const messages={
        play:["timer-outline","Do przerwy",fmt(seconds),"Po "+p.play/60+" min gry odpocznij "+p.rest/60+" min."],
        soon:["timer-sand","Zbliża się przerwa",fmt(seconds),"Zapisz grę. Przerwa potrwa "+p.rest/60+" min."],
        wait:["power-sleep","Czas na przerwę",p.rest/60+" min","Uśpij PS5, żeby rozpocząć odliczanie."],
        rest:["weather-night","Trwa przerwa",fmt(seconds),rule||"Tyle zostało do powrotu do gry. Zostaw PS5 w spoczynku."],
        ready:["check-circle-outline","Koniec przerwy",rule?"Przerwa minęła":"Możesz wrócić",rule||"Dobra robota! Możesz ponownie włączyć PS5."],
        unknown:["cloud-question","Sprawdzam stan PS5","Brak danych","Czekam na potwierdzenie konsoli."]
      }
      const [icon,title,clock,desc]=messages[mode]
      if(this.mode!==mode){
        this.mode=mode;box.dataset.mode=mode
        box.innerHTML=["play","soon","rest"].includes(mode)?`<div class="breakClock"><div class="orbit"><b></b></div><span></span></div><small></small>`:`<div class="orbit"><ha-icon icon="mdi:${icon}"></ha-icon></div><div><span></span><b></b><small></small></div>`
      }
      box.querySelector("span").textContent=(d.enforce?"":"Trening · ")+title
      box.querySelector("b").textContent=(rest||play)&&!seconds&&mode!=="unknown"?"…":clock
      box.querySelector("small").textContent=(d.enforce?"":"Bez automatycznego usypiania. ")+desc
      box.style.setProperty("--progress",(mode==="ready"?100:mode==="unknown"?0:100*seconds/(play?p.play:p.rest))+"%")
    }
    draw();this.countdown=setInterval(draw,1000)
  }
  connectedCallback(){this.language.start();clearInterval(this.timer);clearInterval(this.rotate);this.rotate=setInterval(()=>{
      if(!this.hubRender||document.hidden||this.busy||Date.now()<(this.hold||0))return
      if(this.hubPage==="extra"){this.hubPage=null;this.hubRender()}
      else if(this.main.querySelector('[data-tab="jobs"]')?.textContent.includes("›")){this.turnPage();this.hold=0}
    },12000);this.sync();this.timer=setInterval(()=>{if(!document.hidden&&(this.pending||this.mode==="rest"||this.mode==="wait"||this.mode==="soon"||Date.now()-(this.readAt||0)>=9000))this.sync()},3000)}
  disconnectedCallback(){this.language.stop();clearInterval(this.rotate);clearInterval(this.clockJob);clearInterval(this.timer);clearInterval(this.countdown)}
  async sync(action="read",args={}){
    if(!this.h||this.busy||!this.isConnected||!this.h.user)return
    this.busy=true
    const user=this.h.user.id
    try{
      const req=this.h.callWS({type:"ps5_guardian/card",action,args})
      let timeout
      const d=action==="read"?await Promise.race([req,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Ponawiam połączenie…")),12000)})]).finally(()=>clearTimeout(timeout)):await req
      if(!this.isConnected||this.h.user.id!==user)return
      this.shadowRoot.querySelector('ha-card').classList.remove('denied')
      const esc=t=>String(t).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      const fmt=t=>Math.floor(t/3600)+" h "+String(Math.floor(t/60)%60).padStart(2,"0")+" min"
      const nums=this.shadowRoot.querySelectorAll("strong")
      nums[0].textContent=fmt(d.used)
      nums[1].textContent=d.left>0&&d.left<60?"< 1 min":fmt(d.left)
      const track=this.shadowRoot.querySelector(".track")
      const pct=100*d.left/Math.max(1,d.left+d.used)
      track.firstElementChild.style.width=pct+"%"
      track.setAttribute("aria-valuenow",Math.round(pct))
      this.shadowRoot.querySelector("ha-card").classList.toggle("empty",!d.left)
      this.showClock(d);this.showBreak(d)
      const tasks=Object.entries(d.tasks||{})
      this.readAt=Date.now()
      this.pending=tasks.some(([,t])=>t.status==="pending")
      const pending=tasks.some(([,t])=>t.extra&&t.status==="pending")
      const open=tasks.filter(([,t])=>!t.extra&&["open","pending"].includes(t.status))
      const screen=this.shadowRoot.querySelector("ha-card")
      screen.classList.toggle("hub",!!d.cast_view)
      if(d.cast_view){
        this.help.hidden=true
        this.sentShown=false
        this.hubRender=()=>{
          const jobs=open.slice().reverse().sort((a,b)=>Number(a[1].status==="pending")-Number(b[1].status==="pending"))
          const choice=d.decision
          const pages=jobs.map(([id,t])=>({id,html:'<div class="brief"><span><b>'+ (t.status==="pending"?"Czeka na rodzica":"Zadanie · +"+Number(t.reward)+" min")+'</b>'+esc(t.title)+'</span>'+(t.status==="pending"?"":'<button data-id="'+esc(id)+'">✓ Wykonałem</button>')+'</div>'}))
          if(choice)pages.push({id:"result",html:'<div class="brief"><span><b>'+(choice.approved?"Brawo! +"+Number(choice.minutes)+" min":choice.extra?"Odmowa":"Do poprawy")+'</b>'+esc(choice.title||"")+'</span></div>'})
          const extra=!d.enabled?"Zadania wyłączone":pending?"Prośba wysłana · czekam na rodzica":d.blocked?"Blokada na dziś":d.available_bonus<5?"Limit nagród na dziś":'<footer>'+[5,10,15].filter(m=>m<=d.available_bonus).map(m=>'<button data-min="'+m+'">+'+m+' min</button>').join("")+'</footer>'
          const newest=jobs.find(([,t])=>t.status==="open")?.[0]
          const changedTask=newest&&this.headJob!==newest
          this.headJob=newest
          if(changedTask){this.hubPage=newest;this.hold=Date.now()+30000}
          screen.classList.toggle("priority",!!newest)
          const fresh=choice&&choice.id!==this.lastDecision
          if(fresh&&!changedTask){this.lastDecision=choice.id;this.hubPage="result";this.hold=Date.now()+12000}
          if(choice)this.lastDecision=choice.id
          if(action==="extra"&&pending&&!this.sentShown){this.hubPage="extra";this.sentShown=true}
          if(action==="submit"&&!this.sentShown){this.hubPage=args.id;this.sentShown=true}
          if(!pages.length)this.hubPage="extra"
          const index=Math.max(0,pages.findIndex(v=>v.id===this.hubPage))
          const more=this.hubPage==="extra"
          this.turnPage=()=>{this.hubPage=pages[more?0:(index+1)%pages.length]?.id;this.hold=Date.now()+18000;this.hubRender()}
          const body='<div class="hubNav">'+(pages.length?'<button data-tab="jobs" aria-pressed="'+!more+'">'+(jobs.length?"Zadania":"Decyzja")+(pages.length>1?' '+(index+1)+'/'+pages.length+' ›':'')+'</button>':'')+'<button data-tab="extra" aria-pressed="'+more+'">＋ Poproś o czas</button></div><div class="hubBody">'+(more?extra:pages[index].html)+'</div>'
          if(body!==this.last){this.main.innerHTML=body;this.last=body}
        }
        this.reward.replaceChildren()
        this.hubRender()
        this.msg.textContent=""
        return
      }
      const info=""
      const html=info+(d.blocked?"<p>Dziś obowiązuje blokada. Nowy dzień zaczyna się o północy.</p>":"")+(open.length?"<h3>Twoje zadania · "+open.length+"</h3>":"")+open.map(([id,t])=>{
        const wait=t.status==="pending", limit=t.reward>d.available_bonus
        const label=d.cast_view&&wait?"Czeka na rodzica · "+Number(t.reward)+" min":d.cast_view&&limit?"Limit nagród osiągnięty":wait?"Wysłano · czekam na rodzica":limit?"Limit nagród osiągnięty · możesz zgłosić wykonanie":d.blocked?"Zadanie":"Zdobądź +"+t.reward+" min"
        return `<div class="line ${wait?"waiting":""}"><ha-icon icon="mdi:${wait?"timer-sand":"trophy"}"></ha-icon><span><b>${label}</b>${esc(t.title)}</span>${wait?'<div><i></i><i></i><i></i></div>':d.admin?"":`<div style="width:100%" class="mission"><button data-id="${esc(id)}">✓ Wykonałem</button><small>Wyślij do sprawdzenia rodzicowi.</small></div>`}</div>`
      }).join("")+(d.admin||!d.enabled||d.blocked?"":pending?"<p>Prośba wysłana · czekam na decyzję rodzica</p>":d.available_bonus>=5?`<h3>Poproś o dodatkowy czas</h3><footer>${[5,10,15].filter(m=>m<=d.available_bonus).map(m=>`<button data-min="${m}">+${m} min</button>`).join("")}</footer>`:"<p>Brak dostępnych minut nagrody</p>")
      if(html!==this.last){this.main.innerHTML=html;this.last=html}
      this.msg.textContent=action==="extra"?"Prośba wysłana":""
      const fallback=/^Zatwierdzono .*?\+(\d+) min$/.exec(d.alert||"")
      const decision=("decision" in d)?d.decision:fallback?{id:d.alert,approved:true,minutes:Number(fallback[1])}:/^(Do poprawy|Odmowa)/.test(d.alert||"")?{id:d.alert,approved:false,extra:d.alert.startsWith("Odmowa")}:null
      const key="guardian.decision."+user
      if(!decision||action==="submit"||action==="extra")this.reward.replaceChildren()
      if(decision&&!d.admin&&action==="read"){
        let seen=this.seen
        try{seen=localStorage.getItem(key)||seen}catch{}
        if(seen!==decision.id){
          this.seen=decision.id
          try{localStorage.setItem(key,decision.id)}catch{}
          const ok=decision.approved
          this.reward.classList.toggle("again",!ok)
          const confetti=ok?Array.from({length:28},(_,i)=>`<i style="left:${i*3.6}%;background:${["#ffbe66","#7bfce0","#ff88cb","#8ac9ff"][i%4]};--dx:${(i%7-3)*12}px;animation-delay:${(i*17%19)/20}s"></i>`).join(""):""
          this.reward.innerHTML=confetti+(ok?`Brawo! Nagroda przyznana<b>+${Number(decision.minutes)} min gry</b>`:decision.extra?"Tym razem bez dodatkowych minut.":"Jeszcze jedna poprawka! Potem zgłoś zadanie ponownie.")+(decision.title?`<div>${esc(decision.title)}</div>`:"")+'<button>OK</button>'
        }
      }
    }catch(e){
      if(this.h?.user?.id!==user||!this.isConnected)return
      if(action==="read")this.clear()
      if(e.code==="unauthorized"||e.message==="Brak dostępu do panelu"){
        this.clear()
        this.shadowRoot.querySelector("ha-card").classList.add("denied")
        this.statusEl.textContent="Sprawdź dostęp"
        this.msg.textContent="Rodzic → Ustawienia → Junior. Wybierz konto dziecka i zapisz. Karta odświeży się sama."
      }else this.msg.textContent=e.message||"Sprawdź połączenie"
    }finally{this.busy=false;if(this.isConnected&&this.h?.user?.id!==user)this.sync()}
  }
}
window.customCards=window.customCards||[]
for(const [type,layout,label,description] of [
  ["guardian-time-card","space","Kosmos","Klasyczna karta z animowaną rakietą."],
  ["guardian-orbit-card","orbit","Orbita","Pierścień pokazuje, ile czasu zostało."],
  ["guardian-pulse-card","pulse","Puls","Duże cyfry i pasek z segmentami."]
]){
  if(!customElements.get(type))customElements.define(type,class extends GuardianTimeCard {static layout=layout})
  if(!window.customCards.some(c=>c.type===type))window.customCards.push({type,name:"PS5 Junior · "+label,description,preview:true})
}
