"""Run only in the disposable CI container."""
import asyncio, tempfile, shutil, subprocess,sys
from pathlib import Path
from homeassistant.const import __version__
print('HA',__version__,flush=True)
component="""import traceback,asyncio
from pathlib import Path
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
async def async_setup(hass,config):
 async def run(event):
  try:
   flow=hass.config_entries.flow
   result=await flow.async_init('ps5_guardian',context={'source':'user'})
   print('Initial step',result['step_id'],flush=True)
   assert result['step_id']=='user'
   result=await flow.async_configure(result['flow_id'],{})
   entry=result['result']
   assert entry.state.value=='loaded' and entry.data['setup_pending']
   assert 'ps5_guardian' not in hass.data
   from homeassistant.components.lovelace.const import LOVELACE_DATA
   def junior_resources():
    return [r for r in hass.data[LOVELACE_DATA].resources.async_items() if 'guardian-time-card.js' in r['url']]
   assert len(junior_resources())==1 and junior_resources()[0]['type']=='module'
   result=await flow.async_init('ps5_guardian',context={'source':'reconfigure','entry_id':entry.entry_id})
   assert result['step_id']=='missing_core'
   hass.states.async_set('switch.demo','off')
   hass.states.async_set('sensor.demo','none',{'power':'STANDBY','device_status':'online'})
   for values in [{'choice':'mqtt'},{'power':'switch.demo','activity':'sensor.demo'},{'first':'Demo'},{'accept':True}]:
    result=await flow.async_configure(result['flow_id'],values)
    print(result['type'],result.get('step_id'),result.get('errors'),flush=True)
   assert result['type']=='abort' and not entry.data['setup_pending']
   for _ in range(100):
    if entry.state.value=='loaded' and 'ps5_guardian' in hass.data:
     break
    await asyncio.sleep(0.1)
   print('Entry',entry.state,flush=True)
   assert entry.state.value=='loaded'
   assert len(junior_resources())==1
   assert not hass.data['ps5_guardian'].data['enforce']
   assert await hass.config_entries.async_unload(entry.entry_id)
   await hass.async_add_executor_job(Path(hass.config.path("passed")).touch)
  except Exception:
   traceback.print_exc()
   for line in traceback.format_exc().splitlines()[-6:]:
    print("::error::"+line,flush=True)
  finally:
   hass.async_create_task(hass.async_stop())
 print("CI probe ready",flush=True)
 asyncio.get_running_loop().call_later(4,lambda: hass.async_create_task(run(None)))
 return True
"""
with tempfile.TemporaryDirectory() as temp:
 root=Path(temp)
 shutil.copytree("custom_components",root/"custom_components")
 probe=root/"custom_components"/"guardianprobe"
 probe.mkdir()
 (probe/"__init__.py").write_text(component)
 (probe/"manifest.json").write_text('{"domain":"guardianprobe","name":"CI probe","version":"1.0.0","dependencies":["frontend","panel_custom","http","websocket_api"]}')
 (root/"configuration.yaml").write_text("frontend:\nhttp:\nguardianprobe:\n")
 subprocess.run([sys.executable,"-m","homeassistant","--config",temp,"--skip-pip"],cwd=temp,timeout=45,check=True)
 assert (root/"passed").exists()


