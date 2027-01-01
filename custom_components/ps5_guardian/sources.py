"""Pure validation and interpretation for Guardian Core over HA MQTT."""
import re

def is_video(title):
    return str(title or "").strip().casefold() in {"youtube","netflix","disney+","prime video","amazon prime video"}

def core_pairs(entries):
    groups = {}
    for e in entries:
        if e.platform != "mqtt" or e.disabled_by or not e.device_id:
            continue
        m = re.fullmatch(r"ps5_guardian_core_([0-9a-f]{12})_(power|reason)", str(e.unique_id))
        if not m:
            continue
        console, key = m.groups()
        if not e.entity_id.startswith("switch." if key=="power" else "sensor."):
            continue
        groups.setdefault((e.device_id,console),{})[key] = e.entity_id
    return {g["power"]:g["reason"] for g in groups.values() if len(g)==2}

def validate(states, data, pairs):
    power = states.get(data["power"])
    activity = states.get(data["activity"])
    if not power or not activity or power.state not in ("on","off") or activity.state in ("unavailable","unknown"):
        return "unavailable"
    a = activity.attributes
    if data["provider"]=="core":
        if pairs.get(data["power"])!=data["activity"] or a.get("source")!="guardian_core":
            return "mismatch"
        if a.get("control") is not True:
            return "disabled"
    elif data["power"] in pairs or a.get("device_status")!="online" or a.get("source")=="guardian_core":
        return "mismatch"
    if a.get("power")!=("AWAKE" if power.state=="on" else "STANDBY"):
        return "mismatch"
    return None

def core_observation(power, sensor, names, now):
    a = sensor.attributes if sensor else {}
    stamp = a.get("observed_at")
    if (not sensor or sensor.state in ("unknown","unavailable") or a.get("source")!="guardian_core"
            or not isinstance(stamp,(int,float)) or not 0<=now*1000-stamp<=40000
            or power not in ("on","off")):
        return "gap","Brak aktualnych danych Guardian Core",[]
    if power=="off" and sensor.state=="rest" and a.get("power")=="STANDBY":
        return "off","PS5 w spoczynku",[]
    if power!="on" or a.get("power")!="AWAKE" or sensor.state=="rest":
        return "gap","Niespójny stan zasilania PS5",[]
    if sensor.state=="reported" and is_video(a.get("game")):
        return "idle","Video",[]
    profile=str(a.get("profile") or "").casefold()
    active=[i for i,n in enumerate(names) if n and n.casefold()==profile]
    if sensor.state=="reported" and a.get("game") and len(active)==1:
        return "mqtt",names[active[0]]+" — "+str(a["game"]),active
    title = str(a.get("lan_title") or "").strip()
    if title and is_video(title):
        return "idle","Video",[]
    if sensor.state=="reported" and a.get("game") and not profile:
        return "unassigned","Gra bez profilu · "+str(a["game"]),[]
    if title and re.fullmatch(r"(?:PPSA|CUSA)\d{5}",str(a.get("lan_id") or ""),re.I):
        return "unassigned","Tytuł z PS5 bez profilu · "+title,[]
    if sensor.state=="no_title":
        return "idle","Brak zgłoszonej gry",[]
    return "uncertain","Brak jednoznacznej gry i profilu PSN",[]


def available_consoles(states, pairs, now):
    """Only suggest a registered, coherent, fresh console with control enabled."""
    ready = {}
    for power, activity in pairs.items():
        data = dict(provider="core", power=power, activity=activity)
        if validate(states, data, pairs):
            continue
        signal, _, _ = core_observation(states.get(power).state, states.get(activity), [], now)
        if signal != "gap":
            ready[power] = activity
    return ready
