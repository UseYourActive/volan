package com.volan.commons.signin;

import com.volan.commons.error.SystemUnavailableException;
import io.smallrye.jwt.auth.principal.JWTAuthContextInfo;
import io.smallrye.jwt.auth.principal.KeyLocationResolver;
import java.io.IOException;
import org.jose4j.http.Get;
import org.jose4j.jwk.HttpsJwks;
import org.jose4j.lang.JoseException;
import org.jose4j.lang.UnresolvableKeyException;

/** Finds the key of a token as the library does, but in a key set that is fetched quickly. */
class SignInKeyResolver extends KeyLocationResolver {

  SignInKeyResolver(final JWTAuthContextInfo settings) throws UnresolvableKeyException {
    super(settings);
  }

  /** The library would fetch here, in the constructor, and lose the reason of a failure. */
  @Override
  protected void initializeKeyContent() throws IOException {
    httpsJwks = initializeHttpsJwks(authContextInfo.getPublicKeyLocation());
  }

  @Override
  protected HttpsJwks getHttpsJwks(final String location) {
    final SignInKeys keys = new SignInKeys(location, System::nanoTime);
    keys.setDefaultCacheDuration(authContextInfo.getJwksRefreshInterval() * 60L);
    return keys;
  }

  @Override
  protected Get getHttpGet() {
    return new QuickGet();
  }

  void makeSureThatKeysAreThere() {
    try {
      httpsJwks.getJsonWebKeys();
    } catch (final IOException | JoseException e) {
      throw new SystemUnavailableException("sign-in", e);
    }
  }
}
