{
  project = {
    name = "dickmaus";
    requirements = {
      data = {
        kind = "directory";
        path = "data";
        persistent = true;
      };
      login-secret = {
        kind = "secret";
        description = "Signs the login sessions.";
        generate.bytes = 32;
      };
      turn-secret = {
        kind = "secret";
        description = "The TURN server's shared secret (coturn's use-auth-secret), which signs each client's short-lived TURN credentials.";
        realizations = [ "release" ];
      };
    };
    parameters.turnUrls = {
      description = "The TURN server's URLs, comma-separated; empty for STUN only.";
      default = "";
    };
    environment = {
      DICKMAUS_DATA_DIR = {
        binding = "data";
        field = "path";
      };
      DICKMAUS_LOGIN_SECRET_FILE = {
        binding = "login-secret";
        field = "file";
      };
      DICKMAUS_HOST = {
        endpoint = "web";
        field = "listen.host";
      };
      DICKMAUS_PORT = {
        endpoint = "web";
        field = "listen.port";
      };
    };
    release = {
      environment.NODE_ENV = "production";
      serviceEnvironment = {
        DICKMAUS_TURN_SECRET_FILE = {
          binding = "turn-secret";
          field = "file";
        };
        DICKMAUS_TURN_URLS.parameter = "turnUrls";
      };
      health = {
        paths = [ "/healthz" ];
        startupTimeoutSec = 30;
        requestTimeoutSec = 10;
      };
      # The service sets its own Content-Security-Policy and Permissions-Policy (camera and
      # microphone for itself), so the ingress adds neither.
      ingress = {
        compression = true;
        # One request each: voice clips (up to 5 MB) and the station's one-minute recordings
        # (about 8 MB at 1 Mbit/s), with room to spare.
        requestBodyMaxBytes = 64 * 1024 * 1024;
        # Open WebSockets (/ws) outlive a reload of the ingress by this long.
        streamCloseDelaySec = 300;
        responseHeaders = {
          Strict-Transport-Security = "max-age=31536000; includeSubDomains";
          X-Robots-Tag = "noindex, nofollow";
        };
      };
    };
  };
}
