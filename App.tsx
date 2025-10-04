import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from './src/lib/AuthContext';
import SignInScreen from './src/screens/SignInScreen';
import HomeScreen from './src/screens/HomeScreen';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 bg-gradient-to-br from-blue-400 to-purple-500 items-center justify-center">
        <ActivityIndicator size="large" color="#9333ea" />
      </View>
    );
  }

  return (
    <>
      {user ? <HomeScreen /> : <SignInScreen />}
      <StatusBar style="auto" />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
