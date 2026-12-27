import { createContext, useContext, useState, type ReactNode } from 'react';

type TabBarSpace = { height: number; setHeight: (height: number) => void };

const TabBarSpaceContext = createContext<TabBarSpace>({ height: 0, setHeight: () => {} });

/**
 * The floating tab bar sits over the tab screens. It reports its height here, and screens add
 * that much space at the bottom so their last item can scroll out from under it.
 */
export function TabBarSpaceProvider({ children }: { children: ReactNode }) {
  const [height, setHeight] = useState(0);
  return <TabBarSpaceContext.Provider value={{ height, setHeight }}>{children}</TabBarSpaceContext.Provider>;
}

/** Height of the floating tab bar over this screen; 0 outside the tabs. */
export function useTabBarHeight(): number {
  return useContext(TabBarSpaceContext).height;
}

/** For the tab bar: report its measured height. */
export function useSetTabBarHeight(): (height: number) => void {
  return useContext(TabBarSpaceContext).setHeight;
}
