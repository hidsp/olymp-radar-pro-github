package pro.radar.study
import org.junit.Test
import org.junit.Assert.*
class ProfileTest {
    @Test fun roundtrip(){
        val p=profile()
        p.lesson("orp-market").put("position",2).put("note","Рынок")
        p.bookmark("orp-market")
        val next=profile(p.toString())
        assertEquals(2,next.lesson("orp-market").getInt("position"))
        assertTrue(next.section("track").has("orp-market"))
    }
    @Test fun invalid(){
        assertTrue(runCatching { profile("""{"version":9}""") }.isFailure)
        assertTrue(runCatching { profile(profile().apply { lesson("abc").put("position",-1) }.toString()) }.isFailure)
        assertFalse(validId("../notes"))
    }
}
