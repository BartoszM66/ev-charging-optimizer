import { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Zap } from 'lucide-react';
import { EnergyMixSection } from './components/EnergyMixSection';
import { OptimalWindowSection } from './components/OptimalWindowSection';
import { ReservationCalendar } from './components/ReservationCalendar';
import {
  ReservationForm,
  type SuggestedWindowSelection,
} from './components/ReservationForm';
import { ReservationList } from './components/ReservationList';
import { ApiError, evApi } from './services/api';
import type {
  Charger,
  DailyEnergyMix,
  OptimalWindow,
  Reservation,
} from './types/api';

type Theme = 'light' | 'dark';

function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem('ev-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  const [days, setDays] = useState<DailyEnergyMix[]>([]);
  const [mixLoading, setMixLoading] = useState(true);
  const [mixError, setMixError] = useState<string | null>(null);

  const [chargers, setChargers] = useState<Charger[]>([]);
  const [chargersLoading, setChargersLoading] = useState(true);
  const [chargersError, setChargersError] = useState<string | null>(null);
  const [selectedChargerId, setSelectedChargerId] = useState<number | null>(null);

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(true);
  const [reservationsError, setReservationsError] = useState<string | null>(null);

  const [suggestedWindow, setSuggestedWindow] =
      useState<SuggestedWindowSelection | null>(null);
  const suggestionCounterRef = useRef(0);
  const formSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('ev-theme', theme);
  }, [theme]);

  useEffect(() => {
    let active = true;

    evApi
        .getEnergyMix()
        .then((data) => {
          if (active) setDays(data);
        })
        .catch((err) => {
          if (active) {
            setMixError(
                getErrorMessage(err, 'Nie udało się pobrać miksu energetycznego.')
            );
          }
        })
        .finally(() => {
          if (active) setMixLoading(false);
        });

    evApi
        .getChargers()
        .then((data) => {
          if (active) {
            setChargers(data);
            setSelectedChargerId((prev) => prev ?? data[0]?.id ?? null);
          }
        })
        .catch((err) => {
          if (active) {
            setChargersError(
                getErrorMessage(err, 'Nie udało się pobrać listy ładowarek.')
            );
          }
        })
        .finally(() => {
          if (active) setChargersLoading(false);
        });

    evApi
        .getReservations()
        .then((data) => {
          if (active) setReservations(data);
        })
        .catch((err) => {
          if (active) {
            setReservationsError(
                getErrorMessage(err, 'Nie udało się pobrać rezerwacji.')
            );
          }
        })
        .finally(() => {
          if (active) setReservationsLoading(false);
        });

    return () => {
      active = false;
    };
  }, []);

  async function refreshEnergyMix() {
    setMixLoading(true);
    setMixError(null);
    try {
      const data = await evApi.getEnergyMix();
      setDays(data);
    } catch (err) {
      setMixError(
          getErrorMessage(err, 'Nie udało się pobrać miksu energetycznego.')
      );
    } finally {
      setMixLoading(false);
    }
  }

  async function refreshReservations() {
    setReservationsLoading(true);
    setReservationsError(null);
    try {
      const data = await evApi.getReservations();
      setReservations(data);
    } catch (err) {
      setReservationsError(
          getErrorMessage(err, 'Nie udało się pobrać rezerwacji.')
      );
    } finally {
      setReservationsLoading(false);
    }
  }

  function handleUseWindow(windowData: OptimalWindow, hours: number) {
    suggestionCounterRef.current += 1;
    setSuggestedWindow({
      id: suggestionCounterRef.current,
      window: windowData,
      hours,
    });
    formSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  function handleReservationCreated(created: Reservation) {
    setReservations((prev) =>
        [...prev, created].sort(
            (a, b) =>
                new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
        )
    );
  }

  async function handleCancelReservation(id: number) {
    await evApi.cancelReservation(id);
    setReservations((prev) => prev.filter((r) => r.id !== id));
  }

  return (
      <div className="app-shell">
        <header className="app-header">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Zap size={24} />
            </div>
            <div>
              <h1>EV Charging Optimizer</h1>
              <p>
                Analiza miksu energetycznego UK, wybór najczystszego okna i
                rezerwacja ładowarek
              </p>
            </div>
          </div>

          <div className="header-actions">
            <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                aria-label={
                  theme === 'light'
                      ? 'Przełącz na tryb ciemny'
                      : 'Przełącz na tryb jasny'
                }
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              {theme === 'light' ? 'Tryb ciemny' : 'Tryb jasny'}
            </button>
          </div>
        </header>

        <main className="sections-stack">
          <EnergyMixSection
              days={days}
              loading={mixLoading}
              error={mixError}
              onRefresh={refreshEnergyMix}
          />

          <div className="two-column-grid">
            <OptimalWindowSection onUseWindow={handleUseWindow} />

            <div ref={formSectionRef}>
              <ReservationForm
                  key={suggestedWindow?.id ?? 'default'}
                  chargers={chargers}
                  loadingChargers={chargersLoading}
                  chargersError={chargersError}
                  selectedChargerId={selectedChargerId}
                  onChargerChange={setSelectedChargerId}
                  suggestedWindow={suggestedWindow}
                  onCreated={handleReservationCreated}
              />
            </div>
          </div>

          <ReservationList
              reservations={reservations}
              chargers={chargers}
              loading={reservationsLoading}
              error={reservationsError}
              onRefresh={refreshReservations}
              onCancel={handleCancelReservation}
          />

          <ReservationCalendar
              reservations={reservations}
              chargers={chargers}
          />
        </main>
      </div>
  );
}

export default App;
