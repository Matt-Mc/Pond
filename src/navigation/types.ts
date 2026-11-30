
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { TourProgress } from '../lib/welcomeTourProgress';

export type RootStackParamList = {
    Landing: undefined;
    Login: { inviteKey: string; inviterName: string } | { mode: 'signup' | 'login' } | undefined;
    ConnectionInvite: undefined;
    PrivacyPolicy: undefined;
    TermsOfUse: undefined;
    Feed: undefined;
    WelcomeTour: TourProgress;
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
