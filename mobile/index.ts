import { registerGlobals } from "react-native-webrtc";
import { registerRootComponent } from "expo";

import App from "./src/App";

// WebSocket is React Native's own; react-native-webrtc adds RTCPeerConnection, MediaStream and
// navigator.mediaDevices, the globals the shared core (../src/core) uses.
registerGlobals();

registerRootComponent(App);
