package com.volan.app.signin

import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import kotlinx.coroutines.runBlocking
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class ServersTest {
    @get:Rule
    val volan = PlayedVolan()

    private val test = Servers { true }
    private val release = Servers { false }

    @Test
    fun theReleaseRefusesAnAddressWithHttpAndTheTestBuildTakesIt() {
        assertEquals(AddressFault.NOT_SAFE, faultOf { release.addressFrom("http://volan.example.com") })
        assertEquals("http://127.0.0.1:8000", test.addressFrom("http://127.0.0.1:8000"))
        assertEquals("https://volan.example.com", release.addressFrom("https://volan.example.com"))
    }

    @Test
    fun whatStandsAroundTheAddressIsLeftOut() {
        for (typed in listOf(" https://volan.example.com/app/ ", "HTTPS://Volan.example.com", "https://anna:x@volan.example.com/?a=b#c")) {
            assertEquals("https://volan.example.com", release.addressFrom(typed))
        }
    }

    @Test
    fun whatIsNoAddressIsRefused() {
        assertEquals(AddressFault.EMPTY, faultOf { test.addressFrom("  ") })
        for (typed in listOf("volan.example.com", "ftp://volan.example.com", "my car", "https://")) {
            assertEquals(typed, AddressFault.NO_ADDRESS, faultOf { test.addressFrom(typed) })
        }
    }

    @Test
    fun theSignInOfAVolanIsFound() {
        val found = runBlocking { test.find(volan.address) }
        assertEquals("${volan.address}/login/authorize", found.addresses.authorizationEndpoint.toString())
        assertNotNull(found.addresses.endSessionEndpoint)
        assertNull(found.provider)
    }

    @Test
    fun addressesInTheSettingsTakeThePlaceOfThoseOfTheSignIn() {
        volan.config = { volan.json("""{"signIn":{"authority":"${volan.address}/nowhere","metadata":${volan.addresses()}}}""") }
        assertEquals("${volan.address}/login/token", runBlocking { test.find(volan.address) }.addresses.tokenEndpoint.toString())
    }

    @Test
    fun whatIsNoVolanIsNoticed() {
        val answers =
            listOf(
                MockResponse(404),
                MockResponse(302),
                volan.json("<html>"),
                volan.json("{}"),
                volan.json("""{"signIn":{"authority":""}}"""),
                volan.json("""{"signIn":{"authority":"${volan.address}/login","metadata":{"issuer":"x"}}}"""),
            )
        for (answer in answers) {
            volan.config = { answer }
            assertEquals("$answer", AddressFault.NO_VOLAN, faultOf { runBlocking { test.find(volan.address) } })
        }
    }

    @Test
    fun aVolanDoesNotLeadToASignInThatIsNotSafe() {
        val onlyHere = Servers { it == "127.0.0.1" }
        volan.metadata = { volan.addresses().replace("${volan.address}/login/authorize", "http://volan.example.com/authorize") }
        assertEquals(AddressFault.NO_VOLAN, faultOf { runBlocking { onlyHere.find(volan.address) } })
    }

    @Test
    fun aSignInThatTakesTokensBackWithoutEncryptionIsRefused() {
        val onlyHere = Servers { it == "127.0.0.1" }
        assertEquals("${volan.address}/login/revoke", runBlocking { onlyHere.find(volan.address) }.revocation.toString())
        volan.metadata = { volan.addresses().replace("${volan.address}/login/revoke", "http://volan.example.com/revoke") }
        assertEquals(AddressFault.NO_VOLAN, faultOf { runBlocking { onlyHere.find(volan.address) } })
    }

    @Test
    fun aServerThatIsNotReadyIsNoWrongAddress() {
        volan.config = { MockResponse(503) }
        assertEquals("SYSTEM_UNAVAILABLE", problem().code)
        volan.switchOff()
        assertEquals(OwnCode.NO_CONNECTION, problem().code)
    }

    private fun problem() = assertThrows(ApiProblem::class.java) { runBlocking { test.find(volan.address) } }

    private fun faultOf(ask: () -> Unit) = assertThrows(WrongAddress::class.java) { ask() }.fault
}
