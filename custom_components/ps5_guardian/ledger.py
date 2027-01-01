"""Local-day PS5 ledger. Only observed console uptime counts."""
from datetime import datetime, time, timedelta
from uuid import uuid4
from math import ceil


def initial(now):
    return dict(day=now.date().isoformat(), stamp=now.timestamp(), power="unknown",
                used=0, gap=0, game=0, uncertain=0, signal="gap", reason="",
                limits=[155]*7, enabled=False, child="",second=[155]*7,mode="shared",enforce=False,block="",
                cap=60, bonus=0, tasks={}, history=[], log=[])


def record(data, now, message, actor="System"):
    data["log"].insert(0, [now.isoformat(timespec="seconds"), actor, message])
    del data["log"][100:]


def breaks(p):
    return bool(p.get("play") and p.get("breaks",True))

def pause_info(d,now):
    p=d.get("plan",{})
    if not breaks(p):
        return None
    limit=p["play"]*60
    rest=p["rest"]*60
    streak=d.get("streak",0)
    left=max(0,ceil(limit-streak))
    due=not left
    if d["signal"] in ("uncertain","gap"):
        stage="unknown"
    elif due:
        stage="rest" if d["signal"]=="off" else "wait"
    elif 0<=now.timestamp()-d.get("rest_end",-999)<120 and d["signal"]=="off":
        stage="ready"
    else:
        stage="play"
    restriction=rule(d,now)
    return dict(stage=stage,play=limit,rest=rest,left=left,playing=bool(d.get("profiles")) or d.get("signal")=="unassigned",
                seconds=max(0,ceil(rest-d.get("idle",0))) if stage=="rest" else rest,
                restriction="" if restriction.startswith("Przerwa") else restriction)

def sample(data, now, power, signal, reason, restart=False, profiles=()):
    counters = data.setdefault("counts", [0,0,0])
    data.setdefault("mode","shared")
    data.setdefault("second",data["limits"].copy())
    data.setdefault("block","")
    data.setdefault("enforce",False)
    end = now.timestamp()
    if end < data["stamp"]:
        return
    previous = data["power"]
    cursor = data["stamp"]
    while cursor < end:
        local = datetime.fromtimestamp(cursor, now.tzinfo)
        tomorrow = local.date() + timedelta(days=1)
        midnight = datetime.combine(tomorrow, time.min, now.tzinfo).timestamp()
        stop = min(midnight, end)
        if restart or data["signal"] == "gap" or end - data["stamp"] > 90:
            data["gap"] += stop - cursor
            data["idle"]=0
        else:
            active = data.get("profiles", [])
            playing = bool(active) or data["signal"]=="unassigned"
            if playing:
                counters[0] += stop - cursor
                for index in active:
                    counters[index+1] += stop - cursor
            if previous == "on":
                data["used"] += stop - cursor
            if data["signal"] in ("game", "uncertain"):
                data[data["signal"]] += stop - cursor
            p=data.get("plan",{})
            if breaks(p):
                if playing:
                    data["idle"]=0
                    data["streak"]=data.get("streak",0)+stop-cursor
                elif previous=="off" and data["signal"]=="off":
                    data["idle"]=data.get("idle",0)+stop-cursor
                    if data["idle"]>=p["rest"]*60:
                        if data.get("streak",0)>=p["play"]*60:
                            data["rest_end"]=stop
                        data["streak"]=0
                else:
                    data["idle"]=0
        cursor = stop
        if stop == midnight:
            data["history"].insert(0, {k:data[k] for k in ("day","used","gap","bonus","game","uncertain")})
            del data["history"][30:]
            data["history"][0]["counts"] = counters.copy()
            counters[:] = [0,0,0]
            data.update(extension=0,extension2=0,day=tomorrow.isoformat(), used=0, gap=0, bonus=0, game=0, uncertain=0)
            data["tasks"] = {k:v for k,v in data["tasks"].items() if not v.get("extra")}
            data.pop("child_alert",None)
            data.pop("admin_alert",None)
            for task in data["tasks"].values():
                if task["status"] == "pending":
                    task["status"] = "open"
    if signal!="off":
        data["idle"]=0
        data.pop("rest_end",None)
    data.update(stamp=end, power=power, profiles=list(profiles))
    if data["reason"] != reason or previous != power or restart:
        record(data, now, reason)
    data.update(signal=signal, reason=reason)


def plan(d,now):
    day=now.date().isoformat()
    i=now.weekday()
    p=d.get("plan",{})
    vacation=p.get("start","") <= day <= p.get("until","")
    hours=p["holiday"] if vacation else p.get("hours",[["00:00","00:00"]]*7)[i]
    return dict(vacation=vacation,hours=hours,
                limits=[p["minutes"]]*2 if vacation else [d["limits"][i],d["second"][i]])

def validate_plan(p):
    if not isinstance(p,dict) or not isinstance(p.get("hours"),list) or len(p["hours"])!=7:
        raise ValueError("Uzupełnij wszystkie dni")
    for pair in p["hours"]+[p.get("holiday")]:
        if not isinstance(pair,list) or len(pair)!=2:
            raise ValueError("Podaj zakres godzin")
        for text in pair:
            if not isinstance(text,str) or len(text)!=5 or time.fromisoformat(text).strftime("%H:%M")!=text:
                raise ValueError("Sprawdź godziny")
    for k in ("start","until"):
        v=p.get(k)
        if not isinstance(v,str) or (v and datetime.strptime(v,"%Y-%m-%d").date().isoformat()!=v):
            raise ValueError("Sprawdź daty")
    if bool(p["start"])!=bool(p["until"]) or p["start"]>p["until"]:
        raise ValueError("Wybierz obie daty wakacji w poprawnej kolejności")
    minutes(p.get("minutes"))
    flag=p.get("breaks",bool(p.get("play")))
    if type(flag) is not bool:
        raise ValueError("Sprawdź przełącznik przerw")
    p=dict(p,breaks=flag)
    minutes(p.get("play"),1 if flag else 0)
    minutes(p.get("rest"),1)
    return {k:p[k] for k in ("hours","holiday","start","until","minutes","play","rest","breaks")}

def balances(data, now):
    a,b = (x*60 for x in plan(data,now)["limits"])
    a+=60*data.get("extension",0)
    b+=60*data.get("extension2",0)
    bonus = data["bonus"]*60
    return [max(0,ceil(limit-used)) for limit,used in zip(
        [a+bonus,a+bonus,b],data.get("counts",[0,0,0]))]

def remaining(data, now):
    left = balances(data,now)
    if data.get("mode") == "separate":
        if data.get("signal")=="unassigned":
            return max(left[1:])
        return min(left[i+1] for i in (data.get("profiles") or [0]))
    return left[0]

def rule(data, now):
    if data.get("block") == now.date().isoformat():
        return "Blokada do północy"
    start,end=plan(data,now)["hours"]
    clock=now.strftime("%H:%M")
    if start!=end and not (start<=clock<end if start<end else clock>=start or clock<end):
        return "Poza godzinami gry · " + start + "–" + end
    p=data.get("plan",{})
    if breaks(p) and data.get("streak",0)>=p["play"]*60:
        return f"Przerwa · jeszcze {ceil(p['rest']-data.get('idle',0)/60)} min w trybie spoczynku"
    if (data.get("profiles") or data.get("signal")=="unassigned") and remaining(data,now) == 0:
        return "Limit wykorzystany"
    return ""


def minutes(value, minimum=0):
    if type(value) is not int or not minimum <= value <= 1440:
        raise ValueError("Nieprawidłowa liczba minut")
    return value


def change(data, now, user, action, args):
    parent = user.is_admin
    if not parent and (user.id != data["child"] or action not in ("submit","extra")):
        raise PermissionError
    tasks = data["tasks"]
    if action in ("today","unlock","end"):
        if not parent or not data["enforce"]:
            raise ValueError("Włącz wykonywanie zasad")
        if action != "end":
            data["block"] = now.date().isoformat() if action == "today" else ""
        message = {"today":"Blokada do północy","unlock":"Zdjęto ręczną blokadę","end":"Zlecono uśpienie"}[action]
    elif action=="extend":
        value=minutes(args.get("minutes"),1)
        slot=args.get("slot",0)
        if slot not in (0,1) or (slot and data["mode"]!="separate"):
            raise ValueError("Sprawdź profil")
        key="extension2" if slot else "extension"
        data[key]=minutes(data.get(key,0)+value)
        label="wspólnie" if data["mode"]=="shared" else data.get("profile_names",["Profil 1","Profil 2"])[slot]
        message=f"Dziś +{value} min · {label}"
    elif action == "settings":
        if "plan" in args:
            new_plan=validate_plan(args["plan"])
            if new_plan!=data.get("plan"):
                record(data,now,"Godziny pn–nd " + ", ".join("-".join(pair) for pair in new_plan["hours"]) + f" · przerwy {'włączone' if breaks(new_plan) else 'wyłączone'} {new_plan['play']}/{new_plan['rest']} min · wakacje {new_plan['start']}–{new_plan['until']}" ,user.name or user.id)
            if breaks(new_plan)!=breaks(data.get("plan",{})):
                data.update(streak=0,idle=0)
                data.pop("rest_end",None)
            data["plan"]=new_plan
        mode = args.get("mode",data["mode"])
        second = args.get("second",data["second"])
        enforce = args.get("enforce",data["enforce"])
        if mode not in ("shared","separate") or type(enforce) is not bool or not isinstance(second,list) or len(second)!=7:
            raise ValueError("Sprawdź tryb limitów")
        data.update(mode=mode,second=[minutes(x) for x in second],enforce=enforce)
        limits = args.get("limits")
        if not isinstance(limits, list) or len(limits) != 7:
            raise ValueError("Wymagane limity dla 7 dni")
        cap = minutes(args.get("cap"))
        if cap < data["bonus"]:
            raise ValueError("Limit niższy niż przyznane już nagrody")
        if type(args.get("enabled")) is not bool or not isinstance(args.get("child"), str):
            raise ValueError("Sprawdź ustawienia")
        if args["enabled"] and (not args["child"] or not cap):
            raise ValueError("Wybierz konto dziecka i dodatni limit nagród")
        if data["child"] != args["child"]:
            data["tasks"] = {k:v for k,v in tasks.items() if not v.get("extra")}
            for task in tasks.values():
                if task["status"] == "pending":
                    task["status"] = "open"
        data.update(limits=[minutes(x) for x in limits], cap=cap,
                    enabled=args["enabled"], child=args["child"])
        message = "Zapisano plan · " + ", ".join(str(v) for v in limits) + " min · " + ("wykonywanie" if enforce else "obserwacja")
    elif not data["enabled"]:
        raise ValueError("Zadania są wyłączone")
    elif action == "extra":
        reward = args.get("minutes")
        if parent or type(reward) is not int or reward not in (5,10,15):
            raise ValueError("Wybierz 5, 10 lub 15 minut")
        if data["block"]==data["day"] or data["bonus"]+reward>data["cap"]:
            raise ValueError("Blokada lub za mało dostępnych minut")
        if any(t.get("extra") and t["status"]=="pending" for t in tasks.values()):
            raise ValueError("Rodzic już ma Twoją prośbę")
        if now.timestamp()-data.get("last_extra",0)<300:
            raise ValueError("Odczekaj 5 minut od poprzedniej prośby")
        data["last_extra"]=now.timestamp()
        tasks[uuid4().hex]=dict(title="Przedłużenie gry",reward=reward,status="pending",extra=True)
        message=f"Prośba o {reward} min"
    elif action=="remove_task":
        key=args.get("id")
        task=tasks.get(key) if isinstance(key,str) else None
        if not parent or not task or task.get("extra") or task["status"]!=args.get("status"):
            raise ValueError("Zadanie zmieniło stan. Odśwież widok.")
        del tasks[key]
        for field in ("admin_alert","child_alert"):
            if data.get(field,"").partition(" · ")[2]==task["title"]:
                data.pop(field,None)
        message="Usunięto zadanie " + task["title"]
    elif action == "add":
        title = args.get("title")
        if not isinstance(title, str) or not 1 <= len(title.strip()) <= 100:
            raise ValueError("Podaj nazwę zadania")
        reward = minutes(args.get("reward"), 1)
        if reward > data["cap"]:
            raise ValueError("Nagroda przekracza dzienny limit")
        tasks[uuid4().hex] = dict(title=title.strip(), reward=reward, status="open")
        message = "Dodano zadanie " + title.strip()
    else:
        task = tasks.get(args.get("id"))
        if not task:
            raise ValueError("Brak zadania")
        if action == "submit" and not parent and task["status"] == "open":
            task["status"] = "pending"
            message = "Zgłoszono"
        elif action == "approve" and parent and task["status"] == "pending":
            if data["bonus"] + task["reward"] > data["cap"]:
                raise ValueError("Przekroczono dzienny limit nagród")
            data["bonus"] += task["reward"]
            task["status"] = "done"
            message = f"Przyznano {task['reward']} min za"
        elif action == "reject" and parent and task["status"] == "pending":
            task["status"] = "declined" if task.get("extra") else "open"
            message = "Odmowa" if task.get("extra") else "Do poprawy"
        else:
            raise ValueError("Zadanie zmieniło stan. Odśwież widok.")
        message += " " + task["title"]
    record(data, now, message, user.name or user.id)

