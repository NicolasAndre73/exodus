import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { type ComponentProps, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    type Action,
    actionMessages,
    actionPath,
    type Connection,
    formatRemaining,
    type Mode,
    RemoteError,
    request,
    type State,
    statusPath,
    TIMER_CHOICES,
    timerPath,
} from './remote';
import { colors, radius } from './theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Toast = { id: number; text: string; error: boolean };

const POLL_MS = 15_000;
const CONFIRM_MS = 3_000;
const TOAST_MS = 2_600;

type Props = {
    connection: Connection;
    onSettings: () => void;
};

export function RemoteScreen({ connection, onSettings }: Props) {
    const [state, setState] = useState<State | null>(null);
    const [online, setOnline] = useState<boolean | null>(null);
    const [mode, setMode] = useState<Mode>('sleep');
    const [armed, setArmed] = useState<Action | null>(null);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const [now, setNow] = useState(Date.now());
    const skew = useRef(0);
    const nextToast = useRef(0);
    const disarm = useRef<ReturnType<typeof setTimeout> | null>(null);

    const toast = useCallback((text: string, error = false) => {
        const id = nextToast.current++;
        setToasts((current) => [...current, { id, text, error }]);
        setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), TOAST_MS);
    }, []);

    const call = useCallback(
        async (method: 'GET' | 'POST', path: string) => {
            try {
                const result = await request(connection, method, path);
                if (result.serverTime !== null) skew.current = result.serverTime - Date.now();
                setOnline(true);
                setState(result.state);
                return true;
            } catch (err) {
                const problem = err instanceof RemoteError ? err.problem : 'server';
                setOnline(problem !== 'offline');
                if (method === 'POST') {
                    toast(err instanceof Error ? err.message : 'Something went wrong.', true);
                }
                if (problem === 'wrong-pin' && method === 'POST') onSettings();
                return false;
            }
        },
        [connection, onSettings, toast],
    );

    const refresh = useCallback(() => call('GET', statusPath()), [call]);

    useEffect(() => {
        void refresh();
        const poll = setInterval(() => {
            if (AppState.currentState === 'active') void refresh();
        }, POLL_MS);
        const subscription = AppState.addEventListener('change', (next) => {
            if (next === 'active') void refresh();
        });

        return () => {
            clearInterval(poll);
            subscription.remove();
        };
    }, [refresh]);

    const timer = state?.timer ?? null;
    const remaining = timer ? Date.parse(timer.endsAt) - (now + skew.current) : 0;

    useEffect(() => {
        if (!timer) return;
        const tick = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(tick);
    }, [timer]);

    useEffect(() => {
        if (timer && remaining <= 0) {
            const later = setTimeout(refresh, 1500);
            return () => clearTimeout(later);
        }
    }, [timer, remaining, refresh]);

    function buzz() {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    async function run(action: Action) {
        buzz();
        if (await call('POST', actionPath(action))) toast(actionMessages[action]);
    }

    async function startTimer(minutes: number) {
        buzz();
        if (await call('POST', timerPath(mode, minutes))) {
            toast(`${mode === 'shutdown' ? 'Shutting down' : 'Sleeping'} in ${minutes} min`);
        }
    }

    function confirm(action: 'sleep' | 'shutdown') {
        if (disarm.current) clearTimeout(disarm.current);

        if (armed === action) {
            disarm.current = null;
            setArmed(null);
            void run(action);
            return;
        }

        buzz();
        setArmed(action);
        disarm.current = setTimeout(() => setArmed(null), CONFIRM_MS);
    }

    return (
        <SafeAreaView style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.header}>
                    <View style={styles.brand}>
                        <View
                            style={[
                                styles.dot,
                                online === true && styles.dotOnline,
                                online === false && styles.dotOffline,
                            ]}
                            accessibilityLabel={online ? 'Online' : 'Offline'}
                        />
                        <Text style={styles.brandText}>Exodus</Text>
                    </View>
                    <Pressable style={styles.pill} onPress={onSettings} accessibilityLabel="Settings">
                        <MaterialCommunityIcons name="lock-outline" size={18} color={colors.muted} />
                        <Text style={styles.pillText}>PIN</Text>
                    </Pressable>
                </View>

                <Pressable
                    style={({ pressed }) => [styles.play, pressed && styles.pressed]}
                    onPress={() => run('play-pause')}
                    accessibilityLabel="Play or pause"
                >
                    <MaterialCommunityIcons name="play-pause" size={110} color="#fff" />
                    <Text style={styles.playText}>Play / Pause</Text>
                </Pressable>

                <View style={styles.row}>
                    <Square icon="volume-minus" label="Volume down" onPress={() => run('vol-down')} />
                    <Square icon="volume-off" label="Mute" onPress={() => run('mute')} />
                    <Square icon="volume-plus" label="Volume up" onPress={() => run('vol-up')} />
                </View>

                <Pressable
                    style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
                    onPress={() => run('skip')}
                >
                    <MaterialCommunityIcons name="fast-forward" size={26} color={colors.accent} />
                    <Text style={styles.skipText}>Skip intro</Text>
                </Pressable>

                <View style={styles.card}>
                    <View style={styles.cardTitle}>
                        <MaterialCommunityIcons name="timer-outline" size={18} color={colors.muted} />
                        <Text style={styles.cardTitleText}>Sleep timer</Text>
                    </View>

                    <View style={styles.toggle}>
                        {(['sleep', 'shutdown'] as const).map((value) => (
                            <Pressable
                                key={value}
                                style={[styles.toggleItem, mode === value && styles.toggleActive]}
                                onPress={() => {
                                    buzz();
                                    setMode(value);
                                }}
                                accessibilityState={{ selected: mode === value }}
                            >
                                <Text style={[styles.toggleText, mode === value && styles.toggleTextActive]}>
                                    {value === 'sleep' ? 'Sleep' : 'Shut down'}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    <View style={styles.chips}>
                        {TIMER_CHOICES.map((minutes) => (
                            <Pressable
                                key={minutes}
                                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                                onPress={() => startTimer(minutes)}
                            >
                                <Text style={styles.chipText}>{minutes}</Text>
                                <Text style={styles.chipUnit}>min</Text>
                            </Pressable>
                        ))}
                    </View>

                    {timer && (
                        <View style={styles.countdown}>
                            <View>
                                <Text style={styles.countdownTime}>{formatRemaining(remaining)}</Text>
                                <Text style={styles.countdownLabel}>
                                    {timer.mode === 'shutdown' ? 'until shut down' : 'until sleep'}
                                </Text>
                            </View>
                            <Pressable style={styles.cancel} onPress={() => run('cancel')}>
                                <Text style={styles.cancelText}>Cancel</Text>
                            </Pressable>
                        </View>
                    )}
                </View>

                <View style={styles.power}>
                    <Power
                        icon="weather-night"
                        label={armed === 'sleep' ? 'Tap again' : 'Sleep'}
                        armed={armed === 'sleep'}
                        onPress={() => confirm('sleep')}
                    />
                    <Power
                        icon="power"
                        label={armed === 'shutdown' ? 'Tap again' : 'Shut down'}
                        armed={armed === 'shutdown'}
                        onPress={() => confirm('shutdown')}
                    />
                </View>
            </ScrollView>

            <View style={styles.toasts} pointerEvents="none">
                {toasts.map((t) => (
                    <Text key={t.id} style={[styles.toast, t.error && styles.toastError]}>
                        {t.text}
                    </Text>
                ))}
            </View>
        </SafeAreaView>
    );
}

function Square({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
    return (
        <Pressable
            style={({ pressed }) => [styles.square, pressed && styles.pressed]}
            onPress={onPress}
            accessibilityLabel={label}
        >
            <MaterialCommunityIcons name={icon} size={34} color={colors.text} />
        </Pressable>
    );
}

function Power(props: { icon: IconName; label: string; armed: boolean; onPress: () => void }) {
    const color = props.armed ? '#fff' : colors.muted;

    return (
        <Pressable
            style={({ pressed }) => [styles.powerButton, props.armed && styles.powerArmed, pressed && styles.pressed]}
            onPress={props.onPress}
        >
            <MaterialCommunityIcons name={props.icon} size={22} color={color} />
            <Text style={[styles.powerText, { color }]}>{props.label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 16, gap: 14 },
    pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },

    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    brandText: { color: colors.text, fontSize: 20, fontWeight: '700' },
    dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.muted },
    dotOnline: { backgroundColor: colors.ok },
    dotOffline: { backgroundColor: colors.danger },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: colors.card,
    },
    pillText: { color: colors.muted, fontSize: 14 },

    play: {
        height: 260,
        borderRadius: 28,
        backgroundColor: colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
        shadowColor: colors.accent,
    },
    playText: { color: '#fff', fontWeight: '600', fontSize: 16, opacity: 0.9 },

    row: { flexDirection: 'row', gap: 12 },
    square: {
        flex: 1,
        height: 84,
        borderRadius: radius,
        backgroundColor: colors.card,
        alignItems: 'center',
        justifyContent: 'center',
    },

    skip: {
        height: 72,
        borderRadius: radius,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.accentDim,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    skipText: { color: colors.text, fontSize: 18, fontWeight: '600' },

    card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 14 },
    cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardTitleText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
    toggle: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: 14, padding: 4 },
    toggleItem: { flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    toggleActive: { backgroundColor: colors.card2 },
    toggleText: { color: colors.muted, fontWeight: '600', fontSize: 15 },
    toggleTextActive: { color: colors.text },
    chips: { flexDirection: 'row', gap: 8 },
    chip: {
        flex: 1,
        height: 56,
        borderRadius: 14,
        backgroundColor: colors.card2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    chipText: { color: colors.text, fontWeight: '700', fontSize: 17 },
    chipUnit: { color: colors.muted, fontSize: 11 },
    countdown: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 12,
        paddingLeft: 16,
        borderRadius: 14,
        backgroundColor: colors.accentDim,
    },
    countdownTime: { color: colors.text, fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
    countdownLabel: { color: colors.muted, fontSize: 13 },
    cancel: {
        height: 48,
        paddingHorizontal: 18,
        borderRadius: 12,
        backgroundColor: colors.card2,
        justifyContent: 'center',
    },
    cancelText: { color: colors.text, fontWeight: '600', fontSize: 15 },

    power: { flexDirection: 'row', gap: 12, marginBottom: 24 },
    powerButton: {
        flex: 1,
        height: 64,
        borderRadius: radius,
        backgroundColor: colors.card,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    powerArmed: { backgroundColor: colors.danger },
    powerText: { fontWeight: '600', fontSize: 16 },

    toasts: { position: 'absolute', left: 16, right: 16, bottom: 32, alignItems: 'center', gap: 8 },
    toast: {
        backgroundColor: '#2b2b33',
        color: colors.text,
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderRadius: 14,
        fontSize: 15,
        overflow: 'hidden',
    },
    toastError: { backgroundColor: colors.danger, color: '#fff' },
});
