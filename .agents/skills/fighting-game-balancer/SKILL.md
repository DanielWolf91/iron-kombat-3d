---
name: fighting-game-balancer
description: Audytowanie balansu, walidacja frame data, wykrywanie nieskonczonych combo (infinites) oraz projektowanie matchupow w grach typu bijatyka. Uzywaj, gdy uzytkownik prosi o zbalansowanie postaci, sprawdzenie plikow JSON z ciosami, porownanie archetypow lub naprawienie zbyt silnych/slabych mechanik.
---
# fighting-game-balancer

Przewodnik systematycznego balansowania bijatyk w oparciu o matematyke klatek (frame data), relacje ryzyko-nagroda (risk-reward) oraz kontry miedzy archetypami.

## When to Use

- Sprawdzanie i poprawianie plikow danych postaci (JSON/TS) pod katem bledow w frame data.
- Balansowanie nowych postaci, ciosow specjalnych, obrazen combo oraz ekonomii paska energii.
- Tworzenie macierzy matchupow (np. Grappler vs Zoner) i eliminowanie nieuczciwych petli (infinites).

## Steps

### 1. Zastosuj zasade Ryzyko-Nagroda (Risk-Reward)

Kazdy cios w grze musi placic za swoje zalety odpowiednia slaboscia:

- **Szybkie ciosy (10-12 klatek startup):** niskie obrazenia, krotki zasieg, bezpieczne na bloku (`onBlock` od -3 do +1).
- **Ciosy ze startem combo (Launchers):** wolniejsze (15+ klatek) i karalne na bloku (`onBlock` -12 lub gorzej), chyba ze sa wysokie (`HIGH`) i mozna pod nimi kucnac.
- **Niskie podciecia (Low knockdowns):** musza byc karalne na bloku (zwykle `-13` do `-18`), aby obronca mial nagrode za przeczytanie ataku.
- **Ciosy z nietykalnoscia (Invincible Reversals / DP):** bardzo wysokie ryzyko przy zablokowaniu (`onBlock` ponizej -20), aby nie dalo sie ich bezkarnie spamowac.

### 2. Przeprowadz audyt matematyczny Frame Data

Sprawdz kazdy cios w konfiguracji postaci pod katem spojnosci:

- Czy kazdy cios ma zdefiniowane `startup`, `active`, `recovery`, `onHit`, `onBlock`, `damage` i `height`?
- Czy istnieje cios, ktory jest jednoczesnie szybki (ponizej 13 klatek), ma duzy zasieg, jest `MID` lub `LOW` i ma dodatnie klatki na bloku (`onBlock > 0`)? Jesli tak, oslab jeden z tych parametrow.
- Sprawdz skalowanie obrazen w combo (damage scaling): maksymalne standardowe combo bez zasobow powinno zabierac okolo 25-35% HP, a z pelnymi zasobami (Super/Rage) 45-60% HP.

### 3. Wykryj i wyeliminuj Infinites oraz martwe taktyki

- **Test petli (Infinite check):** sprawdz, czy istnieje cios o `onHit >= startup`, ktory nie odpycha przeciwnika (pushback). Dodaj odpowiedni `pushback` lub rosnaca grawitacje w powietrzu.
- **Test kontry:** dla kazdej silnej opcji postaci (np. spam pociskow Zonera, rzut Grappler) zdefiniuj uniwersalna lub specyficzna kontre (np. skok/dash nad pociskiem, podskok lub throw tech na rzut).

### 4. Weryfikacja

- Czy kazda postac ma wyrazna mocna strone i przynajmniej jedna czytelna slabosc?
- Czy zmiany balansu zostaly zapisane jako konkretne liczby (np. zmiana `onBlock` z `-8` na `-12`), a nie ogolne opisy?

## Gotchas

- **Balansowanie przez rownanie wszystkiego do sredniej:** nie zabieraj postaciom ich unikalnych, mocnych narzedzi. Zamiast tego daj przeciwnikom czytelne sposoby na ich ukaranie.
- **Ignorowanie Pushbacku:** cios z `onBlock: -15` w praktyce staje sie bezpieczny, jesli odpycha przeciwnika tak daleko, ze zaden cios nie dosiega z kara.
