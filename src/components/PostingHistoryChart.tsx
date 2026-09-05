import React, { useState, useMemo } from 'react';
import { View, Text, Platform, Dimensions } from 'react-native';
import LoadingFrog from './LoadingFrog';
import { ContributionDay } from '../types/database';
import * as Clipboard from 'expo-clipboard';
import { useToast } from '../lib/ToastContext';
import { Button, ButtonText } from '../../components/ui/button';
import { Pressable } from '../../components/ui/pressable';
import { usePondTheme } from '../lib/theme/PondThemeContext';

interface PostingHistoryChartProps {
  data: ContributionDay[];
}

interface CalendarDay {
  date: Date;
  inCurrentMonth: boolean;
  count: number;
  level: 0 | 1;
}

export default function PostingHistoryChart({ data }: PostingHistoryChartProps) {
  const toast = useToast();
  const { palette } = usePondTheme();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showMonthlyStats, setShowMonthlyStats] = useState(false);

  // Helper: Generate calendar grid for a specific month
  const generateMonthGrid = (year: number, month: number): CalendarDay[][] => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startingDayOfWeek = firstDay.getDay(); // 0 = Sunday
    const daysInMonth = lastDay.getDate();

    // Calculate days from previous month to show
    const prevMonthLastDay = new Date(year, month, 0);
    const daysFromPrevMonth = startingDayOfWeek;

    // Calculate total cells needed (always show 6 weeks for consistency)
    const totalCells = 42; // 6 weeks × 7 days
    const daysFromNextMonth = totalCells - daysInMonth - daysFromPrevMonth;

    const weeks: CalendarDay[][] = [];
    let currentWeek: CalendarDay[] = [];
    let dayCounter = 0;

    // Add days from previous month
    for (let i = daysFromPrevMonth - 1; i >= 0; i--) {
      const date = new Date(year, month - 1, prevMonthLastDay.getDate() - i);
      currentWeek.push(createCalendarDay(date, false));
      dayCounter++;
    }

    // Add days from current month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      currentWeek.push(createCalendarDay(date, true));
      dayCounter++;

      if (dayCounter % 7 === 0) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    // Add days from next month
    for (let day = 1; day <= daysFromNextMonth; day++) {
      const date = new Date(year, month + 1, day);
      currentWeek.push(createCalendarDay(date, false));
      dayCounter++;

      if (dayCounter % 7 === 0) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    return weeks;
  };

  // Helper: Create a CalendarDay object with data
  const createCalendarDay = (date: Date, inCurrentMonth: boolean): CalendarDay => {
    const dateString = date.toISOString().split('T')[0];
    const dayData = data.find(d => d.date === dateString);

    return {
      date,
      inCurrentMonth,
      count: dayData?.count || 0,
      level: dayData?.level || 0,
    };
  };

  // Helper: Check if a date is today
  const isToday = (date: Date): boolean => {
    const today = new Date();
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  // Helper: Check if a date is in the future
  const isFuture = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const compareDate = new Date(date);
    compareDate.setHours(0, 0, 0, 0);
    return compareDate > today;
  };

  // Helper: Check if currently viewing current month
  const isCurrentMonth = (date: Date): boolean => {
    const today = new Date();
    return (
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  // Navigation functions
  const goToPreviousMonth = () => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() - 1);
      return newDate;
    });
  };

  const goToNextMonth = () => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + 1);
      return newDate;
    });
  };

  const goToToday = () => {
    setCurrentMonth(new Date());
  };

  // Color mapping
  const getColorForLevel = (level: number): string => {
    if (level === 0) return palette.border;
    return palette.action;
  };

  const getCellColor = (day: CalendarDay): string => {
    if (!day.inCurrentMonth) return 'transparent'; // transparent for days outside month
    if (isFuture(day.date)) return 'transparent'; // transparent for future dates
    return getColorForLevel(day.level);
  };

  // Generate calendar grid for current month
  const monthGrid = useMemo(
    () => generateMonthGrid(currentMonth.getFullYear(), currentMonth.getMonth()),
    [currentMonth, data]
  );

  // Calculate stats based on view mode
  const stats = useMemo(() => {
    let relevantData = data;

    if (showMonthlyStats) {
      // Filter data for current month only
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth();
      relevantData = data.filter(d => {
        const date = new Date(d.date);
        return date.getFullYear() === year && date.getMonth() === month;
      });
    }

    const totalPosts = relevantData.reduce((sum, day) => sum + day.count, 0);
    const daysWithPosts = relevantData.filter(day => day.count > 0).length;
    const currentStreak = calculateCurrentStreak(data); // Always use all data for streaks
    const longestStreak = calculateLongestStreak(data);

    return { totalPosts, daysWithPosts, currentStreak, longestStreak };
  }, [data, showMonthlyStats, currentMonth]);

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Generate humble brag message based on streak
  const getStreakMessage = (streak: number): string => {
    if (streak >= 30) return "🔥 You're on fire! 30+ day streak!";
    if (streak >= 14) return "💪 Two weeks strong!";
    if (streak >= 7) return "⭐ A full week of posting!";
    if (streak >= 3) return "🌟 Keep it going!";
    return "";
  };

  // Generate emoji calendar for current month
  const generateEmojiCalendar = (): string => {
    const monthName = currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const streak = stats.currentStreak;
    const streakMsg = getStreakMessage(streak);

    let calendar = `📅 ${monthName}\n`;
    if (streakMsg) {
      calendar += `${streakMsg}\n`;
    }
    calendar += `\n`;

    // Day headers - using wider spacing to accommodate emoji width
    calendar += 'Su Mo Tu We Th Fr Sa\n';

    // Calendar grid
    let dayCount = 0;
    monthGrid.forEach((week) => {
      week.forEach((day, dayIndex) => {
        const isSaturday = dayIndex === 6;

        if (!day.inCurrentMonth) {
          // Empty space for days outside month
          // Use 3 spaces for Sun-Fri to match "Mo " width, 2 for Saturday to match "Sa"
          calendar += isSaturday ? '  ' : '   ';
        } else if (day.level > 0) {
          // Posted - emoji is typically double-width, so emoji alone = ~2 chars
          // Add 1 space after for Sun-Fri (total ~3 chars), none for Sat
          calendar += isSaturday ? '✅' : '✅ ';
        } else {
          // No post - same spacing as posted
          calendar += isSaturday ? '⬜' : '⬜ ';
        }
        dayCount++;
      });
      calendar += '\n';
    });

    calendar += `\n📊 Stats: ${stats.totalPosts} posts | ${stats.daysWithPosts} active days`;
    if (streak > 0) {
      calendar += ` | ${streak} day streak 🔥`;
    }
    calendar += '\n\nShared from Pond 🐸';

    return calendar;
  };

  // Handle export to clipboard
  const handleExport = async () => {
    try {
      const emojiCalendar = generateEmojiCalendar();

      if (Platform.OS === 'web') {
        // Web clipboard API
        await navigator.clipboard.writeText(emojiCalendar);
      } else {
        // Native clipboard
        await Clipboard.setStringAsync(emojiCalendar);
      }

      toast.showSuccess('Calendar copied to clipboard! 📋');
    } catch (err) {
      console.error('Failed to copy:', err);
      toast.showError('Failed to copy calendar');
    }
  };

  return (
    <View>
      {/* Stats Toggle */}
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-pond-subtext text-xs font-body">
          {showMonthlyStats ? 'This Month Stats' : 'All Time Stats'}
        </Text>
        <Pressable onPress={() => setShowMonthlyStats(!showMonthlyStats)}>
          <Text className="text-pond-accent text-xs underline font-body">Toggle</Text>
        </Pressable>
      </View>

      {/* Stats Display */}
      <View className="flex-row flex-wrap gap-4 mb-4 pb-4 border-b border-pond-sand/30">
        <View>
          <Text className="text-pond-subtext text-xs font-body">Total Posts</Text>
          <Text className="text-pond-accent text-xl font-heading font-bold">{stats.totalPosts}</Text>
        </View>
        <View>
          <Text className="text-pond-subtext text-xs font-body">Active Days</Text>
          <Text className="text-pond-accent text-xl font-heading font-bold">{stats.daysWithPosts}</Text>
        </View>
        <View>
          <Text className="text-pond-subtext text-xs font-body">Current Streak</Text>
          <Text className="text-pond-accent text-xl font-heading font-bold">
            {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
          </Text>
        </View>
        <View>
          <Text className="text-pond-subtext text-xs font-body">Longest Streak</Text>
          <Text className="text-pond-accent text-xl font-heading font-bold">
            {stats.longestStreak} {stats.longestStreak === 1 ? 'day' : 'days'}
          </Text>
        </View>
      </View>

      {/* Header with Month Navigation */}
      <View className="flex-row items-center justify-between mb-3">
        <Pressable onPress={goToPreviousMonth} className="p-2">
          <Text className="text-pond-accent text-2xl font-bold">←</Text>
        </Pressable>

        <View className="items-center">
          <Text className="text-pond-text text-lg font-heading font-semibold">
            {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          {!isCurrentMonth(currentMonth) && (
            <Pressable onPress={goToToday} className="mt-1">
              <Text className="text-pond-accent text-xs font-body">Jump to Today</Text>
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={goToNextMonth}
          className="p-2"
          disabled={isCurrentMonth(currentMonth)}
        >
          <Text
            className="text-2xl font-bold"
            style={{ color: isCurrentMonth(currentMonth) ? palette.subtextLight : palette.accent }}
          >
            →
          </Text>
        </Pressable>
      </View>

      {/* Calendar Grid - Centered */}
      <View className="mb-3 items-center">
        <View style={{ width: (36 * 7) + (2 * 6) }}>
          {/* Day of Week Headers */}
          <View className="flex-row mb-1" style={{ gap: 2 }}>
            {dayLabels.map((day) => (
              <View
                key={day}
                style={{
                  width: 36,
                  alignItems: 'center',
                }}
              >
                <Text className="text-pond-subtext text-xs font-semibold">{day}</Text>
              </View>
            ))}
          </View>

          {/* Calendar Weeks */}
          {monthGrid.map((week, weekIndex) => (
            <View key={weekIndex} className="flex-row" style={{ marginBottom: 2, gap: 2 }}>
              {week.map((day, dayIndex) => {
                const cellColor = getCellColor(day);
                const today = isToday(day.date);
                // For days not in current month, we want them invisible or very faint
                const opacity = day.inCurrentMonth ? 1 : 0;

                return (
                  <View
                    key={dayIndex}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 4,
                      backgroundColor: cellColor,
                      borderWidth: today ? 2 : 0,
                      borderColor: today ? palette.accent : 'transparent',
                      justifyContent: 'center',
                      alignItems: 'center',
                      opacity: opacity,
                    }}
                  >
                    <Text
                      className="text-xs"
                      style={{
                        color: day.level > 0 ? palette.onAccent : palette.subtextLight,
                        fontWeight: today ? 'bold' : 'normal',
                        display: day.inCurrentMonth ? 'flex' : 'none'
                      }}
                    >
                      {day.date.getDate()}
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* Legend */}
      <View className="flex-row items-center justify-center pt-3 pb-3 border-t border-pond-sand/30">
        <View className="flex-row items-center mr-4">
          <View
            style={{
              width: 16,
              height: 16,
              backgroundColor: getColorForLevel(0),
              borderRadius: 2,
            }}
          />
          <Text className="text-pond-subtext text-xs ml-2">No posts</Text>
        </View>
        <View className="flex-row items-center">
          <View
            style={{
              width: 16,
              height: 16,
              backgroundColor: getColorForLevel(1),
              borderRadius: 2,
            }}
          />
          <Text className="text-pond-subtext text-xs ml-2">Posted</Text>
        </View>
      </View>

      {/* Export Button */}
      <View className="border-t border-pond-sand/30 pt-3">
        <Button
          onPress={handleExport}
          className="bg-primary-500 py-2 px-4 rounded items-center"
        >
          <ButtonText className="text-white text-sm font-semibold">📤 Share Calendar</ButtonText>
        </Button>
        {stats.currentStreak >= 3 && (
          <Text className="text-pond-accent text-xs text-center mt-2 font-body">
            {getStreakMessage(stats.currentStreak)}
          </Text>
        )}
      </View>
    </View>
  );
}

// Helper function to calculate current streak
function calculateCurrentStreak(data: ContributionDay[]): number {
  if (data.length === 0) return 0;

  // Sort by date descending
  const sortedData = [...data].sort((a, b) => b.date.localeCompare(a.date));

  const today = new Date().toISOString().split('T')[0];
  let currentDate = new Date(today);
  let streak = 0;

  // Check if user posted today or yesterday (to allow for ongoing streaks)
  const hasPostedToday = sortedData.some(d => d.date === today && d.count > 0);
  const yesterday = new Date(currentDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];
  const hasPostedYesterday = sortedData.some(d => d.date === yesterdayStr && d.count > 0);

  if (!hasPostedToday && !hasPostedYesterday) {
    return 0;
  }

  // Start from today or yesterday
  if (!hasPostedToday) {
    currentDate = yesterday;
  }

  // Count consecutive days
  while (true) {
    const dateStr = currentDate.toISOString().split('T')[0];
    const dayData = sortedData.find(d => d.date === dateStr);

    if (dayData && dayData.count > 0) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

// Helper function to calculate longest streak
function calculateLongestStreak(data: ContributionDay[]): number {
  if (data.length === 0) return 0;

  // Get all dates with posts
  const datesWithPosts = data
    .filter(d => d.count > 0)
    .map(d => new Date(d.date))
    .sort((a, b) => a.getTime() - b.getTime());

  if (datesWithPosts.length === 0) return 0;

  let longestStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < datesWithPosts.length; i++) {
    const prevDate = datesWithPosts[i - 1];
    const currDate = datesWithPosts[i];

    // Calculate difference in days
    const diffTime = currDate.getTime() - prevDate.getTime();
    const diffDays = diffTime / (1000 * 60 * 60 * 24);

    if (diffDays === 1) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }

  return longestStreak;
}
