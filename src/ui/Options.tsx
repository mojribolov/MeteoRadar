import React, { useState } from 'react';
import { View, TextInput, Pressable, Switch, Platform, Linking, ActivityIndicator } from 'react-native';
import {
  Check,
  CloudSun,
  Languages,
  LocateFixed,
  MapPin,
  Palette,
  Ruler,
  Search,
  Smartphone,
  Star,
  WifiOff,
  ExternalLink,
} from 'lucide-react-native';
import satellite from '../radar/satellite.json';
import { sunCalcLicense } from './SunCalcLicense';
import { Station } from '../data';
import { Preferences, searchKey, stationKey, temp } from '../preferences';
import { T, Heading, Card, Action, styles as s, useUI } from './theme';

type Update = (pref: Partial<Preferences>) => void;
export function Locations({
  stations,
  choose,
  star,
  locate,
  looking,
}: {
  stations: Station[];
  choose: (id: string) => void;
  star: (id: string) => void;
  locate: () => void;
  looking: boolean;
}) {
  const [query, search] = useState('');
  const { p, hr, c } = useUI();
  const matches = stations.filter((st) => searchKey(st.name).includes(searchKey(query)));
  const starred = (st: Station) => p.favourites.includes(stationKey(st));
  const groups = [
    { label: hr ? 'Omiljene' : 'Favourites', items: matches.filter(starred) },
    { label: hr ? 'Hrvatska' : 'Croatia', items: matches.filter((st) => !starred(st) && !st.eu) },
    { label: hr ? 'Europa' : 'Europe', items: matches.filter((st) => !starred(st) && st.eu) },
  ];
  return (
    <View style={s.stack}>
      <View style={[s.row, { backgroundColor: c.card, borderRadius: 10, paddingHorizontal: 17 }]}>
        <Search size={20} color={c.muted} />
        <TextInput
          placeholder={hr ? 'Pronađi grad ili postaju' : 'Find city or station'}
          placeholderTextColor={c.muted}
          style={{ flex: 1, minHeight: 52, fontSize: 16, color: c.ink }}
          onChangeText={search}
          value={query}
          autoCorrect={false}
          clearButtonMode="always"
        />
      </View>
      <Pressable
        onPress={locate}
        disabled={looking}
        accessibilityRole="button"
        style={[s.row, { backgroundColor: c.raised, borderRadius: 10, padding: 16, gap: 12 }]}
      >
        {looking ? <ActivityIndicator color={c.primary} /> : <LocateFixed color={c.primary} size={24} />}
        <View style={s.flex}>
          <T bold color={c.primary} size={16}>
            {hr ? 'Koristi moju lokaciju' : 'Use my location'}
          </T>
          <T color={c.muted} regular size={13}>
            {looking
              ? hr
                ? 'Tražim najbližu postaju…'
                : 'Finding nearest station…'
              : p.gps
                ? p.selected
                : hr
                  ? 'Najbliža hrvatska postaja do 100 km'
                  : 'Nearest Croatian station within 100 km'}
          </T>
        </View>
        {p.gps && <Check size={18} color={c.primary} />}
      </Pressable>
      {groups.map((g) =>
        g.items.length ? (
          <Card key={g.label} style={{ gap: 4 }}>
            <Heading Icon={MapPin} side={<T color={c.muted}>{g.items.length}</T>}>
              {g.label}
            </Heading>
            {g.items.map((st) => {
              const key = stationKey(st);
              return (
                <View
                  key={key}
                  style={[
                    s.row,
                    { minHeight: 54, borderTopWidth: 1, borderTopColor: c.line, marginTop: 5 },
                  ]}
                >
                  <Pressable
                    onPress={() => choose(key)}
                    style={[s.row, s.flex, { minHeight: 48 }]}
                    accessibilityRole="button"
                  >
                    {key === p.selected && <Check color={c.primary} size={18} />}
                    <T size={15} bold={p.selected === key} style={s.flex}>
                      {st.name}
                    </T>
                    <T size={16} color={st.stale ? c.accent : c.ink}>
                      {st.stale ? '! ' : ''}
                      {temp(st.temp, p)}
                    </T>
                  </Pressable>
                  <Action
                    Icon={Star}
                    label={
                      (starred(st)
                        ? hr
                          ? 'Ukloni iz omiljenih '
                          : 'Unfavourite '
                        : hr
                          ? 'Dodaj u omiljene '
                          : 'Favourite ') + st.name
                    }
                    on={starred(st)}
                    plain
                    onPress={() => star(key)}
                  />
                </View>
              );
            })}
          </Card>
        ) : null,
      )}
      {!matches.length && (
        <T color={c.muted}>
          {hr ? 'Nema dostupnih postaja za ovaj odabir.' : 'No available stations match this search.'}
        </T>
      )}
    </View>
  );
}
function Choice({
  values,
  selected,
  change,
}: {
  values: [string, string][];
  selected: string;
  change: (v: string) => void;
}) {
  const { c } = useUI();
  return (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: 9, backgroundColor: c.raised }}>
      {values.map(([k, label]) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: k === selected }}
          onPress={() => change(k)}
          key={k}
          style={[
            s.center,
            s.flex,
            {
              minHeight: 43,
              paddingVertical: 6,
              backgroundColor: k === selected ? c.card : 'transparent',
              borderRadius: 7,
            },
          ]}
        >
          <T size={13} color={k === selected ? c.primary : c.muted} bold style={{ textAlign: 'center' }}>
            {label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}
export function Settings({
  update,
  locate,
  clear,
  failed,
}: {
  update: Update;
  locate: () => void;
  clear: () => void;
  failed: string[];
}) {
  const { p, c, hr } = useUI();
  const [license, setLicense] = useState(false);
  return (
    <View style={s.stack}>
      <Card>
        <Heading Icon={Palette}>{hr ? 'Izgled' : 'Appearance'}</Heading>
        <Choice
          values={[
            ['auto', hr ? 'Automatski' : 'System'],
            ['light', hr ? 'Svijetlo' : 'Light'],
            ['dark', hr ? 'Tamno' : 'Dark'],
          ]}
          selected={p.theme}
          change={(theme) => update({ theme: theme as Preferences['theme'] })}
        />
        {Platform.OS !== 'web' && (
          <View style={s.between}>
            <T>{hr ? 'Cijeli zaslon' : 'Full screen'}</T>
            <Switch value={p.immersive} onValueChange={(immersive) => update({ immersive })} />
          </View>
        )}
      </Card>
      <Card>
        <Heading Icon={Languages}>{hr ? 'Jezik' : 'Language'}</Heading>
        <Choice
          values={[
            ['hr', 'Hrvatski'],
            ['en', 'English'],
          ]}
          selected={p.lang}
          change={(lang) => update({ lang: lang as Preferences['lang'] })}
        />
      </Card>
      <Card>
        <Heading Icon={Ruler}>{hr ? 'Mjerne jedinice' : 'Units'}</Heading>
        <T color={c.muted}>{hr ? 'Temperatura' : 'Temperature'}</T>
        <Choice
          values={[
            ['°C', '°C'],
            ['°F', '°F'],
          ]}
          selected={p.unit}
          change={(unit) => update({ unit: unit as Preferences['unit'] })}
        />
        <T color={c.muted}>{hr ? 'Brzina vjetra' : 'Wind speed'}</T>
        <Choice
          values={[
            ['km/h', 'km/h'],
            ['m/s', 'm/s'],
          ]}
          selected={p.speed}
          change={(speed) => update({ speed: speed as Preferences['speed'] })}
        />
      </Card>
      <Card>
        <Heading
          Icon={LocateFixed}
          side={<Switch value={p.gps} onValueChange={(enabled) => (enabled ? locate() : clear())} />}
        >
          {hr ? 'Automatska lokacija' : 'Automatic location'}
        </Heading>
        <T regular color={c.muted}>
          {hr
            ? 'Lokacija se koristi samo za odabir postaje dok je aplikacija otvorena. Sprema se naziv postaje.'
            : 'Your location selects a station while the app is open. Only the station name is saved.'}
        </T>
      </Card>
      <Card>
        <Heading Icon={Smartphone}>{hr ? 'Android widgeti' : 'Android widgets'}</Heading>
        <T regular color={c.muted}>
          {hr
            ? 'Na početnom zaslonu mobitela zadrži prst na praznom prostoru. Odaberi Widgeti pa Rašo Weather. Kod widgeta s prognozom odaberi 4 ili 7 dana. Animirane ikone možeš isključiti za svaki widget posebno.'
            : 'Touch and hold an empty spot on your home screen. Choose Widgets, then Rašo Weather. Choose 4 or 7 days for widgets with a forecast. You can disable animation for each widget.'}
        </T>
      </Card>
      {!!failed.length && (
        <Card>
          <Heading Icon={WifiOff}>{hr ? 'Neuspjelo osvježavanje' : 'Refresh failed'}</Heading>
          <T color={c.muted}>{failed.join(', ')}</T>
        </Card>
      )}
      <Card>
        <Heading Icon={CloudSun}>Rašo Weather · 0.8.0</Heading>
        <T regular color={c.muted}>
          {hr
            ? 'Neovisna aplikacija. Za službena upozorenja provjeri meteo.hr.'
            : 'Independent app. Check meteo.hr for official warnings.'}
        </T>
        <Pressable
          style={s.row}
          onPress={() =>
            void Linking.openURL('https://meteo.hr/proizvodi.php?section=podaci&param=xml_korisnici')
          }
        >
          <T color={c.primary}>Izvor: DHMZ</T>
          <ExternalLink color={c.primary} size={16} />
        </Pressable>
        <T regular color={c.muted}>
          {hr ? 'Karta' : 'Map'} · © OpenStreetMap contributors · NASA Worldview / GIBS · EUMETSAT ·
          EUMETNET OPERA / DWD ICON-EU · CC BY 4.0
        </T>
        <T regular color={c.muted}>
          {satellite.attribution}
        </T>
        <Pressable
          accessibilityRole="link"
          style={s.row}
          onPress={() => void Linking.openURL(satellite.licenseUrl)}
        >
          <T color={c.primary}>{satellite.label} · {satellite.license}</T>
          <ExternalLink color={c.primary} size={16} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: license }}
          style={s.tap}
          onPress={() => setLicense(!license)}
        >
          <T color={c.primary}>
            {hr ? 'Sunce i Mjesec · licenca SunCalc' : 'Sun and Moon · SunCalc license'}{' '}
            {license ? '−' : '+'}
          </T>
        </Pressable>
        {license && (
          <T regular size={12} color={c.muted}>
            {sunCalcLicense}
          </T>
        )}
      </Card>
    </View>
  );
}
