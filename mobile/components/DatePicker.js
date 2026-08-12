import { FlatList, Text, TouchableOpacity, View } from 'react-native';

import { colors } from './UI';

const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export const toISO = d =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function DatePicker({ value, onChange }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = [];

    for (let i = 0; i < 30; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        days.push({
            iso: toISO(d),
            d,
            disabled: d.getTime() < today.getTime() || d.getDay() === 0
        });
    }

    return (
        <FlatList
            data={days}
            numColumns={3}
            keyExtractor={x => x.iso}
            renderItem={({ item }) => {
                const selected = item.iso === value;

                return (
                    <TouchableOpacity
                        style={{ flex: 1 }}
                        disabled={item.disabled}
                        onPress={() => onChange(item.iso)}
                    >
                        <View
                            style={{
                                backgroundColor: selected
                                    ? colors.gold
                                    : colors.gray,
                                borderRadius: 10,
                                margin: 4,
                                padding: 10,
                                opacity: item.disabled ? 0.3 : 1
                            }}
                        >
                            <Text
                                style={{
                                    color: selected
                                        ? colors.black
                                        : colors.white,
                                    fontWeight: '700',
                                    textAlign: 'center'
                                }}
                            >
                                {WEEKDAYS[item.d.getDay()]}
                            </Text>

                            <Text
                                style={{
                                    color: selected
                                        ? colors.black
                                        : '#ddd',
                                    textAlign: 'center',
                                    fontSize: 18
                                }}
                            >
                                {item.d.getDate()}
                            </Text>

                            <Text
                                style={{
                                    color: selected
                                        ? colors.black
                                        : '#999',
                                    textAlign: 'center',
                                    fontSize: 12
                                }}
                            >
                                {MONTHS[item.d.getMonth()]}
                            </Text>
                        </View>
                    </TouchableOpacity>
                );
            }}
        />
    );
}
