package com.volan.commons.signin;

import com.volan.commons.error.SystemUnavailableException;
import io.smallrye.jwt.auth.principal.DefaultJWTCallerPrincipal;
import io.smallrye.jwt.auth.principal.DefaultJWTTokenParser;
import io.smallrye.jwt.auth.principal.JWTAuthContextInfo;
import io.smallrye.jwt.auth.principal.JWTCallerPrincipal;
import io.smallrye.jwt.auth.principal.JWTCallerPrincipalFactory;
import io.smallrye.jwt.auth.principal.ParseException;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Alternative;
import org.jose4j.jwt.consumer.JwtContext;
import org.jose4j.keys.resolvers.VerificationKeyResolver;
import org.jose4j.lang.UnresolvableKeyException;

/**
 * Checks a token as the library does, but first makes sure that the keys of the sign-in are there.
 * The library answers a missing key like a forged token, and then a client signs its person out.
 *
 * <p>Only a key set that is fetched over HTTP is treated so; any other place of a key is left to
 * the library.
 */
@Alternative
@Priority(1)
@ApplicationScoped
public class SignInTokens extends JWTCallerPrincipalFactory {

  private final Parser parser = new Parser();

  /**
   * @throws SystemUnavailableException the keys cannot be fetched, so nobody knows whether the
   *     token is good
   */
  @Override
  public JWTCallerPrincipal parse(final String token, final JWTAuthContextInfo settings)
      throws ParseException {
    if (overHttp(settings)) {
      parser.resolver(settings).makeSureThatKeysAreThere();
    }
    final JwtContext context = parser.parse(token, settings);
    final String type = context.getJoseObjects().getFirst().getHeader("typ");
    return new DefaultJWTCallerPrincipal(type, context.getJwtClaims());
  }

  private static boolean overHttp(final JWTAuthContextInfo settings) {
    final String location = settings.getPublicKeyLocation();
    return location != null && (location.startsWith("http:") || location.startsWith("https:"));
  }

  private static final class Parser extends DefaultJWTTokenParser {

    private SignInKeyResolver resolver;

    /** Made only once, because it holds the keys. Making it fetches nothing, so nobody waits. */
    synchronized SignInKeyResolver resolver(final JWTAuthContextInfo settings) {
      if (resolver == null) {
        try {
          resolver = new SignInKeyResolver(settings);
        } catch (final UnresolvableKeyException e) {
          throw new IllegalStateException("The settings for the keys of the sign-in are wrong", e);
        }
      }
      return resolver;
    }

    @Override
    protected VerificationKeyResolver getVerificationKeyResolver(final JWTAuthContextInfo settings)
        throws UnresolvableKeyException {
      return overHttp(settings) ? resolver(settings) : super.getVerificationKeyResolver(settings);
    }
  }
}
