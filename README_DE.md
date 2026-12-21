# REDSHIELD SECURITY – eigener Shop

## Was enthalten ist
- Öffentliche Shop-Seite im Schwarz-Rot-Design
- Produktliste mit Beispielprodukten
- Warenkorb
- Bestellanfrage mit Name, E-Mail, Discord-Name und Nachricht
- Speicherung der Bestellungen auf dem Server in `data/store.json`
- Admin-Panel unter `/admin`, geschützt durch einen serverseitig geprüften Admin-Code
- Bestellübersicht mit Kundendaten, Artikeln, Gesamtbetrag und Status
- Status ändern: Neu, In Bearbeitung, Wartet auf Zahlung, Bezahlt, Abgeschlossen, Storniert
- Produkte hinzufügen, bearbeiten, aktivieren/deaktivieren

## Voraussetzungen
Node.js LTS muss installiert sein.

## Einrichtung unter Windows
1. ZIP entpacken.
2. Im Shop-Ordner `.env.example` kopieren und die Kopie `.env` nennen.
3. `.env` mit Editor öffnen und `ADMIN_CODE` durch einen langen, geheimen Code ersetzen (mindestens 12 Zeichen). `SESSION_SECRET` durch eine zufällige Zeichenfolge mit mindestens 32 Zeichen ersetzen. Keine dieser Angaben weitergeben.
4. Optional `DISCORD_URL` mit deiner echten Discord-Einladung ersetzen.
5. Im Shop-Ordner in die Adressleiste des Explorers `cmd` eingeben und Enter drücken.
6. Im schwarzen Fenster nacheinander ausführen:
   `npm install`
   `npm start`
7. Im Browser `http://localhost:3000` öffnen.
8. Adminbereich: `http://localhost:3000/admin` und den Admin-Code eingeben.

## Wichtige Hinweise
- Die Bestellfunktion erstellt zunächst eine Bestellanfrage. Sie belastet niemanden und führt keine PayPal-Zahlung aus.
- PayPal-Zahlungen, automatische Freischaltung/Downloads und E-Mail-Benachrichtigungen sind noch nicht angebunden. Dafür müssen echte Zahlungs- und Hostingdaten sicher eingerichtet werden.
- Für eine Veröffentlichung im Internet brauchst du Webhosting mit Node.js-Unterstützung und HTTPS. Bei HTTPS `COOKIE_SECURE=true` setzen.
- Vor dem Livegang Impressum, Datenschutzerklärung, Widerrufs-/Verbraucherinformationen und korrekte Produkt-/Preisangaben rechtlich prüfen lassen.
- Bestelldaten liegen lokal in `data/store.json`. Sichere diese Datei regelmäßig und gib sie niemals öffentlich weiter.
- `.env` und `data/store.json` nicht in öffentliche Repositories hochladen.
- Dies ist ein Startprojekt, kein fertig gehosteter oder rechtlich geprüfter Zahlungsdienst.
