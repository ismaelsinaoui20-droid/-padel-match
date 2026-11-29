import { useCallback, useRef } from 'react';
import type { FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Distance (px) sous laquelle on considère que l'utilisateur est « en bas ». */
const BOTTOM_MARGIN = 80;

/**
 * Garde une liste de messages calée sur le dernier message : à l'ouverture et à chaque
 * nouveau message. Si l'utilisateur remonte lire l'historique, on ne le déplace plus,
 * jusqu'à ce qu'il redescende ou envoie un message.
 */
export function useStickToBottom<T>() {
  const listRef = useRef<FlatList<T>>(null);
  const stuck = useRef(true);
  const lastOffset = useRef(0);
  const contentHeight = useRef(0);
  const layoutHeight = useRef(0);

  const follow = useCallback(() => {
    if (!stuck.current) return;
    // Pas de scrollToEnd : il estime la hauteur des messages pas encore affichés et s'arrête trop tôt.
    const offset = Math.max(0, contentHeight.current - layoutHeight.current);
    listRef.current?.scrollToOffset({ offset, animated: false });
  }, []);

  const stickToBottom = useCallback(() => {
    stuck.current = true;
    follow();
  }, [follow]);

  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      contentHeight.current = height;
      follow();
    },
    [follow]
  );

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      layoutHeight.current = event.nativeEvent.layout.height;
      follow();
    },
    [follow]
  );

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const fromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
    if (fromBottom < BOTTOM_MARGIN) stuck.current = true;
    // Seul un défilement vers le haut décroche : du contenu qui grandit ne suffit pas.
    else if (contentOffset.y < lastOffset.current) stuck.current = false;
    lastOffset.current = contentOffset.y;
  }, []);

  return {
    stickToBottom,
    listProps: {
      ref: listRef,
      onScroll,
      scrollEventThrottle: 16,
      onContentSizeChange,
      onLayout,
    },
  };
}
