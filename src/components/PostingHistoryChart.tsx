import React, { useState, useMemo } from 'react';
import { View, Text, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ContributionDay } from '../types/database';
import { useToast } from '../lib/ToastContext';
import { Button, ButtonText, Pressable } from './ui';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const isoDate = (d: Date) => d.toISOString().split('T')[0];
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function streakMessage(n: number) {
  if (n >= 30) return "🔥 You're on fire! 30+ day streak!";
  if (n >= 14) return '💪 Two weeks strong!';
  if (n >= 7) return '⭐ A full week of posting!';
  if (n >= 3) return '🌟 Keep it going!';
  return '';
}

function streaks(data: ContributionDay[]) {
  const active = new Set(data.filter(d => d.count > 0).map(d => d.date));
  let cur = 0;
  const cursor = new Date(isoDate(new Date()));
  if (!active.has(isoDate(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (active.has(isoDate(cursor))) { cur++; cursor.setDate(cursor.getDate() - 1); }

  const sorted = [...active].sort().map(d => new Date(d).getTime());
  let longest = sorted.length ? 1 : 0, run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = (sorted[i] - sorted[i - 1]) / 86_400_000 === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  return { currentStreak: cur, longestStreak: longest };
}

export default function PostingHistoryChart({ data }: { data: ContributionDay[] }) {
  const toast = useToast();
  const { palette } = usePondTheme();
  const [month, setMonth] = useState(() => new Date());
  const [monthly, setMonthly] = useState(false);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isNowMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();

  const weeks = useMemo(() => {
    const byDate = new Map(data.map(d => [d.date, d]));
    const y = month.getFullYear(), m = month.getMonth();
    const startOffset = new Date(y, m, 1).getDay();
    const grid = Array.from({ length: 42 }, (_, idx) => {
      const date = new Date(y, m, 1 - startOffset + idx);
      const hit = byDate.get(isoDate(date));
      return { date, inMonth: date.getMonth() === m, level: (hit?.level || 0) as 0 | 1 };
    });
    return Array.from({ length: 6 }, (_, w) => grid.slice(w * 7, w * 7 + 7));
  }, [month, data]);

  const stats = useMemo(() => {
    const y = month.getFullYear(), m = month.getMonth();
    const rows = monthly ? data.filter(d => { const dt = new Date(d.date); return dt.getFullYear() === y && dt.getMonth() === m; }) : data;
    return {
      totalPosts: rows.reduce((s, d) => s + d.count, 0),
      daysWithPosts: rows.filter(d => d.count > 0).length,
      ...streaks(data),
    };
  }, [data, monthly, month]);

  const shiftMonth = (delta: number) => setMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  const handleExport = async () => {
    const title = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const msg = streakMessage(stats.currentStreak);
    const body = weeks.map(w => w.map((d, i) => {
      const sat = i === 6;
      if (!d.inMonth) return sat ? '  ' : '   ';
      return (d.level > 0 ? '✅' : '⬜') + (sat ? '' : ' ');
    }).join('')).join('\n');
    const text = `📅 ${title}\n${msg ? msg + '\n' : ''}\nSu Mo Tu We Th Fr Sa\n${body}\n\n📊 Stats: ${stats.totalPosts} posts | ${stats.daysWithPosts} active days${stats.currentStreak > 0 ? ` | ${stats.currentStreak} day streak 🔥` : ''}\n\nShared from Pond 🐸`;
    try {
      if (Platform.OS === 'web') await navigator.clipboard.writeText(text);
      else await Clipboard.setStringAsync(text);
      toast.showSuccess('Calendar copied to clipboard! 📋');
    } catch (e) {
      console.error('Failed to copy:', e);
      toast.showError('Failed to copy calendar');
    }
  };

  const statItems = [
    ['Total Posts', String(stats.totalPosts)],
    ['Active Days', String(stats.daysWithPosts)],
    ['Current Streak', `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`],
    ['Longest Streak', `${stats.longestStreak} ${stats.longestStreak === 1 ? 'day' : 'days'}`],
  ];

  return (
    <View>
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-pond-subtext text-xs font-body">{monthly ? 'This Month Stats' : 'All Time Stats'}</Text>
        <Pressable onPress={() => setMonthly(v => !v)}><Text className="text-pond-accent text-xs underline font-body">Toggle</Text></Pressable>
      </View>

      <View className="flex-row flex-wrap gap-4 mb-4 pb-4 border-b border-pond-sand/30">
        {statItems.map(([label, val]) => (
          <View key={label}>
            <Text className="text-pond-subtext text-xs font-body">{label}</Text>
            <Text className="text-pond-accent text-xl font-heading font-bold">{val}</Text>
          </View>
        ))}
      </View>

      <View className="flex-row items-center justify-between mb-3">
        <Pressable onPress={() => shiftMonth(-1)} className="p-2"><Text className="text-pond-accent text-2xl font-bold">←</Text></Pressable>
        <View className="items-center">
          <Text className="text-pond-text text-lg font-heading font-semibold">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
          {!isNowMonth && <Pressable onPress={() => setMonth(new Date())} className="mt-1"><Text className="text-pond-accent text-xs font-body">Jump to Today</Text></Pressable>}
        </View>
        <Pressable onPress={() => shiftMonth(1)} className="p-2" disabled={isNowMonth}>
          <Text className="text-2xl font-bold" style={{ color: isNowMonth ? palette.subtextLight : palette.accent }}>→</Text>
        </Pressable>
      </View>

      <View className="mb-3 items-center">
        <View style={{ width: 264 }}>
          <View className="flex-row mb-1" style={{ gap: 2 }}>
            {DAYS.map(d => <View key={d} style={{ width: 36, alignItems: 'center' }}><Text className="text-pond-subtext text-xs font-semibold">{d}</Text></View>)}
          </View>
          {weeks.map((week, wi) => (
            <View key={wi} className="flex-row" style={{ marginBottom: 2, gap: 2 }}>
              {week.map((day, di) => {
                const today = sameDay(day.date, now);
                const bg = !day.inMonth || day.date > todayStart ? 'transparent' : day.level > 0 ? palette.action : palette.border;
                return (
                  <View key={di} style={{ width: 36, height: 36, borderRadius: 4, backgroundColor: bg, borderWidth: today ? 2 : 0, borderColor: today ? palette.accent : 'transparent', justifyContent: 'center', alignItems: 'center', opacity: day.inMonth ? 1 : 0 }}>
                    {day.inMonth && <Text className="text-xs" style={{ color: day.level > 0 ? palette.onAccent : palette.subtextLight, fontWeight: today ? 'bold' : 'normal' }}>{day.date.getDate()}</Text>}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View className="flex-row items-center justify-center pt-3 pb-3 border-t border-pond-sand/30 gap-4">
        {[['No posts', palette.border], ['Posted', palette.action]].map(([label, bg]) => (
          <View key={label} className="flex-row items-center">
            <View style={{ width: 16, height: 16, backgroundColor: bg, borderRadius: 2 }} />
            <Text className="text-pond-subtext text-xs ml-2">{label}</Text>
          </View>
        ))}
      </View>

      <View className="border-t border-pond-sand/30 pt-3">
        <Button onPress={handleExport} className="bg-pond-action py-2 px-4 rounded items-center">
          <ButtonText className="text-white text-sm font-semibold">📤 Share Calendar</ButtonText>
        </Button>
        {stats.currentStreak >= 3 && <Text className="text-pond-accent text-xs text-center mt-2 font-body">{streakMessage(stats.currentStreak)}</Text>}
      </View>
    </View>
  );
}
