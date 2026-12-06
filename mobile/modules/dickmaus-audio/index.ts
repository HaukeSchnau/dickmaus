/**
 * When the phone may run its call audio: loudspeaker and microphone. iPhone only; elsewhere this
 * does nothing, because Android's WebRTC opens the microphone only while you talk anyway.
 */
import { requireOptionalNativeModule } from "expo";

const native = requireOptionalNativeModule<{ setEnabled(on: boolean): void }>("DickmausAudio");

export const setCallAudio = (on: boolean) => native?.setEnabled(on);
