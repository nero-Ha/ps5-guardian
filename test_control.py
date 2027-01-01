"""Offline controller test. No physical console or network calls."""
from unittest.mock import MagicMock,AsyncMock,patch
from types import SimpleNamespace as S
from datetime import datetime,timedelta,timezone
import asyncio,sys
modules={k:MagicMock() for k in ('homeassistant','homeassistant.components','homeassistant.components.http','homeassistant.helpers','homeassistant.helpers.event','homeassistant.helpers.storage','homeassistant.util')}
with patch.dict(sys.modules,modules):
 from custom_components.ps5_guardian import Guardian,dt_util
async def run(outcome,anonymous=False):
 now=datetime(2026,1,5,12,tzinfo=timezone.utc)
 ha=MagicMock()
 ha.services.async_call=AsyncMock()
 entry=S(data=dict(power='switch.demo',activity='sensor.demo',profile_names=['Demo',''],provider='core',verified_source=True))
 g=Guardian(ha,entry)
 for k in ['store','password_store','snapshot']:
  setattr(g,k,S(async_load=AsyncMock(return_value=None),async_save=AsyncMock()))
 def state(seconds,mode='reported'):
  dt_util.now.return_value=t=now+timedelta(seconds=seconds)
  attrs=dict(profile='Demo',game='Game',power='STANDBY' if mode=='rest' else 'AWAKE',source='guardian_core',control=True,observed_at=t.timestamp()*1000)
  if anonymous and mode=='reported':
   mode='offline'
   attrs.update(profile=None,game=None,lan_title='Example',lan_id='PPSA12345')
  ha.states.get.side_effect={'switch.demo':S(state='off' if mode=='rest' else 'on',attributes={}), 'sensor.demo':S(state=mode,attributes=attrs)}.get
 state(0)
 await g.start()
 assert not g.data['enforce']
 cast=S(id='cast',is_active=True,is_admin=False,is_owner=False,system_generated=True)
 ha.config_entries.async_entries.return_value=[S(data={'user_id':'cast'})]
 async def denied(action,card=True):
  try:
   await g.request(cast,action,{},card=card)
  except PermissionError:
   return
  raise AssertionError(action)
 await denied('read')
 g.data.update(child='kid',enabled=False)
 status=await g.request(cast,'read',{},card=True)
 assert status['cast_view'] and not status['admin'] and not status['enabled']
 assert status['left']>0 and not status['tasks']
 await denied('read',False)
 await denied('approve')
 cast.id='unrelated'
 await denied('read')
 g.data.update(child='')

 g.data.update(enforce=True,limits=[1]*7)
 for t in (15,30,45,60):
  state(t)
  await g.tick(object())
  assert ha.services.async_call.await_count==int(t==60)
 assert g.data['counts']==[60,0 if anonymous else 60,0]
 assert ha.services.async_call.await_args.args==('switch','turn_off',{'entity_id':'switch.demo'})
 for t in (75,90,105,120,135,150):
  state(t,outcome)
  await g.tick(object())
 calls=[a.args[:2] for a in ha.services.async_call.await_args_list]
 assert calls.count(('switch','turn_off'))==(2 if outcome=='reported' else 1),calls
 assert (('persistent_notification','create') in calls)==(outcome!='rest'),calls
 assert not g.job
 print(outcome,calls)
if __name__=='__main__':
 for mode in ['rest','reported','unavailable']:
  for anonymous in [False,True]:asyncio.run(run(mode,anonymous))
