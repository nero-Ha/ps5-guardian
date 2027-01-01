<p align="center"><img src="custom_components/ps5_guardian/brand/icon.png" width="112" alt="Guardian"></p>

# PS5 Parental Control · Parental controls for Home Assistant

**0.9.7 · Public test version** — Polish parent panel and Junior card with partial English translation, Polish and English setup. One console and up to two PSN profile names. Independent project, not affiliated with Sony. For new installations. Do not overwrite a private development installation.

[Add this custom repository to HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=nero-Ha&repository=ps5-guardian&category=integration) · [Guardian Core app](https://github.com/nero-Ha/ps5-guardian-core)

## Instalacja

1. W HACS otwórz menu ⋮ → Niestandardowe repozytoria. Wklej https://github.com/nero-Ha/ps5-guardian i wybierz typ **Integracja**. Pobierz PS5 Parental Control. Uruchom ponownie Home Assistant.
2. Dodaj integrację PS5 Parental Control w Urządzeniach i usługach. Otwórz panel z paska bocznego. Bez źródła nie działa pomiar ani sterowanie.
3. Wybierz jedno źródło. Zalecany [PS5 Guardian Core 0.6.0+](https://github.com/nero-Ha/ps5-guardian-core#install) instalujesz ze sklepu aplikacji Home Assistant. Sparuj PS5, włącz sterowanie i wykrywanie MQTT. Alternatywnie użyj działającego PS5 MQTT. Nie uruchamiaj obu kontrolerów jednocześnie do sterowania tą samą konsolą.
   W panelu otwórz integrację → ⋮ przy wpisie PS5 Parental Control → Konfiguruj ponownie. Wykrywanie korzysta z rejestru encji MQTT. Przy braku wyniku sprawdź wersję Core, brokera i stan PS5. Ręczny wybór Core też wymaga zarejestrowanej pary encji z jednej konsoli. PS5 MQTT wymaga encji zasilania i aktywności z atrybutami device_status, power, players i title_id.
4. Wpisz nazwy profili PSN w kolejności zgodnej z limitami. Zatwierdź źródło. Otwórz panel administratora przez HTTPS. Ustaw własne zabezpieczenie i sprawdź liczniki przed włączeniem egzekwowania limitów. Ustawienia początkowe nie włączają automatycznego usypiania.
5. W **Ustawienia → Junior** wybierz konto dziecka i zapisz. Licznik działa bez zadań. **Zadania** włączają zgłoszenia i nagrody. W **Powiadomieniach** wybierasz urządzenia. W standardowym trybie zasobów karty rejestrują się automatycznie. Odśwież pulpit → Edytuj → Dodaj kartę → PS5 Junior. Wybierz Kosmos, Orbita lub Puls. W trybie YAML dodaj zasób modułu `/ps5_guardian_static/guardian-time-card.js?v=097`. Typy kart to `custom:guardian-time-card`, `custom:guardian-orbit-card` i `custom:guardian-pulse-card`. Powiadomienia i głos są opcjonalne. Głos wymaga encji tts.piper. Link powiadomienia dziecka otwiera domyślny pulpit HA. Ekrany HA Cast korzystają ze wspólnego konta i mogą zgłaszać zadania po powiązaniu dziecka. Nagrody wymagają zatwierdzenia rodzica.

```yaml
type: custom:guardian-time-card
```

## Installation and limitations

Install Core 0.6.0+ separately from the HA Apps store with MQTT discovery, pairing and control enabled, or use PS5 MQTT. Add this repository to HACS as an Integration, download and restart HA. Add PS5 Parental Control under Devices & services. Select a detected console or choose power and activity manually. Enter PSN names in the correct order and confirm. Use HTTPS for the parent panel. Test in monitoring mode before enforcing limits.

Rules and counters run locally inside Home Assistant. No separate YAML automation is required. PSN login and title/profile reporting depend on Sony and internet access. Installation downloads dependencies. Phone notifications may use external services. LAN power detection alone does not identify the player. A reported title may be paused. Missing, stale or ambiguous data may cause undercounting. Standby requests can fail. This is not a guaranteed lock, full shutdown or a substitute for console parental controls. Protect the MQTT broker and HA accounts. Keep backups private. Do not post credentials, device identifiers or personal logs in issues.

Offline checks: install voluptuous in an isolated Python environment, run `python test_install.py` and `python -m unittest test_sources`. Tests use simulated HA registry and devices. A clean HA installation with real hardware is still required for end-to-end validation.

### 0.9.1
With Core 0.6.1, named LAN titles with PPSA/CUSA IDs can count against shared time without a known profile. Known video apps are excluded. Other apps or paused games may count. Separate profile balances are not charged for unidentified players. No title from either source means no inferred gameplay.
