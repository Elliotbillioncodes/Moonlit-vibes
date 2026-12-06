import { DevFixtureProvider } from './DevFixtureProvider';
import { LicensedProviderSkeleton } from './LicensedProviderSkeleton';
import type { MusicProvider, ProviderCapabilities, ProviderId } from '@/src/types/music';

const devFixtureProvider = new DevFixtureProvider();
const jamendoSkeleton = new LicensedProviderSkeleton('jamendo');
const audiusSkeleton = new LicensedProviderSkeleton('audius');

const providerRegistry: Record<ProviderId, MusicProvider> = {
  'dev-fixture': devFixtureProvider,
  jamendo: jamendoSkeleton,
  audius: audiusSkeleton,
};

export function getMusicProvider(id: ProviderId = 'dev-fixture'): MusicProvider {
  return providerRegistry[id] ?? devFixtureProvider;
}

export function listProviderCapabilities(): ProviderCapabilities[] {
  return Object.values(providerRegistry).map((provider) => provider.getCapabilities());
}

export const activeMusicProvider: MusicProvider = devFixtureProvider;
