IcalCalendar gir Homey flytkort som kan utløses på kalenderavtalene dine

Oppsett

- Åpne innstillinger (konfigurer app)
    - Lim inn ical-lenken og gi den et navn
        - Velg om du vil filtrere hvilke avtaler som skal synkroniseres.
            - Merk: Når et filter er brukt, blir utløserne "Avtale slettet" og "Avtale slettet fra kalender" ikke evaluert
    - Velg om du ønsker automatisk kalendersynkronisering (standardinnstillingen er aktivert) (hvis deaktivert, må synkronisering gjøres via flytkort)
    - Velg intervallet for automatisk kalendersynkronisering (standardinnstillingen er hvert 15. minutt)
    - Endre dato-/tidsformat eller bruk standardverdiene (ditt valg)
        - Alle tokens som er supportert i "luxon.toFormat()" supporteres her også: https://moment.github.io/luxon/#/formatting?id=table-of-tokens
    - Velg om du vil ha neste avtaletagger per kalender eller ikke. Standard er av
- For å bli varslet om eventuelle synkroniseringsfeil, opprett en flyt med triggeren "Synkroniseringsfeil oppstått"

Hvordan finne Exchange Online ical-lenken

1. Gå til https://outlook.office.com/mail/inbox
2. Klikk på Innstillinger → Vis alle Outlook-innstillinger
3. Gå til Kalender → Delte kalendere
4. Publiser en kalender, klikk på ics-lenken og velg kopier kobling
5. Lim inn ical-lenken i innstillingene til Homey-appen

Hvordan finne Gmail ical-lenken

1. Gå til https://calendar.google.com/
2. Klikk på de tre dottene ved siden av kalenderen du ønsker å dele → Klikk Innstillinger og deling
3. Scroll helt ned til bunnen
4. Kopier lenken fra feltet Hemmelig adresse i iCal-format
5. Lim inn ical-lenken i innstillinger i Homey-appen

Hvordan finne Apple iCloud-lenken

De to første standard Apple iCloud-kalenderene ("Hjem" og "Arbeid") er ikke tilgjengelige for deling via en offentlig lenke, men kun ved personlig invitasjon (via e-post). Bare "nye" og "ikke-standard"-kalendere fra Apple iCloud fungerer gjennom den offentlige lenken.

1. Gå til https://www.icloud.com/calendar/, eller åpne Kalenderen på din iOS-enhet
2. Klikk på ikonet til høyre for navnet på kalenderen du vil legge inn (ikke "Hjem" eller "Arbeid")
3. Huk av "Ekstern kalender"
4. Kopier koblingen
5. Lim inn lenken i innstillingene i Homey-appen
    1. Det må være den orginale lenken (Apple Kalender skiller på store og små bokstaver i lenkene)

Legg til IcalCalendar-enhten

Legg til "IcalCalendar"-enheten for å følge med på hvor mange kalendere du har konfigurert, totalt antall hendelser for alle kalenderne dine, og siste synkroniseringstidspunkt og antall hendelser per konfigurerte kalender.

Tidssone for din kalender (*.ics)

Biblioteket som er brukt i denne appen for å parse dine kalendere, node-ical, bruker ikke attributten X-WR-TIMEZONE for å parse tidssoner. Istedenfor så brukes BEGIN:VTIMEZONE-seksjonene for å parse tidssoner.
Dette betyr at dersom leverandøren av din kalender bare bruker attributten X-WR-TIMEZONE, vil denne appen alltid gå utifra at dine kalenderoppføringer er i UTC!

Hvis hendelsene dine er opprettet med tidssonen "Customized Time Zone" (du vil se dette når du åpner .ics-filen), er hendelsene mest sannsynlig opprettet med riktig dato og klokkeslett og bør ikke ha en tidssone lagt til. Den lokale tidssonen vil derfor IKKE bli brukt på disse hendelsene!

Sync
- Avtaler hentes automatisk hvert 15. minutt (standard, kan endres)
- Handlingskortet "Synkroniser kalenderene" kan også brukes til å utløse en synkronisering (Må brukes for å synkronisere kalendere hvis automatisk synkronisering er deaktivert)

- Kun avtaler som ikke er startet ennå, eller avtaler som er startet men ikke fullført, og som har startdato innenfor 2 måneder eller mindre vil bli hentet (kan endres i innstillinger)
- Gjentagende avtaler der startdato er innenfor 2 måneder eller mindre vil bli hentet (kan endres i innstillinger)

Widget

Widgeten "Kommende avtaler" viser de neste kalenderhendelsene dine på Homey-dashbordet. Legg den til fra dashbord-redigeringen. I widget-innstillingene kan du velge hvor mange dager fremover som skal vises, om kalendernavnet skal vises, og maksimal høyde på widgeten. Velg en farge per kalender under app-innstillingene (Kalenderfarger) - widgeten bruker disse fargene på hver hendelse.

Widgeten oppdateres ved hver kalendersynkronisering. Trykk på oppdater-knappen nederst til høyre for å oppdatere manuelt - for eksempel etter at du har lagt til en ny kalender eller hvis widgeten ser utdatert ut.

Mer info og endringslogg finnes på GitHub
