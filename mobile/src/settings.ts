import * as SecureStore from 'expo-secure-store';

import type { Connection } from './remote';

const ADDRESS_KEY = 'exodus.address';
const PIN_KEY = 'exodus.pin';

export async function loadConnection(): Promise<Connection | null> {
    const [address, pin] = await Promise.all([
        SecureStore.getItemAsync(ADDRESS_KEY),
        SecureStore.getItemAsync(PIN_KEY),
    ]);

    if (!address || !pin) return null;

    return { address, pin };
}

export async function saveConnection(connection: Connection): Promise<void> {
    await Promise.all([
        SecureStore.setItemAsync(ADDRESS_KEY, connection.address),
        SecureStore.setItemAsync(PIN_KEY, connection.pin),
    ]);
}
