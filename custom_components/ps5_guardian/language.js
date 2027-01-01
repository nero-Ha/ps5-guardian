const labels = new Map(`Blokada do północy|Blocked until midnight
Obowiązkowa przerwa|Required break
Obowiązują ustawione godziny i limity.|Play hours and limits apply.
Do końca przerwy|Break ends in
Po przerwie nadal sprawdź limit i blokady.|Check limits and restrictions after the break.
Nie potwierdzono uśpienia|Rest mode not confirmed
Limit minął · tytuł nadal aktywny|Limit reached · game still running
Trwa próba uśpienia|Requesting rest mode
PS5 nadal włączona|PS5 still on
PS5 włączyła się przed końcem przerwy.|PS5 turned on before the break ended.
MQTT nadal zgłasza uruchomiony tytuł.|MQTT still reports a running game.
Minął wymagany czas odpoczynku.|Required break completed.
Tytuł aktywny|Game running
Opuścić ustawienia bez zapisywania zmian?|Leave without saving changes?
Zapisać limity? Zmniejszenie czasu może spowodować uśpienie konsoli.|Save limits? Reducing time may put the console into rest mode.
Włączyć automatyczne usypianie PS5 po limicie lub przy blokadzie?|Automatically put PS5 into rest mode after the limit or a block?
Wybierz osobę i uprawnienia.|Select a person and permissions.
Najpierw zapisz zmiany ustawień.|Save settings first.
Wyjdź|Exit
Hasło Guardiana|Guardian password
Powtórz identyczne hasło|Repeat the same password
✓ Hasła zgodne|✓ Passwords match
Wpisz co najmniej 12 znaków|Enter at least 12 characters
Hasła się różnią|Passwords do not match
Nie można odblokować|Unable to unlock
Potwierdź zmianę|Confirm change
Twój PIN|Your PIN
Twoje hasło|Your password
Trwa odświeżanie. Spróbuj ponownie.|Refreshing. Try again.
Najpierw ustaw PIN w zakładce Dzisiaj.|Set a PIN under Today first.
✓ Zapisano dostęp|✓ Access saved
Zapisano dostęp|Access saved
Usunięto zadanie|Task deleted
Wysłano do panelu dziecka|Sent to Junior
Zgłoszono do sprawdzenia|Submitted for review
Zwrócono zadanie do poprawy|Task returned for revision
Brak połączenia|Disconnected
Dotychczasowe hasło + PIN do zmian|Current password + PIN for changes
Nowe hasło|New password
Wpisane wartości się różnią.|Values do not match.
Poniedziałek|Monday
Wtorek|Tuesday
Środa|Wednesday
Czwartek|Thursday
Piątek|Friday
Sobota|Saturday
Niedziela|Sunday
Telefon użytkownika|User phone
Misja · zachęta i nagroda|Mission · encouragement and reward
Krótki · zadanie i minuty|Short · task and minutes
Dyskretny · bez treści i minut|Private · hide task and minutes
Sposób dostarczenia|Delivery
Standardowy · dźwięk telefonu|Standard · phone sound
Cichy · bez dźwięku|Silent
Otwarte ekrany użytkownika|Open user screens
Głośnik lub ekran|Speaker or display
Dostęp automatyczny|Automatic access
Zatwierdzanie zadań|Approve tasks
Zmiana limitów dziennych|Change daily limits
Konto niedostępne|Account unavailable
Pozostałe konta HA|Other HA accounts
Zapisanie odłączy kartę i wyłączy zadania.|Saving will disconnect the card and disable tasks.
Zadania wyłączone w ustawieniach nagród|Tasks disabled in rewards
Ekran wyłączony|Screen off
Głos wyłączony|Voice off
Dostęp|Access
＋ Dodaj kartę|＋ Add card
Włącz zadania|Enable tasks
Otwórz formularz|Open form
Następna scena|Next step
Wybierz sposób logowania|Choose sign-in method
Sprawdź i zapisz|Review and save
Powtórz pokaz|Replay
Odtwórz|Play
Niezapisane zmiany|Unsaved changes
Zapisano ustawienia|Settings saved
Karty Junior|Junior cards
Edytuj pulpit|Edit dashboard
Szukaj · PS5 Junior|Search · PS5 Junior
Wybierz konto HA|Choose HA account
Na pulpicie dziecka wybierz edycję i dodaj kartę. Wyszukaj PS5 Junior, wybierz jeden z trzech wyglądów i zapisz.|Edit your child’s dashboard. Add a card, search for PS5 Junior, choose a layout and save.
Wybierz login dziecka. Google Hub korzysta z niego przez wspólne konto Cast. Zapisz ustawienia.|Choose the child’s login. Google Hub uses the shared Cast account. Save your settings.
Połącz telefon z domowym Wi-Fi. Jeśli Home Assistant poprosi o logowanie, użyj własnego konta. Jeśli zobaczysz ostrzeżenie o certyfikacie, nie wpisuj danych.|Connect to home Wi-Fi and sign in with your HA account. Never enter credentials if you see a certificate warning.
Tylko na prywatnym urządzeniu. Po wylogowaniu z HA podaj kod ponownie.|Private devices only. Enter the code again after signing out of HA.
Kontrola co 30 s · kopia lokalna co 5 min. Alerty znajdziesz w powiadomieniach HA.|Checks every 30 seconds and local backups every 5 minutes. See HA notifications for alerts.
Zmiana karty blokuje panel od razu. Odświeżanie danych nie wydłuża sesji.|Switching tabs locks the panel. Refreshing data does not extend your session.
Najpierw włącz Authenticator poniżej. Przy następnym logowaniu zaznacz „Zapamiętaj to urządzenie”.|Enable Authenticator below and select Trust this device at your next sign-in.
Brak zaufanych urządzeń. Na prywatnym urządzeniu zaznacz tę opcję podczas logowania z 2FA.|No trusted devices. To trust a private device, select this option during 2FA sign-in.
Dostęp dla innej osoby zmienisz w Ustawieniach, w sekcji Rodzina.|Manage other people’s access in Settings → Family.
Dodaj klucz ręcznie w aplikacji jako PS5 Guardian. Wybierz kod czasowy. Nie udostępniaj klucza.|Add the key manually as PS5 Guardian in your authenticator. Choose time-based codes. Keep the key private.
Jednorazowo zastąpi kod z aplikacji. Przechowuj go poza HA. Przy logowaniu poczekaj na kolejny kod z aplikacji.|This code replaces one app code once. Store it outside HA. Wait for the next app code before signing in.
Dostęp przez konto Home Assistant. Na współdzielonym urządzeniu wyloguj się z HA po zakończeniu.|Access through Home Assistant. Sign out of HA after use on a shared device.
Liczymy czas, gdy dodatek zgłasza tytuł i jeden rozpoznany profil. Jeśli MQTT nie odróżnia gry od menu, pauzy lub filmu, ten czas też może się wliczać. Profil nie potwierdza, kto trzyma kontroler.|Tracking uses reported activity. Menus, paused games or videos may count if MQTT cannot distinguish them. A profile does not identify the person playing.
Mediana z dni bez braków i niepewnej aktywności. Nie zmienia limitów.|Median of days with complete and reliable readings. Does not change limits.
Takie same godziny pozwalają grać przez całą dobę. Poza wybranym przedziałem Guardian usypia całą konsolę, także podczas oglądania filmów, jeśli włączysz wykonywanie zasad.|Matching times allow all-day play. Outside these hours enforcement puts the console into rest mode, including during video playback.
Oba profile mają wspólną przerwę. Odliczanie zaczyna się po potwierdzeniu spoczynku PS5. Pauza w grze się nie liczy. Zmiany zatwierdź przyciskiem „Zapisz ustawienia”.|Breaks apply to both profiles. The countdown starts when rest mode is confirmed. Pausing a game does not count. Save to apply.
Plan zastępuje godziny i limit obu profili do końca wybranego dnia. Wyczyść obie daty, żeby go wyłączyć.|Overrides both profiles through the last selected day. Clear both dates to disable.
Wybierz telefon dziecka. Lista zawiera też telefony innych domowników.|Choose your child’s phone. Other household phones are also listed.
Zmiana konta dotyczy całego Juniora. Sprawdź zadania i wybierz ponownie urządzenia przed zapisem.|Changing the account affects all of Junior. Review tasks and select devices again.
Telefon decyduje o dźwięku i widoczności na blokadzie. Tryb dyskretny ukrywa szczegóły wiadomości.|Your phone controls sound and lock-screen visibility. Private mode hides message details.
Wybór urządzenia kieruje wiadomość na ten ekran niezależnie od zalogowanego konta. Działa przy otwartym HA. Nie zastępuje powiadomienia na telefonie.|Messages go to this screen regardless of who is signed in.
Piper mówi raz, bez nazwy zadania. Pomija muzykę. Na Hubie może przerwać obraz. Wybierz odtwarzacz obsługujący mowę z HA.|Piper speaks once without naming the task. Skips music playback. Voice can interrupt the Hub display. Choose a player supporting HA speech.
Tu przychodzą zgłoszenia wykonania i prośby o dodatkowe minuty.|Completed tasks and requests for extra time arrive here.
Po odblokowaniu telefonu uprawniony rodzic może przyznać minuty bez PIN-u lub odesłać zadanie do poprawy. Przyciski wygasają po 30 min, o północy, po zapisie ustawień lub restarcie. Prośby o czas bez zadania rozpatrujesz w panelu.|An authorised parent can award minutes or return a task after unlocking the phone without entering a PIN. Buttons expire after 30 minutes, at midnight, on settings changes or after restarting. Review separate time requests in the panel.
Przykład po przytrzymaniu powiadomienia. Wygląd zależy od iOS.|Touch and hold the notification for a preview. Appearance varies by iOS version.
Prośby i nagrody korzystają z tego samego dziennego limitu. Dziecko może wysłać jedną prośbę naraz, co 5 minut.|Requests and rewards share a daily allowance. Only one pending request is allowed, at least five minutes apart.
Minuty zostaną doliczone po Twoim zatwierdzeniu w zakładce Zadania.|Minutes are awarded when you approve the task under Tasks.
Wybierz konto w Junior, włącz zadania i zapisz ustawienia. Tutaj pojawi się formularz nowego zadania.|Choose an account under Junior, enable tasks and save. The new task form will appear here.
Kto poza Tobą ma dostać pełny panel Guardiana jako administrator HA?|Which other HA administrators should have full Guardian access?
Nowy administrator czeka na Twoją zgodę. Zaznaczasz go poniżej.|New administrators need your approval. Select them below.
Każdy obecny i przyszły administrator HA dostaje dostęp bez Twojej dodatkowej zgody.|All current and future HA administrators receive access automatically.
Jesteś jedynym administratorem HA. Nowe konta administratorów pojawią się tutaj.|You are the only HA administrator. New administrators will appear here.
Może zmieniać zasady gry, przyznawać czas, zatwierdzać zadania i usypiać PS5. Nadal potrzebuje hasła Guardiana i PIN-u do zmian. Tylko Ty zarządzasz dostępem. Konto dziecka jest wykluczone.|Administrators can change rules, award minutes, approve tasks and put PS5 to rest. Guardian authentication still applies. Only the owner manages access. The child account is excluded.
Do rozpatrywania próśb o czas zaznacz „Zatwierdzanie zadań” i „Dodatkowe minuty”. Każdy rodzic widzi stan PS5 i pozostały czas.|To review time requests select both Approve tasks and Extra minutes.
Jak zdobyć minuty?|How to earn minutes
Dziś obowiązuje blokada. Nowy dzień zaczyna się o północy.|Blocked today. A new day starts at midnight.
Wyślij do sprawdzenia rodzicowi.|Send to your parent for review.
Prośba wysłana · czekam na decyzję rodzica|Request sent · waiting for your parent
Poproś o dodatkowy czas|Ask for extra time
Brak dostępnych minut nagrody|No reward minutes left
Sprawdź połączenie|Check connection
Prośba wysłana · czekam na rodzica|Request sent · waiting for your parent
Kontrola rodzicielska|Parental control
Zablokowano|Locked
Zablokuj|Lock
Odblokuj|Unlock
Panel rodzica|Parent panel
Wejdź do panelu|Open panel
Bezpieczne logowanie|Secure sign-in
Guardian wymaga HTTPS, zanim wpiszesz PIN lub hasło.|Use HTTPS before entering your Guardian PIN or password.
Jak otworzyć panel?|How do I open the panel?
Zapamiętaj to urządzenie|Trust this device
Pamiętaj przez|Remember for
PIN · 6 cyfr|6-digit PIN
Powtórz PIN|Repeat PIN
Anuluj|Cancel
Potwierdź|Confirm
Stan ochrony|Protection status
Blokada panelu|Panel lock
Po bezczynności|After inactivity
Zapisz czas blokady|Save timeout
Cofnij zaufanie|Remove trust
Cofnij wszystkim moim urządzeniom|Remove all my trusted devices
Jak działa ochrona konta?|How is my account protected?
Logowanie rodzica|Parent sign-in
Dla kogo|For
Moje konto|My account
Sposób wejścia|Sign-in method
Hasło · 12–128 znaków|Password · 12–128 characters
PIN · 4–12 cyfr|PIN · 4–12 digits
Nowe dane|New credentials
Powtórz|Repeat
Połącz Authenticator|Link Authenticator
Kod z aplikacji|Authenticator code
Zapisz logowanie|Save sign-in settings
Zapisz kod awaryjny|Save recovery code
Zapisano bezpiecznie|Saved securely
Odrzuć|Decline
Uśpij PS5|Rest PS5
Brak zgłoszeń do zatwierdzenia|No pending requests
Minuty na dzień|Minutes per day
Zapisz limity|Save limits
Czas gry dzisiaj|Play time today
Wykorzystano|Used
Nagrody|Rewards
Niepewny czas|Unconfirmed time
Do północy · przerwy i blokady nadal obowiązują|Until midnight · breaks and restrictions still apply
Zadania|Tasks
Otwórz →|Open →
Ostatnie wydarzenia|Recent events
Historia →|History →
Brak wpisów|No entries
Ustaw PIN rodzica|Set parent PIN
Szczegóły pomiaru|Tracking details
OSTATNIE 7 ZAPISANYCH DNI · OBA PROFILE|LAST 7 RECORDED DAYS · BOTH PROFILES
Podsumowania dzienne|Daily summaries
Ostatnie zdarzenia|Recent events
Zadania i prośby|Tasks and requests
Usuń|Delete
Brak zadań|No tasks
Tylko panel|Panel only
Od|From
Do|To
Czas gry|Play time
Jak liczyć czas?|How should time be counted?
Jeden limit dla obu profili|Shared limit
Osobny limit dla każdego|Separate limits
Plan tygodnia · minuty dziennie|Weekly plan · minutes per day
Dzień|Day
Godziny gry|Play hours
Obowiązkowe przerwy|Required breaks
Gra (min)|Play (min)
Przerwa (min)|Break (min)
Wakacje|Holidays
Początek|Start
Ostatni dzień|Last day
Minuty dziennie|Daily minutes
Co zrobić po upływie czasu?|When time runs out
Usypiaj PS5 automatycznie|Automatically put PS5 in rest mode
Karta Junior|Junior card
Login w Home Assistant|Home Assistant user
Bez dostępu do Junior|No Junior access
Jak dodać kartę Junior?|How do I add a Junior card?
Edytuj pulpit → Dodaj kartę → wpisz|Edit dashboard → Add card → search for
. Wybierz wygląd i zapisz.|. Choose a design and save.
Telefon i Google Hub|Phone and Google Hub
Telefon dziecka|Child’s phone
Zadania i nagrody →|Tasks and rewards →
Powiadomienia →|Notifications →
Zadania i nagrody|Tasks and rewards
Włącz zadania i prośby o czas|Enable tasks and time requests
Dzienny limit nagród|Daily reward limit
Maksymalna liczba minut dziennie|Maximum daily minutes
Jak działa nagroda?|How do rewards work?
Powiadomienia|Notifications
Wiadomość na telefon|Phone notification
PS5 Parental Control · przykład|PS5 Parental Control · example
Pokazuj przez 20 sekund|Show for 20 seconds
Powiedz o nowym zadaniu|Announce new tasks
Decyzje z powiadomienia|Approve from notifications
Podgląd na iPhonie|iPhone preview
HOME ASSISTANT · teraz|HOME ASSISTANT · now
Zadanie do zatwierdzenia|Task awaiting approval
Zapisz ustawienia|Save settings
Nowe zadanie dla dziecka|New task
Co trzeba zrobić?|What needs doing?
Nagroda w minutach|Reward in minutes
Wyślij dziecku|Send task
Opcje zaawansowane|Advanced options
Niezapisany wybór|Unsaved selection
Administratorzy HA|HA administrators
Wybieram sam|Select manually
Wszyscy automatycznie|Everyone automatically
Stały dostęp|Permanent access
Bez zmian|Unchanged
Co może administrator?|What can admins do?
Zapisz wybór|Save selection
Cofnij|Undo
Dostęp rodziców|Parent access
Osobne uprawnienia w Guardianie|Separate Guardian permissions
Zmień|Change
Odbierz dostęp|Revoke access
Wybierz osobę|Select a person
Wymagaj PIN-u lub hasła Guardiana|Require Guardian PIN or password
Tylko konto HA · bez dodatkowego hasła|HA account only · no additional password
Zapisz dostęp rodzica|Save parent access
Jak rodzic otwiera panel?|How does a parent open the panel?
Na swoim koncie HA otwiera|From their HA account, open
Wstecz|Back
Dalej →|Next →
Gotowe|Done
Pokaż gdzie|Show me
Dodaj rodzica|Add parent
Dzisiaj|Today
Start|Home
Historia|History
Ustawienia|Settings
Bezpieczeństwo|Security
Zasady aktywne|Rules active
Tryb obserwacji|Monitoring only
Pozostało wspólnie|Shared time left
Pozostało|Time left
Naliczanie aktywne|Counting
Pomiar wstrzymany|Tracking paused
Brak aktualnych danych|No recent data
PS5 w spoczynku|PS5 in rest mode
Brak zgłoszonej gry|No game reported
Wspólny czas|Shared time
Cała doba|All day
Włączona|On
Spoczynek|Rest mode
Brak danych|No data
Aktywność|Activity
Źródło pomiaru|Data source
Po wyczerpaniu czasu|When time runs out
Próba uśpienia|Request rest mode
Tylko obserwacja|Monitoring only
Zablokuj na dziś|Block for today
Zdejmij blokadę|Unblock
wykorzystano|used
Gra uruchomiona|Game running
Brak potwierdzenia|Unconfirmed
Wykorzystano dziś|Used today
Pozostały czas|Time left
Trwa przerwa|Break
Przerwa|Break
Do przerwy|Next break
do przerwy|Next break
do końca przerwy|Break
Przerwy|Breaks
bez przerw|Breaks off
brak danych|No data
zaliczona|Completed
spoczynek|Rest mode
kontrola PS5|PS5 check
Spoczynek potwierdzony|Rest confirmed
Odliczanie wstrzymane|Countdown paused
Przerwy wyłączone|Breaks off
Zbliża się przerwa|Break soon
Czas na przerwę|Time for a break
Koniec przerwy|Break over
Możesz wrócić|You can play
Blokada na dziś|Blocked today
Sprawdzam…|Checking…
Koniec czasu|Time is up
Odpoczynek|Break
Uruchomiono|Running
PS5 włączona|PS5 on
Plan dnia|Today's plan
Stan PS5 niepotwierdzony|PS5 status unconfirmed
Czekam na dane Guardiana|Waiting for Guardian
Wspólny limit|Shared limit
Twój limit|Your limit
Łączenie…|Connecting…
Wykonałem|Done
Wysyłanie…|Sending…
Prośba wysłana|Request sent
Zadania wyłączone|Tasks off
Limit nagród na dziś|Daily reward limit
Sprawdź dostęp|Check access
Rodzic → Ustawienia → Junior. Wybierz konto dziecka i zapisz. Karta odświeży się sama.|Parent panel → Settings → Junior. Select the child’s account and save. This card refreshes automatically.
Ponawiam połączenie…|Reconnecting…
Limity i przerwy|Limits and breaks
Konto i Google Hub|Account and Google Hub
Nagrody i prośby|Rewards and requests
Telefon, ekran i głos|Phone, screen and voice
Rodzina|Family
Dostęp i role|Access and roles
Konto przypisane|Account linked
Brak konta|No account
Do zapisania|Unsaved
Brak dostępu|No access
Wybierz konto|Select account
Wybierz konto Junior →|Select Junior account →
Wybierz konto do podglądu czasu i przerw. Dostęp obejmuje też wspólne ekrany Cast z kartą Junior.|Choose an account for play time and breaks. This includes shared Cast screens running Junior.
Google Hub czeka na konto. Wybierz login dziecka powyżej i zapisz.|Google Hub needs an account. Choose the child’s login above and save.
Karty są zarejestrowane. Odśwież pulpit.|Cards registered. Refresh your dashboard.
Dodaj moduł w zasobach pulpitu, jeśli brakuje kart.|If cards are missing, add the module to dashboard resources.
▷ Pokaż krok po kroku|▷ Show walkthrough
Na telefonie otwórz pulpit z kartą Junior na tym samym koncie.|Open the Junior dashboard on the phone using the same account.
Home Assistant Cast używa wspólnego konta. Wszystkie ekrany Cast z kartą Junior mogą zobaczyć dane i zgłaszać zadania lub prosić o czas, gdy zadania są włączone.|Cast uses a shared account. All Cast screens with Junior can see data and submit tasks or time requests when tasks are enabled.
Dziecko zgłasza wykonanie zadania. Minuty doliczymy dopiero po Twojej zgodzie.|Your child reports completion. Minutes are awarded only after your approval.
Pon|Mon
Wt|Tue
Śr|Wed
Czw|Thu
Pt|Fri
Sob|Sat
Niedz|Sun
Razem|Shared
Hasło|Password
Powtórz hasło|Repeat password
Ustaw hasło rodzica|Set parent password
Ustaw hasło i otwórz|Set password and open
Wpisz hasło Guardiana, aby przejść do ustawień.|Enter your Guardian password to continue.
Wybierz osobne hasło Guardiana dla uprawnionych rodziców. Minimum 12 znaków.|Choose a separate Guardian password for parents. At least 12 characters.
Uśpij PS5, żeby rozpocząć odliczanie.|Put PS5 in rest mode to start the countdown.
Tyle zostało do powrotu do gry. Zostaw PS5 w spoczynku.|Time until you can play again. Keep PS5 in rest mode.
Dobra robota! Możesz ponownie włączyć PS5.|Great job! You can turn your PS5 back on.
Sprawdzam stan PS5|Checking PS5
Czekam na potwierdzenie konsoli.|Waiting for console confirmation.
Oczekuje na wykonanie|To do
Do zatwierdzenia|Pending approval
Zatwierdź|Approve
Wyłączone · bez obowiązkowych przerw|Off · no mandatory breaks
Włączone|On
Wyłączone|Off
Brak danych PS5|No PS5 data
Zasilanie PS5|PS5 power
Aktywność MQTT|MQTT activity
Niepewna aktywność|Unconfirmed activity
Tylko obserwacja. Guardian liczy czas i pokazuje wynik. Nie usypia konsoli ani nie restartuje dodatku.|Monitoring only. Guardian tracks time without putting PS5 to rest or restarting the app.
Oba profile korzystają z jednej puli. Przy 120 minutach, po godzinie na jednym profilu zostaje godzina na obu łącznie.|Both profiles share one limit. Using one hour of a two-hour limit leaves one hour for both profiles combined.
Każdy profil ma własną pulę. Gdy zmienisz profil, Guardian liczy czas drugiego profilu.|Each profile has its own time allowance.
Po wyczerpaniu limitu lub blokadzie Guardian próbuje uśpić całą konsolę. Gdy PS5 nadal działa, może ponowić próbę i sprawdzić wynik.|Guardian requests rest mode when time runs out or a block applies. It can retry and verify the console state.`.split("\n").map(row=>row.split("|")))
function english(text){
 const s=text.trim()
 if(!s)return text
 const result=labels.get(s)||s.replace(/^Usunąć zadanie „(.*)”[?] Przyznane minuty pozostaną.$/,"Delete task “$1”? Awarded minutes will stay.").replace(/Zapisać dostęp[?]$/,"Save access?").replace(/Odebrać dostęp · /,"Revoke access · ").replace(/^Trening · (.*)$/,(_,label)=>"Practice · "+(labels.get(label)||label)).replace(/^Limit dzienny · /,"Daily limit · ").replace(/^Dziś \+/,"Today +").replace(/% zostało$/,"% left").replace(/^Gra · (\d+) min → (\d+) min przerwy$/,"Play · $1 min → $2 min break").replace(/^Po (\d+) min gry odpocznij (\d+) min\.$/,"After $1 min of play, rest for $2 min.").replace(/^Trening · /,"Practice · ").replace(/ · Tylko obserwacja$/," · Monitoring only").replace(/^Zapisz grę. Przerwa potrwa (\d+) min\.$/,"Save your game. Break for $1 min.")
 return text.replace(s,()=>result)
}
export function guardianLanguage(root,locale,select){
 const key="ps5_guardian_language",cache=new WeakMap()
 let mode,active=false
 const preference=()=>{try{return localStorage.getItem(key)||"auto"}catch{return "auto"}}
 function translate(node){
  if(node.nodeType===1&&node.matches("style,script,input,textarea,code,#who,#title,#guardianLang,.game b,.quest b,.line b,.brief b,select[name=child]"))return
  if(node.nodeType===3){
   const prev=cache.get(node),current=node.data
   const original=prev?.result===current?prev.original:current
   const result=mode==="en"?english(original):original
   if(current!==result){cache.set(node,{original,result});node.data=result}
   return
  }
  for(const child of node.childNodes)translate(child)
 }
 const observer=new MutationObserver(records=>{
  for(const r of records){
   if(!r.target.isConnected)continue
   if(r.target.parentElement?.closest("style,script,code,#who,#title,.game b,.quest b,.line b,.brief b,select[name=child]"))continue
   translate(r.target)
  }
 })
 function refresh(){
  const pref=preference(),newMode=pref==="auto"?(locale()||navigator.language||"pl").startsWith("pl")?"pl":"en":pref
  if(select)select.value=pref
  if(newMode===mode)return
  mode=newMode
  translate(root)
 }
 if(select)select.onchange=()=>{try{localStorage.setItem(key,select.value)}catch{}refresh();window.dispatchEvent(new Event("guardian-locale"))}
 return {text:s=>mode==="en"?english(s):s,refresh,start(){if(active)return;active=true;mode=null;refresh();observer.observe(root,{childList:true,subtree:true,characterData:true});window.addEventListener("guardian-locale",refresh);window.addEventListener("storage",refresh)},
 stop(){active=false;observer.disconnect();window.removeEventListener("guardian-locale",refresh);window.removeEventListener("storage",refresh)}}
}
