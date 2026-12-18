---
name: fighting-game-ui-hud
description: Projektowanie i implementacja interfejsu uzytkownika (HUD), ekranow menu oraz trybu treningowego (Training Mode) dla gier typu bijatyka. Uzywaj, gdy uzytkownik prosi o paski zdrowia, paski energii, licznik combo, ekran wyboru postaci (character select), ekran listy ciosow (movelist) lub narzedzia debugowania hitboxow i frame data.
---
# fighting-game-ui-hud

Przewodnik budowy przejrzystego, responsywnego interfejsu walki (HUD), ekranow nawigacji oraz zaawansowanego trybu treningowego (Training Mode) dla bijatyk.

## When to Use

- Tworzenie HUD podczas walki (paski HP, opoznione obrazenia, paski energii, timer, wskazniki rund).
- Projektowanie ekranu wyboru postaci (Character Select), wyboru areny oraz ekranu pauzy z lista ciosow (Movelist).
- Budowanie trybu treningowego (Training Mode) z podgladem hitboxow, historia inputow i tabela frame data na zywo.

## Steps

### 1. Zaprojektuj czytelny HUD walki

Umiesc kluczowe informacje na krawedziach ekranu, aby nie zaslanialy pola walki:

- **Paski zdrowia (HP Bars):** symetryczne po obu stronach gornej krawedzi, z blyskawicznym spadkiem glownego paska i wolniejszym zanikaniem paska obrazen (czerwony/zolty slad pokazujacy skale obecnego combo).
- **Wskazniki rund i Timer:** centralny licznik czasu (np. 99 sekund) na gorze oraz wyrazne ikony wygranych rund pod paskami HP.
- **Paski zasobow (Meter / Rage):** na dole ekranu (np. segmentowany pasek EX 0-3 poziomy oraz wyrazna ramka/pulsujacy efekt przy aktywnym Rage / Fatal Blow).
- **Licznik Combo i Komunikaty:** dynamiczny licznik po stronie atakujacego (np. "5 HITS - 42% DMG") oraz krotkie komunikaty taktyczne: `COUNTER`, `PUNISH`, `REVERSAL`, `FIRST ATTACK`.

### 2. Zbuduj kluczowe ekrany menu

- **Character Select:** siatka portretow, podglad modelu/sylwetki, krotki opis archetypu (np. Rushdown, Grappler) i 3-4 paski statystyk (Sila, Szybkosc, Zasieg, Trudnosc).
- **Movelist w pauzie:** pogrupowana lista ciosow (Normale, Specjale, Rzuty, Supery) z ikonami kierunkow, wysokoscia ciosu i podstawowym frame data.

### 3. Zaimplementuj Tryb Treningowy (Training Mode)

Tryb treningowy jest niezbedny zarowno dla graczy, jak i do testowania gry w trakcie produkcji:

- **Hitbox Viewer:** przelacznik rysujacy polprzezroczyste prostokaty na zywo (niebieski: hurtbox, czerwony: hitbox, zolty: pushbox).
- **Input History:** pionowy pasek z boku ekranu pokazujacy ostatnie 10-15 wcisniec gracza (kierunek + przyciski + liczba klatek przytrzymania).
- **Live Frame Data Bar:** prosty pasek pokazujacy przewage klatek po ostatnim ciosie (np. `+4` na zielono, `-12` na czerwono) oraz stan Startup/Active/Recovery.
- **Ustawienia manekina:** szybki reset pozycji, automatyczny blok (nigdy / zawsze / po pierwszym trafieniu) i regeneracja HP.

### 4. Weryfikacja

- Czy HUD jest czytelny w ciagu ulamka sekundy katem oka bez odrywania wzroku od postaci?
- Czy wszystkie elementy UI skaluja sie poprawnie do proporcji 16:9 i nie nachodza na siebie?
- Czy w Training Mode mozna latwo wlaczyc i wylaczyc nakladki debugowania jednym klawiszem?

## Gotchas

- **Zaslaniajace komunikaty:** wielkie napisy "COUNTER HIT!" na srodku ekranu przeszkadzaja w wykonaniu kolejnego ciosu w combo. Trzymaj je po bokach.
- **Brak szybkiego restartu:** w trybie treningowym i po zakonczeniu meczu opcja "Rematch" musi byc pierwsza i blyskawiczna (bez ponownego ladowania calej areny).
