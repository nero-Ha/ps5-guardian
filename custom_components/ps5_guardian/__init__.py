"""PS5 Parental Control powered by PS5 MQTT."""
import asyncio
import secrets
import time
import hashlib
from copy import deepcopy
from datetime import timedelta
from pathlib import Path

import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .ledger import change, initial, remaining, sample, rule, balances, record, plan, pause_info
from .sources import core_observation, is_video
NAMES = ["Profil 1","Profil 2"]

DOMAIN = "ps5_guardian"
from types import SimpleNamespace
from .ledger import minutes
RIGHTS = {"tasks": ("approve","reject"), "time": ("extend",), "sleep": ("end",), "limits": ("daily_limits",)}
PATH = "ps5-guardian"
URL = "/ps5_guardian_static/parent-086.js"


async def async_setup(hass, config):
    await hass.http.async_register_static_paths([
        StaticPathConfig("/ps5_guardian_static/guardian-time-card.js", str(Path(__file__).with_name("guardian-time-card.js")), False),
        StaticPathConfig("/ps5_guardian_static/setup.js", str(Path(__file__).with_name("setup.js")), False),
        StaticPathConfig("/ps5_guardian_static/language.js", str(Path(__file__).with_name("language.js")), False),
        StaticPathConfig(URL, str(Path(__file__).with_name("parent-086.js")), False)
    ])
    websocket_api.async_register_command(hass, auth_handle)
    websocket_api.async_register_command(hass, handle)
    websocket_api.async_register_command(hass, card_handle)
    return True


async def async_setup_entry(hass, entry):
    from .cards import register_cards
    cards_status = await register_cards(hass)
    if entry.data.get("setup_pending"):
        await panel_custom.async_register_panel(
            hass, PATH, "ps5-guardian-setup", sidebar_title="PS5 Parental Control",
            sidebar_icon="mdi:shield-controller", require_admin=True,
            module_url="/ps5_guardian_static/setup.js?v=093")
        return True
    guardian = Guardian(hass, entry)
    guardian.cards_status = cards_status
    await guardian.start()
    entry.async_on_unload(hass.bus.async_listen("mobile_app_notification_action",guardian.on_phone))
    hass.data[DOMAIN] = guardian
    await panel_custom.async_register_panel(
        hass, PATH, "ps5-guardian-panel", sidebar_title="PS5 Parental Control",
        sidebar_icon="mdi:shield-controller", module_url=URL+"?v=097language", require_admin=True,
    )
    await panel_custom.async_register_panel(
        hass, PATH+"-rodzic", "ps5-guardian-panel", sidebar_title=None,
        module_url=URL+"?v=097language", require_admin=False)
    entry.async_on_unload(async_track_state_change_event(
        hass, [entry.data[k] for k in ("power", "activity")], guardian.tick))
    entry.async_on_unload(async_track_time_interval(
        hass, guardian.tick, timedelta(seconds=15)))
    entry.async_on_unload(async_track_time_interval(
        hass, guardian.monitor, timedelta(seconds=30)))
    return True


async def async_unload_entry(hass, entry):
    # Reconfigure updates entry.data before unloading the previous panel.
    if DOMAIN not in hass.data:
        frontend.async_remove_panel(hass, PATH)
        return True
    frontend.async_remove_panel(hass, PATH+"-rodzic")
    frontend.async_remove_panel(hass, PATH)
    guardian = hass.data.pop(DOMAIN)
    await guardian.tick(None)
    if not getattr(hass,"is_stopping",False):
        await guardian.warn("stopped","Integracja PS5 Parental Control została wyładowana. Sprawdź, czy ochrona jest aktywna.")
    return True


from .safeguards import Safeguards

class Guardian(Safeguards):
    def __init__(self, hass, entry):
        self.hass = hass
        self.entry = entry
        self.lock = asyncio.Lock()
        self.tickets = {}
        self.access_lock = asyncio.Lock()
        self.sessions = {}
        self.family_tokens=set()
        self.init_security()
        self.two_factor=set()
        self.failures = {}
        self.password_store = Store(hass,1,"ps5_guardian_access",private=True,atomic_writes=True)
        self.store = Store(hass, 1, DOMAIN, atomic_writes=True)

    def permitted(self,user):
        if not user.is_admin:
            return bool(user.is_active and not user.system_generated and user.id!=self.data["child"]
                        and self.data.get("delegates",{}).get(user.id))
        return (user.is_admin and user.is_active and not user.system_generated and
                (user.is_owner or (user.id!=self.data["child"] and
                ("parents" not in self.data or user.id in self.data["parents"]))))

    @staticmethod
    def derive(password,salt):
        return hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=2**17,r=8,p=1,
                              maxmem=256*1024*1024,dklen=32).hex()

    async def confirm_pin(self, connection, token, pin, setup, otp="", step_up=False):
        async with self.lock:
            user=connection.user
            if not self.valid_session(connection,token) or not self.permitted(user):
                raise PermissionError
            if token in self.family_tokens:
                if setup or step_up:
                    raise PermissionError
                return
            stored=await self.password_store.async_load()
            if stored and stored.get("profiles",{}).get(user.id):
                if setup:
                    raise PermissionError
                await self.authenticate(stored,user,pin,otp,confirm=True,step_up=step_up)
                if not self.valid_session(connection,token):
                    raise PermissionError
                return
            if not stored or (setup and (not user.is_owner or "pin" in stored)):
                raise PermissionError
            if not setup and "pin" not in stored:
                raise ValueError("Właściciel musi ustawić PIN")
            if len(pin)!=6 or not pin.isascii() or not pin.isdigit():
                raise ValueError("Podaj 6 cyfr PIN")
            now=time.time()
            failed=[t for t in stored.get("pin_errors",[]) if t>now-300]
            if len(failed)>=5:
                raise ValueError("Odczekaj 5 minut po błędnych próbach")
            salt=secrets.token_hex(16) if setup else stored["pin"]["salt"]
            digest=await self.hass.async_add_executor_job(self.derive,pin,salt)
            if not self.valid_session(connection,token):
                raise PermissionError
            if setup:
                stored["pin"]=dict(salt=salt,digest=digest)
            elif not secrets.compare_digest(stored["pin"]["digest"],digest):
                stored["pin_errors"]=failed+[now]
                await self.password_store.async_save(stored)
                record(self.data,dt_util.now(),"Błędny PIN",user.name or user.id)
                await self.warn("security","Błędny PIN w panelu Guardiana.")
                raise ValueError("Błędny PIN")
            if setup or failed:
                stored["pin_errors"]=[]
                await self.password_store.async_save(stored)

    def family_login(self,user):
        return (not user.is_admin and not user.is_owner and self.permitted(user)
                and self.data.get("family_login",{}).get(user.id) is True)

    def valid_session(self,connection,token):
        now=time.monotonic()
        self.sessions={k:v for k,v in self.sessions.items() if v[2]>now}
        self.family_tokens.intersection_update(self.sessions)
        if token in self.family_tokens and not self.family_login(connection.user):
            return False
        item=self.sessions.get(token)
        return bool(item and item[0] is connection and item[1]==connection.user.id
                    and self.permitted(connection.user))

    async def access(self,connection,msg):
        user=connection.user
        if not self.permitted(user):
            raise PermissionError
        op=msg["op"]
        async with self.access_lock,self.lock:
            if not self.permitted(user):
                raise PermissionError
            if op=="lock":
                self.pairing.pop(user.id,None)
                token=msg.get("session","")
                if self.valid_session(connection,token):
                    self.sessions.pop(token,None)
                return {}
            if op=="touch":
                return await self.device_action(connection,msg,{})
            stored=await self.password_store.async_load()
            if op in ("idle","forget","pair","secure") and msg.get("session") in self.family_tokens:
                raise PermissionError
            family=bool(stored and self.family_login(user) and not stored.get("profiles",{}).get(user.id,{}).get("secret"))
            if op in ("idle","forget"):
                return await self.device_action(connection,msg,stored or {})
            if op=="status":
                profile=(stored or {}).get("profiles",{}).get(user.id,{})
                state=self.device_state(connection,stored or {})
                return dict(family=family,configured=stored is not None,owner=user.is_owner,kind=profile.get("kind","legacy"),second=bool(profile.get("secret")),
                            remember=state["available"],trusted=any(v["current"] for v in state["devices"]))
            if op in ("secure","pair"):
                return await self.security_action(connection,msg,stored)
            if op=="setup" and (not user.is_owner or stored is not None):
                raise PermissionError
            if op=="unlock" and stored is None:
                raise PermissionError
            if op=="family":
                if not family:
                    raise PermissionError
                token=secrets.token_urlsafe(32)
                self.sessions={k:v for k,v in self.sessions.items() if v[0] is not connection and v[2]>time.monotonic()}
                self.family_tokens.intersection_update(self.sessions)
                self.family_tokens.add(token)
                self.idle_minutes[user.id]=15
                self.sessions[token]=(connection,user.id,time.monotonic()+900)
                record(self.data,dt_util.now(),"Panel rodzica · konto HA",user.name or user.id)
                return dict(session=token,idle=15)
            method="primary"
            pw=msg.get("password","")
            if len(pw)>128 or not pw:
                raise ValueError("Wpisz hasło do 128 znaków")
            if stored is None:
                if len(pw.strip())<12:
                    raise ValueError("Użyj co najmniej 12 znaków")
                salt=secrets.token_hex(16)
                digest=await self.hass.async_add_executor_job(self.derive,pw,salt)
                await self.password_store.async_save(dict(salt=salt,digest=digest))
            else:
                method=await self.login_device(connection,stored,msg)
            record(self.data,dt_util.now(),"Otwarto panel",user.name or user.id)
            token=secrets.token_urlsafe(32)
            self.sessions={k:v for k,v in self.sessions.items() if v[0] is not connection and v[2]>time.monotonic()}
            self.recovery_sessions={k:v for k,v in self.recovery_sessions.items() if k in self.sessions and v>time.monotonic()}
            if method=="recovery":
                self.recovery_sessions[token]=time.monotonic()+300
            idle=(stored or {}).get("idle",{}).get(user.id,15)
            self.idle_minutes[user.id]=idle
            self.sessions[token]=(connection,user.id,time.monotonic()+idle*60)
            return dict(session=token,idle=idle,recovered=method=="recovery")

    def source_allowed(self):
        cfg=self.entry.data
        if not cfg.get("provider"):
            return False
        return cfg.get("verified_source") is True and cfg["provider"] in ("core","mqtt")

    def state(self, key):
        entity = self.hass.states.get(self.entry.data[key])
        return entity.state if entity else "unavailable"

    def observe(self, now, restart=False):
        activity = self.hass.states.get(self.entry.data["activity"])
        attrs = activity.attributes if activity else {}
        power, state = self.state("power"), self.state("activity")
        labels = self.entry.data.get("profile_names", NAMES)
        if self.entry.data.get("provider")=="core":
            signal,reason,profiles=core_observation(power,activity,labels,now.timestamp())
            sample(self.data,now,power,signal,reason,restart,profiles=profiles)
            self.sources=dict(issues=[reason] if signal in ("gap","uncertain") else [],source="Guardian Core",profile_names=labels)
            return
        profiles = []
        raw = attrs.get("players") or []
        if isinstance(raw,str):
            raw = [raw]
        names = {str(n).strip().casefold() for n in raw} if isinstance(raw,(list,tuple)) else set()
        matched = [i for i,n in enumerate(labels) if n and n.casefold() in names]
        if power not in ("on","off") or state in ("unknown","unavailable") or attrs.get("device_status")!="online":
            signal, reason = "gap", "Brak danych PS5 MQTT · pomiar wstrzymany"
        elif power=="off" and attrs.get("power")=="STANDBY" and state!="playing":
            signal, reason = "off", "PS5 w spoczynku"
        elif power!="on" or attrs.get("power")!="AWAKE":
            signal, reason = "uncertain", "Niespójne dane o zasilaniu PS5"
        elif state=="playing" and is_video(attrs.get("title_name")):
            signal, reason = "idle", "Video"
        elif state in ("idle","none"):
            signal, reason = "idle", "PS5 włączona · brak zgłoszonej gry"
        elif state!="playing" or not attrs.get("title_id"):
            signal, reason = "uncertain", "Brak potwierdzonego tytułu · pomiar wstrzymany"
        elif len(names)!=1 or len(matched)!=1:
            signal, reason = "uncertain", "Nie można ustalić profilu · pomiar wstrzymany"
        else:
            profiles = matched
            signal = "mqtt"
            reason = labels[matched[0]]+" — "+str(attrs.get("title_name") or attrs["title_id"])
        sample(self.data,now,power,signal,reason,restart,profiles=profiles)
        self.sources = dict(issues=[], source="PS5 MQTT",profile_names=labels)

    async def apply_rule(self, now, once=False):
        d, ts = self.data, now.timestamp()
        job = getattr(self,"job",None)
        a = self.hass.states.get(self.entry.data["activity"])
        attrs = a.attributes if a and a.state not in ("unknown","unavailable") else {}
        online = attrs.get("device_status") == "online"
        asleep = online and attrs.get("power")=="STANDBY" and d["power"]=="off" and a.state!="playing"
        awake = online and attrs.get("power")=="AWAKE" and d["power"]=="on"
        provider=self.entry.data.get("provider")
        if provider=="core":
            signal=core_observation(d["power"],a,self.entry.data["profile_names"],ts)[0]
            asleep=signal=="off"
            awake=signal!="gap" and d["power"]=="on" and attrs.get("control") is True
            if not job and not awake:
                return
        if not d["enforce"] or not self.source_allowed() or (provider=="mqtt" and not job and not awake):
            self.job = None
            return
        if not job:
            if not (once or rule(d,now)) or d["power"]!="on" or (not once and ts<d.get("retry_after",0)):
                return
            job = self.job = dict(day=d["day"],once=once,stage=0,due=ts,deadline=ts+180)
        stage = job["stage"]
        call = None
        failed = False
        if asleep:
            msg = "MQTT potwierdził tryb spoczynku"
            self.job = None
        elif ts < job["due"]:
            return
        elif not job["once"] and not rule(d,now) and (awake or d["day"]!=job["day"]):
            self.job = None
            msg = "Warunek blokady już nie obowiązuje"
        elif ts >= job["deadline"] or stage==4:
            failed = True
            msg = "Brak potwierdzenia uśpienia. Sprawdź PS5 i logi dodatku."
        elif stage and not awake:
            if ts < job["due"]+30:
                return
            failed = True
            msg = "Nie można potwierdzić stanu PS5. Sprawdź połączenie MQTT."
        elif not job["once"] and not rule(d,now):
            self.job = None
            msg = "Warunek blokady już nie obowiązuje"
        elif stage==2 and provider:
            failed=True
            msg="Dwie próby bez potwierdzenia. Sprawdź połączenie i sterowanie konsolą."
        else:
            call = ("switch","turn_off",{"entity_id":self.entry.data["power"]})
            msg = {0:"Uśpienie · pierwsza próba",1:"Uśpienie · druga próba",3:"Uśpienie po restarcie MQTT"}[stage]
        if call:
            try:
                if stage==2:
                    await self.store.async_save(d)
                await asyncio.wait_for(self.hass.services.async_call(*call,blocking=True),30 if stage==2 else 10)
            except Exception as exc:
                msg += " · błąd " + type(exc).__name__
                failed = stage==2
            job.update(stage=stage+1,due=dt_util.now().timestamp()+20)
        if failed:
            self.job = None
            d["retry_after"] = ts+600
        record(d,now,msg)
        d["notice"] = msg
        await self.store.async_save(d)
        if failed:
            await self.hass.services.async_call("persistent_notification","create",
                {"title":"PS5 Parental Control","message":msg,"notification_id":"ps5_guardian_sleep"},blocking=False)

    async def start(self):
        saved = await self.restore_state()
        now = dt_util.now()
        self.data = saved if saved is not None else initial(now)
        self.data.pop("learning",None)
        self.data["profile_names"]=list(self.entry.data.get("profile_names",NAMES))
        auth=await self.password_store.async_load() or {}
        self.two_factor={uid for uid,pr in auth.get("profiles",{}).items() if pr.get("secret")}
        if "phone_decisions" not in self.data:
            self.data["phone_decisions"]=False
        self.observe(now, restart=True)
        await self.store.async_save(self.data)
        self.saved = now.timestamp()

    async def tick(self, event):
        async with self.lock:
            now = dt_util.now()
            power = self.state("power")
            previous = self.data["power"]
            self.observe(now)
            if previous != power and not getattr(self,"job",None):
                self.data["notice"]=""
            if event is not None:
                await self.apply_rule(now)
            if event is None or previous != power or now.timestamp() - self.saved >= 60:
                await self.store.async_save(self.data)
                self.saved = now.timestamp()
            self.last_tick=time.monotonic()

    def phones(self):
        return sorted(k for k in self.hass.services.async_services().get("notify",{})
                      if k.startswith("mobile_app_"))

    async def on_phone(self,event):
        code=event.data.get("action")
        if not isinstance(code,str) or code not in self.tickets or not event.context.user_id:
            return
        user=await self.hass.auth.async_get_user(event.context.user_id)
        if not user or not self.permitted(user):
            return
        try:
            await self.request(user,"phone",{"code":code})
        except (ValueError,PermissionError):
            return

    def junior_devices(self):
        speakers={}
        screens={}
        for state in self.hass.states.async_all("media_player"):
            if not isinstance(state.entity_id,str) or not state.entity_id.startswith("media_player."):
                continue
            name=state.attributes.get("friendly_name") or state.entity_id
            speakers[state.entity_id]=name+(" · offline" if state.state in ("unknown","unavailable") else "")
        try:
            from homeassistant.helpers import device_registry as dr
            registry = dr.async_get(self.hass)
            for entry in registry.devices:
                dev = registry.async_get(entry) if isinstance(entry, str) else entry
                if dev is None:
                    continue
                if not dev.disabled_by and any(isinstance(key, (tuple, list)) and len(key) >= 2 and key[0] == "browser_mod" for key in (dev.identifiers or ())):
                    screens[dev.id]=dev.name_by_user or dev.name or dev.id
        except ImportError:
            pass
        return {"junior_screen":screens,"junior_speaker":speakers}

    @staticmethod
    def junior_text(style,title,minutes):
        if style=="private":
            return "Masz nowe zadanie. Otwórz Junior, żeby zobaczyć szczegóły."
        if style=="short":
            return f"{title} · +{minutes} min po zatwierdzeniu."
        return f"🎯 Misja: {title}. Do zdobycia +{minutes} min! Po wykonaniu kliknij „Wykonałem”."

    async def junior_notice(self, child, browser, voice, minutes, screen="", speaker="", style="mission"):
        async def problem(channel):
            await self.hass.services.async_call("persistent_notification","create",
                dict(title="PS5 Parental Control · nowe zadanie",message="Sprawdź kanał powiadomień: "+channel,
                     notification_id="guardian_junior_"+channel),blocking=False)
        if browser:
            try:
                if screen:
                    if screen not in self.junior_devices()["junior_screen"]:
                        raise ValueError
                    target={"browser_id":[screen]}
                else:
                    person=next(p for p in self.hass.states.async_all("person")
                                if p.attributes.get("user_id")==child)
                    target={"user_id":[person.entity_id]}
                await self.hass.services.async_call("browser_mod","notification",dict(
                    **target,duration=20000,
                    message="Nowe zadanie w Guardianie" if style=="private" else f"🎯 Nowe zadanie w Guardianie · do zdobycia +{minutes} min",
                    action_text="Zobacz",action={"action":"browser_mod.navigate","data":{
                        **target,"path":"/"}}),blocking=True)
            except Exception:
                await problem("BrowserMod")
        if voice:
            try:
                hub=speaker
                state=self.hass.states.get(hub)
                if not state or state.state in ("unknown","unavailable"):
                    raise ValueError
                if state.state not in ("off","idle") and state.attributes.get("app_name")!="Home Assistant Lovelace":
                    return
                await self.hass.services.async_call("tts","speak",dict(
                    entity_id="tts.piper",media_player_entity_id=hub,
                    message="Masz nowe zadanie w Guardianie." if style!="mission" else "Masz nowe zadanie w Guardianie. Sprawdź kartę i zdobądź dodatkowy czas gry."),blocking=True)
            except Exception:
                await problem("Piper")

    async def push(self, phone, message, parent, options=None):
        if not phone:
            return
        path = "/ps5-guardian" if parent else "/"
        try:
            if phone not in self.phones():
                raise ValueError
            await self.hass.services.async_call("notify",phone,dict(title="PS5 Parental Control",
                message=message,data=dict(url=path,clickAction=path,**(options or {"tag":"guardian_tasks"}))),blocking=True)
        except Exception:
            await self.hass.services.async_call("persistent_notification","create",
                dict(title="PS5 Parental Control",message="Nie udało się wysłać powiadomienia. Sprawdź wybór telefonu.",
                     notification_id="guardian_push"),blocking=False)

    async def candidates(self):
        return {u.id:u.name or "Konto HA" for u in await self.hass.auth.async_get_users()
                if u.is_active and not u.is_admin and not u.system_generated and u.id!=self.data["child"]}

    async def eligible_parents(self):
        return {u.id:u.name or "Administrator" for u in await self.hass.auth.async_get_users()
                if u.is_active and u.is_admin and not u.is_owner and not u.system_generated
                and u.id != self.data["child"]}

    async def request(self, user, action, args, *, card=False):
        async with self.lock:
            cast_view = bool(card and getattr(user,"is_active",False) and user.system_generated)
            if cast_view:
                if not (action in ("read","submit","extra") and user.id and self.data.get("child") and any(
                    entry.data.get("user_id") == user.id
                    for entry in self.hass.config_entries.async_entries("cast")
                )):
                    raise PermissionError
                if action == "submit" and (not isinstance(args.get("id"),str) or args["id"] not in self.data["tasks"]):
                    raise ValueError("Odśwież zadania")
                # Only the Junior request path. Keep the actual source in the audit log.
                user = SimpleNamespace(id=self.data["child"],name="Google Cast · Junior",
                                       is_active=True,is_admin=False,is_owner=False,system_generated=False)
            if not getattr(user,"is_active",False) or user.system_generated:
                raise PermissionError
            owner = user.is_admin and user.is_owner
            if user.is_admin and not owner and (("parents" in self.data and user.id not in self.data["parents"]) or user.id==self.data["child"]):
                raise PermissionError
            if card and action not in ("read","submit","extra"):
                raise PermissionError
            delegate = not user.is_admin and not card and self.permitted(user)
            if not user.is_admin and not delegate and (not card or not self.data["child"] or user.id != self.data["child"]):
                raise PermissionError
            if card and user.is_admin and action != "read":
                raise PermissionError
            now = dt_util.now()
            self.observe(now)
            by_phone=action=="phone"
            if by_phone:
                if user.id in self.two_factor:
                    raise PermissionError
                ticket=self.tickets.get(args.get("code"))
                if not ticket or not self.permitted(user):
                    raise PermissionError
                key,action,phone,expires,day=ticket
                task=self.data["tasks"].get(key)
                if (not self.data.get("phone_decisions") or self.data.get("parent_phone")!=phone
                        or not task or task["status"]!="pending" or task.get("extra")
                        or day!=self.data["day"] or expires<time.monotonic()):
                    raise PermissionError
                args={"id":key}
            if delegate:
                rights=self.data["delegates"][user.id]
                if action!="read" and not any(action in RIGHTS.get(r,()) for r in rights):
                    raise PermissionError
                if action in ("approve","reject") and self.data["tasks"].get(args.get("id"),{}).get("extra") and "time" not in rights:
                    raise PermissionError
            if action=="delegate":
                if not owner:
                    raise PermissionError
                uid=args.get("user")
                grants=args.get("rights")
                names=await self.candidates()
                updated=deepcopy(self.data)
                users=updated.setdefault("delegates",{})
                if (not isinstance(uid,str) or not isinstance(grants,list) or
                    any(not isinstance(r,str) or r not in RIGHTS for r in grants) or
                    (uid not in names and (grants or uid not in users))):
                    raise ValueError("Sprawdź konto i zakres dostępu")
                modes=updated.setdefault("family_login",{})
                direct=args.get("family",modes.get(uid,False))
                if type(direct) is not bool:
                    raise ValueError("Sprawdź sposób logowania")
                if grants and direct:
                    db=await self.password_store.async_load() or {}
                    if db.get("profiles",{}).get(uid,{}).get("secret"):
                        raise ValueError("To konto ma aktywne 2FA. Zachowaj logowanie Guardiana.")
                    modes[uid]=True
                else:
                    modes.pop(uid,None)
                if grants:
                    users[uid]=sorted(set(grants))
                else:
                    users.pop(uid,None)
                record(updated,now,(("Dostęp przez konto HA · " if direct else "Logowanie Guardiana · ") if grants else "Odebrano dostęp · ")+names.get(uid,"konto nieaktywne"),user.name or user.id)
                await self.store.async_save(updated)
                self.data=updated
                await self.forget(await self.password_store.async_load() or {},uid)
                self.tickets.clear()
            elif action=="daily_limits":
                if not delegate:
                    raise PermissionError
                updated=deepcopy(self.data)
                for key in (["limits","second"] if updated["mode"]=="separate" else ["limits"]):
                    vals=args.get(key)
                    if not isinstance(vals,list) or len(vals)!=7:
                        raise ValueError("Podaj minuty na 7 dni")
                    updated[key]=[minutes(v) for v in vals]
                record(updated,now,"Zmieniono limity tygodnia",user.name or user.id)
                await self.store.async_save(updated)
                self.data=updated
                await self.apply_rule(now,False)
            elif action == "parents":
                if not owner:
                    raise PermissionError
                ids = args.get("ids")
                eligible = await self.eligible_parents()
                if not isinstance(ids,list) or any(not isinstance(i,str) or i not in eligible for i in ids):
                    raise ValueError("Wybierz aktywnych administratorów HA")
                updated=deepcopy(self.data)
                if args.get("all") is True:
                    updated.pop("parents",None)
                else:
                    updated["parents"]=sorted(set(ids))
                record(updated,now,"Dostęp administratorów · "+("automatyczny" if args.get("all") is True else "ręczny · "+str(len(set(ids)))),user.name or user.id)
                await self.store.async_save(updated)
                self.data=updated
                authdb=await self.password_store.async_load() or {}
                for admin_id in eligible:
                    await self.forget(authdb,admin_id)
            elif action == "ack":
                self.data.pop("admin_alert" if user.is_admin else "child_alert",None)
                await self.store.async_save(self.data)
            elif action != "read":
                candidate = deepcopy(self.data)
                change(candidate, now, SimpleNamespace(id=user.id,name=user.name,is_admin=True) if delegate else user, action, args)
                if action == "settings":
                    record(candidate,now,"Limity "+str(candidate["limits"])+" · usypianie "+("tak" if candidate["enforce"] else "nie")+" · nagrody "+str(candidate["cap"])+" min",user.name or user.id)
                    for field in ("parent_phone","child_phone"):
                        if field in args:
                            if args[field] and args[field] not in self.phones():
                                raise ValueError("Wybierz dostępny telefon")
                            candidate[field] = args[field]
                if action == "settings" and candidate["child"]:
                    child = await self.hass.auth.async_get_user(candidate["child"])
                    if candidate["child"] in self.data.get("delegates",{}):
                        raise ValueError("Najpierw odbierz dostęp rodzica")
                    if not child or child.is_admin or not child.is_active or child.system_generated:
                        raise ValueError("Wybierz aktywne konto dziecka")
                if action=="settings" and candidate["child"]!=self.data["child"]:
                    candidate.pop("child_alert",None)
                    candidate.pop("decision",None)
                    candidate.pop("admin_alert",None)
                if action=="settings":
                    choices=self.junior_devices()
                    choices.update(junior_style=("mission","short","private"),junior_sound=("normal","quiet"))
                    for field,default in (("junior_screen",""),("junior_speaker",""),("junior_style","mission"),("junior_sound","normal")):
                        value=args.get(field,candidate.get(field,default))
                        if not isinstance(value,str) or (value!=candidate.get(field,default) and
                                value not in choices[field] and not (field=="junior_screen" and not value)):
                            raise ValueError("Sprawdź odbiorcę i ustawienia powiadomień Juniora.")
                        candidate[field]=value
                    for opt_name in ("junior_browser","junior_voice"):
                        if opt_name in args:
                            if type(args[opt_name]) is not bool:
                                raise ValueError("Sprawdź kanały powiadomień")
                            candidate[opt_name]=args[opt_name]
                    opt=args.get("phone_decisions",candidate.get("phone_decisions",False))
                    if type(opt) is not bool:
                        raise ValueError("Sprawdź ustawienia telefonu")
                    candidate["phone_decisions"]=bool(opt and candidate.get("parent_phone"))
                    if candidate["phone_decisions"] and candidate.get("child_phone")==candidate.get("parent_phone"):
                        raise ValueError("Wybierz osobny telefon rodzica")
                push = None
                issued={}
                if action in ("add","submit","approve","reject","extra"):
                    task = candidate["tasks"][args["id"]] if action not in ("add","extra") else candidate["tasks"][next(iter(candidate["tasks"].keys()-self.data["tasks"].keys()))]
                    label = {"extra":"Prośba o dodatkowy czas","add":"Nowe zadanie","submit":"Do zatwierdzenia","approve":"Zatwierdzono","reject":"Do poprawy"}[action]
                    if task.get("extra") and action=="reject":
                        label="Odmowa"
                    if action in ("approve","reject"):
                        candidate.pop("admin_alert",None)
                        candidate["decision"]=dict(id=secrets.token_hex(12),title=task["title"],
                            approved=action=="approve",minutes=task["reward"] if action=="approve" else 0,
                            extra=bool(task.get("extra")),day=candidate["day"])
                    candidate["admin_alert" if action in ("submit","extra") else "child_alert"] = (
                        f"{label} · {task['title']}" + (f" · +{task['reward']} min" if action=="approve" else ""))
                    parent = action in ("submit","extra")
                    phone = candidate.get("parent_phone" if parent else "child_phone")
                    if phone:
                        message=f"{label} · {task['title']} ({task['reward']} min)"
                        options=None
                        if not parent:
                            style=candidate.get("junior_style","mission")
                            quiet=candidate.get("junior_sound")=="quiet"
                            if action=="add":
                                message=self.junior_text(style,task["title"],task["reward"])
                            elif style=="private":
                                message="Rodzic odpowiedział. Zobacz decyzję w Juniorze."
                            key=args["id"] if action!="add" else next(iter(candidate["tasks"].keys()-self.data["tasks"].keys()))
                            options={"tag":"guardian_task_"+key,"group":"ps5_guardian","subtitle":label,
                                     "push":{"interruption-level":"passive","sound":"none"} if quiet else {"sound":"default"},
                                     "channel":"Guardian Junior cicho" if quiet else "Guardian Junior",
                                     "importance":"low" if quiet else "default"}
                        if action=="submit" and candidate.get("phone_decisions") and not self.two_factor:
                            key=args["id"]
                            actions=[]
                            for op,caption,icon in [("approve",f"Przyznaj {task['reward']} min","checkmark.circle.fill"),("reject","Do poprawy","arrow.uturn.backward.circle")]:
                                code="GUARD_"+secrets.token_hex(24)
                                issued[code]=(key,op,phone,time.monotonic()+1800,candidate["day"])
                                actions.append(dict(action=code,title=caption,icon="sfsymbols:"+icon,authenticationRequired=True))
                            options={"tag":"guardian_"+key,"group":"ps5_guardian","actions":actions,
                                     "subtitle":"Zadanie do zatwierdzenia"}
                            message=f"🏆 {task['title']}  ·  +{task['reward']} min\nPrzytrzymaj, aby zdecydować w ciągu 30 min."
                        push=(phone,message,parent,options)
                if by_phone:
                    candidate["log"][0][2]+=" · decyzja z telefonu"
                await self.store.async_save(candidate)
                if action=="settings":
                    self.tickets.clear()
                self.tickets={c:v for c,v in self.tickets.items() if v[3]>time.monotonic()
                              and v[0]!=args.get("id") and v[4]==candidate["day"]}
                self.tickets.update(issued)
                if action=="add" and candidate.get("child"):
                    bm=candidate.get("junior_browser",True)
                    voice=candidate.get("junior_voice",True)
                    if bm or voice:
                        self.hass.async_create_task(self.junior_notice(candidate["child"],bm,voice,task["reward"],candidate.get("junior_screen",""),candidate.get("junior_speaker",""),candidate.get("junior_style","mission")))
                if push:
                    self.hass.async_create_task(self.push(*push))
                self.data = candidate
                self.saved = now.timestamp()
                if action in ("unlock","settings"):
                    self.job = None
                    self.data["notice"] = ""
                if action in ("end","today","settings"):
                    await self.apply_rule(now,action=="end")
            data = self.data
            if card:
                slot = 0 if data["mode"]=="shared" else 1
                active_tasks = {k:v for k,v in data["tasks"].items() if v["status"] in ("pending","open")} if data["enabled"] else {}
                if cast_view:
                    active_tasks={k:{field:v.get(field) for field in ("status","title","reward","extra")} for k,v in active_tasks.items()}
                return dict(**({"cast_view": True} if cast_view else {}),pause=pause_info(data,now),admin=user.is_admin, enabled=data["enabled"], mode=data["mode"],
                            blocked=data["block"]==data["day"], enforce=data["enforce"],
                            activity_entity=self.entry.data["activity"],
                            playing=(bool(data.get("profiles")) or data.get("signal")=="unassigned") if not slot else 0 in data.get("profiles",[]),
                            missing=data.get("signal") in ("gap","uncertain"),
                            left=balances(data,now)[slot], used=data["counts"][slot],
                            decision=data.get("decision") if data["enabled"] and not user.is_admin and data.get("decision",{}).get("day")==data["day"] else None,
                            tasks=active_tasks, available_bonus=max(0,data["cap"]-data["bonus"]),
                            alert=data.get("child_alert","") if data["enabled"] and not user.is_admin else "")
            result = {key:data[key] for key in ("power","used","gap","bonus","enabled","day",
                                               "signal","reason","game","uncertain")}
            if data["enabled"]:
                key = "admin_alert" if user.is_admin else "child_alert"
                result["alert"] = data.get(key,"")
                if user.is_admin:
                    pending = sum(t["status"]=="pending" for t in data["tasks"].values())
                    if pending:
                        result["alert"] = f"Zadania do zatwierdzenia · {pending}"
            result["available_bonus"]=max(0,data["cap"]-data["bonus"])
            result["activity"] = self.state("activity")
            result.update(self.sources)
            result.update(mode=data["mode"],counts=list(data["counts"]),balances=balances(data,now),
                          playing_slots=list(data.get("profiles",[])),
                          enforce=data["enforce"],rule=rule(data,now),blocked=data["block"]==data["day"],
                          notice=data.get("notice",""))
            result.update(admin=user.is_admin, left=remaining(data, now),
                          tasks=data["tasks"] if data["enabled"] else {},
                          base=plan(data,now)["limits"][0],plan=data.get("plan",{}),today=plan(data,now),extensions=[data.get("extension",0),data.get("extension2",0)])
            if user.is_admin:
                if owner:
                    result["candidates"]=await self.candidates()
                    result["delegates"]=data.get("delegates",{})
                    result["family_login"]=data.get("family_login",{})
                    result["eligible"]=await self.eligible_parents()
                    result["all_parents"]="parents" not in data
                    result["parents"]=data.get("parents",list(result["eligible"]))
                result.update(cards_status=self.cards_status,junior_devices=self.junior_devices(),junior_screen=data.get("junior_screen",""),
                              junior_speaker=data.get("junior_speaker",""),
                              junior_style=data.get("junior_style","mission"),junior_sound=data.get("junior_sound","normal"))
                result.update(junior_browser=data.get("junior_browser",True),junior_voice=data.get("junior_voice",True),pause=pause_info(data,now),phone_decisions=data.get("phone_decisions",False),phones=self.phones(),parent_phone=data.get("parent_phone",""),child_phone=data.get("child_phone",""))
                result["second"]=data["second"]
                result.update({key:data[key] for key in ("log","limits","cap","child","history")})
                result["users"] = {u.id:u.name for u in await self.hass.auth.async_get_users()
                                   if u.is_active and not u.system_generated and not u.is_admin and u.id not in data.get("delegates",{})}
            if delegate:
                result={k:result[k] for k in ("power","enforce","mode","left","day")}
                result["rights"]=rights
                result["admin"]=True
                if "tasks" in rights:
                    result["tasks"]={k:t for k,t in data["tasks"].items() if data["enabled"] and t["status"]=="pending" and (not t.get("extra") or "time" in rights)}
                if "limits" in rights:
                    result.update(limits=data["limits"],second=data["second"])
            return result


@websocket_api.websocket_command({
    vol.Required("type"): "ps5_guardian/access",
    vol.Required("op"): vol.In(["status","setup","unlock","family","lock","secure","pair","idle","forget","touch"]),
    vol.Optional("minutes"): vol.In([1,5,10,15]),
    vol.Optional("device"): str,
    vol.Optional("days"): vol.In([0,1,7,14,30,90]),
    vol.Optional("label"): str,
    vol.Optional("current_otp"): str,
    vol.Optional("target"): str,
    vol.Optional("kind"): str,
    vol.Optional("new_value"): str,
    vol.Optional("second"): bool,
    vol.Optional("otp"): str,
    vol.Optional("password"): str,
    vol.Optional("session"): str,
})
@websocket_api.async_response
async def auth_handle(hass,connection,msg):
    guardian=hass.data.get(DOMAIN)
    if guardian is None:
        connection.send_error(msg["id"],"unavailable","Guardian niedostępny")
        return
    try:
        result=await guardian.access(connection,msg)
    except PermissionError:
        if msg.get("op") in ("unlock","setup"):
            await guardian.warn("denied","Odmówiono dostępu do panelu Guardiana.")
        connection.send_error(msg["id"],"unauthorized","Brak dostępu do panelu")
    except ValueError as exc:
        connection.send_error(msg["id"],"invalid",str(exc))
    else:
        connection.send_result(msg["id"],result)


@websocket_api.websocket_command({
    vol.Required("type"): "ps5_guardian/request",
    vol.Optional("session"): str,
    vol.Optional("pin"): str,
    vol.Optional("current_otp"): str,
    vol.Required("action"): vol.In(["delegate","daily_limits","read","pin_setup","remove_task","extend","parents","ack","extra","settings","add","submit","approve","reject","end","today","unlock"]),
    vol.Optional("args"): dict,
})
@websocket_api.async_response
async def handle(hass, connection, msg):
    await dispatch(hass, connection, msg, card=False)


@websocket_api.websocket_command({
    vol.Required("type"): "ps5_guardian/card",
    vol.Required("action"): vol.In(["read","extra","submit"]),
    vol.Optional("args"): dict,
})
@websocket_api.async_response
async def card_handle(hass, connection, msg):
    await dispatch(hass, connection, msg, card=True)


async def dispatch(hass, connection, msg, *, card):
    guardian = hass.data.get(DOMAIN)
    if guardian is None:
        connection.send_error(msg["id"], "unavailable", "Integracja wyłączona")
        return
    try:
        if not card and not guardian.valid_session(connection,msg.get("session","")):
            connection.send_error(msg["id"],"locked","Odblokuj panel rodzica")
            return
        action=msg["action"]
        if not card and action not in ("read","ack"):
            await guardian.confirm_pin(connection,msg["session"],msg.get("pin",""),action=="pin_setup",msg.get("current_otp",""),action in ("parents","delegate","settings"))
            if action=="pin_setup":
                action="read"
        result = await guardian.request(connection.user, action, msg.get("args", {}), card=card)
        if not card:
            db=await guardian.password_store.async_load() or {}
            profiles=db.get("profiles",{})
            own=profiles.get(connection.user.id,{})
            result["family_session"]=msg.get("session") in guardian.family_tokens
            result["pin_ready"]=bool(own) or "pin" in db
            result["auth_kind"]=own.get("kind","legacy")
            result["mfa"]=bool(own.get("secret"))
            result["trust"]=guardian.device_state(connection,db)
            result["phone_locked"]=bool(guardian.two_factor)
            if connection.user.is_owner:
                result["safety"]=dict(health=guardian.health,backup=guardian.copy_at,
                    methods={k:[v["kind"],bool(v.get("secret"))] for k,v in profiles.items()})
    except PermissionError:
        connection.send_error(msg["id"], "unauthorized", "Brak dostępu do panelu")
    except (ValueError, TypeError) as error:
        connection.send_error(msg["id"], "invalid", str(error))
    else:
        connection.send_result(msg["id"], result)


