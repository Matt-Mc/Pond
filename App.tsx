import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View className="flex-1 bg-gradient-to-br from-blue-400 to-purple-500 items-center justify-center">
      <View className="bg-white rounded-3xl p-8 shadow-2xl">
        <Text className="text-4xl font-bold text-purple-600 mb-4">
          Hello Pond! 🌊
        </Text>
        <Text className="text-lg text-gray-600 text-center">
          Your Expo app with NativeWind is ready!
        </Text>
      </View>
      <StatusBar style="auto" />
    </View>
  );
}
