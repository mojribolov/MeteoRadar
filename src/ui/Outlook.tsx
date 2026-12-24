import React, { useState } from 'react';
import { View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { CalendarDays, ChartLine, ChevronDown, ChevronUp } from 'lucide-react-native';
import { type Day, zagrebDate } from '../data';
import { temp } from '../preferences';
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
  return name[0].toUpperCase() + name.slice(1);
}
function dateShort(date: string) {
  return Number(date.slice(8)) + '. ' + Number(date.slice(5, 7)) + '.';
}

export function Outlook({ days, pending }: { days: Day[]; pending: boolean }) {
  const { p, hr, c } = useUI();
  const [picked, pick] = useState('');
  const active = days.find((day) => day.date === picked);
  const { fontScale } = useWindowDimensions();

  return (
    <Panel
      Icon={CalendarDays}
      title={hr ? 'Prognoza po danima' : 'Daily forecast'}
      side={
        <T color="white" size={12} style={{ paddingRight: 8 }}>
          Max / Min · {p.unit}
        </T>
      }
    >
      {!days.length ? (
        <View style={{ padding: 16 }}>
          <T color={c.muted}>
            {pending
              ? hr
                ? 'Dohvaćam prognozu…'
                : 'Loading forecast…'
              : hr
                ? 'Nema regionalne prognoze za ovu postaju.'
                : 'No regional forecast for this station.'}
          </T>
        </View>
      ) : (
        <View>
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
                  accessibilityRole="button"
                  accessibilityState={{ expanded: day === active }}
                  onPress={() => pick(day === active ? '' : day.date)}
                  style={{
                    flex: 1,
                    minWidth: 68 * fontScale,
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
                    <T size={13} color={highlighted ? '#fff' : c.ink}>
                      {label(day.date, hr)}
                    </T>
                    <T size={12} color={highlighted ? '#d7f0ff' : c.muted} regular>
                      {dateShort(day.date)}
                    </T>
                  </View>
                  <T size={22} color={c.high} style={{ letterSpacing: -0.6 }}>
                    {temp(day.max, p)}
                  </T>
                  <T size={16} color={c.low}>
                    {temp(day.min, p)}
                  </T>
                  <WeatherIcon code={day.code} size={44} />
                  {days.some((d) => d.stale) && (
                    <T size={11} color={c.accent}>
                      {day.stale ? (hr ? 'Starije' : 'Older') : ' '}
                    </T>
                  )}
                  {day === active ? (
                    <ChevronUp color={c.primary} size={17} />
                  ) : (
                    <ChevronDown color={c.primary} size={17} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ borderTopWidth: 1, borderTopColor: c.line, padding: 13, gap: 6 }}>
            {active ? (
              <>
                <T color={c.primary} bold>
                  {dateShort(active.date)} · {active.region}
                  {active.condition ? ' · ' + active.condition : ''}
                </T>
                {!!active.text && (
                  <>
                    <T color={c.muted} size={12}>
                      {active.region === 'Zagreb' ? 'Zagreb' : hr ? 'Hrvatska' : 'Croatia'} · DHMZ (HR)
                    </T>
                    <T regular style={{ lineHeight: 22 }}>
                      {active.text.trim()}
                    </T>
                  </>
                )}
              </>
            ) : (
              <T color={c.muted} size={12}>
                {[...new Set(days.map((d) => d.region))].join(' / ')} ·{' '}
                {hr ? 'Dodirni dan za detalje' : 'Tap a day for details'}
              </T>
            )}
          </View>
        </View>
      )}
    </Panel>
  );
}

export function TemperatureChart({ days }: { days: Day[] }) {
  const { p, c, hr } = useUI();
  const [width, setWidth] = useState(0);
  if (days.length < 2) return null;
  const max = Math.max(...days.map((d) => d.max)),
    min = Math.min(...days.map((d) => d.min));
  const y = (n: number) => 31 + ((max - n) / Math.max(1, max - min)) * 88;
  const count = days.length;
  const cell = width / count;
  const x = (i: number) => cell * (i + 0.5);
  const contiguous = (i: number) =>
    i > 0 && Date.parse(days[i].date) - Date.parse(days[i - 1].date) === 86400000;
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
                days.map((d, i) =>
                  contiguous(i) ? (
                    <Line
                      key={key + i}
                      x1={x(i - 1)}
                      y1={y(days[i - 1][key])}
                      x2={x(i)}
                      y2={y(d[key])}
                      stroke={key === 'min' ? c.low : c.high}
                      strokeWidth={2}
                    />
                  ) : null,
                ),
              )}
              {(['min', 'max'] as const).map((key) =>
                days.map((d, i) => (
                  <Circle
                    key={key + i}
                    cx={x(i)}
                    cy={y(d[key])}
                    r={4.5}
                    stroke={c.card}
                    strokeWidth={1.7}
                    fill={key === 'max' ? c.high : c.low}
                  />
                )),
              )}
            </Svg>
            {days.map((d, i) => (
              <View
                key={d.date}
                style={{ position: 'absolute', top: 0, bottom: 0, width: cell, left: cell * i }}
              >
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
                  style={{ textAlign: 'center', position: 'absolute', width: '100%', top: y(d.min) + 6 }}
                >
                  {temp(d.min, p)}
                </T>
                <T
                  size={12}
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
      <View style={[s.row, { paddingHorizontal: 14, paddingBottom: 14, flexWrap: 'wrap' }]}>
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
      <T size={12} color={c.muted} style={{ paddingHorizontal: 14, paddingBottom: 13 }}>
        {[...new Set(days.map((d) => d.region))].join(' / ')} · DHMZ
      </T>
    </Panel>
  );
}
