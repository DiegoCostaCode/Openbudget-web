const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return BRL_FORMATTER.format(safe);
}

export function formatBRLAbs(value: number): string {
  const safe = Number.isFinite(value) ? Math.abs(value) : 0;
  return BRL_FORMATTER.format(safe);
}

export function formatBRLCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);

  if (abs >= 1_000_000) {
    const num = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}R$ ${num}M`;
  }
  if (abs >= 1_000) {
    const num = (abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}R$ ${num}k`;
  }
  return `${sign}R$ ${Math.round(abs)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function parseIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-');
  if (parts.length < 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 12, 0, 0);
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + deltaDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(iso: string): string {
  if (!iso) return '--/--';
  const parts = iso.split('-');
  if (parts.length < 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

export function formatFullDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length < 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatHumanDate(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[d.getMonth()] ?? '';
  return `${day} ${month} ${d.getFullYear()}`;
}

export function formatRowDate(iso: string, todayIso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return iso;
  const short = formatShortDate(iso);
  if (iso === todayIso) {
    return `Hoje · ${short}`;
  }
  const wd = WEEKDAYS_SHORT[d.getDay()] ?? '';
  return `${wd} · ${short}`;
}

export function formatDueLabel(daysUntil: number): string {
  if (daysUntil <= 0) return 'Hoje';
  if (daysUntil === 1) return 'Amanhã';
  return `Em ${daysUntil} dias`;
}
