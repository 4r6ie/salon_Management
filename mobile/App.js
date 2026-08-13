import { useContext } from 'react';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { View } from 'react-native';

import {
    AuthProvider,
    AuthContext
} from './context/AuthContext';
import { DashboardProvider } from './context/DashboardContext';

import { styles } from './components/UI';

import {
    Splash,
    Login,
    Register,
    ForgotPassword,
    ResetPassword
} from './screens/AuthScreens';

import {
    Services,
    ServiceDetails,
    SelectStaff,
    SelectDate,
    SelectTime,
    Confirm,
    Reschedule
} from './screens/BookingScreens';

import {
    Home,
    Appointments,
    Profile,
    AppointmentDetails,
    EditProfile,
    ChangePassword,
    Notifications,
    AppointmentHistory,
    SettingsScreen
} from './screens/MainScreens';

const S = createNativeStackNavigator();
const T = createBottomTabNavigator();

const Page = ({ children }) => (
    <View style={styles.page}>
        {children}
    </View>
);

function Tabs() {
    return (
        <T.Navigator
            screenOptions={{
                headerShown: false
            }}
        >
            <T.Screen name="Home">
                {p => (
                    <Page>
                        <Home {...p} />
                    </Page>
                )}
            </T.Screen>

            <T.Screen name="My Appointments">
                {p => (
                    <Page>
                        <Appointments {...p} />
                    </Page>
                )}
            </T.Screen>

            <T.Screen name="Profile">
                {p => (
                    <Page>
                        <Profile {...p} />
                    </Page>
                )}
            </T.Screen>
        </T.Navigator>
    );
}

function Root() {
    const {
        user,
        loading
    } = useContext(AuthContext);

    if (loading) {
        return (
            <Page>
                <Splash />
            </Page>
        );
    }

    return (
        <S.Navigator
            screenOptions={{
                headerShown: false
            }}
        >
            {user ? (
                <>
                    <S.Screen
                        name="Main"
                        component={Tabs}
                    />

                    {[
                        ['Services', Services],
                        ['Service Details', ServiceDetails],
                        ['Select Staff', SelectStaff],
                        ['Select Date', SelectDate],
                        ['Select Time', SelectTime],
                        ['Booking Confirmation', Confirm],
                        ['Reschedule', Reschedule],
                        ['Appointment Details', AppointmentDetails],
                        ['Edit Profile', EditProfile],
                        ['Change Password', ChangePassword],
                        ['Appointment History', AppointmentHistory],
                        ['Notifications', Notifications],
                        ['Settings', SettingsScreen]
                    ].map(([n, C]) => (
                        <S.Screen
                            key={n}
                            name={n}
                        >
                            {p => (
                                <Page>
                                    <C {...p} />
                                </Page>
                            )}
                        </S.Screen>
                    ))}
                </>
            ) : (
                <>
                    <S.Screen name="Login">
                        {p => (
                            <Page>
                                <Login {...p} />
                            </Page>
                        )}
                    </S.Screen>

                    <S.Screen name="Register">
                        {p => (
                            <Page>
                                <Register {...p} />
                            </Page>
                        )}
                    </S.Screen>

                    <S.Screen name="Forgot Password">
                        {p => (
                            <Page>
                                <ForgotPassword {...p} />
                            </Page>
                        )}
                    </S.Screen>

                    <S.Screen name="Reset Password">
                        {p => (
                            <Page>
                                <ResetPassword {...p} />
                            </Page>
                        )}
                    </S.Screen>
                </>
            )}
        </S.Navigator>
    );
}

export default () => (
    <AuthProvider>
        <DashboardProvider>
            <NavigationContainer>
                <Root />
            </NavigationContainer>
        </DashboardProvider>
    </AuthProvider>
);