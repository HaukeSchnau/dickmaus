/**
 * The personal login: the server hands out links `https://dickmaus.schnau.dev/hallo/<name>/<sig>`,
 * and the app keeps `<name>.<sig>` as its token, the same token the server verifies (server Auth.ts).
 */
import * as SecureStore from "expo-secure-store";

/** The server; EXPO_PUBLIC_DICKMAUS_ORIGIN points a development build at another one. */
export const origin = process.env.EXPO_PUBLIC_DICKMAUS_ORIGIN ?? "https://dickmaus.schnau.dev";
export const socketUrl = `${origin.replace(/^http/, "ws")}/ws`;

const storeKey = "dickmaus.token";

export interface Login {
  readonly token: string;
  readonly name: string;
}

const fromToken = (token: string): Login | undefined => {
  const dot = token.lastIndexOf(".");
  return dot > 0 && dot < token.length - 1 ? { token, name: token.slice(0, dot) } : undefined;
};

const decode = (part: string): string | undefined => {
  try {
    return decodeURIComponent(part);
  } catch {
    return undefined;
  }
};

/**
 * Reads a login from what someone pasted or opened: the https link, the `dickmaus://hallo/...` deep
 * link, or the bare token. Undefined for anything else.
 */
export const parseLogin = (input: string): Login | undefined => {
  const text = input.trim();
  const link = /(?:^|[/:])hallo\/([^/?#\s]+)\/([A-Za-z0-9_-]+)/.exec(text);
  if (link?.[1] !== undefined && link[2] !== undefined) {
    const name = decode(link[1]);
    return name === undefined ? undefined : fromToken(`${name}.${link[2]}`);
  }
  return /^[^\s/]+\.[A-Za-z0-9_-]+$/.test(text) ? fromToken(text) : undefined;
};

export const loadLogin = async (): Promise<Login | undefined> => {
  const token = await SecureStore.getItemAsync(storeKey);
  return token === null ? undefined : fromToken(token);
};

export const saveLogin = (login: Login): Promise<void> =>
  SecureStore.setItemAsync(storeKey, login.token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });

export const clearLogin = (): Promise<void> => SecureStore.deleteItemAsync(storeKey);

/** The WebSocket URL with the token, as the server reads it for sockets (`?auth=`). */
export const socketFor = (login: Login): string =>
  `${socketUrl}?auth=${encodeURIComponent(login.token)}`;

/** Headers for the server's HTTP API (voice clips and the like). */
export const headersFor = (login: Login): Record<string, string> => ({
  Authorization: `Dickmaus ${encodeURIComponent(login.token)}`,
});
