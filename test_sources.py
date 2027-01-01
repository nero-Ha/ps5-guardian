import unittest, importlib.util, time
from pathlib import Path
from types import SimpleNamespace as S
spec=importlib.util.spec_from_file_location("sources",Path(__file__).parent/"custom_components/ps5_guardian/sources.py")
src=importlib.util.module_from_spec(spec);spec.loader.exec_module(src)
class Sources(unittest.TestCase):
 def setUp(self):
  self.s=S(state="reported",attributes=dict(profile="Demo",game="Game",power="AWAKE",source="guardian_core",observed_at=99000,control=True))
  self.states={"sensor.a":self.s,"switch.p":S(state="on")}
  self.data=dict(provider="core",power="switch.p",activity="sensor.a")
  self.entries=[S(platform="mqtt",disabled_by=None,device_id="A",entity_id=n,unique_id="ps5_guardian_core_123456789abc_"+k) for n,k in [("sensor.a","reason"),("switch.p","power")]]
 def test_renamed(self):
  self.assertIsNone(src.validate(self.states,self.data,src.core_pairs(self.entries)))
 def test_different_consoles(self):
  self.entries[0].device_id="B"
  self.assertEqual(src.validate(self.states,self.data,src.core_pairs(self.entries)),"mismatch")
 def test_offline(self):
  self.s.state="offline"
  self.assertEqual(self.read()[0],"uncertain")
 def read(self):return src.core_observation("on",self.s,["Other","Demo"],100)
 def test_profile(self):self.assertEqual(self.read()[2],[1])
 def test_stale(self):
  self.s.attributes["observed_at"]=100
  self.assertEqual(self.read()[0],"gap")
 def test_rest(self):
  self.s.state="rest";self.s.attributes['power']='STANDBY'
  self.assertEqual(self.read()[0],"gap")
  self.assertEqual(src.core_observation('off',self.s,[],100)[0],"off")
 def test_blocked(self):
  self.s.attributes['control']=False
  self.assertEqual(src.validate(self.states,self.data,src.core_pairs(self.entries)),'disabled')
 def test_no_profile(self):
  self.s.attributes['profile']='Unregistered'
  self.assertEqual(self.read()[0],"uncertain")
 def test_suggest_and_retry(self):
  pairs=src.core_pairs(self.entries)
  self.assertEqual(src.available_consoles(self.states,pairs,100),pairs)
  self.assertEqual(src.available_consoles(self.states,pairs,145),{})
  self.s.attributes['observed_at']=145000
  self.assertEqual(src.available_consoles(self.states,pairs,145),pairs)
 def test_no_unsafe_suggestion(self):
  self.s.attributes['control']=False
  self.assertEqual(src.available_consoles(self.states,src.core_pairs(self.entries),100),{})
  self.assertEqual(src.available_consoles(self.states,{},100),{})
 def test_shared_unknown_player(self):
  from datetime import datetime,timedelta
  spec=importlib.util.spec_from_file_location("ledger",Path(__file__).parent/"custom_components/ps5_guardian/ledger.py")
  m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
  self.s.state="offline"
  self.s.attributes.update(profile=None,game=None,lan_title="Example",lan_id="PPSA12345")
  signal,reason,players=self.read()
  self.assertEqual(signal,"unassigned")
  now=datetime(2026,1,1,12)
  d=m.initial(now);d.update(limits=[1]*7)
  for i in (0,30,60):
   t=now+timedelta(seconds=i)
   m.sample(d,t,"on",signal,reason,profiles=players)
  self.assertEqual(d["counts"],[60,0,0])
  self.assertTrue(m.rule(d,t))
  d["mode"]="separate"
  self.assertFalse(m.rule(d,t))
  self.s.attributes.update(lan_title="YouTube")
  self.assertEqual(self.read()[0],"idle")
