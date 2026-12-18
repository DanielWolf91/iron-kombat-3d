---
name: fighting-game-audio-designer
description: Projektowanie architektury dzwiekowej, efektow SFX, komunikatow spikera i dynamicznej muzyki w grach typu bijatyka. Uzywaj, gdy uzytkownik prosi o system audio, dzwieki ciosow i blokow, glosy postaci, spikera (announcer) lub dynamiczny soundtrack dla gry walki.
---
# fighting-game-audio-designer

Przewodnik projektowania i wdrazania systemu audio w bijatykach, ktory wzmacnia sile uderzen, przekazuje informacje o stanie walki i buduje napiecie w kolejnych rundach.

## When to Use

- Projektowanie listy efektow dzwiekowych (SFX) dla ciosow, blokow, rzutow, krokow i upadkow.
- Implementacja menedzera audio (np. Web Audio API, FMOD, Unity/Godot Audio) z kontrola priorytetow i unikaniem przesterow.
- Konfigurowanie komunikatow spikera (Announcer) oraz dynamicznej muzyki arenowej.

## Steps

### 1. Podziel dzwieki walki na czytelne warstwy

Kazda akcja powinna miec wlasna sygnature dzwiekowa, ktora pomaga graczowi reagowac ze sluchu:

- **Whiff (Machniecie w powietrze):** krotki swist zroznicowany wysokoscia tonu dla lekkich, srednich i ciezkich ciosow.
- **Hit (Trafienie):** warstwa uderzenia (punch/impact) + ewentualny detal (metal, energia, kosc) skalowana do sily ciosu.
- **Block (Blok):** wyrazny, krotszy, bardziej tlumiony lub metaliczny dzwiek, natychmiast odroznialny od czystego trafienia.
- **Counter / Super / K.O.:** wyrazny akcent basowy (sub-bass drop) lub efekt echa/spowolnienia przy nokaucie.

### 2. Zaplanuj system glosow i spikera (Announcer)

- **Glosy postaci (Voice lines):** krotkie okrzyki wysilkowe (grunts) przy atakach, odglosy otrzymania obrazen oraz unikalne kwestie przy wejsciu na arene, Super Move i wygranej.
- **Spiker (Announcer):** kluczowe komunikaty meczowe: `Round 1`, `Round 2`, `Final Round`, `Fight!`, `K.O.!`, `Double K.O.!`, `Perfect!`, `Time Over`, `Player 1 Wins`.

### 3. Zastosuj dynamiczna muzyke i kontrole miksu

- **Dynamiczna muzyka:** przygotuj przynajmniej 2 warstwy lub tempa dla areny (standardowa runda oraz przyspieszona/intensywniejsza wersja dla Final Round lub niskiego HP obu graczy).
- **Pitch randomization:** przy powtarzalnych dzwiekach (kroki, lekkie jaby, iskry bloku) losuj delikatnie wysokosc dzwieku (np. +/- 5%), aby uniknac efektu "karabinu maszynowego".
- **Ducking i limity polifonii:** ogranicz liczbe jednoczesnych kopii tego samego dzwieku i lekko sciszaj muzyke podczas komunikatow spikera oraz Super Move.

### 4. Weryfikacja

- Czy gracz z zamknietymi oczami potrafi odroznic trafienie od zablokowanego ciosu?
- Czy dzwieki nie przesterowuja (clipping) podczas szybkich wielokrotnych uderzen w combo?
- Czy system audio ma osobne suwaki glosnosci dla: Master, Muzyka, SFX i Glosy?

## Gotchas

- **Opoznienie dzwieku (Audio Latency):** dzwiek trafienia musi odpalac sie w dokladnie tej samej klatce, w ktorej nastepuje kolizja hitboxa. Nawet 50 ms opoznienia psuje wrazenie responsywnosci.
- **Zbyt dlugie okrzyki postaci:** okrzyk ataku musi zostac przerwany, jesli postac w trakcie ciosu zostanie trafiona (voice channel interruption).
