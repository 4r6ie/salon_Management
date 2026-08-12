import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

export const colors = {
    black: '#101010',
    gold: '#C9A227',
    gray: '#262626',
    white: '#fff'
};

export const styles = StyleSheet.create({
    page: {
        flex: 1,
        backgroundColor: colors.black,
        padding: 20
    },

    title: {
        fontSize: 28,
        fontWeight: '700',
        color: colors.white,
        marginBottom: 16
    },

    text: {
        color: '#ddd',
        fontSize: 16,
        marginBottom: 10
    },

    input: {
        backgroundColor: colors.white,
        borderRadius: 8,
        padding: 13,
        marginBottom: 12
    },

    button: {
        backgroundColor: colors.gold,
        borderRadius: 8,
        padding: 14,
        alignItems: 'center',
        marginTop: 6
    },

    buttonText: {
        fontWeight: '700',
        color: colors.black
    },

    card: {
        backgroundColor: colors.gray,
        borderRadius: 10,
        padding: 15,
        marginBottom: 12
    }
});

export const Button = ({ title, onPress, disabled }) => (
    <TouchableOpacity
        style={[styles.button, disabled && { opacity: 0.4 }]}
        onPress={onPress}
        disabled={disabled}
    >
        <Text style={styles.buttonText}>
            {title}
        </Text>
    </TouchableOpacity>
);

export const Field = props => (
    <TextInput
        style={styles.input}
        placeholderTextColor="#777"
        {...props}
    />
);

export const Card = ({ children, style }) => (
    <View style={[styles.card, style]}>
        {children}
    </View>
);