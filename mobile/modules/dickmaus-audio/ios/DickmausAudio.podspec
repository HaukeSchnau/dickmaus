Pod::Spec.new do |s|
  s.name           = 'DickmausAudio'
  s.version        = '1.0.0'
  s.summary        = 'Lets the app decide when WebRTC may run the iPhone call audio'
  s.description    = 'Switches WebRTC to manual audio, so speaker and microphone run only while you listen or talk.'
  s.author         = 'Dickmaus TV'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'JitsiWebRTC'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,mm,swift}'
end
