import { createContext, useContext, useMemo, useState, ReactNode, useEffect } from 'react';

type CurrencyCode = 'USD' | 'INR' | 'EUR' | string;

interface CurrencyContextType {
  currency: CurrencyCode;
  locale: string;
  formatPrice: (amountInBase: number) => string;
  setCurrency: (code: CurrencyCode) => void;
}

interface RatesCache {
  base: CurrencyCode;
  rates: Record<string, number>;
  fetchedAt: number; // epoch ms
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const BASE_CURRENCY: CurrencyCode = 'USD'; // Prices in DB are assumed to be in USD
const SUPPORTED: CurrencyCode[] = ['USD', 'INR', 'EUR'];

function detectRegion(): string | null {
  try {
    const parts = (navigator.language || 'en-US').split('-');
    return (parts[1] || '').toUpperCase() || null;
  } catch {
    return null;
  }
}

function defaultCurrencyForRegion(region: string | null): CurrencyCode {
  if (!region) return 'USD';
  if (region === 'IN') return 'INR';
  if (region === 'US') return 'USD';
  if (region === 'GB') return 'GBP';
  if (['EU', 'DE', 'FR', 'IT', 'ES', 'NL', 'IE', 'PT', 'AT', 'BE', 'FI', 'GR', 'LU', 'SI', 'SK', 'LV', 'LT', 'EE'].includes(region)) return 'EUR';
  return 'USD';
}

// Reasonable static fallbacks in case the live API is unreachable
const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  INR: 83,
};

async function fetchExchangeRates(): Promise<RatesCache> {
  // Using open.er-api.com (no API key, CORS enabled)
  const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch rates: ${res.status}`);
  const json = (await res.json()) as { rates?: Record<string, number> };
  const all: Record<string, number> = json?.rates ?? {};
  const rates: Record<string, number> = {};
  for (const c of SUPPORTED) {
    rates[c] = typeof all[c] === 'number' ? all[c] : FALLBACK_RATES[c] ?? 1;
  }
  rates['USD'] = 1;
  return { base: 'USD', rates, fetchedAt: Date.now() };
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const initialCurrency: CurrencyCode = (() => {
    try {
      const saved = localStorage.getItem('currency');
      if (saved) return saved as CurrencyCode;
    } catch {
      /* ignore navigator errors */
    }
    try {
      const lang = navigator.language || '';
      if (lang.toUpperCase().includes('-IN')) return 'INR';
    } catch {
      /* ignore language detection */
    }
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz === 'Asia/Kolkata') return 'INR';
    } catch {
      /* ignore timezone errors */
    }
    return defaultCurrencyForRegion(detectRegion());
  })();

  const [currency, setCurrencyState] = useState<CurrencyCode>(initialCurrency);
  const [locale, setLocale] = useState<string>(() => navigator.language || 'en-US');
  const [rates, setRates] = useState<Record<string, number>>(() => ({ ...FALLBACK_RATES }));

  // Load rates from cache, then refresh in background
  useEffect(() => {
    try {
      const cachedRaw = localStorage.getItem('exchangeRates');
      if (cachedRaw) {
        const cached: RatesCache = JSON.parse(cachedRaw);
        if (cached?.base === BASE_CURRENCY && cached?.rates) {
          setRates(cached.rates);
        }
        const twelveHours = 12 * 60 * 60 * 1000;
        const isStale = !cached?.fetchedAt || Date.now() - cached.fetchedAt > twelveHours;
        if (!isStale) return; // fresh enough
      }
    } catch {
      /* ignore cache parse errors */
    }

    (async () => {
      try {
        const fresh = await fetchExchangeRates();
        setRates(fresh.rates);
        try { localStorage.setItem('exchangeRates', JSON.stringify(fresh)); } catch {
          /* ignore storage */
        }
      } catch {
        // keep fallback/current rates
      }
    })();
  }, []);

  useEffect(() => {
    setLocale(navigator.language || 'en-US');
  }, []);

  useEffect(() => {
    try { localStorage.setItem('currency', currency); } catch {
      /* ignore storage */
    }
  }, [currency]);

  const setCurrency = (code: CurrencyCode) => setCurrencyState(code);

  const formatPrice = useMemo(() => {
    return (amountInBase: number) => {
      const target = SUPPORTED.includes(currency) ? currency : 'USD';
      const rate = rates[target] ?? 1;
      const converted = (amountInBase ?? 0) * rate;
      return new Intl.NumberFormat(locale, { style: 'currency', currency: target }).format(converted);
    };
  }, [currency, locale, rates]);

  const value: CurrencyContextType = {
    currency,
    locale,
    formatPrice,
    setCurrency,
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider');
  return ctx;
}
