class GuardianSetup extends HTMLElement {
  set hass(hass) {
    const pl = (hass.language || '').startsWith('pl')
    const t = (a,b) => pl ? a : b
    const sources = Object.values(hass.states).filter(s =>
      s.entity_id.startsWith('sensor.') && s.attributes.source === 'guardian_core')
    const ready = sources.some(s => s.attributes.control === true && !['unknown','unavailable'].includes(s.state))
    const key = [pl,ready,!!sources.length].join()
    if (key === this.last) return
    this.last = key
    const root = this.shadowRoot || this.attachShadow({mode:'open'})
    root.innerHTML = `<style>
      :host{display:block;background:#09132a;color:#f2f6ff;height:100%;overflow:auto;font:16px/1.5 system-ui}
      main{max-width:540px;margin:8vh auto;padding:24px}
      small{letter-spacing:2px;font-weight:700;color:#80d9ff}
      h1{font-size:clamp(26px,5vw,38px);line-height:1.15}
      p{color:#c6d5ed}section{background:#142240;border:1px solid #304369;padding:22px;border-radius:22px}
      a{display:block;color:#96dcff;padding:12px 0;font-weight:650}
      .primary{background:#8de7ff;color:#062139;text-decoration:none;border-radius:14px;text-align:center;padding:14px}
      footer{margin:22px 0;color:#bbc7de;font-size:14px}
    </style><main><small>PS5 PARENTAL CONTROL</small>
    <h1>${ready?t('Wykryto Guardian Core','Guardian Core detected'):sources.length?t('Sprawdź połączenie Core','Check the Core connection'):t('Połącz swoją PS5','Connect your PS5')}</h1>
    <section>
    ${ready?'':`<p>${sources.length?t('W Core sprawdź połączenie z PS5 i dodaj konto do sterowania.','Check your PS5 connection in Core and pair a control account.'):t('Nie widzę jeszcze danych z Core. Zainstaluj i uruchom aplikację, dodaj konto i sprawdź MQTT. Ten ekran odświeży się sam.','No Core data yet. Install and start the app, add your account and check MQTT. This screen updates automatically.')}</p>
    <a class="primary" href="https://github.com/nero-Ha/ps5-guardian-core#install" target="_blank" rel="noopener">${t('Jak uruchomić Core','Set up Core')} ↗</a>`}
    <p>${t('Otwórz integrację. Przy wpisie PS5 Parental Control wybierz','Open the integration. On the PS5 Parental Control entry select')} <b>⋮ → ${t('Konfiguruj ponownie','Reconfigure')}</b>. ${t('Potwierdź konsolę i profile, potem wróć do panelu.','Confirm the console and profiles, then return to this panel.')}</p>
    <a class="${ready?'primary':''}" href="/config/integrations/integration/ps5_guardian">${ready?t('Połącz konsolę','Connect console'):t('Sprawdź ponownie lub wybierz PS5 MQTT','Check again or select PS5 MQTT')} →</a>
    </section><footer>${t('Pomiar czasu i sterowanie są wyłączone.','Time tracking and controls are off.')}</footer></main>`
  }
}
if (!customElements.get('ps5-guardian-setup')) customElements.define('ps5-guardian-setup',GuardianSetup)
