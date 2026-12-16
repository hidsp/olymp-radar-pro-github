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
        plan.put("budget",48).put("schoolHours",30).put("daysOff",org.json.JSONArray(listOf(0)))
        assertTrue(forecast(plan).none{it.dayOfWeek.value==7})
        val calendar=calendarFile(plan)
        assertTrue(calendar.contains("BEGIN:VEVENT"))
        assertTrue(calendar.split("\r\n").all{it.toByteArray().size<=75})
        val second=profile()
        second.lesson("orp-market").put("note","Налоги")
        val combined=joinLessons(p,second)
        assertTrue(combined.lesson("orp-market").getString("note").contains("Налоги"))
        assertTrue(combined.lesson("orp-market").getString("note").contains("Рынок"))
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
