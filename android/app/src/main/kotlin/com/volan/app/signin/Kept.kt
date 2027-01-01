package com.volan.app.signin

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties.BLOCK_MODE_GCM
import android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE
import android.security.keystore.KeyProperties.KEY_ALGORITHM_AES
import android.security.keystore.KeyProperties.PURPOSE_DECRYPT
import android.security.keystore.KeyProperties.PURPOSE_ENCRYPT
import androidx.core.content.edit
import com.volan.app.garage.KeptGarage
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val KEYSTORE = "AndroidKeyStore"
private const val KEY = "refresh-token"
private const val CIPHER = "AES/GCM/NoPadding"
private const val KEY_BITS = 256
private const val TAG_BITS = 128
private const val START_BYTES = 12

/** An answer of the browser that the app waits for. Its [state] is a random word that only the sign-in got from us. */
data class Awaited(
    val state: String,
    val signOut: Boolean,
)

/**
 * What the app keeps in files. The file `server` says nothing about the person. What the files hold about the person is in the file
 * `person` and in the database of [garage]: whoever keeps more about them puts it there, or removes it in [forgetPerson]. What
 * somebody typed is in no file of the app but in the saved state of Android, see `Place`.
 *
 * @param key encrypts the refresh token; it never leaves the Android Keystore
 */
class Kept(
    private val context: Context,
    private val garage: KeptGarage = KeptGarage(context),
    private val key: () -> SecretKey = ::keyOfThePhone,
) {
    private val server get() = context.getSharedPreferences("server", Context.MODE_PRIVATE)
    private val about get() = context.getSharedPreferences("person", Context.MODE_PRIVATE)

    var address: String?
        get() = server.getString("address", null)
        set(value) = server.edit(commit = true) { putString("address", value) }

    /** Written down, because Android may end the app while the person is in the browser. */
    var awaited: Awaited?
        get() = server.getString("awaited", null)?.let { Awaited(it, server.getBoolean("awaitedSignOut", false)) }
        set(value) =
            server.edit(commit = true) {
                putString("awaited", value?.state)
                putBoolean("awaitedSignOut", value?.signOut == true)
            }

    /** Null also when it can no longer be read, for example because the phone lost its key: then one signs in again. */
    var refreshToken: String?
        get() =
            try {
                about.getString("token", null)?.let(::open)
            } catch (_: GeneralSecurityException) {
                null
            } catch (_: IllegalArgumentException) {
                null
            }
        set(value) = about.edit(commit = true) { putString("token", value?.let(::lock)) }

    /** Shown at a start without a connection, when the sign-in cannot say it. */
    var name: String?
        get() = about.getString("name", null)
        set(value) = about.edit(commit = true) { putString("name", value) }

    /** The number of the person at the sign-in: it says whether what somebody typed belongs to whoever is signed in now. */
    var person: String?
        get() = about.getString("person", null)
        set(value) = about.edit(commit = true) { putString("person", value) }

    /**
     * Removes the files, not only what is in them. The token goes last: when Android ends the app in between, the person is still
     * signed in and only reads again.
     */
    fun forgetPerson() {
        garage.forget()
        context.deleteSharedPreferences("person")
    }

    private fun lock(text: String): String {
        val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, key()) }
        return Base64.getEncoder().encodeToString(cipher.iv + cipher.doFinal(text.toByteArray()))
    }

    private fun open(locked: String): String {
        val bytes = Base64.getDecoder().decode(locked)
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, bytes, 0, START_BYTES))
        return String(cipher.doFinal(bytes, START_BYTES, bytes.size - START_BYTES))
    }
}

/** Made at the first use. No app can read it, not even this one: it only hands texts in and out. */
private fun keyOfThePhone(): SecretKey {
    val store = KeyStore.getInstance(KEYSTORE).apply { load(null) }
    (store.getKey(KEY, null) as SecretKey?)?.let { return it }
    val made =
        KeyGenParameterSpec
            .Builder(KEY, PURPOSE_ENCRYPT or PURPOSE_DECRYPT)
            .setKeySize(KEY_BITS)
            .setBlockModes(BLOCK_MODE_GCM)
            .setEncryptionPaddings(ENCRYPTION_PADDING_NONE)
            .build()
    return KeyGenerator.getInstance(KEY_ALGORITHM_AES, KEYSTORE).apply { init(made) }.generateKey()
}
