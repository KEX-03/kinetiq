import { TopTabs } from 'expo-router/js-top-tabs';
import { useTranslation } from 'react-i18next';

import { PillTabBar, type TabIcon } from '@/components/pill-tab-bar';

const TAB_ICONS: Record<string, TabIcon> = {
  index: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  progress: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  settings: { ios: 'gearshape', android: 'settings' },
};

/**
 * The main tabs. Swipe left or right to move between them, or tap the floating pill bar.
 * A screen can turn swiping off while needed (History does while a finger is on its calendar).
 */
export default function TabLayout() {
  const { t } = useTranslation();

  return (
    <TopTabs
      tabBarPosition="bottom"
      tabBar={(props) => <PillTabBar {...props} icons={TAB_ICONS} />}
      // Today and its neighbour load at start; the others load when you get one tab away.
      screenOptions={{ lazy: true, lazyPreloadDistance: 1 }}>
      <TopTabs.Screen name="index" options={{ title: t('tabs.train') }} />
      <TopTabs.Screen name="history" options={{ title: t('tabs.history') }} />
      <TopTabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
      <TopTabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </TopTabs>
  );
}
