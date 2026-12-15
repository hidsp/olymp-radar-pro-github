package pro.radar.study

import android.content.Intent
import android.provider.CalendarContract
import androidx.compose.material3.*
import androidx.compose.runtime.*
import java.time.*
import java.time.temporal.ChronoUnit
import java.util.UUID
import java.util.Base64
import java.util.zip.GZIPInputStream
import org.json.JSONArray

fun addEvent(s:Study,date:LocalDate,title:String,url:String=""){
    val time=date.atTime(12,0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    val intent=Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
        .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,time)
        .putExtra(CalendarContract.EXTRA_EVENT_END_TIME,time+3600000L)
        .putExtra(CalendarContract.Events.TITLE,title)
        .putExtra(CalendarContract.Events.DESCRIPTION,url)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching{s.app.startActivity(intent)}.onFailure{s.notice="Не найден календарь"}
}
@Composable fun Season(s:Study,m:Obj){
    if(m.has("deadline")){
        val date=LocalDate.parse(m.getString("deadline"))
        val days=ChronoUnit.DAYS.between(LocalDate.now(),date)
        Text(m.optString("status")+" · "+date+(if(days>=0)" · осталось $days дн." else " · срок прошёл"))
        Text("Дата из описания. Сверь время на сайте организатора.")
        Reminder(s,m,date)
        val reminders=s.data.getJSONArray("reminders")
        val ids=(0 until reminders.length()).map{reminders.getString(it)}.toMutableSet()
        Strip{
            Option(if(m.id in ids)"Убрать из сезона" else "В мой сезон"){
                if(!ids.add(m.id))ids.remove(m.id)
                s.data.put("reminders",JSONArray(ids));s.save()
            }
            Option("В календарь"){addEvent(s,date,m.title,m.getString("url"))}
        }
    }
    s.db.optJSONObject("archives")?.optJSONArray(m.id)?.let{years->
        Strip{
            repeat(years.length()){i->
                val year=years.getInt(i)
                Option(year.toString()){openUrl(s,m.getString("url").trimEnd('/')+"/"+year)}
            }
        }
    }
}
fun unpack(raw:String):Obj{
    require(raw.length<=30000)
    val bytes=Base64.getUrlDecoder().decode(raw.substringAfter("share="))
    val body=GZIPInputStream(bytes.inputStream()).bufferedReader().use{r->
        val buf=CharArray(4096);val out=StringBuilder()
        while(true){val n=r.read(buf);if(n<0)break;out.append(buf,0,n);require(out.length<=80000)}
        out.toString()
    }
    return Obj(body)
}
@Composable fun Collections(s:Study){
    val groups=s.data.section("groups")
    var input by remember{mutableStateOf("")}
    Field(input,"Ссылка на подборку или план"){input=it.take(30001)}
    Option("Добавить"){
        s.notice=runCatching{
            val payload=unpack(input)
            when(payload.getString("kind")){
                "list"->{
                    val ids=payload.getJSONArray("ids");require(ids.length()<=200)
                    val found=(0 until ids.length()).map{ids.getString(it)}.filter{s.byId.containsKey(it)}
                    require(found.isNotEmpty())
                    groups.put(UUID.randomUUID().toString(),Obj().put("name",payload.getString("name").take(80)).put("ids",JSONArray(found)))
                }
                "plan"->{
                    val plan=payload.getJSONObject("plan");checkPlan(plan)
                    val key=plan.getString("subject")
                    require(key in s.labels && !s.data.section("plans").has(key))
                    s.data.section("plans").put(key,plan);s.data.put("plan",plan)
                }
                else->error("kind")
            }
            input="";s.save();"Добавлено"
        }.getOrDefault("Проверь ссылку. План по предмету может уже существовать.")
    }
    groups.keysList().forEach{k->
        val g=groups.getJSONObject(k)
        var expanded by remember(k){mutableStateOf(false)}
        Option(g.getString("name")+" · "+g.getJSONArray("ids").length()){expanded=!expanded}
        if(expanded){
            val a=g.getJSONArray("ids")
            repeat(a.length()){i->s.byId[a.getString(i)]?.let{Tile(s,it)}}
        }
    }
}
