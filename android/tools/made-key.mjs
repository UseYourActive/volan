// A key that exists only for one try, in the form in which release.yml gets the real one. Made by keytool of Java, as the
// real one is.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const keytool = (args, password) => execFileSync(process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'keytool') : 'keytool', args,
  { encoding: 'utf8', env: { ...process.env, MADE_PASSWORD: password }, stdio: ['ignore', 'pipe', 'pipe'] });

/** @returns {{ ANDROID_KEYSTORE: string, ANDROID_KEYSTORE_PASSWORD: string, ANDROID_CERTIFICATE_SHA256: string }} */
export function madeKey(folder, name) {
  const file = join(folder, `${name}.p12`);
  const password = randomBytes(16).toString('hex');
  const store = ['-keystore', file, '-storetype', 'PKCS12', '-storepass:env', 'MADE_PASSWORD', '-alias', 'volan'];
  try {
    keytool(['-genkeypair', ...store, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '2', '-dname', `CN=${name}`], password);
    return {
      ANDROID_KEYSTORE: readFileSync(file).toString('base64'),
      ANDROID_KEYSTORE_PASSWORD: password,
      ANDROID_CERTIFICATE_SHA256: /SHA256: ([0-9A-F:]{95})/.exec(keytool(['-list', '-v', ...store], password))[1],
    };
  } finally {
    rmSync(file, { force: true });
  }
}
