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
      health = {
        paths = [ "/healthz" ];
        startupTimeoutSec = 30;
        requestTimeoutSec = 10;
      };
      # The service sets its own Content-Security-Policy and Permissions-Policy (camera and
      # microphone for itself), so the ingress adds neither.
      ingress = {
        compression = true;
        # Voice clips are uploaded in one request of up to 5 MB, plus the form around them.
        requestBodyMaxBytes = 6 * 1024 * 1024;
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
