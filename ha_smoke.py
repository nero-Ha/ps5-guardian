"""Run in an isolated HA container. No external device calls."""
import asyncio, tempfile, shutil
from pathlib import Path
from homeassistant.core import HomeAssistant
from homeassistant import loader, setup, config_entries
from homeassistant.const import __version__

async def main():
 print('HA',__version__,flush=True)
 with tempfile.TemporaryDirectory() as temp:
  shutil.copytree('custom_components',Path(temp)/'custom_components')
  hass=HomeAssistant(temp)
  loader.async_setup(hass)
  hass.config_entries=config_entries.ConfigEntries(hass,{})
  await hass.config_entries.async_initialize()
  try:
   flow=hass.config_entries.flow
   result=await flow.async_init('ps5_guardian',context={'source':'user'})
   print('Initial step',result['step_id'],flush=True)
   assert result['step_id']=='missing_core'
   hass.states.async_set('switch.demo','off')
   hass.states.async_set('sensor.demo','none',{'power':'STANDBY','device_status':'online'})
   for values in [{'choice':'mqtt'},{'power':'switch.demo','activity':'sensor.demo'},{'first':'Demo'},{'accept':True}]:
    result=await flow.async_configure(result['flow_id'],values)
    print(result['type'],result.get('step_id'),result.get('errors'),flush=True)
   entry=result['result']
   print('Entry',entry.state,flush=True)
   assert entry.state.value=='loaded'
   assert not hass.data['ps5_guardian'].data['enforce']
   assert await hass.config_entries.async_unload(entry.entry_id)
  finally:
   await hass.async_stop(force=True)
if __name__=='__main__':asyncio.run(main())
