import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RemoteScreen } from './RemoteScreen';
import type { Connection } from './remote';
import { loadConnection } from './settings';
import { SetupScreen } from './SetupScreen';
import { colors } from './theme';

export default function App() {
    const [loaded, setLoaded] = useState(false);
    const [connection, setConnection] = useState<Connection | null>(null);
    const [editing, setEditing] = useState(false);

    useEffect(() => {
        void loadConnection()
            .catch(() => null)
            .then(setConnection)
            .finally(() => setLoaded(true));
    }, []);

    return (
        <SafeAreaProvider>
            <StatusBar style="light" />
            {!loaded ? (
                <View style={{ flex: 1, backgroundColor: colors.bg }} />
            ) : connection && !editing ? (
                <RemoteScreen connection={connection} onSettings={() => setEditing(true)} />
            ) : (
                <SetupScreen
                    initial={connection}
                    onSaved={(saved) => {
                        setConnection(saved);
                        setEditing(false);
                    }}
                    onCancel={connection ? () => setEditing(false) : undefined}
                />
            )}
        </SafeAreaProvider>
    );
}
