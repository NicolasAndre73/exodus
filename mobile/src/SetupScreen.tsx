import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type Connection, normalizeAddress, type Problem, RemoteError, request, statusPath } from './remote';
import { saveConnection } from './settings';
import { colors, radius } from './theme';

type Props = {
    initial: Connection | null;
    onSaved: (connection: Connection) => void;
    onCancel?: () => void;
};

export function SetupScreen({ initial, onSaved, onCancel }: Props) {
    const [address, setAddress] = useState(initial?.address ?? '');
    const [pin, setPin] = useState(initial?.pin ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<{ problem: Problem; message: string } | null>(null);

    async function save(connection: Connection) {
        await saveConnection(connection);
        onSaved(connection);
    }

    async function connect() {
        const base = normalizeAddress(address);
        if (base === null) {
            setError({ problem: 'bad-address', message: 'Type the PC address, like 192.168.0.12' });
            return;
        }
        if (pin.trim() === '') {
            setError({ problem: 'wrong-pin', message: 'Type the PIN from REMOTE_PIN on the PC.' });
            return;
        }

        const connection = { address: base, pin: pin.trim() };

        setBusy(true);
        setError(null);
        try {
            await request(connection, 'GET', statusPath());
            await save(connection);
        } catch (err) {
            setError(
                err instanceof RemoteError
                    ? { problem: err.problem, message: err.message }
                    : { problem: 'server', message: 'Something went wrong.' },
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <SafeAreaView style={styles.screen}>
            <KeyboardAvoidingView behavior="padding" style={styles.content}>
                <Text style={styles.title}>Exodus</Text>
                <Text style={styles.subtitle}>Connect to the PC running exodus.exe on your Wi-Fi.</Text>

                <Text style={styles.label}>PC address</Text>
                <TextInput
                    style={styles.input}
                    value={address}
                    onChangeText={setAddress}
                    placeholder="192.168.0.12"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    returnKeyType="next"
                />
                <Text style={styles.hint}>Run ipconfig on the PC to find it. Port 8000 is the default.</Text>

                <Text style={styles.label}>PIN</Text>
                <TextInput
                    style={styles.input}
                    value={pin}
                    onChangeText={setPin}
                    placeholder="REMOTE_PIN"
                    placeholderTextColor={colors.muted}
                    secureTextEntry
                    keyboardType="number-pad"
                    returnKeyType="done"
                    onSubmitEditing={connect}
                />

                {error && <Text style={styles.error}>{error.message}</Text>}

                <Pressable
                    style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
                    onPress={connect}
                    disabled={busy}
                    accessibilityRole="button"
                >
                    {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Connect</Text>}
                </Pressable>

                <View style={styles.secondaryRow}>
                    {error?.problem === 'offline' && (
                        <Pressable
                            onPress={() => {
                                const base = normalizeAddress(address);
                                if (!base) return;
                                save({ address: base, pin: pin.trim() }).catch(() =>
                                    setError({ problem: 'server', message: 'Could not save the settings.' }),
                                );
                            }}
                            accessibilityRole="button"
                        >
                            <Text style={styles.secondary}>Save anyway</Text>
                        </Pressable>
                    )}
                    {onCancel && (
                        <Pressable onPress={onCancel} accessibilityRole="button">
                            <Text style={styles.secondary}>Cancel</Text>
                        </Pressable>
                    )}
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { flex: 1, padding: 24, justifyContent: 'center', gap: 10 },
    title: { color: colors.text, fontSize: 34, fontWeight: '700' },
    subtitle: { color: colors.muted, fontSize: 16, marginBottom: 18 },
    label: { color: colors.muted, fontSize: 14, fontWeight: '600', marginTop: 8 },
    input: {
        backgroundColor: colors.card,
        color: colors.text,
        borderRadius: 14,
        paddingHorizontal: 16,
        height: 56,
        fontSize: 18,
        borderWidth: 1,
        borderColor: colors.line,
    },
    hint: { color: colors.muted, fontSize: 13 },
    error: { color: colors.danger, fontSize: 15, marginTop: 6 },
    primary: {
        marginTop: 16,
        height: 60,
        borderRadius: radius,
        backgroundColor: colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
    secondaryRow: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 10 },
    secondary: { color: colors.muted, fontSize: 16, padding: 8 },
});
