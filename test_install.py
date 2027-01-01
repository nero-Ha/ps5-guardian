"""Offline first-run checks with HA boundaries replaced by fixtures."""
import asyncio, importlib.util, sys, time, types
from pathlib import Path
from unittest.mock import MagicMock,patch
from types import SimpleNamespace as S
import voluptuous as vol
folder=Path(__file__).parent/'custom_components/ps5_guardian'
class Flow:
 def __init_subclass__(cls,domain): pass
 def _async_abort_entries_match(self,x): pass
 def async_show_form(self,**kw): return kw
 def async_create_entry(self,**kw): return kw
ha=MagicMock()
ha.config_entries.ConfigFlow=Flow
helpers=MagicMock()
helpers.selector.EntitySelector.side_effect=lambda x:str
pkg=types.ModuleType('fixture')
pkg.__path__=[str(folder)]
with patch.dict(sys.modules,{'fixture':pkg,'homeassistant':ha,'homeassistant.helpers':helpers}):
 from fixture.config_flow import GuardianFlow
async def main():
 entries={}
 states={}
 helpers.entity_registry.async_get.return_value.entities=entries
 f=GuardianFlow()
 f.hass=S(config=S(language='pl'),states=states)
 assert (await f.async_step_user())['step_id']=='user'
 assert (await f.async_step_user({}))['data']=={'setup_pending':True}
 assert (await f.async_step_source())['step_id']=='missing_core'
 for k,e in [('power','switch.demo'),('reason','sensor.demo')]:
  entries[e]=S(entity_id=e,platform='mqtt',device_id='demo',disabled_by=None,unique_id='ps5_guardian_core_123456789abc_'+k)
 assert (await f.async_step_missing_core({'choice':'retry'}))['step_id']=='offline'
 states['switch.demo']=S(state='off',attributes={})
 states['sensor.demo']=S(state='rest',attributes=dict(source='guardian_core',observed_at=time.time()*1000,power='STANDBY',control=True))
 data=await f.async_step_offline({'choice':'retry'})
 assert data['data_schema']({})=={'choice':'switch.demo'}
 assert (await f.async_step_source({'choice':'switch.demo'}))['step_id']=='profiles'
 assert (await f.async_step_profiles({'first':'demo'}))['step_id']=='confirm'
 assert (await f.async_step_confirm({'accept':True}))['data']['verified_source']
 for provider in ['core','mqtt']:
  assert (await f.async_step_source({'choice':provider}))['step_id']=='manual'
  if provider=='mqtt':
   assert (await f.async_step_manual({'power':'switch.demo','activity':'sensor.demo'}))['errors']['base']=='mismatch'
   entries.clear()
   states['sensor.demo'].attributes=dict(device_status='online',power='STANDBY')
  assert (await f.async_step_manual({'power':'switch.demo','activity':'sensor.demo'}))['step_id']=='profiles'
 print('Fresh setup, retry, detection, explicit confirmation and manual selection OK')
if __name__=='__main__':asyncio.run(main())
