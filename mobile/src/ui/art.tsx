/** Gypsy and the leopard print, drawn from the same SVG the web app uses. */
import { useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { SvgXml } from "react-native-svg";

import { gypsySvg, leopardTile } from "../../../src/web/art/gypsy";
import { Icon } from "./Icon";

/** Gypsy lying down; her SVG is 336 × 190 units. */
export const Gypsy = ({ width, prefix = "gy" }: { width: number; prefix?: string }) => {
  const xml = useMemo(() => gypsySvg(prefix), [prefix]);
  return <SvgXml xml={xml} width={width} height={(width * 190) / 336} />;
};

/** Gypsy to pet: she wiggles, the phone purrs, a heart rises. */
export const PettableGypsy = ({ width, style }: { width: number; style?: ViewStyle }) => {
  const wiggle = useRef(new Animated.Value(0)).current;
  const heart = useRef(new Animated.Value(0)).current;
  const [pets, setPets] = useState(0);
  const pet = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPets((n) => n + 1);
    wiggle.setValue(0);
    heart.setValue(0);
    Animated.parallel([
      Animated.sequence(
        [1, -1, 1, -1, 0].map((to) =>
          Animated.timing(wiggle, { toValue: to, duration: 90, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ),
      ),
      Animated.timing(heart, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  };
  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ["-3deg", "3deg"] });
  return (
    <View style={style} pointerEvents="box-none">
      {pets > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.heart,
            {
              opacity: heart.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: heart.interpolate({ inputRange: [0, 1], outputRange: [0, -70] }) },
                { scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] }) },
              ],
            },
          ]}
        >
          <Icon name="heart" size={28} color="#E8408A" />
        </Animated.View>
      )}
      <Pressable onPress={pet} accessibilityLabel="Gypsy streicheln">
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Gypsy width={width} prefix="pet" />
        </Animated.View>
      </Pressable>
    </View>
  );
};

/** A leopard-print area of any size. */
export const Leopard = ({ width, height, tile = 60 }: { width: number; height: number; tile?: number }) => {
  const xml = useMemo(() => {
    const inner = leopardTile.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs><pattern id="leo" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">` +
      `<g transform="scale(${tile / 84})">${inner}</g></pattern></defs>` +
      `<rect width="${width}" height="${height}" fill="url(#leo)"/></svg>`
    );
  }, [width, height, tile]);
  return <SvgXml xml={xml} width={width} height={height} />;
};

/** Text that stays on one line and shrinks a little if it must. */
export const Line = (props: React.ComponentProps<typeof Text>) => (
  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} {...props} />
);

const styles = StyleSheet.create({
  heart: { position: "absolute", alignSelf: "center", top: -24, zIndex: 2 },
});
