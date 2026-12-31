"""Per-user login and local supervision for Guardian."""
import time
import secrets
import hashlib
from copy import deepcopy
from homeassistant.util import dt as dt_util
from homeassistant.helpers.storage import Store
from .ledger import record


def totp_check(secret, code, stamp, last):
    import pyotp
    generator=pyotp.TOTP(secret)
    for step in (int(stamp//30),int(stamp//30)-1):
        if step>last and code.isascii() and secrets.compare_digest(generator.at(step*30),code):
            return step
    return -1


def new_key():
    import pyotp
    return pyotp.random_base32()


def validate(kind,value):
    if kind=="pin" and value.isascii() and value.isdigit() and 4<=len(value)<=12:
        return
    if kind=="password" and 12<=len(value.strip()) and len(value)<=128:
        return
    raise ValueError("PIN musi mieć 4–12 cyfr, hasło 12–128 znaków.")


class Safeguards:
    def init_security(self):
        self.pairing={}
        self.recovery_sessions={}
        self.idle_minutes={}
        self.alert_times={}
        self.health="Trwa sprawdzanie"
        self.last_tick=time.monotonic()
        self.bad_since=None
        self.snapshot=Store(self.hass,1,"ps5_guardian_backup",private=True,atomic_writes=True)
        self.last_copy=0
        self.copy_at=""

    async def warn(self,key,msg):
        now=time.monotonic()
        if now-self.alert_times.get(key,-1000)<300:
            return
        self.alert_times[key]=now
        await self.hass.services.async_call("persistent_notification","create",
            {"notification_id":"guardian_"+key,"title":"PS5 Guardian","message":msg},blocking=False)

    async def monitor(self,now):
        now=dt_util.now()
        issues=[]
        if time.monotonic()-self.last_tick>60:
            issues.append("Licznik Guardiana nie odpowiada")
        for key,label in (("power","Zasilanie PS5"),("activity","Aktywność PS5")):
            if self.state(key) in ("unknown","unavailable",None):
                issues.append(label+" · brak danych")
        if not issues and self.data.get("signal")=="gap":
            issues.append("PS5 · brak potwierdzenia połączenia")
        if self.data.get("enforce") and not self.source_allowed():
            issues.append("Sprawdź przypisanie przełącznika PS5 · usypianie niedostępne")
        if self.data.get("enforce") and not self.hass.services.has_service("switch","turn_off"):
            issues.append("Brak usługi wyłączenia przełącznika")
        ts=now.timestamp()
        if not self.entry.data.get("provider") and self.data.get("enforce") and not any(self.hass.services.has_service("hassio",action) for action in ("app_restart","addon_restart")):
            issues.append("Brak usługi restartu PS5 MQTT")
        if issues:
            if self.bad_since is None:
                self.bad_since=ts
            self.health=" · ".join(issues)
            if ts-self.bad_since>=90:
                if not getattr(self,"incident",False):
                    record(self.data,now,self.health)
                    self.incident=True
                await self.warn("connection",self.health)
        else:
            if getattr(self,"incident",False):
                record(self.data,now,"Wróciły dane PS5 i licznik")
                self.incident=False
            self.bad_since=None
            self.health="Licznik działa · dane PS5 dostępne"
        if ts-self.last_copy>=300 and time.monotonic()-self.last_tick<60:
            async with self.lock:
                stamp=now.isoformat(timespec="seconds")
                await self.snapshot.async_save(dict(at=stamp,data=deepcopy(self.data)))
                self.last_copy=ts
                self.copy_at=stamp

    async def restore_state(self):
        try:
            saved=await self.store.async_load()
            if isinstance(saved,dict) and all(k in saved for k in ("day","limits","tasks","log","counts")):
                return saved
        except (OSError,ValueError):
            saved=False
        backup=await self.snapshot.async_load()
        if isinstance(backup,dict) and isinstance(backup.get("data"),dict):
            data=deepcopy(backup["data"])
            data.pop("decision",None)
            data.pop("child_alert",None)
            data.pop("admin_alert",None)
            data.update(parents=[],delegates={},phone_decisions=False,child="",enabled=False,
                        parent_phone="",child_phone="")
            msg="Przywrócono dane z "+backup["at"]+". Sprawdź konta i powiadomienia. Dostęp ma właściciel."
            record(data,dt_util.now(),msg)
            await self.warn("restore",msg)
            return data
        if saved is not None:
            raise ValueError("Nie udało się odczytać danych Guardiana")
        return None

    async def failed_login(self,db,user):
        now=time.time()
        errors=db.setdefault("attempts",{})
        errors[user.id]=[t for t in errors.get(user.id,[]) if t>now-300]+[now]
        await self.password_store.async_save(db)
        record(self.data,dt_util.now(),"Nieudana weryfikacja",user.name or user.id)
        await self.warn("security","Nieudana weryfikacja w panelu rodzica. Sprawdź historię w Guardianie.")
        raise ValueError("Nieprawidłowe dane lub wykorzystany kod. Po 5 próbach odczekaj 5 minut.")

    def binding(self,conn):
        rid=getattr(conn,"refresh_token_id",None)
        if not isinstance(rid,str) or not rid:
            return None
        return hashlib.sha256((conn.user.id+":"+rid).encode()).hexdigest()

    def device_state(self,conn,db):
        uid=conn.user.id
        key=self.binding(conn)
        devices=db.get("devices",{}).get(uid,{})
        return dict(idle=db.get("idle",{}).get(uid,15),available=bool(key),
            devices=[dict(id=v["id"],label=v["label"],until=v["until"],current=k==key)
                     for k,v in devices.items() if v["until"]>time.time()])

    async def forget(self,db,uid):
        if db.get("devices",{}).pop(uid,None) is not None:
            await self.password_store.async_save(db)
        self.sessions={k:v for k,v in self.sessions.items() if v[1]!=uid}

    async def login_device(self,conn,db,msg):
        user=conn.user
        uid=user.id
        key=self.binding(conn)
        devices=db.setdefault("devices",{}).setdefault(uid,{})
        now=time.time()
        for k in list(devices):
            if devices[k]["until"]<=now:
                del devices[k]
        days=msg.get("days",0)
        if days not in (0,1,7,14,30,90):
            raise ValueError("Niepoprawny okres zaufania")
        mfa=bool(db.get("profiles",{}).get(uid,{}).get("secret"))
        if days and (not mfa or not key or not msg.get("label","").strip() or len(msg["label"])>48):
            raise ValueError("Nadaj urządzeniu nazwę do 48 znaków.")
        trusted=mfa and key in devices and not days and not msg.get("otp")
        if mfa and not trusted and not msg.get("otp"):
            raise ValueError("Wymagany kod 2FA. Otwórz panel ponownie.")
        method=await self.authenticate(db,user,msg.get("password",""),msg.get("otp",""),confirm=trusted)
        if method=="recovery":
            await self.forget(db,uid)
        if days and method=="otp":
            if len(devices)>=20 and key not in devices:
                del devices[min(devices,key=lambda k:devices[k]["until"])]
            devices[key]=dict(id=secrets.token_hex(12),label=msg["label"].strip(),until=int(now+days*86400))
            await self.password_store.async_save(db)
            record(self.data,dt_util.now(),f"Zaufane urządzenie · {devices[key]['label']} · {days} dni",user.name or uid)
        return method

    async def device_action(self,conn,msg,db):
        uid=conn.user.id
        token=msg.get("session","")
        if not self.valid_session(conn,token):
            raise PermissionError
        op=msg["op"]
        if op=="touch":
            minutes=self.idle_minutes.get(uid,15)
            self.sessions[token]=(conn,uid,time.monotonic()+minutes*60)
            return {}
        if op=="idle" and msg.get("minutes") not in (1,5,10,15):
            raise ValueError("Wybierz czas blokady")
        await self.authenticate(db,conn.user,msg.get("password",""),msg.get("current_otp",""),confirm=True,step_up=True)
        if not self.valid_session(conn,token):
            raise PermissionError
        if op=="idle":
            minutes=msg["minutes"]
            db.setdefault("idle",{})[uid]=minutes
            self.idle_minutes[uid]=minutes
            description=f"Blokada po {minutes} min"
        else:
            devices=db.get("devices",{}).get(uid,{})
            ids=[k for k,v in devices.items() if msg.get("device") in ("all",v["id"])]
            if not ids:
                raise ValueError("Urządzenie już usunięte")
            description="Cofnięto zaufanie · "+("wszystkie" if msg.get("device")=="all" else devices[ids[0]]["label"])
            for k in ids:
                del devices[k]
        await self.password_store.async_save(db)
        record(self.data,dt_util.now(),description,conn.user.name or uid)
        await self.store.async_save(self.data)
        self.sessions={k:v for k,v in self.sessions.items() if v[1]!=uid}
        return {"relogin":True}

    async def authenticate(self,db,user,value,otp="",confirm=False,step_up=False):
        uid=user.id
        if sum(t>time.time()-300 for t in db.get("attempts",{}).get(uid,[]))>=5:
            raise ValueError("Odczekaj 5 minut po błędnych próbach")
        profile=db.get("profiles",{}).get(uid)
        key=profile or (db.get("pin") if confirm else db)
        if not key or not value or len(value)>128 or "salt" not in key:
            await self.failed_login(db,user)
        result=await self.hass.async_add_executor_job(self.derive,value,key["salt"])
        if not secrets.compare_digest(result,key["digest"]):
            await self.failed_login(db,user)
        dirty=False
        method="primary"
        if profile and profile.get("secret") and (not confirm or step_up):
            step=await self.hass.async_add_executor_job(totp_check,profile["secret"],otp,time.time(),profile.get("step",-1))
            if step<0:
                if step_up or not profile.get("recovery") or not secrets.compare_digest(hashlib.sha256(otp.encode()).hexdigest(),profile["recovery"]):
                    await self.failed_login(db,user)
                method="recovery"
                profile.pop("recovery")
                db.get("devices",{}).pop(uid,None)
                record(self.data,dt_util.now(),"Użyto kodu awaryjnego",user.name or uid)
                await self.warn("recovery","Użyto jednorazowego kodu awaryjnego Guardiana.")
            else:
                method="otp"
                profile["step"]=step
            dirty=True
        if db.get("attempts",{}).pop(uid,None) or dirty:
            await self.password_store.async_save(db)

        return method

    async def security_action(self,conn,msg,db):
        token=msg.get("session","")
        user=conn.user
        uid=user.id
        if not self.valid_session(conn,token) or not db:
            raise PermissionError
        target=msg.get("target") or uid
        if target!=uid:
            if not user.is_owner:
                raise PermissionError
            other=await self.hass.auth.async_get_user(target)
            if not other or not self.permitted(other):
                raise PermissionError
        if msg["op"]=="pair":
            if target!=uid:
                raise PermissionError
            key=await self.hass.async_add_executor_job(new_key)
            self.pairing[uid]=(token,time.monotonic()+300,key)
            return {"key":key}
        kind=msg.get("kind")
        value=msg.get("new_value","")
        validate(kind,value)
        recovered=target==uid and self.recovery_sessions.get(token,0)>time.monotonic()
        await self.authenticate(db,user,msg.get("password",""),msg.get("current_otp",""),confirm=True,step_up=not recovered)
        old=db.get("profiles",{}).get(target,{})
        profile={"kind":kind,"salt":secrets.token_hex(16)}
        recovery=""
        if msg.get("second"):
            if target!=uid:
                raise PermissionError
            session,expires,key=self.pairing.get(uid,("",0,""))
            if token!=session or expires<time.monotonic():
                raise ValueError("Rozpocznij parowanie ponownie")
            step=await self.hass.async_add_executor_job(totp_check,key,msg.get("otp",""),time.time(),-1)
            if step<0:
                raise ValueError("Sprawdź kod z aplikacji")
            recovery=secrets.token_hex(16)
            profile.update(secret=key,step=step,recovery=hashlib.sha256(recovery.encode()).hexdigest())
        elif old.get("secret") and target!=uid:
            profile.update({k:old[k] for k in ("secret","step","recovery") if k in old})
        profile["digest"]=await self.hass.async_add_executor_job(self.derive,value,profile["salt"])
        if not self.valid_session(conn,token):
            raise PermissionError
        db.get("devices",{}).pop(target,None)
        db.setdefault("profiles",{})[target]=profile
        await self.password_store.async_save(db)
        self.two_factor={k for k,v in db["profiles"].items() if v.get("secret")}
        self.pairing.pop(target,None)
        self.sessions={k:v for k,v in self.sessions.items() if v[1]!=target}
        self.tickets.clear()
        record(self.data,dt_util.now(),"Logowanie · "+((user.name or uid) if target==uid else other.name or "Rodzic")+" · "+kind+(" + 2FA" if profile.get("secret") else ""),user.name or uid)
        await self.store.async_save(self.data)
        return {"recovery":recovery,"relogin":uid==target,"target":target,"kind":kind,"mfa":bool(profile.get("secret"))}


