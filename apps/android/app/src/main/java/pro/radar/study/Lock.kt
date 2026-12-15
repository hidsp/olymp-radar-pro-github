package pro.radar.study

import android.content.Context
import androidx.fragment.app.FragmentActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import java.security.SecureRandom
import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.util.Base64

class Gate(private val owner: FragmentActivity) {
    private val store=owner.getSharedPreferences("lock",Context.MODE_PRIVATE)
    val enabled get()=store.contains("digest")
    private fun digest(pin:String,salt:ByteArray):ByteArray {
        val spec=PBEKeySpec(pin.toCharArray(),salt,210000,256)
        return try { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded }
               finally { spec.clearPassword() }
    }
    fun set(pin:String) {
        require(pin.matches(Regex("[0-9]{6,12}")))
        val salt=ByteArray(24).also { SecureRandom().nextBytes(it) }
        val encoder=Base64.getEncoder()
        check(store.edit().clear().putString("salt",encoder.encodeToString(salt))
            .putString("digest",encoder.encodeToString(digest(pin,salt))).commit())
    }
    fun verify(pin:String):Boolean {
        if(System.currentTimeMillis()<store.getLong("until",0)) return false
        val decoder=Base64.getDecoder()
        val ok=MessageDigest.isEqual(decoder.decode(store.getString("digest","")!!),
            digest(pin,decoder.decode(store.getString("salt","")!!)))
        val n=if(ok) 0 else store.getInt("tries",0)+1
        store.edit().putInt("tries",n).putLong("until",if(n>=5) System.currentTimeMillis()+30000 else 0L).apply()
        return ok
    }
    fun prompt(success:()->Unit) {
        val strong=BiometricManager.Authenticators.BIOMETRIC_STRONG
        if(BiometricManager.from(owner).canAuthenticate(strong)!=BiometricManager.BIOMETRIC_SUCCESS) return
        BiometricPrompt(owner,owner.mainExecutor,object:BiometricPrompt.AuthenticationCallback(){
            override fun onAuthenticationSucceeded(result:BiometricPrompt.AuthenticationResult){ success() }
        }).authenticate(BiometricPrompt.PromptInfo.Builder().setTitle("Открыть OlympRadar")
            .setAllowedAuthenticators(strong).setConfirmationRequired(false)
            .setNegativeButtonText("Ввести PIN").build())
    }
}
