"""First installation and explicit source changes. Never send console commands."""
import re
import time
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.helpers import selector, entity_registry as er
from .sources import core_pairs, validate, core_observation, available_consoles

class GuardianFlow(config_entries.ConfigFlow, domain="ps5_guardian"):
    VERSION = 1
    existing = None

    def pairs(self):
        return core_pairs(er.async_get(self.hass).entities.values())

    async def async_step_user(self, user_input=None):
        self._async_abort_entries_match({})
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=vol.Schema({}))
        return self.async_create_entry(title="PS5 Parental Control", data={"setup_pending": True})

    async def async_step_reconfigure(self, user_input=None):
        self.existing=self._get_reconfigure_entry()
        return await self.async_step_source(user_input)

    async def async_step_source(self, user_input=None):
        registered=self.pairs()
        pairs=available_consoles(self.hass.states, registered, time.time())
        if user_input:
            choice=user_input["choice"]
            if choice in pairs:
                self.selection=dict(power=choice,activity=pairs[choice],provider="core")
                return await self.async_step_profiles()
            if choice in ("core","mqtt"):
                self.selection=dict(provider=choice)
                return await self.async_step_manual()
        pl = self.hass.config.language == "pl"
        labels = {}
        for entity in pairs:
            name = self.hass.states.get(entity).attributes.get("friendly_name") or entity
            labels[entity] = f"Guardian Core · {name}" + (f" ({entity})" if len(pairs)>1 else "")
        labels["retry"] = "Szukaj ponownie" if pl else "Search again"
        labels["core"] = "Guardian Core · Wybierz ręcznie" if pl else "Guardian Core · Select manually"
        labels["mqtt"] = "PS5 MQTT"
        step = "source" if pairs else ("offline" if registered else "missing_core")
        default = next(iter(labels)) if len(pairs)==1 else "retry"
        if len(pairs)>1:
            field=vol.Required("choice")
        else:
            field=vol.Required("choice",default=default)
        return self.async_show_form(step_id=step, data_schema=vol.Schema({field:vol.In(labels)}),
            description_placeholders={"count":str(len(pairs))})

    async_step_offline = async_step_source
    async_step_missing_core = async_step_source

    async def async_step_manual(self,user_input=None):
        errors={}
        if user_input:
            self.selection.update(user_input)
            issue=validate(self.hass.states,self.selection,self.pairs())
            if not issue:
                return await self.async_step_profiles()
            errors["base"]=issue
        return self.async_show_form(step_id="manual",errors=errors,data_schema=vol.Schema({
            vol.Required(k):selector.EntitySelector(selector.EntitySelectorConfig(domain=d))
            for k,d in (("power","switch"),("activity","sensor"))}))

    async def async_step_profiles(self,user_input=None):
        errors={}
        if user_input:
            names=[user_input.get(k,"").strip() for k in ("first","second")]
            if (not names[0] or any(n and not re.fullmatch(r"[A-Za-z0-9_-]{1,32}",n) for n in names)
                    or names[0].casefold()==names[1].casefold()):
                errors["base"]="profiles"
            else:
                self.selection["profile_names"]=names
                return await self.async_step_confirm()
        prev=self.existing.data.get("profile_names",[]) if self.existing else []
        schema={vol.Required("first"):str,vol.Optional("second"):str}
        if prev:
            schema={vol.Required("first",default=prev[0]):str,vol.Optional("second",default=prev[1]):str}
        return self.async_show_form(step_id="profiles",errors=errors,data_schema=vol.Schema(schema))

    async def async_step_confirm(self,user_input=None):
        d=self.selection
        issue=validate(self.hass.states,d,self.pairs())
        if not issue and d["provider"]=="core":
            state=self.hass.states.get(d["power"]).state
            if core_observation(state,self.hass.states.get(d["activity"]),d["profile_names"],time.time())[0]=="gap":
                issue="unavailable"
        if user_input and user_input.get("accept") and not issue:
            data={**d,"verified_source":True}
            if self.existing:
                return self.async_update_reload_and_abort(self.existing,data_updates={**data,"setup_pending":False})
            return self.async_create_entry(title="PS5 Parental Control",data=data)
        return self.async_show_form(step_id="confirm",errors={"base":issue} if issue else {},
            description_placeholders={"power":d["power"],"activity":d["activity"],"profiles":" / ".join(filter(None,d["profile_names"]))},
            data_schema=vol.Schema({vol.Required("accept",default=False):bool}))
