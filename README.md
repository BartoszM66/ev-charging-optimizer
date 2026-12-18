# EV Charging Optimizer

Aplikacja full-stack dla użytkownika samochodu elektrycznego umożliwiająca:
1. analizę średniego miksu energetycznego Wielkiej Brytanii dla trzech najbliższych dni,
2. wyznaczenie najczystszego okna ładowania (1–6 pełnych godzin) w prognozie na dwa kolejne dni,
3. rezerwację wybranej ładowarki, przegląd listy i kalendarza rezerwacji oraz ich anulowanie.

## Linki
- **Repozytorium:** `https://github.com/BartoszM66/ev-charging-optimizer`
- **Frontend (live):** `https://ev-charging-optimizer-delta.vercel.app`
- **Backend API (live):** https://ev-charging-optimizer-1a2h.onrender.com
  - Lista ładowarek: https://ev-charging-optimizer-1a2h.onrender.com/api/chargers
  - Miks energetyczny: https://ev-charging-optimizer-1a2h.onrender.com/api/energy-mix

> **Uwaga:** Backend działa na darmowym planie Render, który usypia serwis po okresie bezczynności. Pierwsze żądanie po przerwie może potrwać kilkadziesiąt sekund.

## Architektura i technologie
Projekt jest zorganizowany jako monorepo z wyraźnie rozdzielonymi aplikacjami:

- **`ev-backend/`** — Java 21, Spring Boot 4.2.1, Spring Data JPA / Hibernate, PostgreSQL (Neon), `RestClient`, JUnit 5, Mockito, `MockMvc`
- **`ev-frontend/`** — React, TypeScript, Vite, Recharts, Lucide React, Vitest, React Testing Library
- **Dane zewnętrzne:** [UK Carbon Intensity API](https://carbon-intensity.github.io/api-definitions/?shell#get-generation-from-to)

## Najważniejsze decyzje projektowe
- **Strefy czasowe (UTC w backendzie, czas lokalny w UI):** Wszystkie obliczenia miksu, okna ładowania i zapisy rezerwacji są normalizowane do UTC. Frontend prezentuje terminy w lokalnej strefie użytkownika z podglądem wartości UTC, co eliminuje błędy przy zmianie stref i przejściach przez północ.
- **Wstrzykiwalny `Clock`:** Serwisy `EnergyMixService`, `ChargingOptimizerService` i `ReservationService` korzystają ze wstrzykiwanego ziarna `Clock` (UTC), dzięki czemu logika zależna od bieżącego czasu jest w pełni deterministyczna w testach.
- **Osobna warstwa DTO i globalny handler błędów:** Zamiast zwracać encje JPA z relacjami `LAZY`, API zwraca spłaszczone `ReservationResponse`. Wyjątki walidacyjne, konflikty oraz awarie zewnętrznego API (`RestClientException`) są zamieniane przez `GlobalExceptionHandler` na spójny JSON (`ApiErrorResponse`) z odpowiednimi kodami HTTP (`400`, `404`, `409`, `503`).
- **Ochrona przed wyścigiem przy rezerwacjach:** `ReservationService.createReservation` działa w transakcji i zakłada blokadę pesymistyczną (`SELECT ... FOR UPDATE`) na rekordzie ładowarki przed sprawdzeniem kolizji, aby dwa jednoczesne żądania nie mogły zarezerwować tego samego slotu.
- **Obsługa niepełnych danych i niedostępności zewnętrznego API:** Endpoint `/api/energy-mix` zwraca pola `intervalCount` oraz `complete` (pełna doba = 48 slotów), filtruje sloty spoza zakresu i usuwa duplikaty. Jeśli API udostępnia dane dla mniej niż 3 dni lub niepełną dobę, UI wyświetla stosowne ostrzeżenie. Wyszukiwarka okna sprawdza ciągłość slotów co 30 minut i nie skleja przedziałów ponad lukami w danych.
- **Niezależne ładowanie danych na frontendzie:** Awaria zewnętrznego Carbon Intensity API nie blokuje pobierania listy ładowarek ani zarządzania rezerwacjami.
- **Sekrety poza repozytorium:** Dane dostępowe do bazy PostgreSQL oraz konfiguracja CORS są przekazywane wyłącznie przez zmienne środowiskowe.
- **Precyzja obliczeń:** Udział czystej energii (`biomass`, `nuclear`, `hydro`, `wind`, `solar`) jest sumowany z niezaokrąglonych średnich i zaokrąglany dopiero w wyniku końcowym (bez błędu ±0,01%). Walidacja czasu trwania rezerwacji sprawdza również sekundy i nanosekundy.

## Główne endpointy API
| Metoda | Ścieżka | Opis |
| :--- | :--- | :--- |
| `GET` | `/api/energy-mix` | Średni miks dzienny i udział czystej energii (do 3 dni, UTC) |
| `GET` | `/api/optimal-window?hours={1-6}` | Najczystsze ciągłe okno ładowania dla 2 kolejnych dni |
| `GET` | `/api/chargers` | Lista ładowarek z bazy danych |
| `GET` | `/api/reservations` | Lista wszystkich rezerwacji posortowana chronologicznie |
| `GET` | `/api/chargers/{chargerId}/reservations` | Rezerwacje dla wskazanej ładowarki (`404`, gdy nie istnieje) |
| `POST` | `/api/reservations` | Utworzenie rezerwacji (`201`, `400`, `404`, `409`) |
| `DELETE` | `/api/reservations/{id}` | Anulowanie rezerwacji (`204`, `404`) |

## Strategia testowania
Skupiłem się na elementach o największym ryzyku błędów biznesowych i integracyjnych:

- **Backend (24 testy — JUnit 5, Mockito, standalone `MockMvc`):**
    - `EnergyMixServiceTest` (3): grupowanie po dniach, filtrowanie zakresu, deduplikacja slotów oraz sumowanie niezaokrąglonych średnich.
    - `ChargingOptimizerServiceTest` (5): wybór okna przechodzącego przez północ, brak sklejania slotów ponad przerwą w danych, walidacja 1–6 h i obsługa pustej odpowiedzi z API.
    - `ReservationServiceTest` (9): normalizacja strefy czasowej do UTC, odrzucanie dat z przeszłości, niepełnych godzin (w tym +30 s) i przekroczenia 6 h, konflikty (`409`), brak ładowarki/rezerwacji (`404`) oraz anulowanie.
    - `EvChargingControllerTest` (7): mapowanie ścieżek, walidacja `@Valid`, kody HTTP (`200`/`201`/`204`/`400`/`409`/`503`) i format `ApiErrorResponse`.
- **Frontend (11 testów — Vitest, React Testing Library):**
    - `EnergyMixSection.test.tsx` (2): wyróżnienie najczystszego dnia, ostrzeżenie o niepełnych danych i obsługa błędu/odświeżania.
    - `OptimalWindowSection.test.tsx` (2): pobieranie okna dla wybranej liczby godzin, przekazanie wyniku do formularza i obsługa błędu API.
    - `ReservationForm.test.tsx` (3): blokada terminu z przeszłości przed wysłaniem żądania, utworzenie rezerwacji oraz prezentacja konfliktu `409`.
    - `ReservationList.test.tsx` (2): filtrowanie po ładowarce, dwuetapowe potwierdzanie anulowania i komunikat błędu.
    - `ReservationCalendar.test.tsx` (2): rozbijanie rezerwacji przechodzących przez północ na dwa dni, filtrowanie oraz przełączanie miesięcy.

## Dodatki wykraczające poza wymagania podstawowe
- Tryb jasny i ciemny (zapis wyboru w `localStorage` + respektowanie preferencji systemowych).
- Responsywny layout (desktop, tablet, telefon) oparty na czystym CSS i zmiennych motywów.
- Wykres skumulowany udziału wszystkich źródeł energii (Recharts).
- Eksport rezerwacji do pliku **CSV** (UTF-8 z BOM pod polskie znaki w Excelu) oraz do formatu kalendarza **`.ics`** (cała lista lub pojedyncza rezerwacja).
- Przenoszenie znalezionego optymalnego okna jednym kliknięciem do formularza rezerwacji.
- Filtrowanie listy i kalendarza po ładowarce oraz dwuetapowe potwierdzanie anulowania.

## Uruchomienie lokalnie

### 1. Backend (`ev-backend`)
Wymagana **Java 21** oraz dostęp do bazy PostgreSQL. Ustaw zmienne środowiskowe:
- `DB_URL` — np. `jdbc:postgresql://<host>/neondb?sslmode=require`
- `DB_USERNAME` — użytkownik bazy
- `DB_PASSWORD` — hasło do bazy
- opcjonalnie: `PORT` (domyślnie `8080`), `CORS_ALLOWED_ORIGINS` (domyślnie `*`), `CARBON_INTENSITY_BASE_URL`

Uruchomienie aplikacji i testów:
```powershell
cd ev-backend
.\mvnw.cmd spring-boot:run
.\mvnw.cmd test "-Dtest=*ServiceTest,*ControllerTest"
