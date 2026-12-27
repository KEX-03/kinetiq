import { BlurTargetView } from 'expo-blur';
import { TopTabs } from 'expo-router/js-top-tabs';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { createTabBarHost, FloatingTabBar, TabBarBridge, type TabIcon } from '@/components/pill-tab-bar';
import { TabBarSpaceProvider } from '@/components/tab-bar-space';

const TAB_ICONS: Record<string, TabIcon> = {
  index: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  progress: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up' },
  settings: { ios: 'gearshape', android: 'settings' },
};

/**
 * The main tabs. Swipe left or right to move between them, or tap the floating pill bar.
 * A screen can turn swiping off while needed (History does while a finger is on its calendar).
 * The bar floats over the screens and blurs them, so it is drawn next to the blur target that
 * holds the screens, not inside it; screens read its height from TabBarSpaceProvider.
 */
export default function TabLayout() {
  const { t } = useTranslation();
  const [host] = useState(createTabBarHost);
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  return (
    <TabBarSpaceProvider>
      <View style={styles.root}>
        <BlurTargetView ref={blurTarget} style={styles.root}>
          <TopTabs
            tabBarPosition="bottom"
            tabBar={(props) => <TabBarBridge {...props} host={host} />}
            // Train and its neighbour load at start; the others load when you get one tab away.
            screenOptions={{ lazy: true, lazyPreloadDistance: 1 }}>
            <TopTabs.Screen name="index" options={{ title: t('tabs.train') }} />
            <TopTabs.Screen name="history" options={{ title: t('tabs.history') }} />
            <TopTabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
            <TopTabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
          </TopTabs>
        </BlurTargetView>
        <FloatingTabBar host={host} icons={TAB_ICONS} blurTarget={blurTarget} />
      </View>
    </TabBarSpaceProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
