package pro.radar.study
import org.junit.Test
import org.junit.Assert.*
class ProfileTest {
    @Test fun roundtrip(){
        val p=profile()
        p.lesson("orp-market").put("position",2).put("note","Рынок")
        p.bookmark("orp-market")
        p.lesson("orp-monopoly").put("position",12.25)
        val db=Obj(java.io.File("src/main/assets/learning.json").readText())
        val plan=route(db,db.rows("subjects").first{it.id=="economics"},4,"Вышка")
        p.put("plan",plan);p.section("plans").put("economics",plan)
        java.io.File("build/android-transfer.json").writeText(p.toString())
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
