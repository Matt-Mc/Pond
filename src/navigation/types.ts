
import { NativeStackScreenProps } from '@react-navigation/native-stack';

export type TourStep = 'welcome' | 'frog' | 'writing' | 'invite';

export type RootStackParamList = {
    Landing: undefined;
    Login: { inviteKey: string; inviterName: string } | { mode: 'signup' | 'login' } | undefined;
    ConnectionInvite: undefined;
    PrivacyPolicy: undefined;
    TermsOfUse: undefined;
    Feed: undefined;
    WelcomeTour: { step: TourStep };
    Profile: undefined;
    Settings: undefined;
    UserProfile: { userId: string };
    FriendRequests: undefined;
    Friends: undefined;
    Invites: undefined;
    SearchResults: { query: string };
    AdminDashboard: undefined;
    Notifications: undefined;
    Post: { postId: string };
};

export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
