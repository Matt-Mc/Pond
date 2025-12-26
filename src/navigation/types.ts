
import { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
    Landing: undefined;
    SignIn: { inviteCode?: string } | undefined;
    ResetPassword: { email?: string; isResetFlow?: boolean } | undefined;
    PrivacyPolicy: undefined;
    TermsOfUse: undefined;
    Feed: undefined;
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
