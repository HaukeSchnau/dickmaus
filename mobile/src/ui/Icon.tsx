/**
 * Dickmaus TV's icons in the app: the web app's drawings (src/web/art/icons.ts) through
 * react-native-svg. Each look draws them its own way, like on the web.
 */
import { createContext, type ReactNode, useContext, useMemo } from "react";
import { type StyleProp, StyleSheet, Text, type TextStyle, View, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";

import type { ThemeId } from "../../../src/core/Copy";
import { type IconName, iconSvg } from "../../../src/web/art/icons";

const strokes: Record<ThemeId, { strokeWidth: number; square: boolean }> = {
  snabbel: { strokeWidth: 2, square: false },
  glotze: { strokeWidth: 2.3, square: true },
  fell: { strokeWidth: 2.6, square: false },
};

/** Which look draws the icons below it. */
export const IconLook = createContext<ThemeId>("snabbel");

export const Icon = ({ name, size = 20, color = "#fff" }: { name: IconName; size?: number; color?: string }) => {
  const look = useContext(IconLook);
  const xml = useMemo(() => iconSvg(name, { color, ...strokes[look] }), [name, color, look]);
  return <SvgXml xml={xml} width={size} height={size} />;
};

/** An icon beside a text, centred on one line. */
export const IconText = ({
  icon,
  size = 18,
  color,
  style,
  textStyle,
  children,
}: {
  icon: IconName;
  size?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  children?: ReactNode;
}) => (
  <View style={[styles.row, style]}>
    <Icon name={icon} size={size} color={color} />
    {children !== undefined && children !== null && <Text style={[{ color }, textStyle]}>{children}</Text>}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
