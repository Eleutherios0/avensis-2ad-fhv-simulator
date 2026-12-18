import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.avensis.t25.dcat3d',
  appName: 'Avensis 2AD-FHV 3D',
  webDir: 'dist',
  android: {
    backgroundColor: '#070b12',
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
