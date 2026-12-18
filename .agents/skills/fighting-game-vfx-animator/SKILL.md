---
name: fighting-game-vfx-animator
description: Projektowanie i implementacja animacji postaci, efektow VFX oraz Game Feel w grach typu bijatyka (fighting games). Uzywaj, gdy uzytkownik prosi o synchronizacje animacji z frame data, klatki kluczowe (key poses), efekty trafien (hit sparks, block sparks), smugi broni, hitstop, prace kamery (screen shake, super zoom) lub czucie walki.
---
# fighting-game-vfx-animator

Przewodnik projektowania czytelnych animacji bojowych, efektow czasteczkowych (VFX) i mechanik Game Feel zsynchronizowanych z logika klatek (60 FPS) w bijatykach.

## When to Use

- Synchronizowanie sprite'ow, animacji szkieletowych lub 3D z fazami ciosu (Startup, Active, Recovery).
- Projektowanie efektow wizualnych trafien, blokow, rzutow, podbic (launcher) i ciosow specjalnych.
- Implementacja mechanik Game Feel: hitstop, screen shake, spowolnienie czasu (slow-mo) i zoom kamery.
- Poprawianie czytelnosci sylwetek postaci i sygnalizowania wysokosci ciosow (High, Mid, Low).

## Steps

### 1. Zsynchronizuj animacje z Frame Data

Kazda faza ciosu musi miec czytelna reprezentacje wizualna:

- **Startup (Antycypacja):** wyrazny zamach lub ugiecie ciala sygnalizujace wysokosc ciosu (np. niski zamach dla LOW, zamach znad glowy dla MID/OVERHEAD).
- **Active (Uderzenie):** pelne wyprostowanie konczyny lub broni (key pose) utrzymane przez dokladna liczbe klatek `active`. Uzyj klatek smear (rozmycia ruchu) przy szybkich ciosach.
- **Recovery (Powrot):** powrot do pozycji bazowej (stance), sygnalizujacy moment, w ktorym postac jest podatna na kare (punish).

### 2. Zaprojektuj czytelny system VFX (Sparks i Smugi)

Rozrozniaj typy interakcji za pomoca koloru i ksztaltu efektow:

- **Hit Spark (Trafienie):** ostre, dynamiczne iskry w cieplych kolorach (zolty, pomaranczowy, czerwony) skalowane proporcjonalnie do obrazen ciosu.
- **Block Spark (Blok):** geometryczna tarcza lub okragla fala uderzeniowa w chlodnych kolorach (niebieski, bialy), natychmiast komunikujaca brak obrazen.
- **Counter Hit / Punish:** powiekszony rozblysk z krotkim rozblyskiem tla lub wyraznym blyskiem na postaci.
- **Unblockable / Armor:** stala poswiata wokol konczyny lub ciala (np. zloty blysk dla super armor, czerwony dla ciosu nieblokowalnego).

### 3. Zaimplementuj Game Feel (Juice)

Dodaj kontrolowane wstrzasy i pauzy, ktore nie psuja determinizmu 60 FPS:

- **Hitstop (Freeze frames):** zatrzymaj animacje i fizyke obu postaci na 3-4 klatki (lekki cios), 6-8 klatek (ciezki cios) lub 10-15 klatek (Counter Hit / Super).
- **Screen Shake:** krotkie drganie kamery (2-6 pikseli) wygaszane w ciagu 4-8 klatek przy ciezkich uderzeniach i upadkach na ziemie (knockdown).
- **Super Freeze:** przy odpaleniu Rage Art / Fatal Blow przyciemnij arene, zatrzymaj timer i zrob krotki najazd kamery na postac.

### 4. Weryfikacja

- Czy gracz potrafi rozpoznac cios LOW od HIGH po pierwszych klatkach animacji bez podgladu hitboxow?
- Czy hitstop zatrzymuje rowniez odliczanie czasu trwania aktywnych efektow, aby zachowac synchronizacje?
- Czy efekty VFX nie zaslaniaja sylwetek postaci i nie utrudniaja oceny dystansu?

## Gotchas

- **Zbyt dlugi hitstop przy lekkich ciosach:** spowalnia tempo gry i sprawia, ze lekkie serie (jaby) wydaja sie mulowate.
- **Niespojna sylwetka:** jesli animacja nie odpowiada rozmiarowi hitboxa, gracze beda odczuwac trafienia jako nieuczciwe.
- **Przeladowanie efektami:** zbyt duze eksplozje czasteczek podczas combo zaslaniaja moment upadku przeciwnika i psuja timing jugglingu.
