# GameTracker PC — Rado Edition (v7.9)

> **KI-Hinweis:** Dieses Projekt ist **KI-unterstützt / teilweise KI-generiert** entstanden. Architektur, Features, UI-Iterationen, Code, Dokumentation und das Rado-Logo wurden gemeinsam mit KI entworfen, umgesetzt und geprüft.

Windows-Desktop-App auf Basis von Python + WebView2 mit lokaler JSON-Speicherung, 1:1 Web-JSON-Bridge für Browser/iPhone, automatischem Prozess-Tracking, 3-Werte-HowLongToBeat-Cache, erweitertem Statistik-Dashboard und Casino-Game-Picker.

## Highlights in v7.9 (Rado Glass Edition)
- **Design & Oberfläche:** Zentriertes Rado-Hintergrund-Emblem mit eigenem Live-Intensitäts-Regler + separatem, stufenlosem Glas-Look-Slider (0–100 %), Grid-Zoom-Regler für Cover-Größen, dynamische Cover-Farbtönung im Detail-Panel, einzeln schaltbare Karten-Elemente (HLTB-Balken, €/h, Genres, Release-Jahr), tabellarische Zahlen (`tabular-nums`), optionale Tech/Gaming-Display-Schrift und sanfte View-Übergänge (*Animationen reduzieren*).
- **Bibliothek, Medien & Import:** Lokaler Multi-Launcher-Import ohne Login (Steam, Epic Games, Battle.net, EA App, Ubisoft Connect, GOG, Xbox/PC Game Pass, Riot Games, Rockstar, Amazon Games, itch.io & eigene Ordner), optionales Kaufdatum pro Kopie (inkl. 1-Klick-Auffüller aus Release-Datum für bezahlte Altbestände), lokale Cover-Auswahl & `Strg+V`-Einfügen, Tastatur-Navigation (`↑`/`↓`/`←`/`→`/`Enter` inkl. 2D-Grid), Drag-&-Drop-Screenshots im Detail-Panel sowie **Wrapped als PNG** im Rado-Design.
- **Stats-Ausbau (8 neue Werkzeuge):** Globaler Stats-Filter (*Alle / Ohne Endlos / Nur Bezahlt / Launcher*), Backlog-Zeit- & Wert-Prognose (*Pile of Shame*), jährliche Ausgaben auf Basis der Kaufdaten, HLTB-vs.-Realität-Faktor, Launcher-Tiefenvergleich, Release-Dekaden-Chart, 100%-Trophäen- & Abbruch-Analyse sowie Preis-vs.-Bewertung-Matrix.
- **Top-Leiste & Alltag:** Rado-Logo, `+ Add Game`, `⚙️ Settings`, `● Tracker`, 1-Klick-Toggle `📸 Shots` (*Aus / An / Live*, bidirektional synchronisiert) und direkter 1-Klick-`⏻ Quit`-Button ganz rechts.
- **Technik & Datensicherheit:** Schutz wöchentlicher Meilenstein-Backups (letzte 4 Wochen), visuelle Speicher-Übersicht unter *Maintenance*, 1:1 Web-JSON-Bridge, Wi-Fi-QR-Transfer, CSV/HTML/Media-ZIP-Exporte.

## KI-Beteiligung & Entstehung
- **Code & UI:** Großteile des Python-Backends, WebView2-Frontends, der Stylesheets und Hilfsskripte wurden KI-generiert bzw. iterativ mit KI weiterentwickelt.
- **Visuals & Branding:** Das Rado-Emblem und die App-/Tray-/`.exe`-Icons wurden KI-gestützt erstellt und aufbereitet.
- **Hinweis:** Alle Änderungen sollten vor dem produktiven Einsatz lokal getestet und bei Bedarf manuell nachgeprüft werden.

## Starten (Quellcode)
1. Repository klonen oder Release-ZIP entpacken.
2. `setup_and_run.bat` ausführen.

## Eigenständige `.exe` bauen
1. `build_exe.bat` ausführen.
2. Die fertige Datei liegt unter `dist\GameTracker.exe`.

## Hinweis zu Daten
Lokale Datenbanken, Backups, Cover-Caches und API-Keys werden über `.gitignore` ausgeschlossen und gehören nicht ins Repository.
