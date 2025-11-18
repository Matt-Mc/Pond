import React, { useState } from 'react';
import { View, Text, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { ContributionDay } from '../types/database';

interface PostingHistoryChartProps {
  data: ContributionDay[];
}

export default function PostingHistoryChart({ data }: PostingHistoryChartProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Show 5 weeks (roughly 30 days) by default, 52 weeks when expanded
  const weeksToShow = isExpanded ? 52 : 5;
  // Generate the last N weeks of dates
  const generateWeeksData = (): ContributionDay[][] => {
    const weeks: ContributionDay[][] = [];
    const today = new Date();
    
    // Start from the most recent Sunday
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - today.getDay());
    
    // Go back N weeks
    for (let weekIndex = weeksToShow - 1; weekIndex >= 0; weekIndex--) {
      const week: ContributionDay[] = [];
      
      for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() - (weekIndex * 7) + dayIndex);
        
        // Don't show future dates
        if (date > today) {
          week.push({
            date: '',
            count: 0,
            level: 0,
          });
          continue;
        }
        
        const dateString = date.toISOString().split('T')[0];
        
        // Find matching data
        const dayData = data.find(d => d.date === dateString);
        
        week.push(dayData || {
          date: dateString,
          count: 0,
          level: 0,
        });
      }
      
      weeks.push(week);
    }
    
    return weeks;
  };

  const weeks = generateWeeksData();
  
  // Calculate stats
  const totalPosts = data.reduce((sum, day) => sum + day.count, 0);
  const daysWithPosts = data.filter(day => day.count > 0).length;
  const currentStreak = calculateCurrentStreak(data);
  const longestStreak = calculateLongestStreak(data);

  // Binary color mapping
  const getColorForLevel = (level: number): string => {
    if (level === 0) return '#1e293b'; // slate-800 (no posts)
    return '#14b8a6'; // teal-500 (posted)
  };

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  // Larger cells and spacing for month view, compact for year view
  const cellSize = isExpanded ? 12 : 20;
  const cellGap = isExpanded ? 3 : 4;

  return (
    <View className="bg-slate-800 p-4 rounded border border-slate-700 mb-6">
      <Text className="text-slate-100 text-lg font-semibold mb-4">
        Posting History {data.length > 0 && `(${data.length} days tracked)`}
      </Text>
      
      {/* Stats */}
      <View className="flex-row flex-wrap gap-4 mb-4">
        <View>
          <Text className="text-slate-400 text-xs">Total Posts</Text>
          <Text className="text-teal-400 text-xl font-bold">{totalPosts}</Text>
        </View>
        <View>
          <Text className="text-slate-400 text-xs">Active Days</Text>
          <Text className="text-teal-400 text-xl font-bold">{daysWithPosts}</Text>
        </View>
        <View>
          <Text className="text-slate-400 text-xs">Current Streak</Text>
          <Text className="text-teal-400 text-xl font-bold">{currentStreak} {currentStreak === 1 ? 'day' : 'days'}</Text>
        </View>
        <View>
          <Text className="text-slate-400 text-xs">Longest Streak</Text>
          <Text className="text-teal-400 text-xl font-bold">{longestStreak} {longestStreak === 1 ? 'day' : 'days'}</Text>
        </View>
      </View>

      {/* Expand/Collapse Button */}
      <TouchableOpacity
        onPress={() => setIsExpanded(!isExpanded)}
        className="border border-teal-600 px-3 py-2 mb-4 self-start"
      >
        <Text className="text-teal-400 text-sm">
          {isExpanded ? '← Show Last Month' : 'Show Full Year →'}
        </Text>
      </TouchableOpacity>

      {/* Chart */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={Platform.OS === 'web'}
        style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
      >
        <View>
          {/* Month labels */}
          <View className="flex-row mb-2" style={{ marginLeft: 20 }}>
            {getMonthLabels(weeks).map((month, index) => (
              <Text
                key={`month-${index}`}
                className="text-slate-400 text-xs"
                style={{
                  position: 'absolute',
                  left: month.offset * (cellSize + cellGap),
                  width: month.width * (cellSize + cellGap),
                }}
              >
                {month.label}
              </Text>
            ))}
          </View>

          <View className="flex-row" style={{ marginTop: 16 }}>
            {/* Day labels */}
            <View className="mr-2">
              {dayLabels.map((day, index) => {
                // Show all labels in month view, only Mon/Wed/Fri in year view
                const showLabel = isExpanded ? index % 2 === 1 : true;
                return showLabel ? (
                  <Text
                    key={`day-${index}`}
                    className="text-slate-400 text-xs"
                    style={{
                      height: cellSize,
                      marginBottom: cellGap,
                      lineHeight: cellSize,
                    }}
                  >
                    {day}
                  </Text>
                ) : (
                  <View key={`day-${index}`} style={{ height: cellSize, marginBottom: cellGap }} />
                );
              })}
            </View>

            {/* Contribution grid */}
            <View className="flex-row">
              {weeks.map((week, weekIndex) => (
                <View key={`week-${weekIndex}`} className="mr-1">
                  {week.map((day, dayIndex) => (
                    <View
                      key={`day-${weekIndex}-${dayIndex}`}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: day.date ? getColorForLevel(day.level) : 'transparent',
                        marginBottom: cellGap,
                        borderRadius: isExpanded ? 2 : 3,
                      }}
                      className={day.date ? 'border border-slate-900' : ''}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>

          {/* Legend - Binary (2 boxes) */}
          <View className="flex-row items-center mt-4">
            <Text className="text-slate-400 text-xs mr-2">No posts</Text>
            <View
              style={{
                width: cellSize,
                height: cellSize,
                backgroundColor: getColorForLevel(0),
                marginRight: cellGap * 2,
                borderRadius: 2,
              }}
              className="border border-slate-900"
            />
            <View
              style={{
                width: cellSize,
                height: cellSize,
                backgroundColor: getColorForLevel(1),
                marginRight: cellGap,
                borderRadius: 2,
              }}
              className="border border-slate-900"
            />
            <Text className="text-slate-400 text-xs ml-1">Posted</Text>
          </View>
        </View>
      </ScrollView>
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

// Helper function to generate month labels
function getMonthLabels(weeks: ContributionDay[][]): Array<{ label: string; offset: number; width: number }> {
  const months: Array<{ label: string; offset: number; width: number }> = [];
  let currentMonth = '';
  let monthStartWeek = 0;
  
  weeks.forEach((week, weekIndex) => {
    // Get the first day of the week that has a date
    const firstDay = week.find(day => day.date);
    if (!firstDay || !firstDay.date) return;
    
    const date = new Date(firstDay.date);
    const monthName = date.toLocaleDateString('en-US', { month: 'short' });
    
    if (monthName !== currentMonth) {
      if (currentMonth && weekIndex > monthStartWeek) {
        months.push({
          label: currentMonth,
          offset: monthStartWeek,
          width: weekIndex - monthStartWeek,
        });
      }
      currentMonth = monthName;
      monthStartWeek = weekIndex;
    }
  });
  
  // Add the last month
  if (currentMonth) {
    months.push({
      label: currentMonth,
      offset: monthStartWeek,
      width: weeks.length - monthStartWeek,
    });
  }
  
  return months;
}
