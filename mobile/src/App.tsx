/**
 * Dickmaus TV on the phone: log in once with your personal link, then watch, talk and press voice
 * buttons in one of three looks. The logic is the web app's (../src/core); only the screens are
 * native.
 */
import { setAudioModeAsync } from "expo-audio";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import * as ScreenOrientation from "expo-screen-orientation";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { clearLogin, loadLogin, type Login, parseLogin, saveLogin } from "./Login";
import { Gypsy } from "./ui/art";
import { useKeyboardHeight } from "./ui/keyboard";
import { fontFiles, fonts, snabbel as c } from "./ui/look";
import { Watch } from "./Watch";

void SplashScreen.preventAutoHideAsync();
// Portrait everywhere; only the fullscreen picture turns to landscape.
void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);

export default function App() {
  const [fontsLoaded] = useFonts(fontFiles);
  const [login, setLogin] = useState<Login | undefined | "loading">("loading");
  const url = Linking.useURL();

  useEffect(() => {
    // Voice clips and the live sound play with the silent switch on, too.
    void setAudioModeAsync({ playsInSilentMode: true });
    void loadLogin().then(setLogin, () => setLogin(undefined));
  }, []);

  // https://…/hallo/<name>/<sig> (app link) or dickmaus://hallo/<name>/<sig>.
  useEffect(() => {
    const opened = url === null ? undefined : parseLogin(url);
    if (opened !== undefined) void saveLogin(opened).then(() => setLogin(opened));
  }, [url]);

  const ready = fontsLoaded && login !== "loading";
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      {login === undefined ? (
        <LoginScreen onLogin={(next) => void saveLogin(next).then(() => setLogin(next))} />
      ) : (
        <Watch key={login.token} login={login} onLogout={() => void clearLogin().then(() => setLogin(undefined))} />
      )}
    </SafeAreaProvider>
  );
}

function LoginScreen({ onLogin }: { readonly onLogin: (login: Login) => void }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const keyboard = useKeyboardHeight();
  const submit = () => {
    const parsed = parseLogin(text);
    setWrong(parsed === undefined);
    if (parsed !== undefined) onLogin(parsed);
  };
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.screenInner, { paddingBottom: 28 + keyboard }]}
      keyboardShouldPersistTaps="handled"
      bounces={false}
    >
      <StatusBar style="dark" />
      {/* With the keyboard open, Gypsy steps back so the field and button stay in view. */}
      <View style={{ alignItems: "center" }}>
        <Gypsy width={keyboard > 0 ? 120 : 230} prefix="login" />
      </View>
      <Text style={styles.title}>Dickmaus TV</Text>
      <Text style={styles.body}>Hier kommt nur rein, wer zu Gypsy gehört. Füg deinen persönlichen Link ein, oder öffne ihn einfach auf diesem Handy.</Text>
      <TextInput
        value={text}
        onChangeText={(next) => {
          setText(next);
          setWrong(false);
        }}
        onSubmitEditing={submit}
        placeholder="https://dickmaus.schnau.dev/hallo/…"
        placeholderTextColor="#B596AA"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        style={styles.input}
      />
      {wrong && <Text style={styles.hint}>Das sieht nicht nach einem Dickmaus-Link aus.</Text>}
      <Pressable onPress={submit} style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
        <Text style={styles.buttonText}>Anmelden</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.page },
  screenInner: { flexGrow: 1, justifyContent: "center", padding: 28, gap: 14 },
  title: { fontFamily: fonts.yesteryear, fontSize: 52, color: c.flamingoDeep, textAlign: "center" },
  body: { fontFamily: fonts.jost, fontSize: 17, lineHeight: 24, color: c.plum, textAlign: "center" },
  hint: { fontFamily: fonts.jostMedium, fontSize: 15, color: c.flamingo, textAlign: "center" },
  input: {
    fontFamily: fonts.jost,
    backgroundColor: "#fff",
    borderColor: c.blush,
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: c.plum,
  },
  button: { backgroundColor: c.flamingo, borderRadius: 999, paddingVertical: 15, alignItems: "center" },
  buttonText: { fontFamily: fonts.jostBold, color: "#fff", fontSize: 18 },
});
