import React, { useState } from 'react';
import { View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { CalendarDays, ChartLine, ChevronDown, ChevronUp } from 'lucide-react-native';
import { zagrebDate } from '../data';
import type { WeekDay } from '../data/week';
import { formatTime, temp } from '../preferences';
import { Panel, T, marine, styles as s, useUI } from './theme';
import { WeatherIcon } from './Sky';

function label(date: string, hr: boolean, short = false) {
  const delta = (Date.parse(date) - Date.parse(zagrebDate())) / 86400000;
  if (!short && delta === 0) return hr ? 'Danas' : 'Today';
  if (!short && delta === 1) return hr ? 'Sutra' : 'Tomorrow';
  const name = new Intl.DateTimeFormat(hr ? 'hr-HR' : 'en-GB', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(date));
  return name[0].toUpperCase() + name.slice(1).replace(/\.$/, '');
}
function dateShort(date: string) {
  return Number(date.slice(8)) + '.' + Number(date.slice(5, 7)) + '.';
}

function Sources({ days, chart = false }: { days: WeekDay[]; chart?: boolean }) {
  const { c, hr } = useUI();
  const regions = [...new Set(days.map((d) => d.region).filter(Boolean))];
  const model = days.find((d) => d.model);
  return (
    <>
      <T color={c.muted} size={12}>
        {regions.join(' / ')} · DHMZ
        {!chart && (hr ? ' · Dodirni dan za detalje' : ' · Tap a day for details')}
      </T>
      {!!model && (
        <T color={c.muted} size={12} regular>
          {chart ? (hr ? 'Isprekidano' : 'Dashed') : '*'} ·{' '}
          {hr ? 'Raspon dostupnih termina modela' : 'Range of available model times'} · {model.region}
        </T>
      )}
    </>
  );
}

function Details({ day }: { day: WeekDay }) {
  const { p, c, hr } = useUI();
  const model = day.model;
  if (!day.region)
    return (
      <T size={13} color={c.muted}>
        {dateShort(day.date)} · {hr ? 'Prognoza nije dostupna.' : 'Forecast unavailable.'}
      </T>
    );
  return (
    <>
      <T color={c.primary} bold>
        {dateShort(day.date)} · {day.region}
        {day.condition ? ' · ' + day.condition : ''}
        {model?.symbolAt ? ' · ' + formatTime(model.symbolAt, false) : ''}
      </T>
      {model ? (
        <>
          <T color={c.muted} size={12}>
            {hr ? 'DHMZ · model ažuriran ' : 'DHMZ · model updated '}
            {formatTime(model.issued)}
            {model.saved && (hr ? ' · spremljeno' : ' · saved')}
          </T>
          <ScrollView
            horizontal
            contentContainerStyle={{ flexGrow: 1, paddingVertical: 5 }}
            showsHorizontalScrollIndicator={false}
          >
            {model.samples.map((h) => (
              <View key={h.at} style={{ flex: 1, minWidth: 62, gap: 5, alignItems: 'center' }}>
                <T size={12} color={c.muted}>
                  {formatTime(h.at, false)}
                </T>
                <WeatherIcon code={h.code} night={h.night} size={30} />
                <T size={14} bold>
                  {temp(h.temp, p, 1)}
                </T>
              </View>
            ))}
          </ScrollView>
          <T color={c.muted} size={12} regular>
            {hr
              ? 'Raspon se odnosi na prikazane termine. Između njih temperatura može biti viša ili niža.'
              : 'The range covers the times shown. Temperatures may be higher or lower between them.'}
          </T>
        </>
      ) : (
        !!day.text && (
          <>
            <T color={c.muted} size={12}>
              {day.region === 'Zagreb' ? 'Zagreb' : hr ? 'Hrvatska' : 'Croatia'} · DHMZ (HR)
            </T>
            <T regular style={{ lineHeight: 22 }}>
              {day.text.trim()}
            </T>
          </>
        )
      )}
    </>
  );
}

export function Outlook({ days, pending }: { days: WeekDay[]; pending: boolean }) {
  const { p, hr, c } = useUI();
  const [picked, pick] = useState('');
  const active = days.find((day) => day.date === picked);
  const { fontScale } = useWindowDimensions();
  const stale = days.some((d) => d.stale);
  const available = days.some((d) => d.region);
  return (
    <Panel
      Icon={CalendarDays}
      title={hr ? 'Prognoza po danima' : 'Daily forecast'}
      side={
        <T color="white" size={12} style={{ paddingRight: 8 }}>
          {hr ? '7 dana' : '7 days'} · {p.unit}
        </T>
      }
    >
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {days.map((day, i) => {
          const highlighted = day.date === (active ?? days[0]).date;
          return (
            <Pressable
              key={day.date}
              testID={'forecast-day-' + i}
              accessibilityRole="button"
              accessibilityState={{ expanded: day === active }}
              onPress={() => pick(day === active ? '' : day.date)}
              style={{
                flex: 1,
                minWidth: 48 * Math.max(1, fontScale),
                backgroundColor: highlighted ? c.raised : c.card,
                alignItems: 'center',
                borderLeftColor: c.line,
                borderLeftWidth: i ? 1 : 0,
                gap: 5,
                paddingBottom: 8,
              }}
            >
              <View
                style={[
                  s.center,
                  {
                    width: '100%',
                    backgroundColor: highlighted ? marine : 'transparent',
                    paddingVertical: 7,
                    gap: 2,
                  },
                ]}
              >
                <T size={12} color={highlighted ? '#fff' : c.ink}>
                  {label(day.date, hr)}
                  {day.model ? '*' : ''}
                </T>
                <T size={11} color={highlighted ? '#d7f0ff' : c.muted} regular>
                  {dateShort(day.date)}
                </T>
              </View>
              <T size={19} color={c.high} style={{ letterSpacing: -0.6 }}>
                {temp(day.max, p)}
              </T>
              <T size={15} color={c.low}>
                {temp(day.min, p)}
              </T>
              <WeatherIcon code={day.code} size={38} />
              {stale && (
                <T size={10} color={c.accent}>
                  {day.stale ? (hr ? 'Starije' : 'Older') : ' '}
                </T>
              )}
              {day === active ? (
                <ChevronUp color={c.primary} size={16} />
              ) : (
                <ChevronDown color={c.primary} size={16} />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: c.line, padding: 13, gap: 6 }}>
        {active ? (
          <Details day={active} />
        ) : available ? (
          <Sources days={days} />
        ) : (
          <T color={c.muted}>
            {pending
              ? hr
                ? 'Dohvaćam prognozu…'
                : 'Loading forecast…'
              : hr
                ? 'Nema prognoze za ovu postaju.'
                : 'No forecast for this station.'}
          </T>
        )}
      </View>
    </Panel>
  );
}

export function TemperatureChart({ days }: { days: WeekDay[] }) {
  const { p, c, hr } = useUI();
  const [width, setWidth] = useState(0);
  const values = days.flatMap((d) => (d.max === undefined ? [] : [d.max, d.min]));
  if (values.length < 4) return null;
  const max = Math.max(...values),
    min = Math.min(...values);
  const y = (n: number) => 31 + ((max - n) / Math.max(1, max - min)) * 88;
  const cell = width / days.length;
  const x = (i: number) => cell * (i + 0.5);
  return (
    <Panel Icon={ChartLine} title={hr ? 'Prognozirane temperature' : 'Temperature forecast'}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: 181 }}>
        {!!width && (
          <>
            <Svg width={width} height={151}>
              {[31, 75, 119].map((h) => (
                <Line
                  key={h}
                  x1={9}
                  x2={width - 9}
                  y1={h}
                  y2={h}
                  stroke={c.line}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                />
              ))}
              {(['min', 'max'] as const).map((key) =>
                days.map((d, i) => {
                  const prev = days[i - 1];
                  if (d.max === undefined || prev?.max === undefined) return null;
                  return (
                    <Line
                      key={key + i}
                      x1={x(i - 1)}
                      y1={y(prev[key])}
                      x2={x(i)}
                      y2={y(d[key])}
                      stroke={key === 'min' ? c.low : c.high}
                      strokeDasharray={prev.model || d.model ? '4 4' : undefined}
                      strokeWidth={2}
                    />
                  );
                }),
              )}
              {(['min', 'max'] as const).map((key) =>
                days.map(
                  (d, i) =>
                    d.max !== undefined && (
                      <Circle
                        key={key + i}
                        cx={x(i)}
                        cy={y(d[key])}
                        r={4.5}
                        stroke={c.card}
                        strokeWidth={1.7}
                        fill={key === 'max' ? c.high : c.low}
                      />
                    ),
                ),
              )}
            </Svg>
            {days.map((d, i) => (
              <View
                key={d.date}
                style={{ position: 'absolute', top: 0, bottom: 0, width: cell, left: cell * i }}
              >
                {d.max !== undefined ? (
                  <>
                    <T
                      color={c.high}
                      size={13}
                      maxFontSizeMultiplier={1.1}
                      style={{
                        textAlign: 'center',
                        position: 'absolute',
                        width: '100%',
                        top: y(d.max) - 25,
                      }}
                    >
                      {temp(d.max, p)}
                    </T>
                    <T
                      color={c.low}
                      size={13}
                      maxFontSizeMultiplier={1.1}
                      style={{
                        textAlign: 'center',
                        position: 'absolute',
                        width: '100%',
                        top: y(d.min) + 6,
                      }}
                    >
                      {temp(d.min, p)}
                    </T>
                  </>
                ) : (
                  <T color={c.muted} style={{ textAlign: 'center', top: 64 }}>
                    –
                  </T>
                )}
                <T
                  size={11}
                  maxFontSizeMultiplier={1.1}
                  color={c.muted}
                  style={{ position: 'absolute', width: '100%', top: 151, textAlign: 'center' }}
                >
                  {label(d.date, hr, true)} {Number(d.date.slice(8))}.
                </T>
              </View>
            ))}
          </>
        )}
      </View>
      <View style={[s.row, { paddingHorizontal: 14, paddingBottom: 10, flexWrap: 'wrap' }]}>
        <T size={13} color={c.high}>
          ● Max ({p.unit})
        </T>
        <T size={13} color={c.low}>
          ● Min ({p.unit})
        </T>
        {days.some((d) => d.stale) && (
          <T color={c.accent} size={12}>
            {hr ? 'Starija prognoza' : 'Older forecast'}
          </T>
        )}
      </View>
      <View style={{ paddingHorizontal: 14, paddingBottom: 13, gap: 4 }}>
        <Sources days={days} chart />
      </View>
    </Panel>
  );
}
