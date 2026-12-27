import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useLayoutEffect, useState, useSyncExternalStore, type ComponentRef, type RefObject } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { useSetTabBarHeight } from '@/components/tab-bar-space';
import { useTheme } from '@/theme/use-theme';

export type TabIcon = { ios: SFSymbol; android: AndroidSymbol };

type Props = MaterialTopTabBarProps & {
  /** Icon per route name. */
  icons: Record<string, TabIcon>;
  /** The view behind the bar that gets blurred (a BlurTargetView around the screens). */
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * Android can only blur a view the blur isn't part of, so the bar is drawn outside the navigator,
 * next to the screens. The navigator renders a TabBarBridge, which hands its props to the bar.
 */
export function createTabBarHost() {
  let current: MaterialTopTabBarProps | null = null;
  const listeners = new Set<() => void>();
  return {
    set(props: MaterialTopTabBarProps) {
      current = props;
      listeners.forEach((listener) => listener());
    },
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type TabBarHost = ReturnType<typeof createTabBarHost>;

/** Rendered by the navigator in place of a bar: passes the tab bar props on and draws nothing. */
export function TabBarBridge({ host, ...props }: MaterialTopTabBarProps & { host: TabBarHost }) {
  useLayoutEffect(() => {
    host.set(props);
  });
  return null;
}

/** The pill tab bar, drawn outside the navigator from the props the bridge passed on. */
export function FloatingTabBar({
  host,
  ...rest
}: Pick<Props, 'icons' | 'blurTarget'> & { host: TabBarHost }) {
  const props = useSyncExternalStore(host.subscribe, host.get);
  return props ? <PillTabBar {...props} {...rest} /> : null;
}

/**
 * Floating pill-shaped tab bar: a frosted, translucent capsule over the bottom of the screens, with
 * equal-width tabs. It reports its height so screens can scroll their content out from under it. One filled pill sits behind the active tab and slides with the pager, following the finger
 * during a swipe; the active tab's icon and label fade in as the pill arrives.
 */
function PillTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  position,
  icons,
  blurTarget,
}: Props) {
  const { scheme, colors, typography, spacing, hairline } = useTheme();
  const setBarHeight = useSetTabBarHeight();
  const [tabWidth, setTabWidth] = useState(0);
  const count = state.routes.length;
  const indexes = state.routes.map((_, index) => index);

  function onLayout(event: LayoutChangeEvent) {
    const width = event.nativeEvent.layout.width / count;
    if (Math.abs(width - tabWidth) > 0.5) setTabWidth(width);
  }

  // `position` is the pager's position as a number (1.5 = halfway between tab 1 and tab 2).
  const pillX =
    count > 1
      ? position.interpolate({ inputRange: indexes, outputRange: indexes.map((i) => i * tabWidth) })
      : 0;

  return (
    <View
      // Touches between and around the capsule reach the screen below.
      pointerEvents="box-none"
      onLayout={(event) => setBarHeight(Math.ceil(event.nativeEvent.layout.height))}
      style={[styles.root, { paddingHorizontal: spacing.screen, paddingBottom: insets.bottom + 12 }]}>
      <View style={[styles.capsule, { borderWidth: hairline, borderColor: colors.border }]}>
        {/* Frosted glass: the screens behind, blurred, under a translucent surface colour. */}
        <BlurView
          blurTarget={blurTarget}
          // Android 12+ blurs; older phones get the translucent colour only (blurring is slow there).
          blurMethod="dimezisBlurViewSdk31Plus"
          tint={scheme}
          // Android: radius = intensity / factor. A low intensity keeps the tint light under ours.
          intensity={BLUR_INTENSITY}
          blurReductionFactor={1}
          style={styles.fill}
        />
        <View style={[styles.fill, { backgroundColor: colors.surfaceTranslucent }]} />
        <View accessibilityRole="tablist" style={styles.row} onLayout={onLayout}>
          {tabWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.pill,
                { width: tabWidth, backgroundColor: colors.primary, transform: [{ translateX: pillX }] },
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const focused = index === state.index;
            const label = descriptors[route.key]?.options.title ?? route.name;
            const icon = icons[route.name];
            // 1 when this tab is under the pill, 0 when the pill is a whole tab away.
            const active =
              count > 1
                ? position.interpolate({
                    inputRange: [index - 1, index, index + 1],
                    outputRange: [0, 1, 0],
                    extrapolate: 'clamp',
                  })
                : 1;
            const inactive = count > 1 ? Animated.subtract(1, active) : 0;

            function onPress() {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              Haptics.selectionAsync().catch(() => {});
              navigateToTab(route.key);
            }

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={styles.tab}>
                {/* Two layers cross-fade: grey icon when inactive, icon and label on the pill when active. */}
                <Animated.View style={[styles.layer, { opacity: inactive }]}>
                  {icon ? <SymbolView name={icon} size={22} tintColor={colors.textMuted} /> : null}
                </Animated.View>
                <Animated.View style={[styles.layer, { opacity: active }]}>
                  {icon ? <SymbolView name={icon} size={20} tintColor={colors.onPrimary} /> : null}
                  <Text numberOfLines={1} style={[typography.tab, styles.label, { color: colors.onPrimary }]}>
                    {label}
                  </Text>
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const TAB_HEIGHT = 52;
const BLUR_INTENSITY = 20;
const CAPSULE_PADDING = 6;

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 8 },
  capsule: {
    padding: CAPSULE_PADDING,
    // Exactly half the height, so it's round on every Android version.
    borderRadius: (TAB_HEIGHT + 2 * CAPSULE_PADDING) / 2,
    overflow: 'hidden',
  },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  row: { flexDirection: 'row' },
  pill: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: TAB_HEIGHT,
    borderRadius: TAB_HEIGHT / 2,
  },
  tab: { flex: 1, height: TAB_HEIGHT },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: { paddingHorizontal: 4 },
});
