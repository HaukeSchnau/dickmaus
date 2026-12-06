import ExpoModulesCore
import WebRTC

/**
 * WebRTC on iOS starts its call audio as soon as sound from home arrives, and that audio unit always
 * runs the microphone too: the orange dot came on the moment the app connected, as if you were
 * talking, though nothing was sent. In manual mode the unit runs only while the app allows it: while
 * you listen ("Ton an") or hold the talk button.
 */
public class DickmausAudioModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DickmausAudio")

    OnCreate {
      let session = RTCAudioSession.sharedInstance()
      session.useManualAudio = true
      session.isAudioEnabled = false

      // Sound from home comes out of the loudspeaker, not the earpiece, whenever WebRTC sets up the
      // audio session.
      let config = RTCAudioSessionConfiguration.webRTC()
      config.categoryOptions.insert(.defaultToSpeaker)
      RTCAudioSessionConfiguration.setWebRTC(config)
    }

    Function("setEnabled") { (on: Bool) in
      RTCAudioSession.sharedInstance().isAudioEnabled = on
    }
  }
}
