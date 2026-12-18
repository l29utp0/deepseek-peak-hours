window.__ModuleLoader__.load({
  id: 'deepseek-peak-hours',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore } = React;
    let createPortal = null;
    try {
      const reactDom = require('react-dom');
      if (reactDom && typeof reactDom.createPortal === 'function') {
        createPortal = reactDom.createPortal;
      }
    } catch (error) {
      createPortal = null;
    }

    const NS = 'deepseekPeakHours';
    const SELECT_VALUE = (value) => value;
    const DEEPSEEK_PROVIDERS = new Set(['deepseek-account', 'deepseek-official']);
    const EMPTY_MODEL_DIRECTORY_STATE = {
      current: null,
      pending: null,
      routable: null,
      groups: [],
      failures: [],
      status: 'idle',
      error: null,
    };
    const EMPTY_MODEL_DIRECTORY_STORE = {
      subscribe: () => () => {},
      getSnapshot: () => EMPTY_MODEL_DIRECTORY_STATE,
    };

    // --- schedule logic start ---
    const DEFAULT_PEAK_WINDOWS = [
      { start: '01:00', end: '04:00' },
      { start: '06:00', end: '10:00' },
    ];
    const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5];
    const DEFAULT_HOLIDAYS = {
      2026: [
        '2026-01-01', '2026-01-02', '2026-01-03',
        '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
        '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
        '2026-04-04', '2026-04-05', '2026-04-06',
        '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
        '2026-06-19', '2026-06-20', '2026-06-21',
        '2026-09-25', '2026-09-26', '2026-09-27',
        '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
        '2026-10-06', '2026-10-07',
      ],
      2027: [
        '2027-01-01', '2027-01-02', '2027-01-03',
        '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09',
        '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13',
        '2027-04-03', '2027-04-04', '2027-04-05',
        '2027-05-01', '2027-05-02', '2027-05-03', '2027-05-04', '2027-05-05',
        '2027-06-09', '2027-09-15',
        '2027-10-01', '2027-10-02', '2027-10-03', '2027-10-04', '2027-10-05',
        '2027-10-06', '2027-10-07',
      ],
    };
    const DEFAULT_AS_OF = '2026-12-16';
    const DEFAULT_SOURCE_URL = 'https://api-docs.deepseek.com/quick_start/pricing';
    const DEFAULT_HOLIDAY_SOURCES = {
      2026: 'https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm',
      2027: 'https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm',
    };

    function parseTime(value) {
      if (typeof value !== 'string') return null;
      const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
      if (!match) return null;
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
      return hours * 60 + minutes;
    }

    function normalizeWindows(value) {
      const source = Array.isArray(value) ? value : DEFAULT_PEAK_WINDOWS;
      const windows = [];
      for (const item of source) {
        if (!item || typeof item !== 'object') continue;
        const start = parseTime(item.start);
        const end = parseTime(item.end);
        if (start === null || end === null || end <= start) continue;
        windows.push({ start, end });
      }
      windows.sort((a, b) => a.start - b.start || a.end - b.end);
      return windows;
    }

    function normalizeWeekdays(value) {
      const source = Array.isArray(value) ? value : DEFAULT_WEEKDAYS;
      const weekdays = new Set();
      for (const item of source) {
        const day = Number(item);
        if (Number.isInteger(day) && day >= 0 && day <= 6) weekdays.add(day);
      }
      return weekdays;
    }

    function normalizeHolidays(value) {
      const source = value && typeof value === 'object' && !Array.isArray(value) ? value : DEFAULT_HOLIDAYS;
      const holidayMap = new Map();
      const allDates = [];
      for (const [year, dates] of Object.entries(source)) {
        if (!Array.isArray(dates)) continue;
        const set = new Set();
        for (const date of dates) {
          if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            set.add(date);
            allDates.push(date);
          }
        }
        holidayMap.set(String(year), set);
      }
      allDates.sort();
      return { holidayMap, allDates };
    }

    function normalizeHolidaySources(value) {
      const source = value && typeof value === 'object' && !Array.isArray(value) ? value : DEFAULT_HOLIDAY_SOURCES;
      const result = {};
      for (const [year, url] of Object.entries(source)) {
        if (typeof url === 'string' && url) result[String(year)] = url;
      }
      return result;
    }

    function resolveConfig(raw) {
      const input = raw && typeof raw === 'object' ? raw : {};
      const windows = normalizeWindows(input.peakWindows);
      const weekdays = normalizeWeekdays(input.weekdays);
      const holidays = normalizeHolidays(input.holidays);
      return {
        windows,
        weekdays,
        holidayMap: holidays.holidayMap,
        allDates: holidays.allDates,
        asOf: typeof input.asOf === 'string' && input.asOf ? input.asOf : DEFAULT_AS_OF,
        sourceUrl: typeof input.sourceUrl === 'string' && input.sourceUrl ? input.sourceUrl : DEFAULT_SOURCE_URL,
        holidaySources: normalizeHolidaySources(input.holidaySources),
      };
    }

    function isHolidayDate(config, dateText) {
      const year = dateText.slice(0, 4);
      const holidays = config.holidayMap.get(year);
      return !!holidays && holidays.has(dateText);
    }

    function isPeakDay(config, date) {
      if (!config.weekdays.has(date.getUTCDay())) return false;
      if (isHolidayDate(config, date.toISOString().slice(0, 10))) return false;
      return true;
    }

    function peakStatusAt(date, config) {
      if (!isPeakDay(config, date)) return false;
      const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
      return config.windows.some((range) => minutes >= range.start && minutes < range.end);
    }

    function nextChangeTime(now, config) {
      const current = peakStatusAt(now, config);
      const baseDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      for (let dayOffset = 0; dayOffset <= 400; dayOffset++) {
        const dayStart = baseDay + dayOffset * 86400000;
        const day = new Date(dayStart);
        if (!isPeakDay(config, day)) continue;
        const boundaries = [];
        for (const range of config.windows) {
          boundaries.push(range.start, range.end);
        }
        boundaries.sort((a, b) => a - b);
        const seen = new Set();
        for (const minutes of boundaries) {
          if (seen.has(minutes)) continue;
          seen.add(minutes);
          const candidate = new Date(dayStart + minutes * 60000);
          if (candidate.getTime() <= now.getTime()) continue;
          if (peakStatusAt(candidate, config) !== current) return candidate;
        }
      }
      return null;
    }

    function formatDuration(ms, t) {
      if (!Number.isFinite(ms) || ms < 60000) return t('underMinute');
      const totalMinutes = Math.floor(ms / 60000);
      const days = Math.floor(totalMinutes / 1440);
      const hours = Math.floor((totalMinutes % 1440) / 60);
      const minutes = totalMinutes % 60;
      const parts = [];
      if (days > 0) parts.push(`${days}${t('unitDay')}`);
      if (hours > 0) parts.push(`${hours}${t('unitHour')}`);
      if (minutes > 0) parts.push(`${minutes}${t('unitMinute')}`);
      return parts.length > 0 ? parts.join(' ') : t('underMinute');
    }
    // --- schedule logic end ---

    const EN = {
      peak: 'Peak',
      offPeak: 'Off-peak',
      endsIn: 'ends in',
      nextPeakIn: 'next peak in',
      underMinute: 'under 1m',
      unitDay: 'd',
      unitHour: 'h',
      unitMinute: 'm',
      openDetails: 'Open DeepSeek peak-hours details',
      panelTitle: 'DeepSeek peak hours',
      statusPeak: 'Peak hours',
      statusOffPeak: 'Off-peak',
      localNow: 'Local time',
      utcNow: 'UTC',
      weeklySchedule: 'Weekly schedule',
      day: 'Day',
      utcTime: 'UTC',
      localTime: 'Local',
      weekdaySun: 'Sun',
      weekdayMon: 'Mon',
      weekdayTue: 'Tue',
      weekdayWed: 'Wed',
      weekdayThu: 'Thu',
      weekdayFri: 'Fri',
      weekdaySat: 'Sat',
      offPeakAllDay: 'Off-peak all day',
      scheduleNote: 'Weekdays follow the UTC peak windows; Chinese public holidays are off-peak all day.',
      localNote: 'Local times use your browser time zone and may change with daylight saving.',
      pricingNote: 'DeepSeek bills off-peak usage at half the peak rate.',
      holidayCalendar: 'Holiday calendar',
      holidayCalendarLoaded: 'Holiday calendar loaded for',
      holidayCalendarNotLoaded: 'Holiday calendar not loaded for',
      todayUtc: 'Today (UTC):',
      holidayToday: 'Chinese public holiday — off-peak all day',
      notHolidayToday: 'Not a Chinese public holiday',
      nextHoliday: 'Next holiday:',
      none: 'None in bundled calendars',
      sources: 'Sources',
      deepseekPricing: 'DeepSeek API pricing',
      holidayNotice: 'China public holiday notice',
      noSources: 'No source links configured',
      asOf: 'Schedule as of',
      close: 'Close',
    };

    const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
    const WEEKDAY_KEY = [
      'weekdaySun',
      'weekdayMon',
      'weekdayTue',
      'weekdayWed',
      'weekdayThu',
      'weekdayFri',
      'weekdaySat',
    ];

    const LOCAL_DATETIME = new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const UTC_DATETIME = new Intl.DateTimeFormat(undefined, {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const LOCAL_TIME = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const LOCAL_DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    const TIME_ZONE = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local';
      } catch (error) {
        return 'local';
      }
    })();

    function formatMinutes(totalMinutes) {
      const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
      const minutes = String(totalMinutes % 60).padStart(2, '0');
      return `${hours}:${minutes}`;
    }

    function formatLocalWindowsForDay(now, dayIndex, windows) {
      const delta = (dayIndex - now.getUTCDay() + 7) % 7;
      const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + delta);
      return windows.map((range) => {
        const start = new Date(midnight + range.start * 60000);
        const end = new Date(midnight + range.end * 60000);
        const sameDay = LOCAL_DAY.format(start) === LOCAL_DAY.format(end);
        return `${LOCAL_DAY.format(start)} ${LOCAL_TIME.format(start)}–${sameDay ? '' : `${LOCAL_DAY.format(end)} `}${LOCAL_TIME.format(end)}`;
      }).join(', ');
    }

    function safeHref(value) {
      return typeof value === 'string' && /^https?:\/\//i.test(value.trim()) ? value.trim() : null;
    }

    const CSS = `
      .dph-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        box-sizing: border-box;
        max-width: 100%;
        padding: 1px 8px;
        border: none;
        border-radius: var(--dsw-radius-sm);
        background: transparent;
        color: var(--dsw-alias-label-tertiary, inherit);
        font: inherit;
        font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
        line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        cursor: pointer;
      }
      .dph-chip:hover,
      .dph-chip[aria-expanded='true'] {
        background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12));
        color: var(--dsw-alias-label-secondary, inherit);
      }
      .dph-chip:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary, #4f7cff);
        outline-offset: 2px;
      }
      .dph-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex: 0 0 auto;
      }
      .dph-dot-peak { background: #d97706; }
      .dph-dot-offpeak { background: #16a34a; }
      .dph-panel {
        position: fixed;
        box-sizing: border-box;
        width: 400px;
        max-width: calc(100vw - 16px);
        max-height: min(80vh, 680px);
        overflow-y: auto;
        padding: 14px;
        border: 0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.35));
        border-radius: var(--dsw-radius-lg, 12px);
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        color: var(--dsw-alias-label-primary, #111111);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
        font-family: var(--dsw-font-family, inherit);
        font-size: 12px;
        line-height: 1.45;
        outline: none;
        z-index: 10000;
      }
      .dph-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .dph-panel-title { font-weight: 600; font-size: 13px; }
      .dph-close {
        border: none;
        background: transparent;
        color: var(--dsw-alias-label-secondary, #666666);
        font-size: 18px;
        line-height: 1;
        padding: 0 2px;
        cursor: pointer;
      }
      .dph-close:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary, #4f7cff);
        outline-offset: 2px;
      }
      .dph-status-line {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        font-weight: 500;
      }
      .dph-status-strong { font-weight: 600; }
      .dph-muted { color: var(--dsw-alias-label-secondary, #666666); }
      .dph-times { margin-top: 6px; color: var(--dsw-alias-label-secondary, #666666); }
      .dph-section { margin-top: 12px; }
      .dph-section-title {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 600;
      }
      .dph-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11.5px;
      }
      .dph-table th,
      .dph-table td {
        text-align: left;
        vertical-align: top;
        padding: 4px 6px;
        border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.25));
      }
      .dph-table th {
        font-weight: 600;
        color: var(--dsw-alias-label-secondary, #666666);
        white-space: nowrap;
      }
      .dph-note {
        margin-top: 6px;
        font-size: 11px;
        color: var(--dsw-alias-label-secondary, #666666);
      }
      .dph-links {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .dph-link {
        color: var(--dsw-alias-brand-primary, #2563eb);
        text-decoration: underline;
        word-break: break-all;
      }
    `;

    function useFallback(value) {
      return function useFallbackValue(selector) {
        return typeof selector === 'function' ? selector(value) : value;
      };
    }

    const FALLBACK_HOOKS = {
      usePeakWindows: useFallback(DEFAULT_PEAK_WINDOWS),
      useWeekdays: useFallback(DEFAULT_WEEKDAYS),
      useHolidays: useFallback(DEFAULT_HOLIDAYS),
      useAsOf: useFallback(DEFAULT_AS_OF),
      useSourceUrl: useFallback(DEFAULT_SOURCE_URL),
      useHolidaySources: useFallback(DEFAULT_HOLIDAY_SOURCES),
    };

    function renderSection(title, children, key) {
      return h('section', { className: 'dph-section', key },
        h('div', { className: 'dph-section-title' }, title),
        children
      );
    }

    function renderWeeklyTable(config, now, t) {
      const rows = WEEKDAY_ORDER.map((dayIndex) => {
        const windows = config.weekdays.has(dayIndex) ? config.windows : [];
        const utcText = windows.length > 0
          ? windows.map((range) => `${formatMinutes(range.start)}–${formatMinutes(range.end)}`).join(', ')
          : t('offPeakAllDay');
        const localText = windows.length > 0
          ? formatLocalWindowsForDay(now, dayIndex, windows)
          : t('offPeakAllDay');
        return h('tr', { key: dayIndex },
          h('td', null, t(WEEKDAY_KEY[dayIndex])),
          h('td', null, utcText),
          h('td', null, localText)
        );
      });
      return h('table', { className: 'dph-table' },
        h('thead', null,
          h('tr', null,
            h('th', null, t('day')),
            h('th', null, t('utcTime')),
            h('th', null, `${t('localTime')} (${TIME_ZONE})`)
          )
        ),
        h('tbody', null, rows)
      );
    }

    function renderSources(config, t) {
      const links = [];
      const scheduleHref = safeHref(config.sourceUrl);
      if (scheduleHref) {
        links.push(h('a', {
          key: 'schedule',
          className: 'dph-link',
          href: scheduleHref,
          target: '_blank',
          rel: 'noreferrer noopener',
        }, t('deepseekPricing')));
      }
      for (const year of Object.keys(config.holidaySources).sort()) {
        const href = safeHref(config.holidaySources[year]);
        if (href) {
          links.push(h('a', {
            key: `holiday-${year}`,
            className: 'dph-link',
            href,
            target: '_blank',
            rel: 'noreferrer noopener',
          }, `${t('holidayNotice')} ${year}`));
        }
      }
      if (links.length === 0) {
        return h('div', { className: 'dph-muted' }, t('noSources'));
      }
      return h('div', { className: 'dph-links' }, links);
    }

    function PeakHoursChip(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => EN[key] || key;
      const usePeakWindows = props.usePeakWindows || FALLBACK_HOOKS.usePeakWindows;
      const useWeekdays = props.useWeekdays || FALLBACK_HOOKS.useWeekdays;
      const useHolidays = props.useHolidays || FALLBACK_HOOKS.useHolidays;
      const useAsOf = props.useAsOf || FALLBACK_HOOKS.useAsOf;
      const useSourceUrl = props.useSourceUrl || FALLBACK_HOOKS.useSourceUrl;
      const useHolidaySources = props.useHolidaySources || FALLBACK_HOOKS.useHolidaySources;

      const peakWindows = usePeakWindows(SELECT_VALUE);
      const weekdays = useWeekdays(SELECT_VALUE);
      const holidays = useHolidays(SELECT_VALUE);
      const asOf = useAsOf(SELECT_VALUE);
      const sourceUrl = useSourceUrl(SELECT_VALUE);
      const holidaySources = useHolidaySources(SELECT_VALUE);

      const [now, setNow] = useState(() => new Date());
      const [open, setOpen] = useState(false);
      const [position, setPosition] = useState(null);
      const buttonRef = useRef(null);
      const panelRef = useRef(null);
      const popoverId = 'deepseek-peak-hours-panel';

      useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(timer);
      }, []);

      const config = resolveConfig({ peakWindows, weekdays, holidays, asOf, sourceUrl, holidaySources });
      const peak = peakStatusAt(now, config);
      const nextChange = nextChangeTime(now, config);
      const statusKey = peak ? 'peak' : 'offPeak';
      const phraseKey = peak ? 'endsIn' : 'nextPeakIn';
      const duration = nextChange ? formatDuration(nextChange.getTime() - now.getTime(), t) : null;
      const chipLabel = nextChange
        ? `${t(statusKey)} · ${t(phraseKey)} ${duration}`
        : t(statusKey);

      useEffect(() => {
        if (!open) return undefined;
        const handlePointerDown = (event) => {
          const target = event.target;
          if (panelRef.current && panelRef.current.contains(target)) return;
          if (buttonRef.current && buttonRef.current.contains(target)) return;
          setOpen(false);
        };
        const handleKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          setOpen(false);
          if (buttonRef.current) buttonRef.current.focus();
        };
        document.addEventListener('pointerdown', handlePointerDown, true);
        document.addEventListener('keydown', handleKeyDown, true);
        return () => {
          document.removeEventListener('pointerdown', handlePointerDown, true);
          document.removeEventListener('keydown', handleKeyDown, true);
        };
      }, [open]);

      useLayoutEffect(() => {
        if (!open) return undefined;
        const updatePosition = () => {
          const button = buttonRef.current;
          const panel = panelRef.current;
          if (!button || !panel) return;
          const rect = button.getBoundingClientRect();
          const width = panel.offsetWidth;
          const height = panel.offsetHeight;
          const margin = 8;
          const gap = 8;
          let left = rect.left;
          let top = rect.top - height - gap;
          if (left + width > window.innerWidth - margin) {
            left = window.innerWidth - width - margin;
          }
          if (left < margin) left = margin;
          if (top < margin) top = rect.bottom + gap;
          if (top + height > window.innerHeight - margin) {
            top = Math.max(margin, window.innerHeight - height - margin);
          }
          setPosition((current) => {
            if (current && current.top === top && current.left === left) return current;
            return { top, left };
          });
        };
        updatePosition();
        const panel = panelRef.current;
        if (panel) panel.focus({ preventScroll: true });
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        return () => {
          window.removeEventListener('resize', updatePosition);
          window.removeEventListener('scroll', updatePosition, true);
        };
      }, [open]);

      const localText = `${t('localNow')}: ${LOCAL_DATETIME.format(now)}`;
      const utcText = `${t('utcNow')}: ${UTC_DATETIME.format(now)}`;
      const utcDate = now.toISOString().slice(0, 10);
      const year = utcDate.slice(0, 4);
      const yearLoaded = config.holidayMap.has(year);
      const holidayToday = yearLoaded && config.holidayMap.get(year).has(utcDate);
      const nextHoliday = config.allDates.find((date) => date > utcDate) || null;

      const holidayChildren = [
        h('div', { key: 'calendar' }, yearLoaded
          ? `${t('holidayCalendarLoaded')} ${year}`
          : `${t('holidayCalendarNotLoaded')} ${year}`),
        h('div', { key: 'today' }, `${t('todayUtc')} ${utcDate}`),
      ];
      if (yearLoaded) {
        holidayChildren.push(h('div', { key: 'today-status' }, holidayToday ? t('holidayToday') : t('notHolidayToday')));
      }
      holidayChildren.push(h('div', { key: 'next' }, `${t('nextHoliday')} ${nextHoliday || t('none')}`));

      const panelChildren = [
        h('div', { className: 'dph-panel-header', key: 'header' },
          h('div', { className: 'dph-panel-title' }, t('panelTitle')),
          h('button', {
            type: 'button',
            className: 'dph-close',
            'aria-label': t('close'),
            title: t('close'),
            onClick: () => {
              setOpen(false);
              if (buttonRef.current) buttonRef.current.focus();
            },
          }, '×')
        ),
        h('div', { className: 'dph-status-line', key: 'status' },
          h('span', { className: `dph-dot ${peak ? 'dph-dot-peak' : 'dph-dot-offpeak'}`, 'aria-hidden': true }),
          h('span', { className: 'dph-status-strong' }, peak ? t('statusPeak') : t('statusOffPeak')),
          nextChange ? h('span', { className: 'dph-muted' }, `· ${t(phraseKey)} ${duration}`) : null
        ),
        h('div', { className: 'dph-times', key: 'times' },
          h('div', null, localText),
          h('div', null, utcText)
        ),
        renderSection(t('weeklySchedule'), [
          h('div', { key: 'table' }, renderWeeklyTable(config, now, t)),
          h('div', { className: 'dph-note', key: 'schedule-note' }, t('scheduleNote')),
          h('div', { className: 'dph-note', key: 'local-note' }, t('localNote')),
          h('div', { className: 'dph-note', key: 'pricing-note' }, t('pricingNote')),
        ], 'weekly'),
        renderSection(t('holidayCalendar'), holidayChildren, 'holiday'),
        renderSection(t('sources'), [
          h('div', { key: 'links' }, renderSources(config, t)),
          h('div', { className: 'dph-note', key: 'as-of' }, `${t('asOf')} ${config.asOf}`),
        ], 'sources'),
      ];

      const panel = open
        ? h('div', {
            ref: panelRef,
            id: popoverId,
            role: 'dialog',
            'aria-label': t('panelTitle'),
            tabIndex: -1,
            className: 'dph-panel',
            style: position
              ? { top: position.top, left: position.left }
              : { top: -9999, left: -9999, visibility: 'hidden' },
            onClick: (event) => event.stopPropagation(),
          }, panelChildren)
        : null;
      const portal = open && createPortal ? createPortal(panel, document.body) : panel;

      const chip = h('button', {
        ref: buttonRef,
        type: 'button',
        className: 'dph-chip',
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? popoverId : undefined,
        'aria-label': `${t('openDetails')}: ${chipLabel}`,
        title: chipLabel,
        onClick: () => setOpen((value) => !value),
      },
        h('span', { className: `dph-dot ${peak ? 'dph-dot-peak' : 'dph-dot-offpeak'}`, 'aria-hidden': true }),
        h('span', null, chipLabel)
      );

      return h(React.Fragment, null,
        h('style', null, CSS),
        chip,
        portal
      );
    }

    function PeakHoursGate(props) {
      const directory = props.directory || EMPTY_MODEL_DIRECTORY_STORE;
      const modelState = useSyncExternalStore(
        (listener) => directory.subscribe(listener),
        () => directory.getSnapshot(),
        () => directory.getSnapshot(),
      );
      const selection = modelState.pending || modelState.current || null;
      if (!selection || !DEEPSEEK_PROVIDERS.has(selection.provider)) return null;
      return h(PeakHoursChip, props);
    }

    return {
      inject: ['slots', 'locale', 'modelDirectories'],
      apply(ctx, config) {
        const synced = config && typeof config === 'object' ? config : {};
        const hooks = {};
        for (const key of ['peakWindows', 'weekdays', 'holidays', 'asOf', 'sourceUrl', 'holidaySources']) {
          if (synced[key]) hooks[key] = synced[key];
        }
        const slotInject = (sessionId) => {
          let directory = EMPTY_MODEL_DIRECTORY_STORE;
          try {
            if (ctx.modelDirectories && typeof ctx.modelDirectories.directoryFor === 'function') {
              directory = ctx.modelDirectories.directoryFor(sessionId).store;
            }
          } catch (error) {
            directory = EMPTY_MODEL_DIRECTORY_STORE;
          }
          return {
            ...(Object.keys(hooks).length > 0 ? { hooks } : {}),
            directory,
          };
        };
        ctx.effect(() => ctx.locale.register(NS, { en: EN }), 'deepseek-peak-hours: locale');
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'deepseek-peak-hours',
          order: 2,
          locale: NS,
          inject: slotInject,
        }, PeakHoursGate));
        ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
          name: 'conversation.hero.options',
          id: 'deepseek-peak-hours',
          order: 100,
          locale: NS,
          inject: slotInject,
        }, PeakHoursGate));
      },
    };
  },
});
