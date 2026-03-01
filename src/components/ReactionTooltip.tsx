import { View, Text } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';

interface ReactionTooltipProps {
  userNames: string[];
  totalCount: number;
}

export default function ReactionTooltip({ userNames, totalCount }: ReactionTooltipProps) {
  const { palette } = usePondTheme();

  if (!userNames || userNames.length === 0) {
    return null;
  }

  const displayNames = userNames.slice(0, 5);
  const remainingCount = totalCount - displayNames.length;

  return (
    <View
      className="absolute bottom-full mb-2 rounded-xl px-4 py-2.5 shadow-soft-md z-50"
      style={{
        minWidth: 150,
        backgroundColor: 'rgba(44, 62, 80, 0.95)',
        borderWidth: 1,
        borderColor: 'rgba(44, 62, 80, 0.8)',
        shadowColor: palette.text,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 5,
      }}
    >
      {displayNames.map((name, index) => (
        <Text key={index} className="text-sm py-0.5" style={{ color: 'rgba(255, 255, 255, 0.9)' }}>
          {name}
        </Text>
      ))}
      {remainingCount > 0 && (
        <Text className="text-sm py-0.5" style={{ color: 'rgba(255, 255, 255, 0.6)' }}>
          +{remainingCount} more
        </Text>
      )}
      {/* Tooltip arrow */}
      <View
        style={{
          position: 'absolute',
          bottom: -6,
          left: '50%',
          marginLeft: -6,
          width: 0,
          height: 0,
          borderLeftWidth: 6,
          borderRightWidth: 6,
          borderTopWidth: 6,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderTopColor: 'rgba(44, 62, 80, 0.95)',
        }}
      />
    </View>
  );
}
