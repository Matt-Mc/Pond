import { View, Text } from 'react-native';

interface ReactionTooltipProps {
  userNames: string[];
  totalCount: number;
}

export default function ReactionTooltip({ userNames, totalCount }: ReactionTooltipProps) {
  if (!userNames || userNames.length === 0) {
    return null;
  }

  const displayNames = userNames.slice(0, 5);
  const remainingCount = totalCount - displayNames.length;

  return (
    <View
      className="absolute bottom-full mb-2 bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 shadow-lg z-50"
      style={{
        minWidth: 150,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 5,
      }}
    >
      {displayNames.map((name, index) => (
        <Text key={index} className="text-white text-sm py-0.5">
          {name}
        </Text>
      ))}
      {remainingCount > 0 && (
        <Text className="text-slate-400 text-sm py-0.5">
          +{remainingCount} more
        </Text>
      )}
      {/* Tooltip arrow */}
      <View
        className="absolute top-full left-1/2 -ml-1.5 border-4 border-transparent"
        style={{
          borderTopColor: '#1e293b', // slate-800
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
}
