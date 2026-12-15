package pro.radar.study

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.io.ByteArrayOutputStream
import java.util.Base64
import java.util.zip.GZIPOutputStream

typealias Obj = JSONObject
val Obj.id get() = getString("id")
val Obj.title get() = getString("title")
fun Obj.rows(k:String) = getJSONArray(k).let { a -> List(a.length()){a.getJSONObject(it)} }
fun Obj.section(k:String):Obj = optJSONObject(k) ?: Obj().also { put(k,it) }
fun Obj.keysList() = keys().asSequence().toList()
fun now() = Instant.now().toString()
fun validId(k:String) = k.matches(Regex("[a-zA-Z0-9._:-]{1,160}")) &&
    k !in setOf("__proto__","constructor","prototype","toString","valueOf","hasOwnProperty")
fun profile(raw:String="""{"version":1,"theme":"light","lessons":{},"track":{},"plan":null}"""):Obj {
    require(raw.length<=8000000)
    val data=Obj(raw)
    require(data.get("version")==1 && data.getString("theme") in listOf("light","dark"))
    val fields=listOf("lessons","track","minutes","visits","groups","practice","plans")
    require(data.keysList().all { it in fields+listOf("version","theme","plan","prefs","reminders") })
    require(data.has("plan"))
    for(k in fields) {
        if(!data.has(k) && k !in listOf("lessons","track")) data.put(k,Obj())
        val s=data.getJSONObject(k)
        for(id in s.keysList()) {
            require(validId(id))
            if(k=="minutes") { LocalDate.parse(id); require(s.getInt(id)>=0); continue }
            if(k=="visits") { Instant.parse(s.getString(id)); continue }
            val row=s.getJSONObject(id)
            when(k){
                "lessons" -> {
                    require(row.getDouble("position")>=0 && row.get("done") is Boolean)
                    Instant.parse(row.getString("updatedAt"))
                    val a=row.getJSONArray("marks")
                    require(a.length()<=500 && (0 until a.length()).all{a.getDouble(it)>=0})
                    require(row.getString("note").length<=100000)
                }
                "track" -> {
                    require(row.id==id && row.getString("status") in listOf("active","planned","done"))
                    Instant.parse(row.getString("addedAt")); require(row.getString("note").length<=100000)
                }
                "plans" -> checkPlan(row)
                "groups" -> { require(row.getString("name").length<=80); row.getJSONArray("ids") }
                "practice" -> {
                    require(row.getInt("mistakes")>=0 && row.getInt("solved")>=0)
                    row.getBoolean("stars"); row.getString("last"); LocalDate.parse(row.getString("review"))
                }
            }
        }
    }
    if(!data.isNull("plan")) checkPlan(data.getJSONObject("plan"))
    if(!data.has("prefs")) data.put("prefs",Obj("""{"size":100,"focus":false,"wifi":false,"split":false,"paper":"classic"}"""))
    val prefs=data.getJSONObject("prefs")
    require(prefs.getInt("size") in 90..130); prefs.getBoolean("focus")
    if(!data.has("reminders")) data.put("reminders",JSONArray())
    data.getJSONArray("reminders")
    return data
}
fun checkPlan(p:Obj) {
    require(p.getInt("weeks") in 1..104 && p.getDouble("hours")>0 && p.getDouble("hours")<=168)
    for(key in listOf("start","deadline")) if(p.has(key)) LocalDate.parse(p.getString(key))
    for(key in listOf("completed","daysOff")) if(p.has(key)){
        val a=p.getJSONArray(key)
        val max=if(key=="completed")103 else 6
        require(a.length()<=(if(key=="completed")104 else 6))
        require((0 until a.length()).all{a.getInt(it) in 0..max})
    }
    for(key in listOf("subject","grade","level","goal","summary","title","source")) p.getString(key)
    require(p.rows("tasks").size in 1..104)
    for(t in p.rows("tasks")) {
        t.getString("title"); t.getString("focus"); t.getJSONArray("actions"); t.getJSONArray("materialIds")
    }
    require(p.getString("source") in listOf("ai","local") && p.getString("grade") in listOf("5","6","7","8","9","10","11","open"))
    require(p.getString("level") in listOf("start","basic","advanced","final","international"))
    p.getJSONArray("queries")
}
fun Obj.lesson(k:String):Obj {
    require(validId(k))
    return section("lessons").optJSONObject(k) ?: Obj("""{"position":0,"note":"","marks":[],"done":false}""")
        .put("updatedAt",now()).also{section("lessons").put(k,it)}
}
fun Obj.bookmark(k:String) {
    val t=section("track")
    if(t.has(k)) t.remove(k) else t.put(k,Obj().put("id",k).put("note","").put("addedAt",now()).put("status","planned"))
}
fun share(data:Obj):String {
    val out=ByteArrayOutputStream()
    GZIPOutputStream(out).use { it.write(data.toString().toByteArray()) }
    return "https://olymp-radar-pro.surge.sh/#/track?share="+Base64.getUrlEncoder().encodeToString(out.toByteArray())
}
fun route(db:Obj,sub:Obj,weeks:Int,goal:String):Obj {
    val topics=db.getJSONObject("topics").getJSONArray(sub.id)
    val items=db.rows("items").filter{it.getString("subject")==sub.id}
    val tasks=JSONArray()
    repeat(weeks) { i ->
        val topic=topics.getString(i%topics.length())
        val ids=JSONArray()
        if(items.isNotEmpty()) repeat(minOf(3,items.size)){ids.put(items[(i*3+it)%items.size].id)}
        tasks.put(Obj().put("week",i+1).put("title",topic).put("focus",topic)
            .put("actions",JSONArray(listOf("Изучи теорию","Реши три задачи","Разбери ошибки")))
            .put("materialIds",ids).put("checkpoint","Повтори тему без конспекта"))
    }
    return Obj().put("subject",sub.id).put("grade","10").put("level","basic").put("goal",goal)
        .put("weeks",weeks).put("hours",4).put("title",sub.getString("label")+" · "+weeks+" нед.")
        .put("summary","4 часа в неделю").put("source","local").put("tasks",tasks)
        .put("start",LocalDate.now().toString()).put("completed",JSONArray()).put("queries",JSONArray())
}
