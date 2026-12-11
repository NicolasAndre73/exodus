import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * EXODUS_VERSION_CODE comes from CI (the run number), so each APK installs over the previous one.
 * Nothing secret goes here: this file ends up inside the binary.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
    ...config,
    name: 'Exodus',
    slug: 'exodus',
    version: '0.1.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    backgroundColor: '#0d0d10',
    android: {
        // Never change this after the first install: Android treats a new id as a different app.
        package: 'io.github.nicolasandre73.exodus',
        versionCode: Number(process.env.EXODUS_VERSION_CODE ?? 1),
        adaptiveIcon: {
            foregroundImage: './assets/adaptive-icon.png',
            backgroundColor: '#f47521',
        },
    },
    plugins: [
        'expo-secure-store',
        'expo-status-bar',
        // The PC serves plain HTTP on the home network...
        ['expo-build-properties', { android: { usesCleartextTraffic: true } }],
    ],
});
